// Testar åtkomstkontrollen (RLS) mot en riktig Postgres som körs i minnet (PGlite).
// Migrationerna i supabase/migrations körs i ordning, och Supabase-delarna de behöver (auth.users, auth.uid(),
// rollerna anon och authenticated) skapas som enkla kopior här. Inget skickas till den riktiga databasen.
import fs from 'node:fs'
import path from 'node:path'
import { PGlite, type Transaction } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { KATEGORIER } from '../src/moduler/utrustning/logik/forrad'
import { AVDELNINGAR, ENHETER } from '../src/moduler/mat/logik/handla'
import { ALLERGENER, FLER_ALLERGENER, TAL_INTE } from '../src/moduler/mat/logik/kost'
import { AMNEN } from '../src/moduler/komihag/logik/lardomar'
import { OMROSTNINGSTYPER, SVARSVAL } from '../src/moduler/turer/logik/omrostning'
import { MEJLVAL } from '../src/moduler/konto/logik/mejl'
import { MODELLVAL, NIVAER } from '../src/moduler/konto/logik/omdig'
import { ALLTID_MED_TYPER } from '../src/moduler/packning/logik/alltidMed'
import { NOTISTYPER } from '../src/moduler/vanner/logik/notiser'
import { BOENDEN } from '../src/moduler/turer/logik/etapper'
import { godkanda, importera } from '../src/moduler/utrustning/logik/katalogimport'
import { godkandaLivsmedel, importeraLivsmedel, LIVSMEDELSKOLUMNER, livsmedelSeedSql } from '../src/moduler/mat/logik/livsmedelimport'
import { godkandaPasar, importeraMatkatalog, MATKOLUMNER, matSeedSql } from '../src/moduler/mat/logik/matkatalogimport'

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const C = '00000000-0000-0000-0000-00000000000c'
const D = '00000000-0000-0000-0000-00000000000d'
const E = '00000000-0000-0000-0000-00000000000e'
const F = '00000000-0000-0000-0000-00000000000f'
const G = '00000000-0000-0000-0000-000000000010'

let db: PGlite

/** Kör som en inloggad användare, precis som en anrop från appen med användarens inloggning. */
async function som<T>(anvandare: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role authenticated; set local request.jwt.claim.sub = '${anvandare}';`)
    return fn(tx)
  })
}

async function forvantaFel(p: Promise<unknown>) {
  await expect(p).rejects.toThrow()
}

async function turnamn(id: string) {
  const r = await db.query<{ namn: string }>('select namn from public.turer where id = $1', [id])
  return r.rows[0]?.namn
}

/** Skapar en tur som appen gör: id:t väljs i förväg och raden läses inte tillbaka. */
async function skapaTur(agare: string, namn: string): Promise<string> {
  const id = crypto.randomUUID()
  await som(agare, (tx) => tx.query('insert into public.turer (id, namn) values ($1, $2)', [id, namn]))
  return id
}

async function kodFor(turId: string) {
  const r = await db.query<{ kod: string }>('select kod from public.inbjudningar where tur_id = $1', [turId])
  return r.rows[0].kod
}

/**
 * En ny databas i minnet med Supabase-delarna och migreringarna. Med migreringar körs bara de filer som
 * funktionen släpper igenom, till exempel för att lägga in gamla rader innan en senare migrering körs.
 * En sådan databas stängs när nästa skapas, så att minnet räcker till hela filen.
 */
let forraGamla: PGlite | null = null
async function nyDatabas(migreringar?: (fil: string) => boolean): Promise<PGlite> {
  if (migreringar) {
    await forraGamla?.close()
    forraGamla = null
  }
  const ny = new PGlite({ extensions: { pgcrypto } })
  if (migreringar) forraGamla = ny
  await ny.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema extensions;
    create schema auth;
    -- email_confirmed_at som i Supabase: tom tills adressen är bekräftad. Testanvändarna är bekräftade om inget annat sägs.
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    grant usage on schema public to authenticated, anon;
    create publication supabase_realtime;
    -- En enkel kopia av Supabase Storage: tabellerna och funktionen som migreringarna och policyerna använder.
    -- Som i Supabase har API-rollerna rättigheter på storage.objects, och RLS avgör vad de når.
    create schema storage;
    create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, unique (bucket_id, name));
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema storage to authenticated, anon;
    grant select, insert, update, delete on storage.objects to authenticated, anon;
    grant execute on function storage.foldername(text) to authenticated, anon;
    -- Som i Supabase: nya funktioner i public får execute för anon och authenticated.
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    -- Supabase skapar rls_auto_enable själv (automatisk RLS). En kopia utan search_path, som i ett nytt projekt.
    create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$ begin end $$;
    -- Edge Functions anropar med service_role.
    create role service_role nologin;
    -- Enkla kopior av pg_cron, pg_net och Vault, så att migreringarna med schemalagda jobb går att köra här.
    create schema cron;
    create table cron.job (jobname text primary key, schedule text, command text);
    create function cron.schedule(namn text, tid text, kommando text) returns bigint language sql as
      $$ insert into cron.job values (namn, tid, kommando) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command; select 1::bigint $$;
    create schema net;
    create table net.anrop (id bigserial primary key, url text, headers jsonb, body jsonb);
    create function net.http_post(url text, headers jsonb default '{}', body jsonb default '{}') returns bigint language sql as
      $$ insert into net.anrop (url, headers, body) values (url, headers, body) returning id $$;
    create schema vault;
    create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
  `)
  await korMigreringar(ny, migreringar ?? (() => true))
  return ny
}

async function korMigreringar(db: PGlite, vilka: (fil: string) => boolean) {
  const mapp = path.join(import.meta.dirname, 'migrations')
  for (const fil of fs.readdirSync(mapp).sort().filter(vilka)) {
    await db.exec(fs.readFileSync(path.join(mapp, fil), 'utf8'))
  }
}

beforeAll(async () => {
  db = await nyDatabas()
  await db.exec(`
    insert into auth.users (id, email) values
      ('${A}', 'anna@exempel.se'), ('${B}', 'bertil@exempel.se'), ('${C}', 'cilla@exempel.se'),
      ('${D}', 'david@exempel.se'),
      ('${E}', 'erik@exempel.se'), ('${F}', 'frida@exempel.se'), ('${G}', 'gustav@exempel.se');
  `)
}, 60_000)

/** Kör utan inloggning, som ett anrop till API:t med bara den publika nyckeln. */
async function somAnon<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon;')
    return fn(tx)
  })
}

async function kanAnropa(roll: 'anon' | 'authenticated', funktion: string) {
  const r = await db.query<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [roll, funktion])
  return r.rows[0].ok
}

describe('funktionerna i public', () => {
  const interna = [
    'public.ny_anvandare()',
    'public.ny_tur()',
    'public.skydda_deltagare()',
    'public.ny_deltagare_utan_konto()',
    'public.synka_namn()',
    'public.min_roll(uuid)',
    'public.rls_auto_enable()',
    'public.slumpkod()',
    'public.ny_inbjudan()',
    'public.tur_for_kod(text)',
    'public.skydda_kostbehov()',
    'public.bara_personer_ater()',
    'public.hund_ater_inte()',
    'public.bara_personer_koper()',
    'public.konto_raderas()',
    'public.bara_personer_bar()',
    'public.pase_utan_ingredienser()',
    'public.skydda_forradskok()',
    'public.anteckning_andrad()',
    'public.privata_anteckningar_bort()',
    'public.lardom_tur_namn()',
    'public.notis_gick_med()',
    'public.notiser_bort_med_deltagare()',
    'public.bara_personer_ansvarar()',
    'public.hund_ansvarar_inte()',
    'public.vanforfragningar_konto_raderas()',
    'public.ar_vanner(uuid, uuid)',
    'public.dolj_forfragningar_mellan(uuid, uuid)',
    'public.stada_vanner()',
    'public.las_vanpar(uuid, uuid)',
    'public.las_vanforsok(uuid)',
    'public.profilnamn(uuid)',
    'public.rakna_vanforfragan(uuid)',
    'public.far_vannotis(uuid, uuid)',
    'public.hantera_vanforfragan(uuid)',
    'public.vanlank_agare(text)',
    'public.skydda_gruppmedlem()',
    'public.grupper_utan_vanskap()',
    'public.notis_mejl()',
    'public.avregistreringskod(uuid)',
    'public.mejlko(integer)',
    'public.mejl_markera(uuid, boolean)',
    'public.kor_mejlko()',
    'public.paminnelser_utan_tur()',
    'public.paminnelse_nytt_datum()',
    'public.dagliga_paminnelser()',
    'public.skydda_etapplinje()',
    'public.skydda_kokdel()',
    'public.kokdelar_utan_kok()',
    'public.packrad_sak_foljer_raden()',
    'public.packrad_sak_foljer_modellen()',
    'public.packrad_flyttas_inte()',
    'public.packmallrad_byter_sak()',
    'public.byt_lank_vid_borttagning()',
    'public.fellista()',
    'public.fellista_mejlad(bigint, integer)',
    'public.kor_fellista()',
    'public.koppling_minns_saken()',
    'public.hund_rostar_inte()',
    'public.notis_omrostning()',
    'public.notis_omrostning_bort()',
  ]
  const forInloggade = [
    'public.ar_medlem(uuid)',
    'public.kan_andra(uuid)',
    'public.ar_agare(uuid)',
    'public.ga_med(text, uuid)',
    'public.inbjudan(text)',
    'public.ny_inbjudningskod(uuid)',
    'public.delar_tur(uuid)',
    'public.ta_bort_egen_ratt(uuid)',
    'public.spara_egen_ratt(uuid, uuid, text, jsonb, integer, text, integer, boolean, boolean, boolean)',
    'public.spara_recept(uuid, text, jsonb)',
    'public.ta_ratt(uuid)',
    'public.slapp_ratt(uuid)',
    'public.ta_med_gemensam(uuid, boolean)',
    'public.bocka_uppgift(uuid, boolean)',
    'public.satt_viktgrans(uuid, numeric)',
    'public.ar_van(uuid)',
    'public.ser_profil(uuid)',
    'public.skicka_vanforfragan(text)',
    'public.skicka_vanforfragan_till(uuid)',
    'public.svara_vanforfragan(uuid, boolean)',
    'public.angra_vanforfragan(uuid)',
    'public.min_vanlank()',
    'public.ny_vanlank()',
    'public.vanlank_info(text)',
    'public.bli_van_via_lank(text)',
    'public.ta_bort_van(uuid)',
    'public.mina_vanner()',
    'public.mina_forfragningar()',
    'public.mina_skickade()',
    'public.vandrat_ihop()',
    'public.lagg_till_vanner(uuid, uuid[])',
    'public.spara_grupp(uuid, text, uuid[])',
    'public.spara_kok(uuid, text, uuid[])',
    'public.spara_packmall(uuid, text)',
    'public.anvand_packmall(uuid, uuid)',
    'public.uppdatera_turer_fran_sak(uuid, uuid[])',
    'public.folj_forradet(uuid[])',
    'public.mejl_pa_igen()',
    'public.stang_av_mejl()',
    'public.kostbehov_i_tur(uuid)',
    'public.visa_profilkost_i_tur(uuid)',
    'public.privat_vikt_i_tur(uuid)',
    'public.rapportera_fel(text, text, text, text, text)',
    'public.skapa_omrostning(uuid, text, text, jsonb)',
    'public.rosta(uuid, text)',
    'public.avsluta_omrostning(uuid, uuid)',
    'public.oppna_omrostning(uuid)',
  ]

  it('anon kan bara anropa förhandsvyn av en inbjudan och avregistreringen från mejl', async () => {
    const r = await db.query<{ f: string }>(`
      select p.oid::regprocedure::text as f from pg_proc p
      where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
      order by 1`)
    expect(r.rows.map((x) => x.f)).toEqual(['avregistrera(text)', 'inbjudan_forhandsvy(text)'])
  })

  it('går inte att anropa utan inloggning', async () => {
    for (const f of [...interna, ...forInloggade]) expect(await kanAnropa('anon', f), f).toBe(false)
    await forvantaFel(somAnon((tx) => tx.query(`select public.ga_med('NAGOT')`)))
    await forvantaFel(somAnon((tx) => tx.query(`select public.ar_medlem('${A}')`)))
  })

  it('triggerfunktionerna och min_roll går inte att anropa för inloggade heller', async () => {
    for (const f of interna) expect(await kanAnropa('authenticated', f), f).toBe(false)
    await forvantaFel(som(A, (tx) => tx.query(`select public.min_roll('${A}')`)))
  })

  it('hjälpfunktionerna i policyerna och ga_med går att anropa för inloggade', async () => {
    for (const f of forInloggade) expect(await kanAnropa('authenticated', f), f).toBe(true)
  })

  it('alla security definer-funktioner har en fast search_path, utom Supabases rls_auto_enable som lämnas orörd', async () => {
    const r = await db.query<{ namn: string }>(`
      select p.proname as namn from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`)
    expect(r.rows).toEqual([{ namn: 'rls_auto_enable' }])
  })

  it('inloggade kan fortfarande skapa en tur, gå med via länk och se sina turer', async () => {
    const tur = await skapaTur(A, 'Tur efter stängningen')
    const kod = await kodFor(tur)
    await som(B, (tx) => tx.query('select public.ga_med($1)', [kod]))
    for (const vem of [A, B]) {
      const r = await som(vem, (tx) => tx.query<{ id: string }>('select id from public.turer where id = $1', [tur]))
      expect(r.rows, vem).toHaveLength(1)
    }
    const roller = await db.query<{ roll: string }>('select roll from public.deltagare where tur_id = $1 order by roll', [tur])
    expect(roller.rows.map((r) => r.roll)).toEqual(['editor', 'owner'])
  })

  it('anon ser inga turer', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.turer')))
  })
})

describe('profiler', () => {
  it('skapas automatiskt för nya användare', async () => {
    const r = await db.query('select id from public.profiler')
    expect(r.rows).toHaveLength(7)
  })

  it('går bara att ändra för en själv', async () => {
    const andrade = await som(B, (tx) => tx.query(`update public.profiler set namn = 'Hackad' where id = '${A}'`))
    expect(andrade.affectedRows).toBe(0)
    const r = await db.query<{ namn: string }>(`select namn from public.profiler where id = '${A}'`)
    expect(r.rows[0].namn).toBe('anna')
  })
})

describe('en annan användares tur', () => {
  let tur: string

  beforeAll(async () => {
    tur = await skapaTur(A, 'Annas tur')
  })

  it('gör skaparen till owner', async () => {
    const r = await db.query<{ roll: string }>(`select roll from public.deltagare where tur_id = $1 and user_id = '${A}'`, [tur])
    expect(r.rows[0].roll).toBe('owner')
  })

  it('syns inte för någon som inte är med', async () => {
    const r = await som(B, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(r.rows).toHaveLength(0)
    const d = await som(B, (tx) => tx.query('select id from public.deltagare where tur_id = $1', [tur]))
    expect(d.rows).toHaveLength(0)
  })

  it('går inte att ändra eller radera för någon som inte är med', async () => {
    await som(B, (tx) => tx.query(`update public.turer set namn = 'Bertils nu' where id = $1`, [tur]))
    await som(B, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect(await turnamn(tur)).toBe('Annas tur')
  })

  it('går inte att lägga till saker i för någon som inte är med', async () => {
    await forvantaFel(som(B, (tx) => tx.query(`insert into public.packrader (tur_id, namn) values ($1, 'Smygsak')`, [tur])))
  })

  it('går inte att ta sig in i genom att lägga till sig själv som deltagare', async () => {
    await forvantaFel(
      som(B, (tx) =>
        tx.query(`insert into public.deltagare (tur_id, user_id, namn, roll) values ($1, '${B}', 'Bertil', 'owner')`, [tur]),
      ),
    )
  })

  it('går inte att gå med i med fel kod', async () => {
    const r = await som(B, (tx) => tx.query<{ t: string | null }>(`select public.ga_med('FELKOD') as t`))
    expect(r.rows[0].t).toBeNull()
    const syns = await som(B, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(syns.rows).toHaveLength(0)
  })
})

describe('roller', () => {
  let tur: string
  let cillasDeltagare: string
  let annasDeltagare: string
  let davidsDeltagare: string
  let packrad: string

  beforeAll(async () => {
    tur = await skapaTur(A, 'Gemensam tur')
    const kod = await kodFor(tur)
    await som(C, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    cillasDeltagare = d.rows.find((r) => r.user_id === C)!.id
    annasDeltagare = d.rows.find((r) => r.user_id === A)!.id
    const p = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, alla) values ($1, 'Sovsäck', true) returning id`, [tur]),
    )
    packrad = p.rows[0].id
  })

  it('den som går med via inbjudan blir editor och kan ändra turen', async () => {
    const r = await db.query<{ roll: string }>('select roll from public.deltagare where id = $1', [cillasDeltagare])
    expect(r.rows[0].roll).toBe('editor')
    await som(C, (tx) => tx.query(`update public.turer set destination = 'Sarek' where id = $1`, [tur]))
    const t = await db.query<{ destination: string }>('select destination from public.turer where id = $1', [tur])
    expect(t.rows[0].destination).toBe('Sarek')
  })

  it('editor kan inte radera turen', async () => {
    await som(C, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect(await turnamn(tur)).toBe('Gemensam tur')
  })

  it('editor kan inte göra sig själv till owner', async () => {
    // Policyn släpper inte fram redigerarens egen rad, så ingenting ändras.
    const r = await som(C, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [cillasDeltagare]))
    expect(r.affectedRows).toBe(0)
    const roll = await db.query<{ roll: string }>('select roll from public.deltagare where id = $1', [cillasDeltagare])
    expect(roll.rows[0].roll).toBe('editor')
  })

  it('editor kan lägga till en hund men inte en annan användare', async () => {
    await som(C, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Bamse', 'hund')`, [tur]))
    await forvantaFel(
      som(C, (tx) => tx.query(`insert into public.deltagare (tur_id, user_id, namn) values ($1, '${B}', 'Bertil')`, [tur])),
    )
  })

  // Samma regler som kanTaBort i src/moduler/turer/logik/roller.ts, som styr vilka kryss som visas i deltagarlistan.
  it('editor kan ta bort en hund, men inte en deltagare med konto, och kan inte ändra någon annans roll', async () => {
    const kod = await kodFor(tur)
    await som(D, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string }>(`select id from public.deltagare where tur_id = $1 and user_id = '${D}'`, [tur])
    davidsDeltagare = d.rows[0].id

    await som(C, (tx) => tx.query(`delete from public.deltagare where tur_id = $1 and namn = 'Bamse'`, [tur]))
    const hundar = await db.query(`select id from public.deltagare where tur_id = $1 and typ = 'hund'`, [tur])
    expect(hundar.rows).toHaveLength(0)

    await som(C, (tx) => tx.query('delete from public.deltagare where id = $1', [davidsDeltagare]))
    const kvar = await db.query('select id from public.deltagare where id = $1', [davidsDeltagare])
    expect(kvar.rows).toHaveLength(1)

    const r = await som(C, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [davidsDeltagare]))
    expect(r.affectedRows).toBe(0)
    const roll = await db.query<{ roll: string }>('select roll from public.deltagare where id = $1', [davidsDeltagare])
    expect(roll.rows[0].roll).toBe('editor')
  })

  it('viewer ser turen men kan inte ändra den', async () => {
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [cillasDeltagare]))
    const syns = await som(C, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(syns.rows).toHaveLength(1)
    await som(C, (tx) => tx.query(`update public.turer set namn = 'Ändrad av viewer' where id = $1`, [tur]))
    expect(await turnamn(tur)).toBe('Gemensam tur')
    await forvantaFel(som(C, (tx) => tx.query(`insert into public.packrader (tur_id, namn) values ($1, 'Kåsa')`, [tur])))
  })

  it('viewer kan bocka av sin egen packning men inte någon annans', async () => {
    await som(C, (tx) =>
      tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad) values ($1, $2, $3, true)', [packrad, cillasDeltagare, tur]),
    )
    await forvantaFel(
      som(C, (tx) =>
        tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad) values ($1, $2, $3, true)', [packrad, annasDeltagare, tur]),
      ),
    )
  })

  it('viewer kan inte lägga till eller ta bort deltagare, och kan inte ändra dem', async () => {
    await forvantaFel(som(C, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Smyghund', 'hund')`, [tur])))

    await som(A, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Rex', 'hund')`, [tur]))
    await som(C, (tx) => tx.query(`delete from public.deltagare where tur_id = $1 and namn = 'Rex'`, [tur]))
    await som(C, (tx) => tx.query('delete from public.deltagare where id = $1', [davidsDeltagare]))
    await som(C, (tx) => tx.query(`update public.deltagare set namn = 'Ändrad av viewer' where tur_id = $1 and namn = 'Rex'`, [tur]))
    const kvar = await db.query<{ namn: string }>(`select namn from public.deltagare where tur_id = $1 and (namn = 'Rex' or id = $2)`, [tur, davidsDeltagare])
    expect(kvar.rows).toHaveLength(2)
  })

  it('en tur måste alltid ha en owner', async () => {
    await forvantaFel(som(A, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [annasDeltagare])))
    await forvantaFel(som(A, (tx) => tx.query('delete from public.deltagare where id = $1', [annasDeltagare])))
  })

  it('namnbyte i profilen syns i turen', async () => {
    await som(A, (tx) => tx.query(`update public.profiler set namn = 'Anna' where id = '${A}'`))
    const r = await db.query<{ namn: string }>('select namn from public.deltagare where id = $1', [annasDeltagare])
    expect(r.rows[0].namn).toBe('Anna')
  })

  it('viewer kan lämna turen, och ser den inte längre', async () => {
    await som(C, (tx) => tx.query('delete from public.deltagare where id = $1', [cillasDeltagare]))
    const kvar = await db.query('select id from public.deltagare where id = $1', [cillasDeltagare])
    expect(kvar.rows).toHaveLength(0)
    const syns = await som(C, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(syns.rows).toHaveLength(0)
  })

  it('owner kan ta bort en deltagare med konto', async () => {
    await som(A, (tx) => tx.query('delete from public.deltagare where id = $1', [davidsDeltagare]))
    const kvar = await db.query('select id from public.deltagare where id = $1', [davidsDeltagare])
    expect(kvar.rows).toHaveLength(0)
  })

  it('owner kan radera turen, och då försvinner allt i den', async () => {
    await som(A, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect(await turnamn(tur)).toBeUndefined()
    const d = await db.query('select id from public.deltagare where tur_id = $1', [tur])
    expect(d.rows).toHaveLength(0)
  })
})

// Ägaren ändrar alla rader, redigeraren bara rader utan konto och läsaren ingen.
describe('ändra deltagare', () => {
  let tur: string
  let agare: string
  let redigerare: string
  let annanRedigerare: string
  let lasare: string
  let hund: string
  let platshallare: string

  interface Rad {
    namn: string
    typ: string
    roll: string
    user_id: string | null
    sortering: number
    max_barvikt_kg: string | null
    matandel: string | null
    hundmat_per_dag_g: number | null
  }
  const rad = async (id: string) =>
    (
      await db.query<Rad>(
        'select namn, typ, roll, user_id, sortering, max_barvikt_kg, matandel, hundmat_per_dag_g from public.deltagare where id = $1',
        [id],
      )
    ).rows[0]

  /** Försöker ändra allt utom rollen på raden. Ger antalet ändrade rader. */
  const forsokAndra = (vem: string, id: string) =>
    som(vem, (tx) =>
      tx.query(
        `update public.deltagare set namn = 'Kapad', typ = 'hund', sortering = 99, max_barvikt_kg = 1, matandel = 1, hundmat_per_dag_g = 999 where id = $1`,
        [id],
      ),
    ).then((r) => r.affectedRows)

  /** Rollbyte som policyn ska dölja raden för: ingen rad ändras och inget fel kastas. */
  async function forvantaSammaRoll(vem: string, id: string, nyRoll: string) {
    const fore = await rad(id)
    const r = await som(vem, (tx) => tx.query('update public.deltagare set roll = $1 where id = $2', [nyRoll, id]))
    expect(r.affectedRows).toBe(0)
    expect(await rad(id)).toEqual(fore)
  }

  /** Raden ska vara orörd efter ett försök som inte fick gå igenom. */
  async function forvantaOrord(vem: string, id: string) {
    const fore = await rad(id)
    expect(await forsokAndra(vem, id)).toBe(0)
    expect(await rad(id)).toEqual(fore)
  }

  beforeAll(async () => {
    tur = await skapaTur(A, 'Tur med alla roller')
    const kod = await kodFor(tur)
    for (const vem of [B, C, D]) await som(vem, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const utanKonto = await som(A, (tx) =>
      tx.query<{ id: string; typ: string }>(
        `insert into public.deltagare (tur_id, namn, typ) values ($1, 'Bamse', 'hund'), ($1, 'Pichi', 'person') returning id, typ`,
        [tur],
      ),
    )
    hund = utanKonto.rows.find((r) => r.typ === 'hund')!.id
    platshallare = utanKonto.rows.find((r) => r.typ === 'person')!.id
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    const radFor = (vem: string) => d.rows.find((r) => r.user_id === vem)!.id
    agare = radFor(A)
    lasare = radFor(B)
    redigerare = radFor(C)
    annanRedigerare = radFor(D)
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasare]))
  })

  it('ägaren kan ändra alla rader i sin tur: sin egen, andras och de utan konto', async () => {
    for (const id of [agare, redigerare, lasare, hund, platshallare]) {
      const r = await som(A, (tx) => tx.query('update public.deltagare set max_barvikt_kg = 12.5, sortering = 7 where id = $1', [id]))
      expect(r.affectedRows).toBe(1)
      expect(await rad(id)).toMatchObject({ max_barvikt_kg: '12.5', sortering: 7 })
    }
    await som(A, (tx) => tx.query(`update public.deltagare set namn = 'Bamse den store' where id = $1`, [hund]))
    expect((await rad(hund)).namn).toBe('Bamse den store')
  })

  it('redigeraren kan ändra en hund och en person utan konto', async () => {
    await som(C, (tx) => tx.query(`update public.deltagare set namn = 'Bamse', sortering = 3, max_barvikt_kg = 8 where id = $1`, [hund]))
    expect(await rad(hund)).toMatchObject({ namn: 'Bamse', sortering: 3, max_barvikt_kg: '8.0' })
    await som(C, (tx) => tx.query(`update public.deltagare set namn = 'Pichi P', matandel = 0.5 where id = $1`, [platshallare]))
    expect(await rad(platshallare)).toMatchObject({ namn: 'Pichi P', matandel: '0.500' })
  })

  it('ingen gräns för bärvikten finns från början, och den måste vara rimlig', async () => {
    const id = await skapaTur(A, 'Ny tur utan gräns')
    const r = await db.query<{ max_barvikt_kg: string | null }>('select max_barvikt_kg from public.deltagare where tur_id = $1', [id])
    expect(r.rows).toEqual([{ max_barvikt_kg: null }])
    const satt = (kg: number) => som(A, (tx) => tx.query('select public.satt_viktgrans($1, $2)', [agare, kg]))
    for (const kg of [0, 0.9, 100.1]) await expect(satt(kg)).rejects.toThrow(/deltagare_max_barvikt_rimlig/)
    for (const kg of [1, 100]) await satt(kg)
    expect((await rad(agare)).max_barvikt_kg).toBe('100.0')
  })

  it('var och en, även en läsare, sätter sin egen gräns, och de som får ändra sätter den för rader utan konto', async () => {
    const satt = async (vem: string, id: string, kg: number | null) => (await som(vem, (tx) => tx.query<{ ok: boolean }>('select public.satt_viktgrans($1, $2) as ok', [id, kg]))).rows[0].ok
    const far = [[A, agare], [B, lasare], [C, redigerare], [C, hund], [A, platshallare]] as const
    for (const [vem, id] of far) {
      const fore = await rad(id)
      expect(await satt(vem, id, 14.5)).toBe(true)
      // Bara gränsen ändras.
      expect(await rad(id)).toEqual({ ...fore, max_barvikt_kg: '14.5' })
    }
    // Funktionen sätter den aldrig för någon annan med konto, läsaren inte för hunden, och E är inte med i turen.
    const farInte = [[A, lasare], [C, agare], [C, annanRedigerare], [B, redigerare], [B, hund], [E, hund], [E, agare]] as const
    for (const [vem, id] of farInte) {
      const fore = await rad(id)
      expect(await satt(vem, id, 3)).toBe(false)
      expect(await rad(id)).toEqual(fore)
    }
    // Alla i turen ser gränsen, men inte den som står utanför.
    const ser = async (vem: string) => (await som(vem, (tx) => tx.query<{ max_barvikt_kg: string }>('select max_barvikt_kg from public.deltagare where id = $1', [agare]))).rows
    expect([await ser(B), await ser(E)]).toEqual([[{ max_barvikt_kg: '14.5' }], []])
    expect(await satt(B, lasare, null)).toBe(true)
    expect((await rad(lasare)).max_barvikt_kg).toBeNull()
  })

  it('redigeraren kan inte ändra ägarens rad, och inte ägarens roll', async () => {
    await forvantaOrord(C, agare)
    await forvantaSammaRoll(C, agare, 'viewer')
  })

  it('redigeraren kan inte ändra en annan redigerares eller en läsares rad', async () => {
    await forvantaOrord(C, annanRedigerare)
    await forvantaOrord(C, lasare)
    await forvantaSammaRoll(C, annanRedigerare, 'viewer')
  })

  it('redigeraren kan inte ändra sin egen rad, och inte göra sig själv till ägare', async () => {
    await forvantaOrord(C, redigerare)
    await forvantaSammaRoll(C, redigerare, 'owner')
  })

  // Tre olika skydd, ett per försök: triggern för roller, with check i policyn och triggern för flytt.
  it('redigeraren kan inte ändra rollen på en rad utan konto, och inte koppla den till ett konto', async () => {
    const forsok = (sql: string, id: string) => som(C, (tx) => tx.query(sql, [id]))
    await expect(forsok(`update public.deltagare set roll = 'owner' where id = $1`, platshallare)).rejects.toThrow(/Bara ägaren/)
    await expect(forsok(`update public.deltagare set roll = 'viewer' where id = $1`, hund)).rejects.toThrow(/Bara ägaren/)
    await expect(forsok(`update public.deltagare set user_id = '${C}' where id = $1`, platshallare)).rejects.toThrow(/row-level security/)
    await expect(forsok(`update public.deltagare set user_id = '${E}' where id = $1`, platshallare)).rejects.toThrow(/flytta/)
    expect(await rad(platshallare)).toMatchObject({ roll: 'editor', user_id: null })
    expect(await rad(hund)).toMatchObject({ roll: 'editor', user_id: null })
  })

  it('redigeraren kan inte ändra en person utan konto som är ägare, men ägaren kan', async () => {
    const r = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Platsägare', 'person') returning id`, [tur]),
    )
    const platsagare = r.rows[0].id
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [platsagare]))

    await forvantaOrord(C, platsagare)
    // Funktionen för viktgränsen går förbi policyn, så den kontrollerar rollen själv.
    const g = await som(C, (tx) => tx.query<{ ok: boolean }>('select public.satt_viktgrans($1, 9) as ok', [platsagare]))
    expect(g.rows[0].ok).toBe(false)
    await forvantaSammaRoll(C, platsagare, 'editor')

    await som(A, (tx) => tx.query(`update public.deltagare set namn = 'Platsägaren' where id = $1`, [platsagare]))
    expect((await rad(platsagare)).namn).toBe('Platsägaren')
    // Tillbaka till en vanlig person utan konto: då når redigeraren raden igen.
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [platsagare]))
    await som(C, (tx) => tx.query(`update public.deltagare set namn = 'Plats' where id = $1`, [platsagare]))
    expect((await rad(platsagare)).namn).toBe('Plats')
  })

  // Samma regel som kanTaBort i src/moduler/turer/logik/roller.ts.
  it('redigeraren kan inte ta bort en person utan konto som är ägare, men ägaren kan', async () => {
    const r = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Ägare utan konto', 'person') returning id`, [tur]),
    )
    const platsagare = r.rows[0].id
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [platsagare]))

    const borta = await som(C, (tx) => tx.query('delete from public.deltagare where id = $1', [platsagare]))
    expect(borta.affectedRows).toBe(0)
    expect(await rad(platsagare)).toMatchObject({ namn: 'Ägare utan konto', roll: 'owner' })

    const agarenTarBort = await som(A, (tx) => tx.query('delete from public.deltagare where id = $1', [platsagare]))
    expect(agarenTarBort.affectedRows).toBe(1)
  })

  it('redigeraren kan inte flytta en rad utan konto till en annan tur', async () => {
    const egen = await skapaTur(C, 'Cillas egen tur')
    await forvantaFel(som(C, (tx) => tx.query('update public.deltagare set tur_id = $1 where id = $2', [egen, hund])))
    expect((await db.query<{ tur_id: string }>('select tur_id from public.deltagare where id = $1', [hund])).rows[0].tur_id).toBe(tur)
  })

  it('läsaren kan inte ändra någon rad, inte ens sin egen eller en hund', async () => {
    for (const id of [agare, redigerare, lasare, hund, platshallare]) await forvantaOrord(B, id)
  })

  it('läsaren kan inte ge sig själv eller någon annan en annan roll', async () => {
    await forvantaSammaRoll(B, lasare, 'editor')
    await forvantaSammaRoll(B, lasare, 'owner')
    await forvantaSammaRoll(B, hund, 'owner')
    await forvantaSammaRoll(B, agare, 'viewer')
  })

  it('den som inte är med i turen kan inte ändra någon rad, och inte heller den som inte är inloggad', async () => {
    for (const id of [agare, redigerare, hund, platshallare]) await forvantaOrord(E, id)
    const fore = await rad(hund)
    await forvantaFel(somAnon((tx) => tx.query(`update public.deltagare set namn = 'Kapad' where id = $1`, [hund])))
    expect(await rad(hund)).toEqual(fore)
  })

  it('ägaren i en annan tur kan inte ändra raderna här', async () => {
    await skapaTur(E, 'Eriks tur')
    for (const id of [agare, hund]) await forvantaOrord(E, id)
  })

  it('namnet i profilen följer fortfarande med till redigerarens och läsarens rader', async () => {
    for (const [vem, id] of [[D, annanRedigerare], [B, lasare]] as const) {
      const fore = (await rad(id)).namn
      await som(vem, (tx) => tx.query(`update public.profiler set namn = 'Nytt namn' where id = '${vem}'`))
      expect((await rad(id)).namn).toBe('Nytt namn')
      await som(vem, (tx) => tx.query('update public.profiler set namn = $1 where id = $2', [fore, vem]))
      expect((await rad(id)).namn).toBe(fore)
    }
  })

  it('en ny medlem kan fortfarande ta över en person utan konto via länken', async () => {
    const kod = await kodFor(tur)
    await som(G, (tx) => tx.query('select public.ga_med($1, $2)', [kod, platshallare]))
    expect(await rad(platshallare)).toMatchObject({ user_id: G, roll: 'editor' })
    // Nu har raden ett konto, så redigeraren når den inte längre.
    await forvantaOrord(C, platshallare)
  })

  it('en läsare som blir redigerare kan ändra hunden, och en redigerare som blir läsare kan det inte längre', async () => {
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [lasare]))
    await som(B, (tx) => tx.query(`update public.deltagare set sortering = 4 where id = $1`, [hund]))
    expect((await rad(hund)).sortering).toBe(4)
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasare]))
    await forvantaOrord(B, hund)
  })

  it('en borttagen redigerare kan inte längre ändra hunden', async () => {
    await som(A, (tx) => tx.query('delete from public.deltagare where id = $1', [redigerare]))
    await forvantaOrord(C, hund)
    const g = await som(C, (tx) => tx.query<{ ok: boolean }>('select public.satt_viktgrans($1, 9) as ok', [hund]))
    expect(g.rows[0].ok).toBe(false)
  })
})

describe('förhandsvyn av en inbjudan', () => {
  let tur: string
  const vy = (vem: 'anon' | string, kod: string) =>
    (vem === 'anon' ? somAnon : (f: Parameters<typeof somAnon>[0]) => som(vem, f))((tx) =>
      tx.query<{ v: Record<string, unknown> | null }>('select public.inbjudan_forhandsvy($1) as v', [kod]),
    ).then((r) => r.rows[0].v)

  beforeAll(async () => {
    tur = await skapaTur(A, 'Förhandsvystur')
    await som(A, (tx) => tx.query(`update public.turer set avresa = '2027-08-07', hemkomst = '2027-08-13', dagar = 7 where id = $1`, [tur]))
    // En person utan konto, som aldrig får synas i förhandsvyn.
    await som(A, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Hemlig Person', 'person')`, [tur]))
  })

  it('går att anropa utan inloggning och för inloggade', async () => {
    expect(await kanAnropa('anon', 'public.inbjudan_forhandsvy(text)')).toBe(true)
    expect(await kanAnropa('authenticated', 'public.inbjudan_forhandsvy(text)')).toBe(true)
  })

  it('visar bara namn, datum, vem som bjuder in och rollen', async () => {
    const v = await vy('anon', await kodFor(tur))
    const agare = await db.query<{ namn: string }>(`select namn from public.deltagare where tur_id = $1 and roll = 'owner'`, [tur])
    expect(v).toEqual({ namn: 'Förhandsvystur', avresa: '2027-08-07', hemkomst: '2027-08-13', dagar: 7, bjuder_in: agare.rows[0].namn, roll: 'editor' })
    expect(JSON.stringify(v)).not.toContain('Hemlig')
    expect(JSON.stringify(v)).not.toContain(tur)
  })

  it('svarar null för en kod som inte finns, har fel format eller har bytts ut', async () => {
    const gammal = await kodFor(tur)
    expect(await vy('anon', 'A'.repeat(24))).toBeNull()
    expect(await vy('anon', `${gammal}x`)).toBeNull()
    expect(await vy('anon', "' or 1=1 --")).toBeNull()
    expect(await vy('anon', '')).toBeNull()
    await som(A, (tx) => tx.query('select public.ny_inbjudningskod($1)', [tur]))
    expect(await vy('anon', gammal)).toBeNull()
    expect(await vy(B, await kodFor(tur))).toMatchObject({ namn: 'Förhandsvystur' })
  })

  it('jämför med parametern och inte med kolumnen, så att en kod bara ger sin egen tur', async () => {
    const annan = await skapaTur(B, 'En annan tur')
    expect(await vy('anon', await kodFor(annan))).toMatchObject({ namn: 'En annan tur' })
    expect(await vy('anon', await kodFor(tur))).toMatchObject({ namn: 'Förhandsvystur' })
  })

  it('tar bort mellanslag runt koden, som ga_med', async () => {
    expect(await vy('anon', `  ${await kodFor(tur)} `)).toMatchObject({ namn: 'Förhandsvystur' })
  })

  it('visar ägaren med konto som den som bjuder in, aldrig en ägare utan konto', async () => {
    const t = await skapaTur(D, 'Tur med ägare utan konto')
    // Ägaren lägger till en person utan konto först i listan och gör den till ägare.
    await som(D, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ, sortering) values ($1, 'Ägare Utan Konto', 'person', -1)`, [t]))
    await som(D, (tx) => tx.query(`update public.deltagare set roll = 'owner' where tur_id = $1 and user_id is null`, [t]))
    const roller = await db.query<{ n: number }>(`select count(*)::int as n from public.deltagare where tur_id = $1 and roll = 'owner'`, [t])
    expect(roller.rows[0].n).toBe(2)
    // Äldre än den riktiga ägaren, så att bara villkoret på konto kan välja rätt.
    await db.query(`update public.deltagare set skapad = now() - interval '1 day' where tur_id = $1 and user_id is null`, [t])
    const agare = await db.query<{ namn: string }>(`select namn from public.deltagare where tur_id = $1 and user_id = '${D}'`, [t])
    expect(await vy('anon', await kodFor(t))).toMatchObject({ bjuder_in: agare.rows[0].namn })
  })

  it('svarar null när turen har tagits bort', async () => {
    const t = await skapaTur(D, 'Tur som tas bort')
    const kod = await kodFor(t)
    await som(D, (tx) => tx.query('delete from public.turer where id = $1', [t]))
    expect(await vy('anon', kod)).toBeNull()
  })

  it('skriver ingenting och ger inte anon tillgång till något annat', async () => {
    const fore = await db.query<{ n: number }>('select count(*)::int as n from public.inbjudningsforsok')
    for (let i = 0; i < 12; i++) await vy('anon', `gissning-${i}-${'x'.repeat(12)}`)
    const efter = await db.query<{ n: number }>('select count(*)::int as n from public.inbjudningsforsok')
    expect(efter.rows[0].n).toBe(fore.rows[0].n)
    await forvantaFel(somAnon((tx) => tx.query('select public.inbjudan($1)', [`${'A'.repeat(24)}`])))
    await forvantaFel(somAnon((tx) => tx.query('select public.ga_med($1)', [`${'A'.repeat(24)}`])))
    await forvantaFel(somAnon((tx) => tx.query('select kod from public.inbjudningar')))
  })
})

describe('inbjudningar', () => {
  let tur: string
  let cillasDeltagare: string

  beforeAll(async () => {
    tur = await skapaTur(A, 'Inbjudningstur')
    const kod = await kodFor(tur)
    await som(C, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string }>(`select id from public.deltagare where tur_id = $1 and user_id = '${C}'`, [tur])
    cillasDeltagare = d.rows[0].id
  })

  const seKod = (vem: string) =>
    som(vem, (tx) => tx.query<{ kod: string }>('select kod from public.inbjudningar where tur_id = $1', [tur])).then((r) => r.rows)

  it('har en lång url-säker slumpkod, olika för varje tur', async () => {
    const r = await db.query<{ kod: string }>('select kod from public.inbjudningar')
    expect(r.rows.length).toBeGreaterThan(1)
    for (const { kod } of r.rows) expect(kod).toMatch(/^[A-Za-z0-9_-]{24}$/)
    expect(new Set(r.rows.map((x) => x.kod)).size).toBe(r.rows.length)
  })

  it('gamla kolumnen med den korta koden finns inte kvar', async () => {
    const r = await db.query(`select 1 from information_schema.columns where table_name = 'turer' and column_name = 'inbjudningskod'`)
    expect(r.rows).toHaveLength(0)
  })

  it('syns för ägare och redigerare, men inte för läsare eller någon utanför', async () => {
    expect(await seKod(A)).toHaveLength(1)
    expect(await seKod(C)).toHaveLength(1)
    expect(await seKod(B)).toHaveLength(0)
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [cillasDeltagare]))
    expect(await seKod(C)).toHaveLength(0)
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [cillasDeltagare]))
  })

  it('går inte att ändra, lägga till eller ta bort direkt, inte ens för ägaren', async () => {
    const fore = await kodFor(tur)
    await forvantaFel(som(A, (tx) => tx.query(`update public.inbjudningar set kod = 'ENKEL' where tur_id = $1`, [tur])))
    await forvantaFel(som(A, (tx) => tx.query('delete from public.inbjudningar where tur_id = $1', [tur])))
    await forvantaFel(som(B, (tx) => tx.query(`insert into public.inbjudningar (tur_id, kod) values ($1, 'BERTIL')`, [tur])))
    expect(await kodFor(tur)).toBe(fore)
  })

  it('ägaren kan skapa en ny länk, och då slutar den gamla fungera', async () => {
    const gammal = await kodFor(tur)
    const r = await som(A, (tx) => tx.query<{ ny: string }>('select public.ny_inbjudningskod($1) as ny', [tur]))
    const ny = r.rows[0].ny
    expect(ny).not.toBe(gammal)
    expect(ny).toMatch(/^[A-Za-z0-9_-]{24}$/)
    expect(await kodFor(tur)).toBe(ny)
    const medGammal = await som(B, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1) as t', [gammal]))
    expect(medGammal.rows[0].t).toBeNull()
    const medNy = await som(B, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1) as t', [ny]))
    expect(medNy.rows[0].t).toBe(tur)
  })

  describe('när någon tas bort ur turen', () => {
    const gaMed = async (vem: string, kod: string) => (await som(vem, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1) as t', [kod]))).rows[0].t
    const taBort = (vem: string, turId: string, konto: string) => som(vem, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [turId, konto]))
    const arMed = async (turId: string, konto: string) => (await db.query('select 1 from public.deltagare where tur_id = $1 and user_id = $2', [turId, konto])).rows.length === 1

    it('byts länken, så att den som ägaren tog bort inte kan gå med igen med den gamla', async () => {
      const t = await skapaTur(A, 'Länken byts')
      const annan = await skapaTur(A, 'En annan tur')
      const annanKod = await kodFor(annan)
      const gammal = await kodFor(t)
      expect(await gaMed(D, gammal)).toBe(t)
      await taBort(A, t, D)
      expect(await arMed(t, D)).toBe(false)
      const ny = await kodFor(t)
      expect(ny).not.toBe(gammal)
      expect(ny).toMatch(/^[A-Za-z0-9_-]{24}$/)
      expect(await gaMed(D, gammal)).toBeNull()
      expect(await arMed(t, D)).toBe(false)
      // Försöket räknas annars med i testet av spärren nedan.
      await db.query('delete from public.inbjudningsforsok where user_id = $1', [D])
      // Den nya länken gäller för dem som ska med, och andra turers länkar är orörda.
      expect(await gaMed(C, ny)).toBe(t)
      expect(await kodFor(annan)).toBe(annanKod)
    })

    it('är länken kvar när någon lämnar själv, och när en hund eller någon utan konto tas bort', async () => {
      const t = await skapaTur(A, 'Länken är kvar')
      const kod = await kodFor(t)
      await gaMed(D, kod)
      await taBort(D, t, D)
      expect(await arMed(t, D)).toBe(false)
      expect(await kodFor(t)).toBe(kod)
      await som(A, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ, sortering) values ($1, 'Fido', 'hund', 1), ($1, 'Morfar', 'person', 2)`, [t]))
      await som(A, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id is null', [t]))
      expect((await db.query('select 1 from public.deltagare where tur_id = $1', [t])).rows).toHaveLength(1)
      expect(await kodFor(t)).toBe(kod)
    })

    it('kan en redigerare varken ta bort någon med konto eller byta länken', async () => {
      const t = await skapaTur(A, 'Redigeraren byter inte')
      const kod = await kodFor(t)
      await gaMed(C, kod)
      await gaMed(D, kod)
      await taBort(C, t, D)
      expect(await arMed(t, D)).toBe(true)
      expect(await kodFor(t)).toBe(kod)
    })

    it('är länken kvar när ett konto raderas, och hela turen går att radera med andra i den', async () => {
      const LEO = '00000000-0000-0000-0000-0000000001e0'
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'leo@exempel.se', '{"namn":"Leo"}')`, [LEO])
      const t = await skapaTur(A, 'Leo raderar kontot')
      const kod = await kodFor(t)
      await gaMed(LEO, kod)
      await gaMed(D, kod)
      await db.query('delete from auth.users where id = $1', [LEO])
      expect(await kodFor(t)).toBe(kod)
      await som(A, (tx) => tx.query('delete from public.turer where id = $1', [t]))
      expect((await db.query('select 1 from public.inbjudningar where tur_id = $1', [t])).rows).toHaveLength(0)
    })
  })

  it('redigerare, läsare och andra kan inte skapa en ny länk', async () => {
    const fore = await kodFor(tur)
    await forvantaFel(som(C, (tx) => tx.query('select public.ny_inbjudningskod($1)', [tur])))
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [cillasDeltagare]))
    await forvantaFel(som(C, (tx) => tx.query('select public.ny_inbjudningskod($1)', [tur])))
    await forvantaFel(som(D, (tx) => tx.query('select public.ny_inbjudningskod($1)', [tur])))
    expect(await kodFor(tur)).toBe(fore)
  })

  it('stoppar ett konto efter 10 felaktiga koder i timmen, även om nästa kod är rätt', async () => {
    for (let i = 0; i < 10; i++) {
      const r = await som(D, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1) as t', [`gissning-${i}`]))
      expect(r.rows[0].t).toBeNull()
    }
    const kod = await kodFor(tur)
    await forvantaFel(som(D, (tx) => tx.query('select public.ga_med($1)', [kod])))
    const syns = await som(D, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(syns.rows).toHaveLength(0)
    // Andra konton påverkas inte.
    const annan = await skapaTur(B, 'Bertils andra tur')
    const annanKod = await kodFor(annan)
    const r = await som(C, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1) as t', [annanKod]))
    expect(r.rows[0].t).toBe(annan)
  })

  it('försöken går inte att läsa', async () => {
    await forvantaFel(som(D, (tx) => tx.query('select * from public.inbjudningsforsok')))
  })
})

describe('skaparen av en tur', () => {
  it('kan skapa en tur med eget id utan att läsa tillbaka raden, och ser den sedan som ägare', async () => {
    const id = crypto.randomUUID()
    await som(A, (tx) => tx.query(`insert into public.turer (id, namn) values ($1, 'Ny tur')`, [id]))
    const r = await som(A, (tx) => tx.query<{ namn: string }>('select namn from public.turer where id = $1', [id]))
    expect(r.rows).toEqual([{ namn: 'Ny tur' }])
    const d = await db.query<{ roll: string; user_id: string }>('select roll, user_id from public.deltagare where tur_id = $1', [id])
    expect(d.rows).toEqual([{ roll: 'owner', user_id: A }])
  })

  it('kan inte skapa en tur i någon annans namn', async () => {
    await forvantaFel(
      som(B, (tx) => tx.query(`insert into public.turer (id, namn, skapad_av) values ($1, 'Falsk', '${A}')`, [crypto.randomUUID()])),
    )
  })

  it('ser inte turen längre efter att ha lämnat den', async () => {
    const tur = await skapaTur(A, 'Lämnas över')
    const kod = await kodFor(tur)
    await som(C, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'owner' where tur_id = $1 and user_id = '${C}'`, [tur]))
    await som(A, (tx) => tx.query(`delete from public.deltagare where tur_id = $1 and user_id = '${A}'`, [tur]))

    const ser = await som(A, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(ser.rows).toHaveLength(0)
    const andrad = await som(A, (tx) => tx.query(`update public.turer set namn = 'Ändrad' where id = $1`, [tur]))
    expect(andrad.affectedRows).toBe(0)
    // Den nya ägaren ser turen som förut.
    const cilla = await som(C, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(cilla.rows).toHaveLength(1)
  })

  it('ser inte turen längre efter att ha tagits bort av en annan ägare', async () => {
    const tur = await skapaTur(A, 'Tas bort')
    const kod = await kodFor(tur)
    await som(C, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'owner' where tur_id = $1 and user_id = '${C}'`, [tur]))
    await som(C, (tx) => tx.query(`delete from public.deltagare where tur_id = $1 and user_id = '${A}'`, [tur]))

    const ser = await som(A, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(ser.rows).toHaveLength(0)
    expect(await turnamn(tur)).toBe('Tas bort')
  })
})

describe('vandringsdagar', () => {
  it('är tomt på en ny tur tills någon anger det', async () => {
    const tur = await skapaTur(A, 'Utan dagar')
    const r = await db.query<{ dagar: number | null; reservdagar: number }>('select dagar, reservdagar from public.turer where id = $1', [tur])
    expect(r.rows[0]).toEqual({ dagar: null, reservdagar: 1 })
  })

  it('går att ange, tömma igen och måste vara 1 till 30', async () => {
    const tur = await skapaTur(A, 'Med dagar')
    await som(A, (tx) => tx.query('update public.turer set dagar = 5 where id = $1', [tur]))
    let r = await db.query<{ dagar: number | null }>('select dagar from public.turer where id = $1', [tur])
    expect(r.rows[0].dagar).toBe(5)
    await som(A, (tx) => tx.query('update public.turer set dagar = null where id = $1', [tur]))
    r = await db.query<{ dagar: number | null }>('select dagar from public.turer where id = $1', [tur])
    expect(r.rows[0].dagar).toBeNull()
    await forvantaFel(som(A, (tx) => tx.query('update public.turer set dagar = 0 where id = $1', [tur])))
    await forvantaFel(som(A, (tx) => tx.query('update public.turer set dagar = 31 where id = $1', [tur])))
  })

  it('får inte vara fler än resans dagar när avresa och hemkomst finns', async () => {
    const tur = await skapaTur(A, 'Kort resa')
    // 12–16 augusti är fem dagar.
    await som(A, (tx) => tx.query(`update public.turer set avresa = '2027-08-12', hemkomst = '2027-08-16', dagar = 5 where id = $1`, [tur]))
    await som(A, (tx) => tx.query('update public.turer set dagar = 3 where id = $1', [tur]))
    await forvantaFel(som(A, (tx) => tx.query('update public.turer set dagar = 6 where id = $1', [tur])))
    await forvantaFel(som(A, (tx) => tx.query(`update public.turer set hemkomst = '2027-08-13' where id = $1`, [tur])))
    // Hemkomsten får inte vara före avresan, inte heller utan dagar.
    await forvantaFel(som(A, (tx) => tx.query(`update public.turer set hemkomst = '2027-08-11', dagar = null where id = $1`, [tur])))
    await som(A, (tx) => tx.query(`update public.turer set hemkomst = '2027-08-12', dagar = 1 where id = $1`, [tur]))
    // Med bara ett datum finns ingen resa att jämföra med.
    await som(A, (tx) => tx.query(`update public.turer set hemkomst = null, dagar = 10 where id = $1`, [tur]))
    const r = await db.query<{ dagar: number }>('select dagar from public.turer where id = $1', [tur])
    expect(r.rows[0].dagar).toBe(10)
  })
})

describe('ta över en person utan konto', () => {
  let tur: string
  let kod: string
  let pichi: string
  let hund: string
  let packrad: string

  interface Inbjudan {
    tur_id: string
    namn: string
    redan_med: boolean
    personer: { id: string; namn: string }[]
  }
  const inbjudan = (vem: string, k: string) =>
    som(vem, (tx) => tx.query<{ i: Inbjudan | null }>('select public.inbjudan($1) as i', [k])).then((r) => r.rows[0].i)
  const deltagare = () =>
    db.query<{ id: string; namn: string; user_id: string | null; roll: string }>(
      'select id, namn, user_id, roll from public.deltagare where tur_id = $1 order by sortering, namn',
      [tur],
    )

  beforeAll(async () => {
    tur = await skapaTur(A, 'Tur med platshållare')
    kod = await kodFor(tur)
    const d = await som(A, (tx) =>
      tx.query<{ id: string; typ: string }>(
        `insert into public.deltagare (tur_id, namn, typ, sortering) values ($1, 'Pichi', 'person', 1), ($1, 'Bamse', 'hund', 2) returning id, typ`,
        [tur],
      ),
    )
    pichi = d.rows.find((x) => x.typ === 'person')!.id
    hund = d.rows.find((x) => x.typ === 'hund')!.id
    // Något som redan är kopplat till Pichi: hon bär tältet, har packat det och har en egen maxvikt.
    const p = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, bars_av) values ($1, 'Tält', $2) returning id`, [tur, pichi]),
    )
    packrad = p.rows[0].id
    await som(A, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad) values ($1, $2, $3, true)', [packrad, pichi, tur]))
    await som(A, (tx) => tx.query('update public.deltagare set max_barvikt_kg = 14.5 where id = $1', [pichi]))
  })

  it('visar turens namn och personerna utan konto för den som har länken, inte hundar eller de med konto', async () => {
    const i = await inbjudan(E, kod)
    expect(i).toEqual({ tur_id: tur, namn: 'Tur med platshållare', redan_med: false, personer: [{ id: pichi, namn: 'Pichi' }] })
  })

  it('visar ingenting utan rätt kod eller utan inloggning', async () => {
    expect(await inbjudan(E, 'fel-kod')).toBeNull()
    await forvantaFel(somAnon((tx) => tx.query('select public.inbjudan($1)', [kod])))
  })

  it('säger om man redan är med', async () => {
    expect((await inbjudan(A, kod))?.redan_med).toBe(true)
  })

  it('går inte att ta över en hund, någon med konto eller en deltagare i en annan tur', async () => {
    const annan = await skapaTur(B, 'Annan tur')
    const annanPerson = await som(B, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Okänd', 'person') returning id`, [annan]),
    )
    const annas = (await deltagare()).rows.find((d) => d.user_id === A)!.id
    for (const mal of [hund, annas, annanPerson.rows[0].id]) {
      await forvantaFel(som(E, (tx) => tx.query('select public.ga_med($1, $2)', [kod, mal])))
    }
    expect((await deltagare()).rows.some((d) => d.user_id === E)).toBe(false)
  })

  it('går inte att ta över någon med fel kod', async () => {
    const r = await som(E, (tx) => tx.query<{ t: string | null }>('select public.ga_med($1, $2) as t', ['fel-kod-igen', pichi]))
    expect(r.rows[0].t).toBeNull()
    expect((await deltagare()).rows.find((d) => d.id === pichi)!.user_id).toBeNull()
  })

  it('den som redan är med kan inte ta över en person, varken via ga_med eller direkt', async () => {
    await som(A, (tx) => tx.query('select public.ga_med($1, $2)', [kod, pichi]))
    expect((await deltagare()).rows.find((d) => d.id === pichi)!.user_id).toBeNull()
    await forvantaFel(som(A, (tx) => tx.query(`update public.deltagare set user_id = '${A}' where id = $1`, [pichi])))
  })

  it('ingen kan koppla en person utan konto till någon annan än sig själv', async () => {
    await forvantaFel(som(A, (tx) => tx.query(`update public.deltagare set user_id = '${F}' where id = $1`, [pichi])))
    // Den som inte är med i turen når inte raden alls.
    const utanfor = await som(F, (tx) => tx.query(`update public.deltagare set user_id = '${F}' where id = $1`, [pichi]))
    expect(utanfor.affectedRows).toBe(0)
    expect((await deltagare()).rows.find((d) => d.id === pichi)!.user_id).toBeNull()
  })

  it('den som går med tar över personen: ingen dubblett, profilnamnet visas och det som var kopplat följer med', async () => {
    const fore = (await deltagare()).rows.length
    const r = await som(E, (tx) => tx.query<{ t: string }>('select public.ga_med($1, $2) as t', [kod, pichi]))
    expect(r.rows[0].t).toBe(tur)

    const efter = (await deltagare()).rows
    expect(efter).toHaveLength(fore)
    expect(efter.find((d) => d.id === pichi)).toEqual({ id: pichi, namn: 'erik', user_id: E, roll: 'editor' })

    const rad = await db.query<{ bars_av: string }>('select bars_av from public.packrader where id = $1', [packrad])
    expect(rad.rows[0].bars_av).toBe(pichi)
    const status = await db.query<{ packad: boolean }>('select packad from public.packstatus where packrad_id = $1 and deltagare_id = $2', [packrad, pichi])
    expect(status.rows[0].packad).toBe(true)
    const vikt = await db.query<{ max_barvikt_kg: string }>('select max_barvikt_kg from public.deltagare where id = $1', [pichi])
    expect(Number(vikt.rows[0].max_barvikt_kg)).toBe(14.5)

    // Erik är nu med: han ser turen och finns inte längre bland personerna utan konto.
    const ser = await som(E, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(ser.rows).toHaveLength(1)
    expect(await inbjudan(E, kod)).toMatchObject({ redan_med: true, personer: [] })
  })

  it('en tagen person går inte att ta över igen', async () => {
    await forvantaFel(som(F, (tx) => tx.query('select public.ga_med($1, $2)', [kod, pichi])))
  })

  it('"Ingen av dem" ger en ny deltagare som förut', async () => {
    const fore = (await deltagare()).rows.length
    const r = await som(F, (tx) => tx.query<{ t: string }>('select public.ga_med($1) as t', [kod]))
    expect(r.rows[0].t).toBe(tur)
    const efter = (await deltagare()).rows
    expect(efter).toHaveLength(fore + 1)
    expect(efter.find((d) => d.user_id === F)).toMatchObject({ namn: 'frida', roll: 'editor' })
  })

  it('en person utan konto som är ägare visas inte och går inte att ta över', async () => {
    const t = await skapaTur(A, 'Tur med ägare utan konto')
    const k = await kodFor(t)
    const r = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Platsägare', 'person') returning id`, [t]),
    )
    const platsagare = r.rows[0].id
    await som(A, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [platsagare]))

    expect((await inbjudan(G, k))?.personer).toEqual([])
    await forvantaFel(som(G, (tx) => tx.query('select public.ga_med($1, $2)', [k, platsagare])))
    const rad = await db.query<{ user_id: string | null; roll: string }>('select user_id, roll from public.deltagare where id = $1', [platsagare])
    expect(rad.rows[0]).toEqual({ user_id: null, roll: 'owner' })
    const gsRad = await db.query('select 1 from public.deltagare where tur_id = $1 and user_id = $2', [t, G])
    expect(gsRad.rows).toHaveLength(0)
  })

  it('felaktiga koder i inbjudan räknas mot samma gräns som i ga_med', async () => {
    const annan = await skapaTur(A, 'Gränsen')
    const riktig = await kodFor(annan)
    for (let i = 0; i < 10; i++) expect(await inbjudan(F, `gissning-${i}`)).toBeNull()
    await forvantaFel(som(F, (tx) => tx.query('select public.inbjudan($1)', [riktig])))
    await forvantaFel(som(F, (tx) => tx.query('select public.ga_med($1)', [riktig])))
  })
})

describe('produktkatalogen', () => {
  let produkt: string

  beforeAll(async () => {
    // Katalogen fylls via migreringar, som körs som databasens ägare.
    const r = await db.query<{ id: string }>(
      `insert into public.produkter (marke, modell, kategori, underkategori, packvikt_g, kalla, granskad, egenskaper)
       values ('Testmärke', 'Testtält 2', 'talt', 'talt', 2400, 'https://exempel.se/testtalt-2', '2026-11-19', '{"personer": 2}')
       returning id`,
    )
    produkt = r.rows[0].id
  })

  it('inloggade kan läsa katalogen', async () => {
    const r = await som(A, (tx) => tx.query<{ modell: string }>('select modell from public.produkter where id = $1', [produkt]))
    expect(r.rows).toEqual([{ modell: 'Testtält 2' }])
  })

  it('ingen användare kan lägga till, ändra eller ta bort produkter', async () => {
    await forvantaFel(
      som(A, (tx) =>
        tx.query(
          `insert into public.produkter (marke, modell, kategori, underkategori, packvikt_g, kalla, granskad)
           values ('Eget', 'Påhitt', 'talt', 'talt', 1, 'https://exempel.se', '2026-11-19')`,
        ),
      ),
    )
    await forvantaFel(som(A, (tx) => tx.query('update public.produkter set packvikt_g = 1 where id = $1', [produkt])))
    await forvantaFel(som(A, (tx) => tx.query('delete from public.produkter where id = $1', [produkt])))
    const r = await db.query<{ packvikt_g: number }>('select packvikt_g from public.produkter where id = $1', [produkt])
    expect(r.rows).toEqual([{ packvikt_g: 2400 }])
  })

  it('går inte att läsa eller skriva utan inloggning', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.produkter')))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.produkter')))
  })

  it('samma märke, modell och version går inte att lägga in två gånger', async () => {
    await forvantaFel(
      db.query(
        `insert into public.produkter (marke, modell, kategori, underkategori, packvikt_g, kalla, granskad)
         values ('TESTMÄRKE', 'testtält 2', 'talt', 'talt', 2500, 'https://exempel.se/igen', '2026-11-19')`,
      ),
    )
  })

  it('får sakna vikt, men då varken vara granskad, kontrollerad eller ha en minvikt', async () => {
    const lagg = (kolumner: string, varden: string) =>
      db.query(
        `insert into public.produkter (marke, modell, kategori, underkategori, kalla, ${kolumner})
         values ('M', '${crypto.randomUUID()}', 'talt', 'talt', 'https://exempel.se', ${varden}) returning packvikt_g`,
      )
    expect((await lagg('egenskaper', `'{}'`)).rows).toEqual([{ packvikt_g: null }])
    await forvantaFel(lagg('granskad', `'2026-12-21'`))
    await forvantaFel(lagg('minvikt_g', `500`))
    // En granskad produkt kan inte bli av med sin vikt.
    await forvantaFel(db.query('update public.produkter set packvikt_g = null where id = $1', [produkt]))
  })

  it('kräver en vikt över noll när den finns, en källa och egenskaper som ett objekt', async () => {
    const lagg = (kolumner: string, varden: string) =>
      db.query(
        `insert into public.produkter (marke, modell, granskad, kategori, underkategori, ${kolumner})
         values ('M', '${crypto.randomUUID()}', '2026-11-19', 'talt', 'talt', ${varden})`,
      )
    await lagg('packvikt_g, kalla', `100, 'https://exempel.se'`)
    await forvantaFel(lagg('packvikt_g, kalla', `0, 'https://exempel.se'`))
    await forvantaFel(lagg('packvikt_g, kalla', `100, 'exempel.se'`))
    await forvantaFel(lagg('packvikt_g', `100`))
    await forvantaFel(lagg('packvikt_g, kalla, egenskaper', `100, 'https://exempel.se', '[1]'`))
  })

  it('kräver både kategori och underkategori, och att de hör ihop', async () => {
    const lagg = (kategori: string | null, underkategori: string | null) =>
      db.query(
        `insert into public.produkter (marke, modell, granskad, packvikt_g, kalla, kategori, underkategori)
         values ('M', $1, '2026-11-19', 100, 'https://exempel.se', $2, $3)`,
        [crypto.randomUUID(), kategori, underkategori],
      )
    await lagg('sova', 'sovsack')
    await forvantaFel(lagg('talt', 'sovsack'))
    await forvantaFel(lagg('talt', null))
    await forvantaFel(lagg(null, 'talt'))
    await forvantaFel(lagg('Tält', 'talt'))
    await forvantaFel(lagg('talt', 'finns-inte'))
  })
})

describe('startutbudet i katalogen', () => {
  const seedfil = () => {
    const mapp = path.join(import.meta.dirname, 'migrations')
    const senaste = fs.readdirSync(mapp).filter((f) => /_katalog_.*\.sql$/.test(f)).sort().at(-1)!
    return fs.readFileSync(path.join(mapp, senaste), 'utf8')
  }
  // Så många produkter som CSV-filerna i supabase/katalog ger.
  const katalograder = (() => {
    const mapp = path.join(import.meta.dirname, 'katalog')
    return fs.readdirSync(mapp).filter((f) => f.endsWith('.csv')).flatMap((f) => godkanda(importera(fs.readFileSync(path.join(mapp, f), 'utf8'))))
  })()
  const iKatalogen = katalograder.length
  // De rader en grundare har godkänt efter stickprov.
  const kontrolleradeIKatalogen = katalograder.filter((r) => r.kontrollerad).length
  const antal = async () => (await db.query<{ n: number }>(`select count(*)::int as n from public.produkter where marke <> 'Testmärke' and marke <> 'M'`)).rows[0].n

  it('ligger i katalogen efter migreringarna, och inloggade hittar produkterna', async () => {
    expect(iKatalogen).toBeGreaterThanOrEqual(20)
    expect(await antal()).toBe(iKatalogen)
    const r = await som(A, (tx) =>
      tx.query<{ modell: string; packvikt_g: number; underkategori: string; kontrollerad: string | null; personer: number }>(
        `select modell, packvikt_g, underkategori, kontrollerad, (egenskaper ->> 'personer')::int as personer
         from public.produkter where marke ilike '%hilleberg%' and modell ilike '%akto%'`,
      ),
    )
    expect(r.rows).toEqual([{ modell: 'Akto', packvikt_g: 1700, underkategori: 'talt', kontrollerad: null, personer: 1 }])
  })

  it('inloggade kan läsa även produkter som inte är granskade, men ingen kan skriva eller markera dem som granskade', async () => {
    const ogranskade = await som(A, (tx) => tx.query<{ id: string }>('select id from public.produkter where kontrollerad is null'))
    expect(ogranskade.rows.length).toBeGreaterThanOrEqual(iKatalogen - kontrolleradeIKatalogen)
    const id = ogranskade.rows[0].id
    await forvantaFel(som(A, (tx) => tx.query(`update public.produkter set kontrollerad = '2026-11-20' where id = $1`, [id])))
    await forvantaFel(som(A, (tx) => tx.query('update public.produkter set packvikt_g = 1 where id = $1', [id])))
    await forvantaFel(som(A, (tx) => tx.query('delete from public.produkter where id = $1', [id])))
    await forvantaFel(somAnon((tx) => tx.query('select id from public.produkter where kontrollerad is null')))
    const kvar = await db.query<{ n: number }>('select count(*)::int as n from public.produkter where kontrollerad is not null and marke <> $1 and marke <> $2', ['Testmärke', 'M'])
    // Bara det grundarna har godkänt är kontrollerat, inget annat.
    expect(kvar.rows[0].n).toBe(kontrolleradeIKatalogen)
  })

  it('en produkt får sakna kontrollerad, och den går att sätta senare när den är granskad', async () => {
    const r = await db.query<{ n: number }>('select count(*)::int as n from public.produkter where kontrollerad is null')
    expect(r.rows[0].n).toBeGreaterThan(0)
    await db.query(`update public.produkter set granskad = '2026-11-19', kontrollerad = '2026-11-20' where modell = 'Soulo'`)
    await db.query(`update public.produkter set granskad = null, kontrollerad = null where modell = 'Soulo'`)
  })

  it('ingen användare kan ändra granskad, kontrollerad eller kalla_typ, men alla inloggade kan läsa dem', async () => {
    const id = (await db.query<{ id: string }>(`select id from public.produkter where modell = 'Soulo'`)).rows[0].id
    for (const sats of [`granskad = '2026-11-20'`, `kontrollerad = '2026-11-20'`, `kalla_typ = 'butik'`, `granskad = '2026-11-20', kontrollerad = '2026-11-21'`]) {
      await forvantaFel(som(A, (tx) => tx.query(`update public.produkter set ${sats} where id = $1`, [id])))
    }
    await forvantaFel(somAnon((tx) => tx.query(`update public.produkter set granskad = '2026-11-20' where id = $1`, [id])))
    const r = await som(A, (tx) => tx.query<{ granskad: string | null; kontrollerad: string | null; kalla_typ: string }>('select granskad, kontrollerad, kalla_typ from public.produkter where id = $1', [id]))
    expect(r.rows).toEqual([{ granskad: null, kontrollerad: null, kalla_typ: 'tillverkare' }])
  })

  it('varken inloggade eller anon har skrivrättigheter på produkter, och anon kan inte läsa dem', async () => {
    // Prövar rättigheterna direkt, så att testet inte bara lutar sig mot att en check eller ett villkor råkar neka.
    const rattighet = async (roll: string, vad: string) =>
      (await db.query<{ r: boolean }>(`select has_table_privilege($1, 'public.produkter', $2) as r`, [roll, vad])).rows[0].r
    for (const vad of ['insert', 'update', 'delete', 'truncate']) {
      expect(await rattighet('authenticated', vad)).toBe(false)
      expect(await rattighet('anon', vad)).toBe(false)
    }
    expect(await rattighet('authenticated', 'select')).toBe(true)
    expect(await rattighet('anon', 'select')).toBe(false)
  })

  it('kalla_typ är tillverkare som standard, och bara tillverkare och butik går an', async () => {
    const lagg = (kalla_typ: string | null) =>
      db.query(
        `insert into public.produkter (marke, modell, kategori, underkategori, packvikt_g, kalla${kalla_typ === null ? '' : ', kalla_typ'})
         values ('M', $1, 'talt', 'talt', 100, 'https://exempel.se'${kalla_typ === null ? '' : ', $2'}) returning kalla_typ`,
        kalla_typ === null ? [crypto.randomUUID()] : [crypto.randomUUID(), kalla_typ],
      )
    expect((await lagg(null)).rows).toEqual([{ kalla_typ: 'tillverkare' }])
    expect((await lagg('butik')).rows).toEqual([{ kalla_typ: 'butik' }])
    await forvantaFel(lagg('internet'))
    await forvantaFel(lagg(''))
  })

  it('kontrollerad kräver granskad, och en butiksrad kan varken vara granskad eller kontrollerad', async () => {
    const satt = (sats: string) => db.query(`update public.produkter set ${sats} where modell = 'Soulo'`)
    await forvantaFel(satt(`kontrollerad = '2026-11-20'`))
    await satt(`granskad = '2026-11-19'`)
    await satt(`kontrollerad = '2026-11-20'`)
    // En granskad rad kan inte bli butiksrad, och granskningen kan inte tas bort så länge raden är kontrollerad.
    await forvantaFel(satt(`kalla_typ = 'butik'`))
    await forvantaFel(satt('granskad = null'))
    await satt('granskad = null, kontrollerad = null')
    await satt(`kalla_typ = 'butik'`)
    await forvantaFel(satt(`granskad = '2026-11-19'`))
    await forvantaFel(satt(`granskad = '2026-11-19', kontrollerad = '2026-11-20'`))
    await forvantaFel(satt(`kontrollerad = '2026-11-20'`))
    await satt(`kalla_typ = 'tillverkare'`)
  })

  it('butiksraderna i CSV:erna är butik i databasen och har ingen nivå', async () => {
    const mapp = path.join(import.meta.dirname, 'katalog')
    const csvButik = fs
      .readdirSync(mapp)
      .filter((f) => f.endsWith('.csv'))
      .flatMap((f) => godkanda(importera(fs.readFileSync(path.join(mapp, f), 'utf8'))))
      .filter((p) => p.kalla_typ === 'butik').length
    expect(csvButik).toBeGreaterThan(0)
    const r = await db.query<{ n: number }>(`select count(*)::int as n from public.produkter where kalla_typ = 'butik' and granskad is null and kontrollerad is null and marke <> 'Testmärke' and marke <> 'M'`)
    expect(r.rows[0].n).toBe(csvButik)
  })

  it('går att köra igen utan dubbletter, och uppdaterar då produkterna som finns', async () => {
    await db.query(`update public.produkter set packvikt_g = 1 where modell = 'Akto'`)
    await db.exec(seedfil())
    expect(await antal()).toBe(iKatalogen)
    const r = await db.query<{ packvikt_g: number }>(`select packvikt_g from public.produkter where modell = 'Akto'`)
    expect(r.rows).toEqual([{ packvikt_g: 1700 }])
  })

  it('en sak som valts ur katalogen följer med märkningen, men bara för ägaren', async () => {
    const p = await db.query<{ id: string }>(`select id from public.produkter where modell = 'Enan'`)
    await som(C, (tx) =>
      tx.query(`insert into public.forradssaker (produkt_id, namn, kategori, underkategori, vikt_g) values ($1, 'Hilleberg Enan', 'talt', 'talt', 1200)`, [
        p.rows[0].id,
      ]),
    )
    const egen = await som(C, (tx) =>
      tx.query<{ namn: string; kontrollerad: string | null }>(
        'select s.namn, p.kontrollerad from public.forradssaker s join public.produkter p on p.id = s.produkt_id',
      ),
    )
    expect(egen.rows).toEqual([{ namn: 'Hilleberg Enan', kontrollerad: null }])
    const annan = await som(B, (tx) => tx.query('select s.id from public.forradssaker s join public.produkter p on p.id = s.produkt_id'))
    expect(annan.rows).toHaveLength(0)
    await som(C, (tx) => tx.query('delete from public.forradssaker'))
  })
})

describe('kategorierna i databasen', () => {
  it('är samma som i src/moduler/utrustning/logik/forrad.ts, med varje underkategori under rätt huvudkategori', async () => {
    const k = await db.query<{ nyckel: string }>('select nyckel from public.kategorier')
    expect(k.rows.map((r) => r.nyckel).sort()).toEqual(KATEGORIER.map((x) => x.nyckel).sort())
    const u = await db.query<{ par: string }>(`select kategori || '/' || nyckel as par from public.underkategorier`)
    expect(u.rows.map((r) => r.par).sort()).toEqual(KATEGORIER.flatMap((x) => x.under.map((y) => `${x.nyckel}/${y.nyckel}`)).sort())
  })

  it('en underkategori kan inte läggas under en andra huvudkategori', async () => {
    await forvantaFel(db.query(`insert into public.underkategorier (kategori, nyckel) values ('sova', 'tarp')`))
  })

  it('går inte att läsa eller ändra via API:t, varken inloggad eller utan inloggning', async () => {
    for (const tabell of ['kategorier', 'underkategorier']) {
      await forvantaFel(som(A, (tx) => tx.query(`select nyckel from public.${tabell}`)))
      await forvantaFel(som(A, (tx) => tx.query(`delete from public.${tabell}`)))
      await forvantaFel(somAnon((tx) => tx.query(`select nyckel from public.${tabell}`)))
    }
    await forvantaFel(som(A, (tx) => tx.query(`insert into public.kategorier (nyckel) values ('egen')`)))
  })
})

describe('Mitt förråd', () => {
  // En egen användare som kan tas bort utan att röra de andra testerna.
  const H = '00000000-0000-0000-0000-000000000011'
  let tur: string
  let annasSak: string

  const annasRad = () => db.query<{ namn: string; user_id: string }>('select namn, user_id from public.forradssaker where id = $1', [annasSak])

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${H}', 'hanna@exempel.se')`)
    // Anna och Bertil delar en tur. Det ska inte ge Bertil någon åtkomst till Annas förråd.
    tur = await skapaTur(A, 'Tur med förråd')
    const kod = await kodFor(tur)
    await som(B, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const r = await som(A, (tx) =>
      tx.query<{ id: string }>(`insert into public.forradssaker (namn, kategori, underkategori, vikt_g) values ('Annas tält', 'talt', 'talt', 2400) returning id`),
    )
    annasSak = r.rows[0].id
  })

  it('saken blir ens egen utan att user_id anges, och man ser den själv', async () => {
    expect((await annasRad()).rows).toEqual([{ namn: 'Annas tält', user_id: A }])
    const r = await som(A, (tx) => tx.query<{ id: string }>('select id from public.forradssaker'))
    expect(r.rows.map((x) => x.id)).toContain(annasSak)
  })

  it('ägaren kan ändra och ta bort sina saker', async () => {
    const r = await som(A, (tx) => tx.query<{ id: string }>(`insert into public.forradssaker (namn, kategori) values ('Tillfällig', 'ovrigt') returning id`))
    const id = r.rows[0].id
    const andrad = await som(A, (tx) => tx.query('update public.forradssaker set antal = 2, vikt_g = 150 where id = $1', [id]))
    expect(andrad.affectedRows).toBe(1)
    const borta = await som(A, (tx) => tx.query('delete from public.forradssaker where id = $1', [id]))
    expect(borta.affectedRows).toBe(1)
  })

  it('någon annan ser inte sakerna, inte ens i samma tur', async () => {
    const delar = await som(B, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(delar.rows).toHaveLength(1)
    for (const vem of [B, C]) {
      const r = await som(vem, (tx) => tx.query('select id from public.forradssaker'))
      expect(r.rows).toHaveLength(0)
    }
  })

  it('någon annan kan inte ändra eller ta bort sakerna', async () => {
    const andrad = await som(B, (tx) => tx.query(`update public.forradssaker set namn = 'Bertils nu' where id = $1`, [annasSak]))
    expect(andrad.affectedRows).toBe(0)
    const borta = await som(B, (tx) => tx.query('delete from public.forradssaker where id = $1', [annasSak]))
    expect(borta.affectedRows).toBe(0)
    expect((await annasRad()).rows).toEqual([{ namn: 'Annas tält', user_id: A }])
  })

  it('ägaren sätter sin storlek på en sak, som har en längdgräns, och ingen annan ser eller ändrar den', async () => {
    expect((await som(A, (tx) => tx.query(`update public.forradssaker set storlek = 'L' where id = $1`, [annasSak]))).affectedRows).toBe(1)
    expect((await som(B, (tx) => tx.query(`update public.forradssaker set storlek = 'S' where id = $1`, [annasSak]))).affectedRows).toBe(0)
    expect((await som(B, (tx) => tx.query('select storlek from public.forradssaker where id = $1', [annasSak]))).rows).toEqual([])
    await forvantaFel(som(A, (tx) => tx.query(`update public.forradssaker set storlek = '1234567890123' where id = $1`, [annasSak])))
    await forvantaFel(som(A, (tx) => tx.query(`update public.forradssaker set storlek = '  ' where id = $1`, [annasSak])))
    const r = await db.query<{ storlek: string }>('select storlek from public.forradssaker where id = $1', [annasSak])
    expect(r.rows[0].storlek).toBe('L')
  })

  it('ägaren sparar vikten hen har vägt, aldrig under noll, och ingen annan ser eller ändrar den', async () => {
    const vag = (vem: string, g: number | null) => som(vem, (tx) => tx.query('update public.forradssaker set vagd_g = $2 where id = $1', [annasSak, g]))
    expect((await vag(A, 2400)).affectedRows).toBe(1)
    expect((await vag(B, 1)).affectedRows).toBe(0)
    expect((await som(B, (tx) => tx.query('select vagd_g from public.forradssaker where id = $1', [annasSak]))).rows).toEqual([])
    await forvantaFel(somAnon((tx) => tx.query('select vagd_g from public.forradssaker')))
    await forvantaFel(vag(A, -1))
    const r = await db.query<{ vagd_g: number }>('select vagd_g from public.forradssaker where id = $1', [annasSak])
    expect(r.rows[0].vagd_g).toBe(2400)
    expect((await vag(A, null)).affectedRows).toBe(1)
  })

  it('ägaren sätter egenskaperna på en egen produkt, som måste vara ett objekt i rimlig storlek, och ingen annan ser eller ändrar dem', async () => {
    const satt = (vem: string, varde: string | null) =>
      som(vem, (tx) => tx.query('update public.forradssaker set egenskaper = $2::jsonb where id = $1', [annasSak, varde]))
    expect((await satt(A, '{"personer": 2, "fristaende": true}')).affectedRows).toBe(1)
    expect((await satt(B, '{"personer": 9}')).affectedRows).toBe(0)
    expect((await som(B, (tx) => tx.query('select egenskaper from public.forradssaker where id = $1', [annasSak]))).rows).toEqual([])
    for (const fel of ['[1, 2]', '"text"', '5', 'null', JSON.stringify({ material: 'a'.repeat(4000) })]) await forvantaFel(satt(A, fel))
    const r = await db.query<{ egenskaper: unknown }>('select egenskaper from public.forradssaker where id = $1', [annasSak])
    expect(r.rows[0].egenskaper).toEqual({ personer: 2, fristaende: true })
    expect((await satt(A, null)).affectedRows).toBe(1)
  })

  it('man kan inte lägga en sak i någon annans förråd eller ge bort sin egen', async () => {
    await forvantaFel(som(B, (tx) => tx.query(`insert into public.forradssaker (namn, kategori, user_id) values ('Smugglad', 'ovrigt', '${A}')`)))
    await forvantaFel(som(A, (tx) => tx.query(`update public.forradssaker set user_id = '${B}' where id = $1`, [annasSak])))
    expect((await annasRad()).rows[0].user_id).toBe(A)
  })

  it('går inte att nå utan inloggning', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.forradssaker')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.forradssaker (namn, kategori, user_id) values ('Anonym', 'ovrigt', '${A}')`)))
  })

  it('tar emot alla kategorier och underkategorier i src/moduler/utrustning/logik/forrad.ts, med eller utan underkategori', async () => {
    const par = KATEGORIER.flatMap((k) => k.under.map((u) => [k.nyckel, u.nyckel] as const))
    await som(H, async (tx) => {
      for (const k of KATEGORIER) await tx.query('insert into public.forradssaker (namn, kategori) values ($1, $2)', [k.etikett, k.nyckel])
      for (const [k, u] of par) await tx.query('insert into public.forradssaker (namn, kategori, underkategori) values ($1, $2, $3)', [u, k, u])
    })
    const r = await som(H, (tx) => tx.query('select id from public.forradssaker'))
    expect(r.rows).toHaveLength(KATEGORIER.length + par.length)
  })

  it('kräver en känd kategori, och en underkategori som hör till den', async () => {
    const lagg = (kolumner: string, varden: string) =>
      som(A, (tx) => tx.query(`insert into public.forradssaker (namn, ${kolumner}) values ('Fel', ${varden})`))
    await forvantaFel(som(A, (tx) => tx.query(`insert into public.forradssaker (namn) values ('Utan kategori')`)))
    await forvantaFel(lagg('kategori', `'Tält'`))
    await forvantaFel(lagg('kategori, underkategori', `'talt', 'sovsack'`))
    await forvantaFel(lagg('kategori, underkategori', `'talt', 'finns-inte'`))
    // Det går inte heller att flytta en sak till en kategori som underkategorin inte hör till.
    await forvantaFel(som(A, (tx) => tx.query(`update public.forradssaker set kategori = 'sova' where id = $1`, [annasSak])))
    const flyttad = await som(A, (tx) =>
      tx.query(`update public.forradssaker set kategori = 'sova', underkategori = 'sovsack' where id = $1`, [annasSak]),
    )
    expect(flyttad.affectedRows).toBe(1)
    await som(A, (tx) => tx.query(`update public.forradssaker set kategori = 'talt', underkategori = 'talt' where id = $1`, [annasSak]))
  })

  it('kräver ett namn, minst en i antal, en vikt som inte är negativ och en känd typ', async () => {
    const lagg = (kolumner: string, varden: string) =>
      som(A, (tx) => tx.query(`insert into public.forradssaker (kategori, ${kolumner}) values ('ovrigt', ${varden})`))
    await forvantaFel(lagg('namn', `'  '`))
    await forvantaFel(lagg('namn, antal', `'Noll', 0`))
    await forvantaFel(lagg('namn, vikt_g', `'Minus', -1`))
    await forvantaFel(lagg('namn, typ', `'Fel typ', 'slapas'`))
  })

  it('en sak från katalogen finns kvar när produkten tas bort', async () => {
    const p = await db.query<{ id: string }>(
      `insert into public.produkter (marke, modell, kategori, underkategori, packvikt_g, kalla, granskad)
       values ('Testmärke', 'Utgående sovsäck', 'sova', 'sovsack', 900, 'https://exempel.se/sovsack', '2026-11-19') returning id`,
    )
    const s = await som(A, (tx) =>
      tx.query<{ id: string }>(
        `insert into public.forradssaker (produkt_id, namn, kategori, vikt_g) values ($1, 'Testmärke Utgående sovsäck', 'sova', 900) returning id`,
        [p.rows[0].id],
      ),
    )
    await db.query('delete from public.produkter where id = $1', [p.rows[0].id])
    const r = await db.query<{ produkt_id: string | null; vikt_g: number }>('select produkt_id, vikt_g from public.forradssaker where id = $1', [s.rows[0].id])
    expect(r.rows).toEqual([{ produkt_id: null, vikt_g: 900 }])
  })

  it('förrådet försvinner när kontot tas bort', async () => {
    await db.query('delete from auth.users where id = $1', [H])
    const r = await db.query('select 1 from public.forradssaker where user_id = $1', [H])
    expect(r.rows).toHaveLength(0)
  })
})

describe('köket i förrådet', () => {
  const ny = (vem: string, namn: string, underkategori: string, kok: string | null = null) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>(`insert into public.forradssaker (namn, kategori, underkategori, kok_id) values ($1, 'kok', $2, $3) returning id`, [
        namn,
        underkategori,
        kok,
      ]),
    ).then((r) => r.rows[0].id)
  const kokFor = (id: string) => db.query<{ kok_id: string | null }>('select kok_id from public.forradssaker where id = $1', [id]).then((r) => r.rows[0]?.kok_id)

  it('kokkärl och bränsle kopplas till ens egen brännare', async () => {
    const brannare = await ny(A, 'Annas brännare', 'brannare')
    const kastrull = await ny(A, 'Annas kastrull', 'kastrull', brannare)
    const gas = await ny(A, 'Annas gas', 'bransle')
    await som(A, (tx) => tx.query('update public.forradssaker set kok_id = $1 where id = $2', [brannare, gas]))
    expect(await kokFor(kastrull)).toBe(brannare)
    expect(await kokFor(gas)).toBe(brannare)
    await som(A, (tx) => tx.query('update public.forradssaker set kok_id = null where id = $1', [gas]))
    expect(await kokFor(gas)).toBeNull()
  })

  it('går också att bygga kring ett komplett kök', async () => {
    const kok = await ny(A, 'Annas stormkök', 'komplett_kok')
    const gas = await ny(A, 'Gas till stormköket', 'bransle', kok)
    expect(await kokFor(gas)).toBe(kok)
  })

  it('ingen kan koppla sin sak till någon annans brännare', async () => {
    const annas = await ny(A, 'Annas andra brännare', 'brannare')
    await expect(ny(B, 'Bertils kastrull', 'kastrull', annas)).rejects.toThrow()
    const bertils = await ny(B, 'Bertils kastrull', 'kastrull')
    await forvantaFel(som(B, (tx) => tx.query('update public.forradssaker set kok_id = $1 where id = $2', [annas, bertils])))
    expect(await kokFor(bertils)).toBeNull()
  })

  it('bara kokkärl och bränsle är delar, och bara brännare och kompletta kök har delar', async () => {
    const brannare = await ny(A, 'Brännare för fel delar', 'brannare')
    const talt = som(A, (tx) => tx.query(`insert into public.forradssaker (namn, kategori, underkategori, kok_id) values ('Tält', 'talt', 'talt', $1)`, [brannare]))
    await expect(talt).rejects.toThrow(/Bara kokkärl och bränsle/)
    await expect(ny(A, 'Kåsa i köket', 'kasa', brannare)).rejects.toThrow(/Bara kokkärl och bränsle/)
    const kastrull = await ny(A, 'Kastrull utan kök', 'kastrull')
    await expect(ny(A, 'Gas till kastrullen', 'bransle', kastrull)).rejects.toThrow(/brännare eller ett komplett kök/)
  })

  it('en sak kan inte vara sitt eget kök, inte ens förbi triggern', async () => {
    const gas = await ny(A, 'Ensam gas', 'bransle')
    await forvantaFel(som(A, (tx) => tx.query('update public.forradssaker set kok_id = id where id = $1', [gas])))
    // Triggrarna stängs av, så att det är checken som prövas.
    const id = crypto.randomUUID()
    await db.query(`set session_replication_role = replica`)
    try {
      await expect(
        db.query(`insert into public.forradssaker (id, user_id, namn, kategori, kok_id) values ($1, $2, 'Själv', 'ovrigt', $1)`, [id, A]),
      ).rejects.toThrow(/forradssaker_kok_inte_sig_sjalv/)
    } finally {
      await db.query(`set session_replication_role = origin`)
    }
  })

  it('en brännare med delar kan bli ett komplett kök, men inte något annat', async () => {
    const brannare = await ny(A, 'Brännare med delar', 'brannare')
    await ny(A, 'Delen', 'kastrull', brannare)
    await expect(som(A, (tx) => tx.query(`update public.forradssaker set underkategori = 'kastrull' where id = $1`, [brannare]))).rejects.toThrow(/Ta bort delarna/)
    await som(A, (tx) => tx.query(`update public.forradssaker set underkategori = 'komplett_kok' where id = $1`, [brannare]))
  })

  it('en del i ett kök kan inte byta till en annan sorts sak', async () => {
    const brannare = await ny(A, 'Brännare med kastrull', 'brannare')
    const kastrull = await ny(A, 'Kastrull i köket', 'kastrull', brannare)
    for (const u of ['kasa', 'brannare'])
      await expect(som(A, (tx) => tx.query('update public.forradssaker set underkategori = $2 where id = $1', [kastrull, u]))).rejects.toThrow(/Bara kokkärl och bränsle/)
    await expect(som(A, (tx) => tx.query('update public.forradssaker set underkategori = null where id = $1', [kastrull]))).rejects.toThrow(/Bara kokkärl och bränsle/)
  })

  it('samma fel för någon annans brännare som för en som inte finns', async () => {
    const annas = await ny(A, 'Annas tredje brännare', 'brannare')
    await expect(ny(B, 'K1', 'kastrull', annas)).rejects.toThrow(/brännare eller ett komplett kök/)
    await expect(ny(B, 'K2', 'kastrull', crypto.randomUUID())).rejects.toThrow(/brännare eller ett komplett kök/)
  })

  it('nyckeln stoppar en koppling mellan två ägare även förbi RLS', async () => {
    const annas = await ny(A, 'Annas fjärde brännare', 'brannare')
    await expect(
      db.query(`insert into public.forradssaker (user_id, namn, kategori, underkategori, kok_id) values ($1, 'Smuggel', 'kok', 'kastrull', $2)`, [B, annas]),
    ).rejects.toThrow(/forradssaker_kok_samma_agare/)
  })

  it('ett konto med kök och delar går att ta bort', async () => {
    const K = '00000000-0000-0000-0000-0000000000c1'
    await db.query(`insert into auth.users (id, email) values ('${K}', 'kok@exempel.se')`)
    const brannare = await ny(K, 'Brännare', 'brannare')
    await ny(K, 'Kastrull', 'kastrull', brannare)
    await ny(K, 'Gas', 'bransle', brannare)
    await db.query('delete from auth.users where id = $1', [K])
    expect((await db.query('select 1 from public.forradssaker where user_id = $1', [K])).rows).toHaveLength(0)
  })

  it('delarna finns kvar utan koppling när brännaren tas bort', async () => {
    const brannare = await ny(A, 'Brännare som tas bort', 'brannare')
    const kastrull = await ny(A, 'Kastrull som blir kvar', 'kastrull', brannare)
    await som(A, (tx) => tx.query('delete from public.forradssaker where id = $1', [brannare]))
    expect(await kokFor(kastrull)).toBeNull()
  })
})

describe('profilbilder', () => {
  // Egna användare, så att turerna i de andra testerna inte påverkar vem som delar tur med vem.
  const P = '00000000-0000-0000-0000-0000000000a1'
  const Q = '00000000-0000-0000-0000-0000000000a2'
  const R = '00000000-0000-0000-0000-0000000000a3'
  const fil = (anvandare: string) => `${anvandare}/bild`
  let tur: string

  const delar = (jag: string, annan: string) =>
    som(jag, (tx) => tx.query<{ d: boolean }>('select public.delar_tur($1) as d', [annan])).then((r) => r.rows[0].d)
  const ser = (jag: string, vems: string) =>
    som(jag, (tx) => tx.query(`select 1 from storage.objects where bucket_id = 'profilbilder' and name = $1`, [fil(vems)])).then((r) => r.rows.length === 1)
  const laddaUpp = (jag: string, namn: string) =>
    som(jag, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('profilbilder', $1)`, [namn]))

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${P}', 'petra@exempel.se'), ('${Q}', 'quentin@exempel.se'), ('${R}', 'rut@exempel.se');`)
    // Petra och Quentin delar en tur. Rut är inte med i någon av deras turer.
    tur = await skapaTur(P, 'Tur med profilbilder')
    const kod = await kodFor(tur)
    await som(Q, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await skapaTur(R, 'Ruts egen tur')
  })

  describe('delar_tur', () => {
    it('är sant åt båda håll för två som är med i samma tur', async () => {
      expect(await delar(P, Q)).toBe(true)
      expect(await delar(Q, P)).toBe(true)
    })

    it('är falskt för någon man inte delar en tur med, åt båda håll', async () => {
      expect(await delar(P, R)).toBe(false)
      expect(await delar(R, P)).toBe(false)
      expect(await delar(R, Q)).toBe(false)
    })

    it('är falskt för en användare som inte finns', async () => {
      expect(await delar(P, '00000000-0000-0000-0000-0000000000ff')).toBe(false)
    })

    it('räknar inte en person utan konto eller en hund i turen', async () => {
      await som(P, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Platshållare', 'person'), ($1, 'Bamse', 'hund')`, [tur]))
      expect(await delar(R, P)).toBe(false)
    })

    it('går inte att anropa utan inloggning', async () => {
      await forvantaFel(somAnon((tx) => tx.query('select public.delar_tur($1)', [P])))
    })
  })

  describe('lagringen', () => {
    it('bucketen är privat och tar bara emot små bilder i WebP eller JPEG', async () => {
      const r = await db.query<{ public: boolean; file_size_limit: string; allowed_mime_types: string[] }>(
        `select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'profilbilder'`,
      )
      expect(r.rows).toHaveLength(1)
      expect(r.rows[0].public).toBe(false)
      expect(Number(r.rows[0].file_size_limit)).toBe(512000)
      expect(r.rows[0].allowed_mime_types).toEqual(['image/webp', 'image/jpeg'])
    })

    it('man kan ladda upp sin egen bild, och ser den själv', async () => {
      await laddaUpp(P, fil(P))
      await laddaUpp(Q, fil(Q))
      await laddaUpp(R, fil(R))
      expect(await ser(P, P)).toBe(true)
    })

    it('man kan inte ladda upp i någon annans mapp eller under ett annat filnamn', async () => {
      await forvantaFel(laddaUpp(R, `${P}/bild2`))
      await forvantaFel(laddaUpp(P, `${P}/annan`))
      await forvantaFel(laddaUpp(P, `${P}/bild.webp`))
      await forvantaFel(laddaUpp(P, `${P}/undermapp/bild`))
      await forvantaFel(laddaUpp(P, 'bild'))
      await forvantaFel(som(P, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('profilbilder', $1) on conflict do nothing`, [fil(R)])))
    })

    it('den man delar en tur med ser bilden, åt båda håll', async () => {
      expect(await ser(Q, P)).toBe(true)
      expect(await ser(P, Q)).toBe(true)
    })

    it('den man inte delar en tur med ser den inte', async () => {
      expect(await ser(R, P)).toBe(false)
      expect(await ser(P, R)).toBe(false)
      const allt = await som(R, (tx) => tx.query<{ name: string }>(`select name from storage.objects where bucket_id = 'profilbilder'`))
      expect(allt.rows.map((x) => x.name)).toEqual([fil(R)])
    })

    it('en turkamrat kan se bilden men inte byta eller ta bort den', async () => {
      const bytt = await som(Q, (tx) => tx.query(`update storage.objects set name = name where bucket_id = 'profilbilder' and name = $1`, [fil(P)]))
      expect(bytt.affectedRows).toBe(0)
      const borta = await som(Q, (tx) => tx.query(`delete from storage.objects where bucket_id = 'profilbilder' and name = $1`, [fil(P)]))
      expect(borta.affectedRows).toBe(0)
      expect(await ser(P, P)).toBe(true)
    })

    it('man kan inte flytta sin bild till någon annans mapp', async () => {
      await forvantaFel(som(Q, (tx) => tx.query(`update storage.objects set name = $2 where bucket_id = 'profilbilder' and name = $1`, [fil(Q), `${P}/bild3`])))
    })

    it('utan inloggning syns ingenting, och inget går att ladda upp', async () => {
      const r = await somAnon((tx) => tx.query(`select name from storage.objects where bucket_id = 'profilbilder'`))
      expect(r.rows).toHaveLength(0)
      await forvantaFel(somAnon((tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('profilbilder', $1)`, [fil(P)])))
    })

    it('en sökväg som inte börjar med ett user_id ger inget fel, den syns bara inte', async () => {
      await db.query(`insert into storage.objects (bucket_id, name) values ('profilbilder', 'skrap/bild')`)
      const r = await som(P, (tx) => tx.query<{ name: string }>(`select name from storage.objects where bucket_id = 'profilbilder' order by name`))
      expect(r.rows.map((x) => x.name)).toEqual([fil(P), fil(Q)].sort())
      await db.query(`delete from storage.objects where name = 'skrap/bild'`)
    })

    it('policyerna gäller bara profilbilder: en fil i en annan bucket släpps inte fram', async () => {
      await db.query(`insert into storage.buckets (id, name) values ('annat', 'annat')`)
      await db.query(`insert into storage.objects (bucket_id, name) values ('annat', $1)`, [fil(P)])
      const r = await som(P, (tx) => tx.query(`select 1 from storage.objects where bucket_id = 'annat'`))
      expect(r.rows).toHaveLength(0)
    })

    it('ägaren kan byta och ta bort sin bild', async () => {
      const bytt = await som(R, (tx) => tx.query(`update storage.objects set name = name where bucket_id = 'profilbilder' and name = $1`, [fil(R)]))
      expect(bytt.affectedRows).toBe(1)
      const borta = await som(R, (tx) => tx.query(`delete from storage.objects where bucket_id = 'profilbilder' and name = $1`, [fil(R)]))
      expect(borta.affectedRows).toBe(1)
    })
  })

  describe('när en deltagare tas bort ur turen', () => {
    it('delar de inte längre tur, och ser inte varandras bilder', async () => {
      await som(P, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, Q]))
      expect(await delar(P, Q)).toBe(false)
      expect(await delar(Q, P)).toBe(false)
      expect(await ser(Q, P)).toBe(false)
      expect(await ser(P, Q)).toBe(false)
      // Var och en ser fortfarande sin egen.
      expect(await ser(P, P)).toBe(true)
      expect(await ser(Q, Q)).toBe(true)
    })
  })

  describe('bild_uppdaterad i profilen', () => {
    it('är tom från början, och ägaren kan sätta och tömma den', async () => {
      const fore = await db.query<{ bild_uppdaterad: string | null }>('select bild_uppdaterad from public.profiler where id = $1', [P])
      expect(fore.rows[0].bild_uppdaterad).toBeNull()
      const satt = await som(P, (tx) => tx.query('update public.profiler set bild_uppdaterad = now() where id = $1', [P]))
      expect(satt.affectedRows).toBe(1)
      const tomd = await som(P, (tx) => tx.query('update public.profiler set bild_uppdaterad = null where id = $1', [P]))
      expect(tomd.affectedRows).toBe(1)
    })

    it('ingen annan kan läsa eller ändra den', async () => {
      const last = await som(Q, (tx) => tx.query('select bild_uppdaterad from public.profiler where id = $1', [P]))
      expect(last.rows).toHaveLength(0)
      const andrad = await som(Q, (tx) => tx.query('update public.profiler set bild_uppdaterad = now() where id = $1', [P]))
      expect(andrad.affectedRows).toBe(0)
    })

    it('namnet i turerna är oförändrat när bara bilden ändras', async () => {
      await som(P, (tx) => tx.query('update public.profiler set bild_uppdaterad = now() where id = $1', [P]))
      const r = await db.query<{ namn: string }>('select namn from public.deltagare where tur_id = $1 and user_id = $2', [tur, P])
      expect(r.rows).toEqual([{ namn: 'petra' }])
    })
  })
})

describe('matplanen', () => {
  // Egna användare, så att de andra testerna inte påverkas: ägare, redigerare, läsare och en utomstående.
  const AGARE = '00000000-0000-0000-0000-000000000021'
  const REDIGERARE = '00000000-0000-0000-0000-000000000022'
  const LASARE = '00000000-0000-0000-0000-000000000023'
  const UTOMSTAENDE = '00000000-0000-0000-0000-000000000024'
  const NYKOMLING = '00000000-0000-0000-0000-000000000025'
  const TAR_OVER = '00000000-0000-0000-0000-000000000026'
  let tur: string
  let annanTur: string
  let agarensDeltagare: string
  let redigerarensDeltagare: string
  let lasarensDeltagare: string
  let lisa: string
  let hund: string
  let pase: string

  const deltagareFor = async (t: string, user: string) =>
    (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [t, user])).rows[0].id

  /** Lägger in en påse i katalogen som databasens ägare, som en seed-migrering gör. Värdena i extra är SQL. */
  const nyPase = async (namn: string, extra: Record<string, string> = {}) => {
    const kolumner = ['marke', 'namn', 'maltid', 'vikt_torr_g', 'kcal', 'kalla', ...Object.keys(extra)]
    const varden = [`'Testmat'`, '$1', `'lunch_middag'`, '150', '600', `'https://exempel.se/pase'`, ...Object.values(extra)]
    const r = await db.query<{ id: string }>(
      `insert into public.matprodukter (${kolumner.join(', ')}) values (${varden.join(', ')}) returning id`,
      [namn],
    )
    return r.rows[0].id
  }

  const nyRatt = async (vem: string, t: string, namn: string, matprodukt: string | null = null) => {
    const r = await som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.ratter (tur_id, namn, matprodukt_id) values ($1, $2, $3) returning id', [t, namn, matprodukt]),
    )
    return r.rows[0].id
  }

  const nyVara = async (vem: string, t: string, namn: string) => {
    const r = await som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.varor (tur_id, namn, kcal_per_100g, protein_per_100g) values ($1, $2, 380, 12.5) returning id', [t, namn]),
    )
    return r.rows[0].id
  }

  const nyMaltid = (vem: string, t: string, dag: number, maltid: string, ratt: string) =>
    som(vem, (tx) => tx.query('insert into public.maltider (tur_id, dag, maltid, ratt_id) values ($1, $2, $3, $4)', [t, dag, maltid, ratt]))

  const nyIngrediens = (vem: string, t: string, ratt: string, vara: string) =>
    som(vem, (tx) => tx.query('insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values ($1, $2, $3, 90)', [t, ratt, vara]))

  beforeAll(async () => {
    await db.query(
      `insert into auth.users (id, email) values
        ('${AGARE}', 'agare@exempel.se'), ('${REDIGERARE}', 'redigerare@exempel.se'),
        ('${LASARE}', 'lasare@exempel.se'), ('${UTOMSTAENDE}', 'utomstaende@exempel.se'),
        ('${NYKOMLING}', 'nykomling@exempel.se'), ('${TAR_OVER}', 'tar-over@exempel.se')`,
    )
    tur = await skapaTur(AGARE, 'Tur med matplan')
    annanTur = await skapaTur(AGARE, 'Annan tur med mat')
    const kod = await kodFor(tur)
    await som(REDIGERARE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(LASARE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    agarensDeltagare = await deltagareFor(tur, AGARE)
    redigerarensDeltagare = await deltagareFor(tur, REDIGERARE)
    lasarensDeltagare = await deltagareFor(tur, LASARE)
    await som(AGARE, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasarensDeltagare]))
    const l = await som(AGARE, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Lisa') returning id`, [tur]))
    lisa = l.rows[0].id
    const h = await som(AGARE, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Hunden', 'hund') returning id`, [tur]),
    )
    hund = h.rows[0].id
    pase = await nyPase('Testgryta')
  })

  describe('matkatalogen', () => {
    it('inloggade kan läsa den, men ingen användare kan lägga till, ändra eller ta bort', async () => {
      const r = await som(LASARE, (tx) => tx.query<{ namn: string }>('select namn from public.matprodukter where id = $1', [pase]))
      expect(r.rows).toEqual([{ namn: 'Testgryta' }])
      await forvantaFel(
        som(AGARE, (tx) =>
          tx.query(`insert into public.matprodukter (marke, namn, maltid, vikt_torr_g, kcal, kalla) values ('E', 'Egen', 'frukost', 1, 1, 'https://exempel.se')`),
        ),
      )
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.matprodukter set kcal = 1 where id = $1', [pase])))
      await forvantaFel(som(AGARE, (tx) => tx.query('delete from public.matprodukter where id = $1', [pase])))
      const k = await db.query<{ kcal: number }>('select kcal from public.matprodukter where id = $1', [pase])
      expect(k.rows).toEqual([{ kcal: 600 }])
    })

    it('har ett svenskt namn som inloggade läser, och som inte får vara tomt eller för långt', async () => {
      await db.query(`update public.matprodukter set svenskt_namn = 'Gryta med linser' where id = $1`, [pase])
      const r = await som(LASARE, (tx) => tx.query<{ svenskt_namn: string }>('select svenskt_namn from public.matprodukter where id = $1', [pase]))
      expect(r.rows).toEqual([{ svenskt_namn: 'Gryta med linser' }])
      await forvantaFel(som(AGARE, (tx) => tx.query(`update public.matprodukter set svenskt_namn = 'Annat' where id = $1`, [pase])))
      await forvantaFel(db.query(`update public.matprodukter set svenskt_namn = '  ' where id = $1`, [pase]))
      await forvantaFel(db.query(`update public.matprodukter set svenskt_namn = repeat('x', 121) where id = $1`, [pase]))
      await db.query('update public.matprodukter set svenskt_namn = null where id = $1', [pase])
    })

    it('går inte att nå utan inloggning', async () => {
      await forvantaFel(somAnon((tx) => tx.query('select id from public.matprodukter')))
    })

    it('samma märke och namn går inte att lägga in två gånger', async () => {
      await forvantaFel(nyPase('TESTGRYTA'))
    })

    it('priskällan är en adress och kräver ett pris', async () => {
      await nyPase('Pris från butik', { pris_sek_ca: '129', pris_kalla: `'https://butik.exempel.se/gryta'` })
      await nyPase('Pris från tillverkaren', { pris_sek_ca: '119' })
      await forvantaFel(nyPase('Källa utan pris', { pris_kalla: `'https://butik.exempel.se/gryta'` }))
      await forvantaFel(nyPase('Källa som inte är en adress', { pris_sek_ca: '99', pris_kalla: `'butik.exempel.se'` }))
    })

    it('vegansk kräver vegetarisk, och okänt får vara tomt', async () => {
      await nyPase('Vegansk gryta', { vegetarisk: 'true', vegansk: 'true' })
      await nyPase('Okänd gryta', { vegansk: 'null' })
      await forvantaFel(nyPase('Felaktig gryta', { vegetarisk: 'false', vegansk: 'true' }))
    })

    it('allergener och spår tar bara emot de 14 nycklarna, och torkningen bara två värden', async () => {
      await nyPase('Med nötter', { allergener: `array['notter', 'mjolk']`, spar: `array['sesam']` })
      await nyPase('Utan allergener', { allergener: 'array[]::text[]' })
      await forvantaFel(nyPase('Med fel allergen', { allergener: `array['notter', 'paron']` }))
      await forvantaFel(nyPase('Med fel spår', { spar: `array['Gluten']` }))
      await nyPase('Frystorkad', { torkning: `'frystorkad'` })
      await forvantaFel(nyPase('Rökt', { torkning: `'rokt'` }))
    })

    it('seed-SQL:en från importen går att köra, och en ny körning uppdaterar påsen', async () => {
      // Fejkade rader i Astras format. De finns bara här.
      const csv = (kcal: string, svenskt = 'Viltgryta') =>
        [
          MATKOLUMNER.join(';'),
          `Seedmat;Gryta;"Viltgryta;8021";${svenskt};lunch_middag;frystorkad;150;2;${kcal};24,5;;;450;varmt;8;ja;ja;ja;;inga;sesam;baljvaxter;129;https://butik.exempel.se/g;https://seedmat.exempel.se/g;2026-11-24`,
          'Seedmat;Müsli;;;frukost;;100;;400;;;;;inget;;;;;;;;;;;https://seedmat.exempel.se/m;',
        ].join('\n')
      const korSeed = (kcal: string, svenskt?: string) => db.exec(matSeedSql(godkandaPasar(importeraMatkatalog(csv(kcal, svenskt))), ['test.csv']))
      await korSeed('600')
      await korSeed('640', 'Gryta med vilt')
      const r = await som(LASARE, (tx) =>
        tx.query<{ namn: string; andra_namn: string[]; svenskt_namn: string | null; kcal: number; protein_g: string; allergener: string[] | null; spar: string[]; fler_allergener: string[] | null; pris_kalla: string | null; portioner: number }>(
          `select namn, andra_namn, svenskt_namn, kcal, protein_g, allergener, spar, fler_allergener, pris_kalla, portioner from public.matprodukter where marke = 'Seedmat' order by namn`,
        ),
      )
      expect(r.rows).toEqual([
        // Siffror tas bort ur andra namn.
        { namn: 'Gryta', andra_namn: ['Viltgryta'], svenskt_namn: 'Gryta med vilt', kcal: 640, protein_g: '24.5', allergener: [], spar: ['sesam'], fler_allergener: ['baljvaxter'], pris_kalla: 'https://butik.exempel.se/g', portioner: 2 },
        { namn: 'Müsli', andra_namn: [], svenskt_namn: null, kcal: 400, protein_g: null, allergener: null, spar: null, fler_allergener: null, pris_kalla: null, portioner: 1 },
      ])
    })

    it('har andra namn från seeden, som inloggade läser, och ingen användare kan ändra dem', async () => {
      const r = await som(UTOMSTAENDE, (tx) => tx.query<{ andra_namn: string[] }>("select andra_namn from public.matprodukter where marke = 'Real Turmat' and namn = 'Reindeer Stew'"))
      expect(r.rows[0].andra_namn[0]).toBe('Viltgryta')
      await forvantaFel(som(AGARE, (tx) => tx.query("update public.matprodukter set andra_namn = '{Eget}' where marke = 'Real Turmat' and namn = 'Reindeer Stew'")))
    })

    it('ingen påse från seed-migreringarna har märket först i namnet, så att det inte står två gånger', async () => {
      const r = await db.query<{ marke: string; namn: string }>(
        `select marke, namn from public.matprodukter where lower(namn) like lower(marke) || ' %' and marke <> 'Testmat' and marke <> 'Seedmat'`,
      )
      expect(r.rows).toEqual([])
    })

    it('allergenerna i databasen är samma som i src/moduler/mat/logik/kost.ts', async () => {
      const r = await db.query<{ def: string }>(
        `select pg_get_constraintdef(oid) as def from pg_constraint where contypid = 'public.allergenlista'::regtype`,
      )
      const nycklar = [...r.rows[0].def.matchAll(/'([a-z]+)'/g)].map((m) => m[1])
      expect(nycklar.sort()).toEqual(ALLERGENER.map((a) => a.nyckel).sort())
    })

    it('baljväxter, bovete och pinjenötter i databasen är samma som FLER_ALLERGENER', async () => {
      const r = await db.query<{ def: string }>(
        `select pg_get_constraintdef(oid) as def from pg_constraint where contypid = 'public.fler_allergener_lista'::regtype`,
      )
      const nycklar = [...r.rows[0].def.matchAll(/'([a-z]+)'/g)].map((m) => m[1])
      expect(nycklar.sort()).toEqual(FLER_ALLERGENER.map((a) => a.nyckel).sort())
    })

    it('det en person inte tål i databasen är samma som TAL_INTE i kost.ts, allergenerna och laktos', async () => {
      const r = await db.query<{ def: string }>(
        `select pg_get_constraintdef(oid) as def from pg_constraint where contypid = 'public.tal_inte_lista'::regtype`,
      )
      const nycklar = [...r.rows[0].def.matchAll(/'([a-z]+)'/g)].map((m) => m[1])
      expect(nycklar.sort()).toEqual(TAL_INTE.map((a) => a.nyckel).sort())
    })
  })

  describe('livsmedlen', () => {
    // Fejkade rader i CSV:ns format. De finns bara här. Numren är höga så att de inte krockar med seeden.
    const csv = (kcal: string) =>
      [
        LIVSMEDELSKOLUMNER.join(';'),
        `990001;Testpasta okokt;Pasta;torr;${kcal};12;1,7;70,1;3;2,5;0,01;0;2026-06-29`,
        '990002;Testmorot rå;;ra;;;;;;;;;',
      ].join('\n')
    const korSeed = (kcal: string) => db.exec(livsmedelSeedSql(godkandaLivsmedel(importeraLivsmedel(csv(kcal))), 'test.csv'))

    beforeAll(async () => {
      await korSeed('357')
    })

    it('alla inloggade kan läsa dem, också den som inte är med i någon tur', async () => {
      const r = await som(UTOMSTAENDE, (tx) => tx.query<{ namn: string }>('select namn from public.livsmedel where nummer = 990001'))
      expect(r.rows).toEqual([{ namn: 'Testpasta okokt' }])
    })

    it('ingen användare kan lägga till, ändra eller ta bort', async () => {
      await forvantaFel(som(AGARE, (tx) => tx.query(`insert into public.livsmedel (nummer, namn) values (990099, 'Eget')`)))
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.livsmedel set kcal_per_100g = 1 where nummer = 990001')))
      await forvantaFel(som(AGARE, (tx) => tx.query('delete from public.livsmedel where nummer = 990001')))
      const k = await db.query<{ kcal_per_100g: number }>('select kcal_per_100g from public.livsmedel where nummer = 990001')
      expect(k.rows).toEqual([{ kcal_per_100g: 357 }])
    })

    it('går inte att nå utan inloggning', async () => {
      await forvantaFel(somAnon((tx) => tx.query('select nummer from public.livsmedel')))
    })

    it('har allergener för enkla råvaror från seeden, som inloggade läser, och bara EU:s nycklar', async () => {
      const r = await som(UTOMSTAENDE, (tx) =>
        tx.query<{ namn: string; allergener: string[] | null }>(
          "select namn, allergener from public.livsmedel where namn in ('Vetemjöl', 'Linser torkade', 'Lapskojs') order by namn",
        ),
      )
      expect(r.rows).toEqual([
        { namn: 'Lapskojs', allergener: null },
        { namn: 'Linser torkade', allergener: [] },
        { namn: 'Vetemjöl', allergener: ['gluten'] },
      ])
      // Testpastan har gruppen "Pasta", som inte är en enkel grupp, så allergenerna är okända.
      expect((await db.query('select allergener from public.livsmedel where nummer = 990001')).rows).toEqual([{ allergener: null }])
      await forvantaFel(db.query("update public.livsmedel set allergener = array['nagot'] where nummer = 990001"))
    })

    it('har bara select för inloggade och ingenting för anon, och RLS är påslaget', async () => {
      // Prövar rättigheterna direkt, så att testet inte litar på att en check eller ett villkor råkar neka.
      const har = async (roll: string, vad: string) =>
        (await db.query<{ r: boolean }>(`select has_table_privilege($1, 'public.livsmedel', $2) as r`, [roll, vad])).rows[0].r
      for (const vad of ['insert', 'update', 'delete', 'truncate']) {
        expect(await har('authenticated', vad)).toBe(false)
        expect(await har('anon', vad)).toBe(false)
      }
      expect(await har('authenticated', 'select')).toBe(true)
      expect(await har('anon', 'select')).toBe(false)
      const rls = await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where oid = 'public.livsmedel'::regclass`)
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
    })

    it('seeden går att köra igen och uppdaterar livsmedlet, och värden som saknas blir null, inte 0', async () => {
      await korSeed('360')
      const r = await som(LASARE, (tx) =>
        tx.query<{ nummer: number; kcal_per_100g: number | null; protein_per_100g: string | null; salt_per_100g: string | null; vatten_per_100g: string | null; tillstand: string | null }>(
          'select nummer, kcal_per_100g, protein_per_100g, salt_per_100g, vatten_per_100g, tillstand from public.livsmedel where nummer >= 990001 order by nummer',
        ),
      )
      expect(r.rows).toEqual([
        { nummer: 990001, kcal_per_100g: 360, protein_per_100g: '12.0', salt_per_100g: '0.01', vatten_per_100g: '0.0', tillstand: 'torr' },
        { nummer: 990002, kcal_per_100g: null, protein_per_100g: null, salt_per_100g: null, vatten_per_100g: null, tillstand: 'ra' },
      ])
    })

    it('tillståndet tar bara emot torr, ra och tillagad, och värdena har gränser', async () => {
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn, tillstand) values (990010, 'Fel', 'kall')`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn, kcal_per_100g) values (990011, 'Fel', 1200)`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn, protein_per_100g) values (990012, 'Fel', -1)`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn) values (990013, '  ')`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn) values (0, 'Noll')`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn, grupp) values (990014, 'Lång grupp', repeat('a', 201))`))
      await forvantaFel(db.query(`insert into public.livsmedel (nummer, namn, salt_per_100g) values (990015, 'Saltig', 101)`))
    })
  })

  describe('rätter, varor och måltider', () => {
    let ratt: string
    let vara: string

    beforeAll(async () => {
      ratt = await nyRatt(REDIGERARE, tur, 'Gröt')
      vara = await nyVara(REDIGERARE, tur, 'Havregryn')
      await nyIngrediens(REDIGERARE, tur, ratt, vara)
    })

    it('redigeraren kan lägga flera rätter i samma måltid, både egna och påsar', async () => {
      const pasratt = await nyRatt(REDIGERARE, tur, 'Testgryta', pase)
      await nyMaltid(REDIGERARE, tur, 1, 'frukost', ratt)
      await nyMaltid(REDIGERARE, tur, 1, 'frukost', pasratt)
      const r = await som(LASARE, (tx) => tx.query(`select id from public.maltider where tur_id = $1 and dag = 1 and maltid = 'frukost'`, [tur]))
      expect(r.rows).toHaveLength(2)
    })

    it('läsaren ser matplanen men kan inte ändra den', async () => {
      for (const tabell of ['ratter', 'varor', 'ingredienser', 'maltider']) {
        const r = await som(LASARE, (tx) => tx.query(`select 1 from public.${tabell} where tur_id = $1`, [tur]))
        expect(r.rows.length, tabell).toBeGreaterThan(0)
        const borta = await som(LASARE, (tx) => tx.query(`delete from public.${tabell} where tur_id = $1`, [tur]))
        expect(borta.affectedRows, tabell).toBe(0)
      }
      await forvantaFel(nyRatt(LASARE, tur, 'Läsarens rätt'))
      await forvantaFel(nyVara(LASARE, tur, 'Läsarens vara'))
      await forvantaFel(nyMaltid(LASARE, tur, 2, 'lunch', ratt))
      await forvantaFel(nyIngrediens(LASARE, tur, ratt, vara))
      const klart = await som(LASARE, (tx) => tx.query('update public.varor set klart = true where id = $1', [vara]))
      expect(klart.affectedRows).toBe(0)
    })

    it('den som inte är med i turen ser ingenting och kan inte lägga till något', async () => {
      for (const tabell of ['ratter', 'varor', 'ingredienser', 'maltider']) {
        const r = await som(UTOMSTAENDE, (tx) => tx.query(`select 1 from public.${tabell} where tur_id = $1`, [tur]))
        expect(r.rows, tabell).toHaveLength(0)
      }
      await forvantaFel(nyRatt(UTOMSTAENDE, tur, 'Inkräktarens rätt'))
      await forvantaFel(nyVara(UTOMSTAENDE, tur, 'Inkräktarens vara'))
      await forvantaFel(nyMaltid(UTOMSTAENDE, tur, 2, 'lunch', ratt))
      await forvantaFel(nyIngrediens(UTOMSTAENDE, tur, ratt, vara))
    })

    it('en måltid kan inte peka på en rätt i en annan tur', async () => {
      const annanRatt = await nyRatt(AGARE, annanTur, 'Annan gröt')
      await forvantaFel(nyMaltid(AGARE, tur, 1, 'middag', annanRatt))
    })

    it('en ingrediens kan inte peka på en vara eller en rätt i en annan tur', async () => {
      const annanVara = await nyVara(AGARE, annanTur, 'Annat mjöl')
      const annanRatt = await nyRatt(AGARE, annanTur, 'Annan rätt')
      await forvantaFel(nyIngrediens(AGARE, tur, ratt, annanVara))
      await forvantaFel(nyIngrediens(AGARE, annanTur, ratt, annanVara))
      await forvantaFel(nyIngrediens(AGARE, tur, annanRatt, vara))
    })

    it('den ansvariga för en vara eller en påse måste vara med i samma tur', async () => {
      const iAnnanTur = await deltagareFor(annanTur, AGARE)
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.varor set ansvarig = $1 where id = $2', [iAnnanTur, vara])))
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.ratter set ansvarig = $1 where id = $2', [iAnnanTur, ratt])))
      const ok = await som(REDIGERARE, (tx) => tx.query('update public.varor set ansvarig = $1 where id = $2', [redigerarensDeltagare, vara]))
      expect(ok.affectedRows).toBe(1)
    })

    it('samma påse läggs bara in en gång per tur, och kan inte tas bort ur katalogen medan den används', async () => {
      await forvantaFel(nyRatt(AGARE, tur, 'Testgryta igen', pase))
      await forvantaFel(db.query('delete from public.matprodukter where id = $1', [pase]))
    })

    it('när rätten tas bort försvinner den ur måltiderna', async () => {
      const tillfallig = await nyRatt(AGARE, tur, 'Tillfällig')
      await nyMaltid(AGARE, tur, 3, 'middag', tillfallig)
      await som(AGARE, (tx) => tx.query('delete from public.ratter where id = $1', [tillfallig]))
      const r = await db.query('select id from public.maltider where ratt_id = $1', [tillfallig])
      expect(r.rows).toHaveLength(0)
    })

    it('läsaren kan inte bocka av eller välja ansvarig för en påse', async () => {
      const pasratt = (await db.query<{ id: string }>('select id from public.ratter where tur_id = $1 and matprodukt_id is not null', [tur])).rows[0].id
      const r = await som(LASARE, (tx) => tx.query('update public.ratter set klart = true, ansvarig = $1 where id = $2', [lasarensDeltagare, pasratt]))
      expect(r.affectedRows).toBe(0)
    })

    it('när den ansvariga tas bort ur turen blir ansvarig tom och raden ligger kvar i turen', async () => {
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Tillfällig ansvarig') returning id`, [tur]))
      const ansvarig = p.rows[0].id
      const v = await nyVara(AGARE, tur, 'Choklad')
      await som(AGARE, (tx) => tx.query('update public.varor set ansvarig = $1 where id = $2', [ansvarig, v]))
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [ansvarig]))
      const r = await db.query<{ ansvarig: string | null; tur_id: string }>('select ansvarig, tur_id from public.varor where id = $1', [v])
      expect(r.rows).toEqual([{ ansvarig: null, tur_id: tur }])
    })

    describe('ta_bort_egen_ratt', () => {
      it('raderar rätten och varorna som ingen annan rätt använder, men inte delade varor eller varor med egen mängd', async () => {
        const gröt = await nyRatt(REDIGERARE, tur, 'Radera gröt')
        const musli = await nyRatt(REDIGERARE, tur, 'Behåll müsli')
        const [havre, russin, kaffe] = [await nyVara(REDIGERARE, tur, 'Radera havre'), await nyVara(REDIGERARE, tur, 'Delat russin'), await nyVara(REDIGERARE, tur, 'Eget kaffe')]
        await som(REDIGERARE, (tx) => tx.query('update public.varor set extra_g = 100 where id = $1', [kaffe]))
        for (const v of [havre, russin, kaffe]) await nyIngrediens(REDIGERARE, tur, gröt, v)
        await nyIngrediens(REDIGERARE, tur, musli, russin)
        await nyMaltid(REDIGERARE, tur, 2, 'frukost', gröt)
        await som(REDIGERARE, (tx) => tx.query('select public.ta_bort_egen_ratt($1)', [gröt]))
        const kvar = await db.query<{ id: string }>('select id from public.varor where id = any($1)', [[havre, russin, kaffe]])
        expect(kvar.rows.map((x) => x.id).sort()).toEqual([russin, kaffe].sort())
        expect((await db.query('select 1 from public.ratter where id = $1', [gröt])).rows).toHaveLength(0)
        expect((await db.query('select 1 from public.maltider where ratt_id = $1', [gröt])).rows).toHaveLength(0)
        expect((await db.query('select 1 from public.ingredienser where ratt_id = $1', [musli])).rows).toHaveLength(1)
      })

      it('nekar läsaren, den som inte är med och påsar ur katalogen', async () => {
        const ratt = await nyRatt(AGARE, tur, 'Får inte raderas')
        await forvantaFel(som(LASARE, (tx) => tx.query('select public.ta_bort_egen_ratt($1)', [ratt])))
        await forvantaFel(som(UTOMSTAENDE, (tx) => tx.query('select public.ta_bort_egen_ratt($1)', [ratt])))
        const pasratt = (await db.query<{ id: string }>('select id from public.ratter where tur_id = $1 and matprodukt_id is not null', [tur])).rows[0].id
        await forvantaFel(som(AGARE, (tx) => tx.query('select public.ta_bort_egen_ratt($1)', [pasratt])))
        expect((await db.query('select 1 from public.ratter where id = any($1)', [[ratt, pasratt]])).rows).toHaveLength(2)
      })
    })

    // Sparar rätten, varorna, ingredienserna och måltiden i en transaktion, så att inget blir halvsparat.
    describe('spara_egen_ratt', () => {
      type Rad = { vara: string; gram: number; kcal?: number | null; protein?: number | null }
      const spara = async (vem: string, r: string | null, namn: string, rader: Rad[], maltid: [number, string] | null = null, t = tur) =>
        (
          await som(vem, (tx) =>
            tx.query<{ id: string }>('select public.spara_egen_ratt($1::uuid, $2::uuid, $3::text, $4::jsonb, $5::int, $6::text, 3) as id', [
              t,
              r,
              namn,
              JSON.stringify(rader.map((x) => ({ kcal: null, protein: null, ...x }))),
              maltid?.[0] ?? null,
              maltid?.[1] ?? null,
            ]),
          )
        ).rows[0].id

      const ingredienserI = async (ratt: string) =>
        (
          await db.query<{ namn: string; gram_per_portion: number }>(
            'select v.namn, i.gram_per_portion from public.ingredienser i join public.varor v on v.id = i.vara_id where i.ratt_id = $1 order by v.namn',
            [ratt],
          )
        ).rows

      const rattnamn = async (ratt: string) => (await db.query<{ namn: string }>('select namn from public.ratter where id = $1', [ratt])).rows[0]?.namn

      it('lägger en rätt på en reservdag som reservdag, så att den stannar där när turens dagar ändras', async () => {
        const ratt = (
          await som(REDIGERARE, (tx) =>
            tx.query<{ id: string }>(`select public.spara_egen_ratt($1::uuid, null, 'Reservgröt', '[]'::jsonb, 1, 'frukost', 0, true) as id`, [tur]),
          )
        ).rows[0].id
        const rad = async () => (await db.query<{ dag: number; reservdag: boolean }>('select dag, reservdag from public.maltider where ratt_id = $1', [ratt])).rows
        expect(await rad()).toEqual([{ dag: 1, reservdag: true }])
        // Utan reserv blir det en vandringsdag, som förut.
        const vanlig = (
          await som(REDIGERARE, (tx) => tx.query<{ id: string }>(`select public.spara_egen_ratt($1::uuid, null, 'Vanlig gröt', '[]'::jsonb, 1, 'frukost') as id`, [tur]))
        ).rows[0].id
        expect((await db.query('select reservdag from public.maltider where ratt_id = $1', [vanlig])).rows).toEqual([{ reservdag: false }])
        await db.query('delete from public.ratter where id = any($1::uuid[])', [[ratt, vanlig]])
      })

      it('sparar en ny rätt och lägger den i måltiden, och använder en vara som redan finns oavsett stora och små bokstäver', async () => {
        const id = await spara(REDIGERARE, null, 'Havregrynsgröt', [{ vara: 'HAVREGRYN', gram: 50, kcal: 370 }, { vara: 'Lingonsylt', gram: 30, kcal: 200, protein: 0.5 }], [4, 'middag'])
        expect(await ingredienserI(id)).toEqual([
          { namn: 'Havregryn', gram_per_portion: 50 },
          { namn: 'Lingonsylt', gram_per_portion: 30 },
        ])
        // Den befintliga varan får värdena från formuläret: kcal 370, och proteinet töms eftersom fältet var tomt.
        const v = await db.query<{ kcal_per_100g: number; protein_per_100g: string | null }>('select kcal_per_100g, protein_per_100g from public.varor where id = $1', [vara])
        expect(v.rows).toEqual([{ kcal_per_100g: 370, protein_per_100g: null }])
        // Utan nyckeln protein behålls värdet, för den som anropar funktionen utan fältet.
        await som(REDIGERARE, (tx) => tx.query(`update public.varor set protein_per_100g = 12.5 where id = $1`, [vara]))
        await som(REDIGERARE, (tx) =>
          tx.query('select public.spara_egen_ratt($1, null, $2, $3::jsonb)', [tur, 'Utan proteinnyckel', JSON.stringify([{ vara: 'Havregryn', gram: 40, kcal: 370 }])]),
        )
        expect((await db.query('select protein_per_100g from public.varor where id = $1', [vara])).rows).toEqual([{ protein_per_100g: '12.5' }])
        const m = await db.query('select dag, maltid, sortering from public.maltider where ratt_id = $1', [id])
        expect(m.rows).toEqual([{ dag: 4, maltid: 'middag', sortering: 3 }])
      })

      it('ändrar en rätt: nytt namn och alla ingredienser på nytt, och den ligger kvar i sin måltid', async () => {
        const id = await spara(REDIGERARE, null, 'Ändras', [{ vara: 'Ris', gram: 100 }], [5, 'lunch'])
        expect(await spara(REDIGERARE, id, 'Ändrad', [{ vara: 'Bulgur', gram: 80 }, { vara: 'Lök', gram: 20 }])).toBe(id)
        expect(await rattnamn(id)).toBe('Ändrad')
        expect(await ingredienserI(id)).toEqual([
          { namn: 'Bulgur', gram_per_portion: 80 },
          { namn: 'Lök', gram_per_portion: 20 },
        ])
        expect((await db.query('select 1 from public.maltider where ratt_id = $1', [id])).rows).toHaveLength(1)
      })

      it('sparar ingenting när något går fel mitt i: de gamla ingredienserna ligger kvar och ingen ny rätt blir kvar', async () => {
        const id = await spara(AGARE, null, 'Orörd', [{ vara: 'Linser', gram: 70 }])
        await forvantaFel(spara(AGARE, id, 'Nytt namn', [{ vara: 'Nudlar', gram: 60 }, { vara: 'Fel', gram: 0 }]))
        expect(await rattnamn(id)).toBe('Orörd')
        expect(await ingredienserI(id)).toEqual([{ namn: 'Linser', gram_per_portion: 70 }])

        await forvantaFel(spara(AGARE, null, 'Aldrig sparad', [{ vara: 'Kikärtor', gram: 50 }, { vara: 'x'.repeat(81), gram: 10 }]))
        // En måltid som inte går att spara: rätten blir inte kvar i turen utan måltid.
        await forvantaFel(spara(AGARE, null, 'Utan måltid', [{ vara: 'Kikärtor', gram: 50 }], [1, 'brunch']))
        const kvar = await db.query(`select 1 from public.ratter where tur_id = $1 and namn in ('Aldrig sparad', 'Utan måltid')`, [tur])
        expect(kvar.rows).toHaveLength(0)
        const varor = await db.query(`select 1 from public.varor where tur_id = $1 and namn in ('Nudlar', 'Kikärtor')`, [tur])
        expect(varor.rows).toHaveLength(0)
      })

      it('tar bara emot det som formuläret tar emot', async () => {
        const fel: [string, Rad[]][] = [
          ['  ', [{ vara: 'Mjöl', gram: 10 }]],
          ['x'.repeat(81), [{ vara: 'Mjöl', gram: 10 }]],
          ['Tom vara', [{ vara: ' ', gram: 10 }]],
          ['Noll gram', [{ vara: 'Mjöl', gram: 0 }]],
          ['För mycket', [{ vara: 'Mjöl', gram: 5001 }]],
          ['För mycket kcal', [{ vara: 'Mjöl', gram: 10, kcal: 901 }]],
          ['Minus kcal', [{ vara: 'Mjöl', gram: 10, kcal: -1 }]],
          ['För mycket protein', [{ vara: 'Mjöl', gram: 10, protein: 100.1 }]],
        ]
        for (const [namn, rader] of fel) await forvantaFel(spara(AGARE, null, namn, rader))
        // Samma vara två gånger, som formuläret stoppar, och en lista som inte är en lista.
        await forvantaFel(spara(AGARE, null, 'Dubbel', [{ vara: 'Ris', gram: 50 }, { vara: 'RIS', gram: 20 }]))
        for (const rader of ['{"vara": "Ris", "gram": 10}', '"Ris"'])
          await forvantaFel(som(AGARE, (tx) => tx.query(`select public.spara_egen_ratt($1, null, 'Inte en lista', $2::jsonb)`, [tur, rader])))
        expect((await db.query(`select 1 from public.ratter where namn in ('Dubbel', 'Inte en lista')`)).rows).toHaveLength(0)
        const id = await spara(AGARE, null, 'y'.repeat(80), [{ vara: 'z'.repeat(80), gram: 5000, kcal: 900, protein: 100 }, { vara: 'Minst', gram: 1, kcal: 0, protein: 0 }])
        expect(await ingredienserI(id)).toHaveLength(2)
      })

      // Handlingslistan: mängd och enhet, frivilligt gram och rätter utan ingredienser.
      const mangderI = async (ratt: string) =>
        (
          await db.query<{ namn: string; mangd: string | null; enhet: string | null; gram_per_portion: number | null }>(
            'select v.namn, i.mangd, i.enhet, i.gram_per_portion from public.ingredienser i join public.varor v on v.id = i.vara_id where i.ratt_id = $1 order by v.namn',
            [ratt],
          )
        ).rows
      const sparaMed = async (namn: string, rader: object[]) =>
        (
          await som(REDIGERARE, (tx) =>
            tx.query<{ id: string }>('select public.spara_egen_ratt($1::uuid, null, $2::text, $3::jsonb) as id', [tur, namn, JSON.stringify(rader)]),
          )
        ).rows[0].id

      it('sparar mängd och enhet, räknar ut gram för g och kg, och låter gram vara frivilligt för andra enheter', async () => {
        const id = await sparaMed('Pannkakor', [
          { vara: 'Vetemjöl', mangd: 0.1, enhet: 'kg' },
          { vara: 'Mjölk till pannkakor', mangd: 3, enhet: 'dl', gram: 300 },
          { vara: 'Ägg', mangd: 1, enhet: 'st' },
          { vara: 'Salt till pannkakor' },
          { vara: 'Smör till pannkakor', mangd: 12.5, enhet: 'g' },
          { vara: 'Kardemumma', mangd: 2, enhet: 'krm' },
        ])
        expect(await mangderI(id)).toEqual([
          { namn: 'Kardemumma', mangd: '2.00', enhet: 'krm', gram_per_portion: null },
          { namn: 'Mjölk till pannkakor', mangd: '3.00', enhet: 'dl', gram_per_portion: 300 },
          { namn: 'Salt till pannkakor', mangd: null, enhet: null, gram_per_portion: null },
          { namn: 'Smör till pannkakor', mangd: '12.50', enhet: 'g', gram_per_portion: 13 },
          { namn: 'Vetemjöl', mangd: '0.10', enhet: 'kg', gram_per_portion: 100 },
          { namn: 'Ägg', mangd: '1.00', enhet: 'st', gram_per_portion: null },
        ])
      })

      it('sparar en rätt utan ingredienser, och tar bort ingredienserna när en rätt sparas utan dem', async () => {
        const id = await sparaMed('Fika hos mormor', [])
        expect(await rattnamn(id)).toBe('Fika hos mormor')
        expect(await mangderI(id)).toEqual([])
        const annan = await sparaMed('Blir tom', [{ vara: 'Russin till tom', mangd: 1, enhet: 'dl' }])
        await som(REDIGERARE, (tx) => tx.query(`select public.spara_egen_ratt($1::uuid, $2::uuid, 'Blir tom', '[]'::jsonb)`, [tur, annan]))
        expect(await mangderI(annan)).toEqual([])
      })

      it('stoppar okända enheter, mängd utan enhet och för mycket i kg', async () => {
        for (const rad of [
          { vara: 'Fel enhet', mangd: 1, enhet: 'kopp' },
          { vara: 'Utan enhet', mangd: 1 },
          { vara: 'Utan mängd', enhet: 'dl' },
          { vara: 'För tungt', mangd: 6, enhet: 'kg' },
          { vara: 'För tungt i gram', mangd: 5001, enhet: 'g' },
          { vara: 'Noll', mangd: 0, enhet: 'st' },
          { vara: 'Avrundas till noll', mangd: 0.004, enhet: 'kg' },
        ])
          await forvantaFel(sparaMed('Stoppas', [rad]))
        expect((await db.query(`select 1 from public.ratter where namn = 'Stoppas'`)).rows).toHaveLength(0)
        const id = await sparaMed('Gränser', [{ vara: 'Precis 5000 g', mangd: 5000, enhet: 'g' }, { vara: 'Avrundas', mangd: 0.125, enhet: 'kg' }])
        // Mängden sparas med två decimaler, och gram räknas från den avrundade mängden.
        expect(await mangderI(id)).toEqual([
          { namn: 'Avrundas', mangd: '0.13', enhet: 'kg', gram_per_portion: 130 },
          { namn: 'Precis 5000 g', mangd: '5000.00', enhet: 'g', gram_per_portion: 5000 },
        ])
      })

      it('nekar läsaren, den som inte är med och en rätt i en annan tur även med en tom lista, och ingredienserna ligger kvar', async () => {
        const id = await sparaMed('Ska ligga kvar', [{ vara: 'Kvar', mangd: 1, enhet: 'dl' }])
        for (const [vem, t] of [[LASARE, tur], [UTOMSTAENDE, tur], [AGARE, annanTur]] as const)
          await forvantaFel(som(vem, (tx) => tx.query(`select public.spara_egen_ratt($1::uuid, $2::uuid, 'Kapad', '[]'::jsonb)`, [t, id])))
        await forvantaFel(som(LASARE, (tx) => tx.query(`select public.spara_egen_ratt($1::uuid, null, 'Läsarens', '[{"vara": "Ris", "mangd": 1, "enhet": "dl"}]'::jsonb)`, [tur])))
        expect(await rattnamn(id)).toBe('Ska ligga kvar')
        expect(await mangderI(id)).toHaveLength(1)
      })

      it('tabellerna kräver att gram stämmer med mängden för g och kg, även utan spara_egen_ratt', async () => {
        const r = await nyRatt(REDIGERARE, tur, 'Direkt i tabellen')
        const v = await nyVara(REDIGERARE, tur, 'Direktvara')
        await forvantaFel(
          som(REDIGERARE, (tx) => tx.query(`insert into public.ingredienser (tur_id, ratt_id, vara_id, mangd, enhet, gram_per_portion) values ($1, $2, $3, 100, 'g', 9999)`, [tur, r, v])),
        )
        const ok = await som(REDIGERARE, (tx) =>
          tx.query(`insert into public.ingredienser (tur_id, ratt_id, vara_id, mangd, enhet, gram_per_portion) values ($1, $2, $3, 2, 'dl', 180)`, [tur, r, v]),
        )
        expect(ok.affectedRows).toBe(1)
      })

      it('redigeraren väljer butiksavdelning för en vara, men läsaren kan inte, och en okänd avdelning stoppas', async () => {
        const ok = await som(REDIGERARE, (tx) => tx.query(`update public.varor set avdelning = 'mejeri' where id = $1`, [vara]))
        expect(ok.affectedRows).toBe(1)
        const nej = await som(LASARE, (tx) => tx.query(`update public.varor set avdelning = 'fryst' where id = $1`, [vara]))
        expect(nej.affectedRows).toBe(0)
        await forvantaFel(som(REDIGERARE, (tx) => tx.query(`update public.varor set avdelning = 'apotek' where id = $1`, [vara])))
      })

      it('nekar läsaren, den som inte är med, påsar ur katalogen och en rätt i en annan tur', async () => {
        const id = await spara(AGARE, null, 'Skyddad', [{ vara: 'Mjöl', gram: 10 }])
        const rad = [{ vara: 'Smuggel', gram: 10 }]
        await forvantaFel(spara(LASARE, null, 'Läsarens rätt', rad))
        await forvantaFel(spara(LASARE, id, 'Kapad', rad))
        await forvantaFel(spara(UTOMSTAENDE, null, 'Inkräktarens rätt', rad))
        await forvantaFel(spara(UTOMSTAENDE, id, 'Kapad', rad))
        await forvantaFel(spara(UTOMSTAENDE, null, 'Inkräktarens rätt', rad, [6, 'middag']))
        const pasratt = (await db.query<{ id: string }>('select id from public.ratter where tur_id = $1 and matprodukt_id is not null', [tur])).rows[0].id
        await forvantaFel(spara(AGARE, pasratt, 'Påsen', rad))
        await forvantaFel(spara(AGARE, id, 'Flyttad', rad, null, annanTur))
        expect(await rattnamn(id)).toBe('Skyddad')
        expect(await ingredienserI(id)).toEqual([{ namn: 'Mjöl', gram_per_portion: 10 }])
        expect((await db.query(`select 1 from public.varor where namn = 'Smuggel'`)).rows).toHaveLength(0)
        expect((await db.query(`select 1 from public.ratter where namn in ('Läsarens rätt', 'Inkräktarens rätt')`)).rows).toHaveLength(0)
      })

      it('använder bara varor i samma tur, också när man kan ändra en annan tur med en vara som heter likadant', async () => {
        const iAnnanTur = await nyVara(AGARE, annanTur, 'Tvillingvara')
        const id = await spara(AGARE, null, 'Tvilling', [{ vara: 'Tvillingvara', gram: 10, kcal: 500 }])
        const annan = await db.query<{ kcal_per_100g: number }>('select kcal_per_100g from public.varor where id = $1', [iAnnanTur])
        expect(annan.rows).toEqual([{ kcal_per_100g: 380 }])
        const i = await db.query<{ tur_id: string }>('select v.tur_id from public.ingredienser i join public.varor v on v.id = i.vara_id where i.ratt_id = $1', [id])
        expect(i.rows).toEqual([{ tur_id: tur }])
      })
    })
  })

  describe('vem bär och vem äter', () => {
    let ratt: string
    const nyRad = async (vem: string, t: string, dag: number, r: string) =>
      (
        await som(vem, (tx) =>
          tx.query<{ id: string }>(`insert into public.maltider (tur_id, dag, maltid, ratt_id) values ($1, $2, 'middag', $3) returning id`, [t, dag, r]),
        )
      ).rows[0].id
    const barsAv = async (rad: string) => (await db.query<{ bars_av: string | null }>('select bars_av from public.maltider where id = $1', [rad])).rows[0]?.bars_av
    const taRatt = async (vem: string, rad: string) =>
      (await som(vem, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [rad]))).rows[0].ok
    const nyAtare = (vem: string, t: string, rad: string, deltagare: string) =>
      som(vem, (tx) => tx.query('insert into public.maltid_atare (tur_id, maltid_id, deltagare_id) values ($1, $2, $3)', [t, rad, deltagare]))

    beforeAll(async () => {
      ratt = await nyRatt(REDIGERARE, tur, 'Bärgryta')
    })

    it('redigeraren väljer vem som bär en rad, men läsaren kan inte ändra den direkt', async () => {
      const rad = await nyRad(REDIGERARE, tur, 4, ratt)
      const ok = await som(REDIGERARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [lisa, rad]))
      expect(ok.affectedRows).toBe(1)
      const nej = await som(LASARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [lasarensDeltagare, rad]))
      expect(nej.affectedRows).toBe(0)
      expect(await barsAv(rad)).toBe(lisa)
    })

    it('den som bär måste vara med i samma tur', async () => {
      const rad = await nyRad(AGARE, tur, 4, ratt)
      const iAnnanTur = await deltagareFor(annanTur, AGARE)
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [iAnnanTur, rad])))
    })

    it('läsaren tar en rad som ingen bär, men inte en som någon annan bär', async () => {
      const ledig = await nyRad(AGARE, tur, 5, ratt)
      const upptagen = await nyRad(AGARE, tur, 5, ratt)
      await som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [redigerarensDeltagare, upptagen]))
      expect(await taRatt(LASARE, ledig)).toBe(true)
      expect(await barsAv(ledig)).toBe(lasarensDeltagare)
      // Att ta en rad man redan bär går också bra.
      expect(await taRatt(LASARE, ledig)).toBe(true)
      expect(await taRatt(LASARE, upptagen)).toBe(false)
      expect(await barsAv(upptagen)).toBe(redigerarensDeltagare)
    })

    it('läsaren släpper en rad hen bär, men inte någon annans', async () => {
      const slapp = async (vem: string, rad: string) =>
        (await som(vem, (tx) => tx.query<{ ok: boolean }>('select public.slapp_ratt($1) as ok', [rad]))).rows[0].ok
      const egen = await nyRad(AGARE, tur, 5, ratt)
      const annans = await nyRad(AGARE, tur, 5, ratt)
      await som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [redigerarensDeltagare, annans]))
      expect(await taRatt(LASARE, egen)).toBe(true)
      expect(await slapp(LASARE, egen)).toBe(true)
      expect(await barsAv(egen)).toBeNull()
      expect(await slapp(LASARE, annans)).toBe(false)
      expect(await barsAv(annans)).toBe(redigerarensDeltagare)
      await forvantaFel(slapp(UTOMSTAENDE, annans))
      await forvantaFel(somAnon((tx) => tx.query('select public.slapp_ratt($1)', [annans])))
    })

    it('maltid_atare: inget för anon, ingen update, och RLS är påslaget', async () => {
      const har = async (roll: string, r: string) =>
        (await db.query<{ ok: boolean }>("select has_table_privilege($1, 'public.maltid_atare', $2) as ok", [roll, r])).rows[0].ok
      for (const r of ['select', 'insert', 'update', 'delete', 'truncate']) expect(await har('anon', r), r).toBe(false)
      expect(await har('authenticated', 'update')).toBe(false)
      expect(await har('authenticated', 'truncate')).toBe(false)
      const rls = await db.query("select relrowsecurity from pg_class where oid = 'public.maltid_atare'::regclass")
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
    })

    it('en person som blir en hund slutar äta rätterna', async () => {
      const rad = await nyRad(AGARE, tur, 8, ratt)
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Blir hund') returning id", [tur]))
      await nyAtare(AGARE, tur, rad, p.rows[0].id)
      await som(AGARE, (tx) => tx.query("update public.deltagare set typ = 'hund' where id = $1", [p.rows[0].id]))
      expect((await db.query('select 1 from public.maltid_atare where deltagare_id = $1', [p.rows[0].id])).rows).toHaveLength(0)
    })

    it('den som inte är med i turen kan inte ta en rad, och anon kan inte anropa ta_ratt', async () => {
      const rad = await nyRad(AGARE, tur, 5, ratt)
      await forvantaFel(taRatt(UTOMSTAENDE, rad))
      await forvantaFel(somAnon((tx) => tx.query('select public.ta_ratt($1)', [rad])))
      expect(await barsAv(rad)).toBeNull()
    })

    it('när den som bär tas bort ur turen blir raden utan bärare och ligger kvar', async () => {
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Tillfällig bärare') returning id`, [tur]))
      const rad = await nyRad(AGARE, tur, 6, ratt)
      await som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [p.rows[0].id, rad]))
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      expect(await barsAv(rad)).toBeNull()
    })

    it('redigeraren väljer vem som äter, läsaren ser det men kan inte ändra, och den som inte är med ser ingenting', async () => {
      const rad = await nyRad(REDIGERARE, tur, 7, ratt)
      await nyAtare(REDIGERARE, tur, rad, lisa)
      await nyAtare(REDIGERARE, tur, rad, agarensDeltagare)
      const ser = await som(LASARE, (tx) => tx.query('select deltagare_id from public.maltid_atare where maltid_id = $1', [rad]))
      expect(ser.rows).toHaveLength(2)
      await forvantaFel(nyAtare(LASARE, tur, rad, lasarensDeltagare))
      const borta = await som(LASARE, (tx) => tx.query('delete from public.maltid_atare where maltid_id = $1', [rad]))
      expect(borta.affectedRows).toBe(0)
      const inget = await som(UTOMSTAENDE, (tx) => tx.query('select 1 from public.maltid_atare where tur_id = $1', [tur]))
      expect(inget.rows).toHaveLength(0)
      await forvantaFel(nyAtare(UTOMSTAENDE, tur, rad, lisa))
      const bort = await som(REDIGERARE, (tx) => tx.query('delete from public.maltid_atare where maltid_id = $1 and deltagare_id = $2', [rad, lisa]))
      expect(bort.affectedRows).toBe(1)
    })

    it('bara personer i samma tur kan äta en rad, och raden måste höra till turen', async () => {
      const rad = await nyRad(AGARE, tur, 7, ratt)
      await forvantaFel(nyAtare(AGARE, tur, rad, hund))
      await forvantaFel(nyAtare(AGARE, tur, rad, await deltagareFor(annanTur, AGARE)))
      const annanRatt = await nyRatt(AGARE, annanTur, 'Annan bärgryta')
      const annanRad = await nyRad(AGARE, annanTur, 1, annanRatt)
      await forvantaFel(nyAtare(AGARE, tur, annanRad, lisa))
      await forvantaFel(nyAtare(AGARE, annanTur, annanRad, lisa))
    })

    it('ätarna försvinner med måltidsraden och med deltagaren', async () => {
      const rad = await nyRad(AGARE, tur, 8, ratt)
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Tillfällig ätare') returning id`, [tur]))
      await nyAtare(AGARE, tur, rad, p.rows[0].id)
      await nyAtare(AGARE, tur, rad, lisa)
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      expect((await db.query('select 1 from public.maltid_atare where maltid_id = $1', [rad])).rows).toHaveLength(1)
      await som(AGARE, (tx) => tx.query('delete from public.maltider where id = $1', [rad]))
      expect((await db.query('select 1 from public.maltid_atare where maltid_id = $1', [rad])).rows).toHaveLength(0)
    })
  })

  describe('avbockning per person i inköpslistan', () => {
    let vara: string
    let pase: string
    const bocka = (vem: string, deltagare: string, kolumn: 'vara_id' | 'ratt_id', id: string, t = tur) =>
      som(vem, (tx) => tx.query(`insert into public.inkop_klart (tur_id, deltagare_id, ${kolumn}) values ($1, $2, $3)`, [t, deltagare, id]))
    const bockar = async (id: string) => (await db.query<{ deltagare_id: string }>('select deltagare_id from public.inkop_klart where vara_id = $1 or ratt_id = $1 order by deltagare_id', [id])).rows.map((r) => r.deltagare_id)

    beforeAll(async () => {
      vara = await nyVara(REDIGERARE, tur, 'Bockvara')
      pase = (await db.query<{ id: string }>('select id from public.ratter where tur_id = $1 and matprodukt_id is not null limit 1', [tur])).rows[0].id
    })

    it('redigeraren bockar av åt vem som helst, och två personer bockar av samma vara var för sig', async () => {
      await bocka(REDIGERARE, lisa, 'vara_id', vara)
      await bocka(REDIGERARE, agarensDeltagare, 'vara_id', vara)
      await bocka(REDIGERARE, lisa, 'ratt_id', pase)
      expect(await bockar(vara)).toEqual([lisa, agarensDeltagare].sort())
      expect(await bockar(pase)).toEqual([lisa])
      // Samma bock två gånger går inte.
      await forvantaFel(bocka(REDIGERARE, lisa, 'vara_id', vara))
      // Redigeraren tar bort någon annans bock.
      const bort = await som(REDIGERARE, (tx) => tx.query('delete from public.inkop_klart where ratt_id = $1 and deltagare_id = $2', [pase, lisa]))
      expect(bort.affectedRows).toBe(1)
    })

    it('bara personer bockar av, och en person som blir hund förlorar sina bockar', async () => {
      await forvantaFel(bocka(AGARE, hund, 'vara_id', vara))
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Blir hund i inköpen') returning id", [tur]))
      await bocka(AGARE, p.rows[0].id, 'vara_id', vara)
      await som(AGARE, (tx) => tx.query("update public.deltagare set typ = 'hund' where id = $1", [p.rows[0].id]))
      expect((await db.query('select 1 from public.inkop_klart where deltagare_id = $1', [p.rows[0].id])).rows).toHaveLength(0)
    })

    it('läsaren ser alla bockar, bockar av och tar bort sin egen, men inte någon annans', async () => {
      const ser = await som(LASARE, (tx) => tx.query('select 1 from public.inkop_klart where tur_id = $1', [tur]))
      expect(ser.rows.length).toBeGreaterThan(0)
      await bocka(LASARE, lasarensDeltagare, 'vara_id', vara)
      await forvantaFel(bocka(LASARE, redigerarensDeltagare, 'vara_id', vara))
      const annans = await som(LASARE, (tx) => tx.query('delete from public.inkop_klart where vara_id = $1 and deltagare_id = $2', [vara, lisa]))
      expect(annans.affectedRows).toBe(0)
      // Läsarens egen rad i en annan tur gäller inte här.
      const kod = await kodFor(annanTur)
      await som(LASARE, (tx) => tx.query('select public.ga_med($1)', [kod]))
      const iAnnan = await deltagareFor(annanTur, LASARE)
      await forvantaFel(bocka(LASARE, iAnnan, 'vara_id', vara))
      // Läsaren lämnar den andra turen igen, så att de andra testerna inte påverkas.
      await som(LASARE, (tx) => tx.query('delete from public.deltagare where id = $1', [iAnnan]))
      const egen = await som(LASARE, (tx) => tx.query('delete from public.inkop_klart where vara_id = $1 and deltagare_id = $2', [vara, lasarensDeltagare]))
      expect(egen.affectedRows).toBe(1)
    })

    it('den som inte är med ser inga bockar och kan inte bocka av, och anon får ingenting', async () => {
      const inget = await som(UTOMSTAENDE, (tx) => tx.query('select 1 from public.inkop_klart where tur_id = $1', [tur]))
      expect(inget.rows).toHaveLength(0)
      await forvantaFel(bocka(UTOMSTAENDE, lisa, 'vara_id', vara))
      const bort = await som(UTOMSTAENDE, (tx) => tx.query('delete from public.inkop_klart where tur_id = $1', [tur]))
      expect(bort.affectedRows).toBe(0)
      await forvantaFel(somAnon((tx) => tx.query('select 1 from public.inkop_klart')))
      const har = async (roll: string, r: string) =>
        (await db.query<{ ok: boolean }>("select has_table_privilege($1, 'public.inkop_klart', $2) as ok", [roll, r])).rows[0].ok
      for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', r), r).toBe(false)
      expect(await har('authenticated', 'update')).toBe(false)
      const rls = await db.query("select relrowsecurity from pg_class where oid = 'public.inkop_klart'::regclass")
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
    })

    it('en bock gäller antingen en vara eller en påse, och allt måste höra till samma tur', async () => {
      await forvantaFel(som(AGARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id) values ($1, $2)', [tur, lisa])))
      await forvantaFel(som(AGARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, vara_id, ratt_id) values ($1, $2, $3, $4)', [tur, lisa, vara, pase])))
      const annanVara = await nyVara(AGARE, annanTur, 'Vara i annan tur')
      await forvantaFel(bocka(AGARE, lisa, 'vara_id', annanVara))
      await forvantaFel(bocka(AGARE, await deltagareFor(annanTur, AGARE), 'vara_id', vara))
    })

    it('bocken försvinner med påsen', async () => {
      const mp = await nyPase('Bockpåse')
      const r = await nyRatt(AGARE, tur, 'Testmat Bockpåse', mp)
      await bocka(AGARE, lisa, 'ratt_id', r)
      await som(AGARE, (tx) => tx.query('delete from public.ratter where id = $1', [r]))
      expect((await db.query('select 1 from public.inkop_klart where ratt_id = $1', [r])).rows).toHaveLength(0)
    })

    it('sparar mängden som bockades av, och bocka_inkop byter bocken i en transaktion med samma rättigheter som tabellen', async () => {
      const v = await nyVara(AGARE, tur, 'Mängdvara')
      const bocka = (vem: string, deltagare: string, klart: boolean, mangd: string) =>
        som(vem, (tx) => tx.query('select public.bocka_inkop($1, $2, $3, null, $4, $5)', [tur, deltagare, v, klart, mangd]))
      const mangder = async () => (await db.query<{ deltagare_id: string; mangd: string }>('select deltagare_id, mangd from public.inkop_klart where vara_id = $1 order by deltagare_id', [v])).rows
      // Läsaren bockar av åt sig själv, och en ny mängd byter ut den gamla bocken.
      await bocka(LASARE, lasarensDeltagare, true, '1 dl')
      await bocka(LASARE, lasarensDeltagare, true, '3 dl')
      expect(await mangder()).toEqual([{ deltagare_id: lasarensDeltagare, mangd: '3 dl' }])
      // En bock ändras inte direkt, inte heller mängden.
      await forvantaFel(som(LASARE, (tx) => tx.query("update public.inkop_klart set mangd = '9 dl' where vara_id = $1", [v])))
      // Läsaren bockar inte åt någon annan, och då blir ingenting borttaget heller.
      await bocka(REDIGERARE, lisa, true, '2 dl')
      await forvantaFel(bocka(LASARE, lisa, true, '5 dl'))
      expect((await mangder()).find((r) => r.deltagare_id === lisa)?.mangd).toBe('2 dl')
      // Redigeraren bockar åt vem som helst och tar bort bocken med klart = false.
      await bocka(REDIGERARE, lasarensDeltagare, false, '')
      expect(await mangder()).toEqual([{ deltagare_id: lisa, mangd: '2 dl' }])
      // Den som inte är med når ingenting, och anon kan inte anropa funktionen.
      await forvantaFel(bocka(UTOMSTAENDE, lisa, true, '1 dl'))
      await forvantaFel(somAnon((tx) => tx.query('select public.bocka_inkop($1, $2, $3, null, true, $4)', [tur, lisa, v, '1 dl'])))
      // Antingen en vara eller en påse, och högst 200 tecken.
      await forvantaFel(som(AGARE, (tx) => tx.query('select public.bocka_inkop($1, $2, null, null, true, $3)', [tur, lisa, '1 dl'])))
      await bocka(AGARE, lisa, true, 'x'.repeat(200))
      await forvantaFel(bocka(AGARE, lisa, true, 'x'.repeat(201)))
      await som(AGARE, (tx) => tx.query('delete from public.varor where id = $1', [v]))
    })

    it('bockarna försvinner med deltagaren och med varan', async () => {
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Tillfällig köpare') returning id", [tur]))
      const v = await nyVara(AGARE, tur, 'Tillfällig bockvara')
      await bocka(AGARE, p.rows[0].id, 'vara_id', vara)
      await bocka(AGARE, lisa, 'vara_id', v)
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      await som(AGARE, (tx) => tx.query('delete from public.varor where id = $1', [v]))
      expect((await db.query('select 1 from public.inkop_klart where deltagare_id = $1 or vara_id = $2', [p.rows[0].id, v])).rows).toHaveLength(0)
    })
  })

  describe('inköpslistan 4b: hemifrån med namn och varor för hand', () => {
    const ny = (vem: string, namn: string, kopare: string | null = null, t = tur) =>
      som(vem, (tx) => tx.query<{ id: string }>('insert into public.inkopsvaror (tur_id, namn, kopare) values ($1, $2, $3) returning id', [t, namn, kopare])).then((r) => r.rows[0].id)
    const hand = async (id: string) => (await db.query<{ klar: boolean; hemifran: string | null; kopare: string | null }>('select klar, hemifran, kopare from public.inkopsvaror where id = $1', [id])).rows[0]

    it('bocka_inkop sparar vem som tar med varan hemifrån, bara en person i samma tur, och läsaren bara på sina egna rader', async () => {
      const v = await nyVara(AGARE, tur, 'Hemifrånvara')
      const bocka = (vem: string, deltagare: string, hemifran: string | null) =>
        som(vem, (tx) => tx.query('select public.bocka_inkop($1, $2, $3, null, true, $4, $5)', [tur, deltagare, v, '1 dl', hemifran]))
      const hemifran = async () => (await db.query<{ deltagare_id: string; hemifran: string | null }>('select deltagare_id, hemifran from public.inkop_klart where vara_id = $1 order by deltagare_id', [v])).rows
      // Läsaren säger att Lisa tar med hens vara hemifrån.
      await bocka(LASARE, lasarensDeltagare, lisa)
      expect(await hemifran()).toEqual([{ deltagare_id: lasarensDeltagare, hemifran: lisa }])
      // Inte på någon annans rad.
      await forvantaFel(bocka(LASARE, lisa, lasarensDeltagare))
      // Inte en hund, och inte någon i en annan tur.
      await forvantaFel(bocka(AGARE, lisa, hund))
      await forvantaFel(bocka(AGARE, lisa, await deltagareFor(annanTur, AGARE)))
      // En äldre app anropar med sex argument och får ingen hemifrån.
      await som(REDIGERARE, (tx) => tx.query('select public.bocka_inkop($1, $2, $3, null, true, $4)', [tur, lisa, v, '1 dl']))
      expect((await hemifran()).find((r) => r.deltagare_id === lisa)?.hemifran).toBeNull()
      // Den som tar med varan tas bort ur turen: bocken försvinner, så att varan blir att köpa igen.
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Har hemma') returning id", [tur]))
      await bocka(AGARE, agarensDeltagare, p.rows[0].id)
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      expect((await hemifran()).some((r) => r.deltagare_id === agarensDeltagare)).toBe(false)
      // En person som blir hund tar inte med något.
      const h = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Blir hund hemma') returning id", [tur]))
      await bocka(AGARE, agarensDeltagare, h.rows[0].id)
      await som(AGARE, (tx) => tx.query("update public.deltagare set typ = 'hund' where id = $1", [h.rows[0].id]))
      expect((await hemifran()).some((r) => r.deltagare_id === agarensDeltagare)).toBe(false)
      expect(await kanAnropa('anon', 'public.bocka_inkop(uuid, uuid, uuid, uuid, boolean, text, uuid)')).toBe(false)
      expect(await kanAnropa('authenticated', 'public.bocka_inkop(uuid, uuid, uuid, uuid, boolean, text, uuid)')).toBe(true)
      await som(AGARE, (tx) => tx.query('delete from public.varor where id = $1', [v]))
    })

    it('ägare och redigerare lägger till, ändrar och tar bort varor för hand, läsaren och den som inte är med inte', async () => {
      const id = await ny(REDIGERARE, 'Batterier', lisa)
      const andra = await som(AGARE, (tx) => tx.query("update public.inkopsvaror set mangd = '4 st', avdelning = 'ovrigt' where id = $1", [id]))
      expect(andra.affectedRows).toBe(1)
      const ser = await som(LASARE, (tx) => tx.query('select namn from public.inkopsvaror where id = $1', [id]))
      expect(ser.rows).toEqual([{ namn: 'Batterier' }])
      await forvantaFel(ny(LASARE, 'Läsarens vara'))
      const lasare = await som(LASARE, (tx) => tx.query("update public.inkopsvaror set namn = 'Ändrad' where id = $1", [id]))
      expect(lasare.affectedRows).toBe(0)
      const lasareBort = await som(LASARE, (tx) => tx.query('delete from public.inkopsvaror where id = $1', [id]))
      expect(lasareBort.affectedRows).toBe(0)
      const inget = await som(UTOMSTAENDE, (tx) => tx.query('select 1 from public.inkopsvaror where tur_id = $1', [tur]))
      expect(inget.rows).toHaveLength(0)
      await forvantaFel(ny(UTOMSTAENDE, 'Stöld'))
      const utom = await som(UTOMSTAENDE, (tx) => tx.query('delete from public.inkopsvaror where id = $1', [id]))
      expect(utom.affectedRows).toBe(0)
      const utomAndra = await som(UTOMSTAENDE, (tx) => tx.query("update public.inkopsvaror set namn = 'x' where id = $1", [id]))
      expect(utomAndra.affectedRows).toBe(0)
      // En vara flyttas aldrig till en annan tur, inte ens av den som är ägare i båda.
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.inkopsvaror set tur_id = $2 where id = $1', [id, annanTur])))
      await forvantaFel(somAnon((tx) => tx.query('select 1 from public.inkopsvaror')))
      const har = async (roll: string, r: string) =>
        (await db.query<{ ok: boolean }>("select has_table_privilege($1, 'public.inkopsvaror', $2) as ok", [roll, r])).rows[0].ok
      for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', r), r).toBe(false)
      const rls = await db.query("select relrowsecurity from pg_class where oid = 'public.inkopsvaror'::regclass")
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
      const bort = await som(REDIGERARE, (tx) => tx.query('delete from public.inkopsvaror where id = $1', [id]))
      expect(bort.affectedRows).toBe(1)
    })

    it('köparen, även en läsare, bockar av sin egen vara och säger vem som tar med den, men inte någon annans', async () => {
      const egen = await ny(AGARE, 'Tändstickor', lasarensDeltagare)
      const annans = await ny(AGARE, 'Gasol', lisa)
      const bocka = (vem: string, id: string, klar: boolean, hemifran: string | null) =>
        som(vem, (tx) => tx.query<{ ok: boolean }>('select public.bocka_inkopsvara($1, $2, $3) as ok', [id, klar, hemifran])).then((r) => r.rows[0].ok)
      expect(await bocka(LASARE, egen, true, null)).toBe(true)
      expect(await hand(egen)).toMatchObject({ klar: true, hemifran: null })
      expect(await bocka(LASARE, egen, false, lisa)).toBe(true)
      expect(await hand(egen)).toMatchObject({ klar: false, hemifran: lisa, kopare: lasarensDeltagare })
      expect(await bocka(LASARE, annans, true, null)).toBe(false)
      expect(await hand(annans)).toMatchObject({ klar: false })
      expect(await bocka(UTOMSTAENDE, egen, true, null)).toBe(false)
      // Bara en person i samma tur tar med något.
      await forvantaFel(bocka(LASARE, egen, false, hund))
      await forvantaFel(bocka(LASARE, egen, false, await deltagareFor(annanTur, AGARE)))
      await forvantaFel(somAnon((tx) => tx.query('select public.bocka_inkopsvara($1, true, null)', [egen])))
      expect(await kanAnropa('anon', 'public.bocka_inkopsvara(uuid, boolean, uuid)')).toBe(false)
    })

    it('en köpare med konto som tas bort ur turen ser inte varorna och kan inte bocka av dem längre', async () => {
      const t = await skapaTur(AGARE, 'Tur där köparen lämnar')
      const kod = await kodFor(t)
      await som(LASARE, (tx) => tx.query('select public.ga_med($1)', [kod]))
      const d = await deltagareFor(t, LASARE)
      const id = await ny(AGARE, 'Kvar efter köparen', d, t)
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [d]))
      expect((await som(LASARE, (tx) => tx.query('select 1 from public.inkopsvaror where tur_id = $1', [t]))).rows).toHaveLength(0)
      const ok = await som(LASARE, (tx) => tx.query<{ ok: boolean }>('select public.bocka_inkopsvara($1, true, null) as ok', [id]))
      expect(ok.rows[0].ok).toBe(false)
      expect(await hand(id)).toMatchObject({ klar: false, kopare: null })
      await som(AGARE, (tx) => tx.query('delete from public.turer where id = $1', [t]))
    })

    it('en tur har högst 200 varor för hand, och den gamla bocka_inkop med sex argument finns inte kvar', async () => {
      const t = await skapaTur(AGARE, 'Tur med många varor')
      await db.query("insert into public.inkopsvaror (tur_id, namn) select $1, 'Vara ' || n from generate_series(1, 200) n", [t])
      await forvantaFel(ny(AGARE, 'En för mycket', null, t))
      await som(AGARE, (tx) => tx.query('delete from public.turer where id = $1', [t]))
      const gammal = await db.query<{ finns: boolean }>("select to_regprocedure('public.bocka_inkop(uuid,uuid,uuid,uuid,boolean,text)') is not null as finns")
      expect(gammal.rows[0].finns).toBe(false)
    })

    it('köparen och den som tar med är personer i samma tur, och blir tomma när de tas bort eller blir hundar', async () => {
      await forvantaFel(ny(AGARE, 'Hundköp', hund))
      await forvantaFel(ny(AGARE, 'Fel tur', await deltagareFor(annanTur, AGARE)))
      await forvantaFel(som(AGARE, (tx) => tx.query("insert into public.inkopsvaror (tur_id, namn, avdelning) values ($1, 'Okänd', 'apotek')", [tur])))
      await forvantaFel(som(AGARE, (tx) => tx.query("insert into public.inkopsvaror (tur_id, namn) values ($1, '  ')", [tur])))
      await forvantaFel(som(AGARE, (tx) => tx.query('insert into public.inkopsvaror (tur_id, namn) values ($1, $2)', [tur, 'x'.repeat(81)])))
      await forvantaFel(som(AGARE, (tx) => tx.query("insert into public.inkopsvaror (tur_id, namn, mangd) values ($1, 'Lång', $2)", [tur, 'x'.repeat(41)])))
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Tillfällig handlare') returning id", [tur]))
      const h = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Blir hund och handlar') returning id", [tur]))
      const a = await ny(AGARE, 'Tillfällig vara', p.rows[0].id)
      const b = await ny(AGARE, 'Hundvara', h.rows[0].id)
      await som(AGARE, (tx) => tx.query('update public.inkopsvaror set hemifran = $2 where id = $1', [a, h.rows[0].id]))
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      expect(await hand(a)).toMatchObject({ kopare: null, hemifran: h.rows[0].id })
      await som(AGARE, (tx) => tx.query("update public.deltagare set typ = 'hund' where id = $1", [h.rows[0].id]))
      expect(await hand(a)).toMatchObject({ kopare: null, hemifran: null })
      expect(await hand(b)).toMatchObject({ kopare: null })
    })

    it('avdelningarna för varor för hand är desamma som i src/moduler/mat/logik/handla.ts', async () => {
      const r = await db.query<{ def: string }>(
        "select pg_get_constraintdef(c.oid) as def from pg_constraint c where c.conrelid = 'public.inkopsvaror'::regclass and pg_get_constraintdef(c.oid) like '%avdelning%'",
      )
      const nycklar = [...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])
      expect(nycklar).toEqual(AVDELNINGAR.map((a) => a.nyckel))
    })

    it('varorna för hand försvinner med turen', async () => {
      const t = await skapaTur(AGARE, 'Tur med varor för hand')
      await ny(AGARE, 'Följer med turen', null, t)
      await som(AGARE, (tx) => tx.query('delete from public.turer where id = $1', [t]))
      expect((await db.query('select 1 from public.inkopsvaror where tur_id = $1', [t])).rows).toHaveLength(0)
    })
  })

  describe('MinVandrings recept', () => {
    const TABELLER = ['public.receptkatalog', 'public.receptkatalog_ingredienser', 'public.receptkatalog_steg']

    it('inloggade läser recepten med ingredienser och steg från seeden', async () => {
      const r = await som(LASARE, (tx) => tx.query<{ n: number }>('select count(*)::int as n from public.receptkatalog'))
      expect(r.rows[0].n).toBe(29)
      // Alla recept har bild efter seeden receptkatalog_bilder.
      const b = await som(LASARE, (tx) => tx.query<{ n: number }>('select count(*)::int as n from public.receptkatalog where bild'))
      expect(b.rows[0].n).toBe(29)
      const i = await som(LASARE, (tx) =>
        tx.query<{ ingrediens: string; livsmedel_nummer: number | null }>("select ingrediens, livsmedel_nummer from public.receptkatalog_ingredienser where recept_id = 'aprikosgrot' order by ordning limit 2"),
      )
      expect(i.rows).toEqual([
        { ingrediens: 'Snabbhavregryn', livsmedel_nummer: 702 },
        { ingrediens: 'Mjölkpulver', livsmedel_nummer: 4537 },
      ])
      const s = await som(UTOMSTAENDE, (tx) => tx.query<{ n: number }>("select count(*)::int as n from public.receptkatalog_steg where recept_id = 'aprikosgrot'"))
      expect(s.rows[0].n).toBeGreaterThan(0)
    })

    it('gram läses av inloggade, ändras inte via API:t och anges bara när enheten inte är g eller kg', async () => {
      const r = await som(LASARE, (tx) => tx.query<{ gram: string | null }>("select gram from public.receptkatalog_ingredienser where recept_id = 'aprikosgrot' and ordning = 1"))
      expect(r.rows).toEqual([{ gram: '33.4' }])
      const u = await som(AGARE, (tx) => tx.query("update public.receptkatalog_ingredienser set gram = 90 where recept_id = 'aprikosgrot'")).catch(() => null)
      expect(u?.affectedRows ?? 0).toBe(0)
      // Som migreringen: grams gränser och att g och kg inte har gram.
      expect((await db.query<{ ok: boolean }>("select has_column_privilege('authenticated', 'public.receptkatalog_ingredienser', 'gram', 'update') as ok")).rows[0].ok).toBe(false)
      await forvantaFel(db.query("update public.receptkatalog_ingredienser set gram = 0 where recept_id = 'aprikosgrot' and ordning = 1"))
      await forvantaFel(db.query("update public.receptkatalog_ingredienser set gram = 20000.1 where recept_id = 'aprikosgrot' and ordning = 1"))
      await db.query('begin')
      try {
        await db.query("update public.receptkatalog_ingredienser set gram = 20000 where recept_id = 'aprikosgrot' and ordning = 1")
        await db.query("update public.receptkatalog_ingredienser set gram = 90 where recept_id = 'aprikosgrot' and ordning = 1")
        await forvantaFel(db.query("update public.receptkatalog_ingredienser set mangd = 90, enhet = 'g' where recept_id = 'aprikosgrot' and ordning = 1"))
      } finally {
        await db.query('rollback')
      }
    })

    it('ingen ändrar via API:t, anon når ingenting och RLS är påslaget', async () => {
      await forvantaFel(
        som(AGARE, (tx) =>
          tx.query(
            "insert into public.receptkatalog (id, namn, maltid, portioner, kok_kravs, torkning_hemma, beskrivning, mangder, inspirerat_av, inspirerat_av_url, status) values ('eget', 'Eget', 'middag', 1, true, false, 'Text', 'egna', 'Någon', 'https://x.se', 'testat')",
          ),
        ),
      )
      const u = await som(AGARE, (tx) => tx.query("update public.receptkatalog set status = 'testat' where id = 'aprikosgrot'")).catch(() => null)
      expect(u?.affectedRows ?? 0).toBe(0)
      await forvantaFel(som(AGARE, (tx) => tx.query("delete from public.receptkatalog_steg where recept_id = 'aprikosgrot'")))
      for (const t of TABELLER) {
        await forvantaFel(somAnon((tx) => tx.query(`select 1 from ${t}`)))
        const har = async (roll: string, r: string) => (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, t, r])).rows[0].ok
        for (const r of ['insert', 'update', 'delete', 'truncate']) expect(await har('authenticated', r), `${t} ${r}`).toBe(false)
        for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', r), `${t} ${r}`).toBe(false)
        const rls = await db.query('select relrowsecurity from pg_class where oid = $1::regclass', [t])
        expect(rls.rows, t).toEqual([{ relrowsecurity: true }])
      }
    })

    it('mängd och enhet hör ihop, och en ingrediens kopplas till högst ett livsmedel eller en vara', async () => {
      const ny = (varden: string) =>
        db.query(`insert into public.receptkatalog_ingredienser (recept_id, ordning, ingrediens, mangd, enhet, packas, livsmedel_nummer, varukatalog_id) values ('aprikosgrot', 90, 'Test', ${varden})`)
      await forvantaFel(ny("2, null, 'hemma', null, null"))
      await forvantaFel(ny("null, 'g', 'hemma', null, null"))
      await forvantaFel(ny("2, 'liter', 'hemma', null, null"))
      const vara = (
        await db.query<{ id: string }>("insert into public.varukatalog (marke, namn, kategori, forpackning_g, kcal_per_100g, kalla) values ('Test', 'Receptvara båda', 'brod', 100, 100, 'https://x.se') returning id")
      ).rows[0].id
      await forvantaFel(ny(`2, 'g', 'hemma', 702, '${vara}'`))
    })

    it('stoppar fel id, packas, plats, tid och portioner', async () => {
      const recept = (id: string, portioner: number) =>
        db.query(
          `insert into public.receptkatalog (id, namn, maltid, portioner, kok_kravs, torkning_hemma, beskrivning, mangder, inspirerat_av, inspirerat_av_url, status) values ($1, 'Test', 'middag', $2, true, false, 'Text', 'egna', 'Någon', 'https://x.se', 'otestat')`,
          [id, portioner],
        )
      await forvantaFel(recept('Stor_Bokstav', 1))
      await forvantaFel(recept('noll-portioner', 0))
      await forvantaFel(recept('for-manga', 51))
      await forvantaFel(db.query("insert into public.receptkatalog_ingredienser (recept_id, ordning, ingrediens, packas) values ('aprikosgrot', 91, 'Test', 'annat')"))
      const steg = (plats: string, tid: string) => db.query("insert into public.receptkatalog_steg (recept_id, steg_nr, var, steg, tid_min) values ('aprikosgrot', 90, $1, 'Test', $2)", [plats, tid])
      await forvantaFel(steg('hem', '5'))
      // Ett intervall skrivs med kort streck, inte med bindestreck.
      await forvantaFel(steg('turen', '5-10'))
    })

    it('kopplingen blir tom när livsmedlet försvinner, och ingredienserna försvinner med receptet', async () => {
      await db.query("insert into public.livsmedel (nummer, namn) values (999901, 'Testlivsmedel')")
      await db.query(
        "insert into public.receptkatalog (id, namn, maltid, portioner, kok_kravs, torkning_hemma, beskrivning, mangder, inspirerat_av, inspirerat_av_url, status) values ('testrecept', 'Test', 'middag', 1, true, false, 'Text', 'egna', 'Någon', 'https://x.se', 'otestat')",
      )
      await db.query("insert into public.receptkatalog_ingredienser (recept_id, ordning, ingrediens, packas, livsmedel_nummer) values ('testrecept', 1, 'Test', 'hemma', 999901)")
      await db.query("insert into public.receptkatalog_steg (recept_id, steg_nr, var, steg, tid_min) values ('testrecept', 1, 'turen', 'Koka.', '5–10')")
      const vara = (
        await db.query<{ id: string }>("insert into public.varukatalog (marke, namn, kategori, forpackning_g, kcal_per_100g, kalla) values ('Test', 'Receptvara', 'brod', 100, 100, 'https://x.se') returning id")
      ).rows[0].id
      await db.query("insert into public.receptkatalog_ingredienser (recept_id, ordning, ingrediens, packas, varukatalog_id) values ('testrecept', 2, 'Vara', 'hemma', $1)", [vara])
      await db.query('delete from public.livsmedel where nummer = 999901')
      await db.query('delete from public.varukatalog where id = $1', [vara])
      const k = await db.query("select livsmedel_nummer, varukatalog_id from public.receptkatalog_ingredienser where recept_id = 'testrecept' order by ordning")
      expect(k.rows).toEqual([
        { livsmedel_nummer: null, varukatalog_id: null },
        { livsmedel_nummer: null, varukatalog_id: null },
      ])
      await db.query("delete from public.receptkatalog where id = 'testrecept'")
      const kvar = await db.query("select 1 from public.receptkatalog_ingredienser where recept_id = 'testrecept' union all select 1 from public.receptkatalog_steg where recept_id = 'testrecept'")
      expect(kvar.rows).toEqual([])
    })
  })

  describe('varukatalogen', () => {
    let vk: string
    const nyVaruKatalograd = async (namn: string, allergener = "array['gluten']::text[]") =>
      (
        await db.query<{ id: string }>(
          `insert into public.varukatalog (marke, namn, kategori, forpackning_g, kcal_per_100g, allergener, kalla) values ('Testbröd', $1, 'brod', 375, 280, ${allergener}, 'https://exempel.se') returning id`,
          [namn],
        )
      ).rows[0].id

    beforeAll(async () => {
      vk = await nyVaruKatalograd('Sarek')
    })

    it('inloggade läser, ingen ändrar via API:t och anon når ingenting', async () => {
      const r = await som(LASARE, (tx) => tx.query('select namn from public.varukatalog where id = $1', [vk]))
      expect(r.rows).toEqual([{ namn: 'Sarek' }])
      await forvantaFel(som(AGARE, (tx) => tx.query(`insert into public.varukatalog (marke, namn, kategori, forpackning_g, kcal_per_100g, kalla) values ('X', 'Y', 'brod', 1, 1, 'https://x.se')`)))
      const u = await som(AGARE, (tx) => tx.query("update public.varukatalog set namn = 'Ändrad' where id = $1", [vk])).catch(() => null)
      expect(u?.affectedRows ?? 0).toBe(0)
      await forvantaFel(somAnon((tx) => tx.query('select 1 from public.varukatalog')))
      const har = async (roll: string, r: string) =>
        (await db.query<{ ok: boolean }>("select has_table_privilege($1, 'public.varukatalog', $2) as ok", [roll, r])).rows[0].ok
      for (const r of ['insert', 'update', 'delete', 'truncate']) expect(await har('authenticated', r), r).toBe(false)
      for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', r), r).toBe(false)
      const rls = await db.query("select relrowsecurity from pg_class where oid = 'public.varukatalog'::regclass")
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
      // Samma märke och namn två gånger går inte, oavsett stora och små bokstäver.
      await forvantaFel(nyVaruKatalograd('SAREK'))
    })

    it('sorten är en av nycklarna eller tom, och seeden har fyllt i den', async () => {
      await forvantaFel(db.query("update public.varukatalog set sort = 'Choklad' where id = $1", [vk]))
      await db.query("update public.varukatalog set sort = 'chips' where id = $1", [vk])
      await db.query('update public.varukatalog set sort = null where id = $1', [vk])
      const daim = await som(LASARE, (tx) => tx.query<{ sort: string }>("select sort from public.varukatalog where marke = 'Marabou' and namn = 'Daim 28 g'"))
      expect(daim.rows).toEqual([{ sort: 'choklad' }])
      const u = await som(AGARE, (tx) => tx.query("update public.varukatalog set sort = 'godis' where id = $1", [vk])).catch(() => null)
      expect(u?.affectedRows ?? 0).toBe(0)
    })

    it('spara_egen_ratt sparar kopplingen på varan, och null tar bort den', async () => {
      const spara = (rader: object[]) =>
        som(REDIGERARE, (tx) => tx.query<{ id: string }>('select public.spara_egen_ratt($1, null, $2, $3::jsonb) as id', [tur, `Rätt ${crypto.randomUUID().slice(0, 6)}`, JSON.stringify(rader)]))
      await spara([{ vara: 'Testbröd Sarek', gram: 60, kcal: 280, protein: 9.8, varukatalog: vk }])
      const koppling = async () => (await db.query<{ varukatalog_id: string | null }>("select varukatalog_id from public.varor where tur_id = $1 and namn = 'Testbröd Sarek'", [tur])).rows[0].varukatalog_id
      expect(await koppling()).toBe(vk)
      // Utan nyckeln behålls kopplingen.
      await spara([{ vara: 'Testbröd Sarek', gram: 60, kcal: 280, protein: 9.8 }])
      expect(await koppling()).toBe(vk)
      await spara([{ vara: 'Testbröd Sarek', gram: 60, kcal: 280, protein: 9.8, varukatalog: null }])
      expect(await koppling()).toBeNull()
    })

    it('spara_recept sparar kopplingen på raden, och kopplingen blir tom när varan försvinner ur katalogen', async () => {
      const borta = await nyVaruKatalograd('Försvinner')
      const id = (
        await som(LASARE, (tx) =>
          tx.query<{ id: string }>('select public.spara_recept(null, $1, $2::jsonb) as id', ['Recept med katalogvara', JSON.stringify([{ vara: 'Testbröd Försvinner', mangd: 60, enhet: 'g', kcal: 280, varukatalog: borta }])]),
        )
      ).rows[0].id
      const rad = async () => (await db.query<{ varukatalog_id: string | null }>('select varukatalog_id from public.receptrader where recept_id = $1', [id])).rows[0].varukatalog_id
      expect(await rad()).toBe(borta)
      await db.query('delete from public.varukatalog where id = $1', [borta])
      expect(await rad()).toBeNull()
    })

    it('bara ägare och redigerare kopplar en vara i turen, och ingen kopplar någon annans receptrad', async () => {
      const v = await nyVara(AGARE, tur, 'Kopplingsvara')
      for (const vem of [LASARE, UTOMSTAENDE]) {
        const u = await som(vem, (tx) => tx.query('update public.varor set varukatalog_id = $1 where id = $2', [vk, v]))
        expect(u.affectedRows, vem).toBe(0)
      }
      await forvantaFel(som(LASARE, (tx) => tx.query('select public.spara_egen_ratt($1, null, $2, $3::jsonb)', [tur, 'Läsarens rätt', JSON.stringify([{ vara: 'Y', gram: 10, varukatalog: vk }])])))
      const ok = await som(REDIGERARE, (tx) => tx.query('update public.varor set varukatalog_id = $1 where id = $2', [vk, v]))
      expect(ok.affectedRows).toBe(1)
      // Lisas recept går inte att koppla för någon annan.
      const recept = (await som(LASARE, (tx) => tx.query<{ id: string }>('select public.spara_recept(null, $1, $2::jsonb) as id', ['Läsarens recept', JSON.stringify([{ vara: 'X', mangd: 10, enhet: 'g' }])]))).rows[0].id
      const annan = await som(UTOMSTAENDE, (tx) => tx.query('update public.receptrader set varukatalog_id = $1 where recept_id = $2', [vk, recept]))
      expect(annan.affectedRows).toBe(0)
    })

    it('spara_egen_ratt sparar kopplingen, så att den inte försvinner om en äldre version av funktionen körs efteråt', async () => {
      const def = await db.query<{ prosrc: string }>("select prosrc from pg_proc where proname = 'spara_egen_ratt'")
      expect(def.rows).toHaveLength(1)
      expect(def.rows[0].prosrc).toContain('varukatalog_id')
    })

    it('en koppling till en vara som inte finns stoppas', async () => {
      await forvantaFel(
        som(REDIGERARE, (tx) =>
          tx.query('select public.spara_egen_ratt($1, null, $2, $3::jsonb)', [tur, 'Rätt med okänd vara', JSON.stringify([{ vara: 'Okänd', gram: 10, varukatalog: crypto.randomUUID() }])]),
        ),
      )
    })
  })

  describe('reglerna från felsökningen av matdelen', () => {
    let egen: string
    let paseRatt: string
    let rad: string
    let vara: string
    let ingrediens: string

    beforeAll(async () => {
      egen = await nyRatt(AGARE, tur, 'Regelgryta')
      vara = await nyVara(AGARE, tur, 'Regelvara')
      await nyIngrediens(AGARE, tur, egen, vara)
      ingrediens = (await db.query<{ id: string }>('select id from public.ingredienser where ratt_id = $1', [egen])).rows[0].id
      paseRatt = await nyRatt(AGARE, tur, 'Testmat Regelpåse', await nyPase('Regelpåse'))
      rad = (
        await som(AGARE, (tx) => tx.query<{ id: string }>(`insert into public.maltider (tur_id, dag, maltid, ratt_id) values ($1, 2, 'lunch', $2) returning id`, [tur, egen]))
      ).rows[0].id
    })

    it('bara personer bär en rad, och en person som blir hund släpper raderna hen bar', async () => {
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [hund, rad])))
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Blir hund och bär') returning id", [tur]))
      await som(AGARE, (tx) => tx.query('update public.maltider set bars_av = $1 where id = $2', [p.rows[0].id, rad]))
      // Redigeraren ändrar typen på en person utan konto, och raden blir utan bärare.
      await som(REDIGERARE, (tx) => tx.query("update public.deltagare set typ = 'hund' where id = $1", [p.rows[0].id]))
      expect((await db.query('select bars_av from public.maltider where id = $1', [rad])).rows).toEqual([{ bars_av: null }])
    })

    it('ta_ratt och slapp_ratt med tomt id ger fel, och redigerare och ägare tar en rad själva', async () => {
      await forvantaFel(som(LASARE, (tx) => tx.query('select public.ta_ratt(null)')))
      await forvantaFel(som(LASARE, (tx) => tx.query('select public.slapp_ratt(null)')))
      const ta = async (vem: string) => (await som(vem, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [rad]))).rows[0].ok
      expect(await ta(REDIGERARE)).toBe(true)
      // Ägaren tar inte en rad som redigeraren bär.
      expect(await ta(AGARE)).toBe(false)
      await som(REDIGERARE, (tx) => tx.query('select public.slapp_ratt($1)', [rad]))
      expect(await ta(AGARE)).toBe(true)
      await som(AGARE, (tx) => tx.query('select public.slapp_ratt($1)', [rad]))
    })

    it('en bock på en rätt gäller bara påsar, och läsaren bockar av en påse åt sig själv', async () => {
      await forvantaFel(som(AGARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, ratt_id) values ($1, $2, $3)', [tur, lisa, egen])))
      await som(LASARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, ratt_id) values ($1, $2, $3)', [tur, lasarensDeltagare, paseRatt]))
      expect((await db.query('select 1 from public.inkop_klart where ratt_id = $1 and deltagare_id = $2', [paseRatt, lasarensDeltagare])).rows).toHaveLength(1)
    })

    it('en påse får inga ingredienser, och en rätt med ingredienser blir ingen påse', async () => {
      await forvantaFel(som(AGARE, (tx) => tx.query('insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values ($1, $2, $3, 50)', [tur, paseRatt, vara])))
      await forvantaFel(som(AGARE, async (tx) => tx.query('update public.ratter set matprodukt_id = (select matprodukt_id from public.ratter where id = $2) where id = $1', [egen, paseRatt])))
    })

    it('gränserna för gram, kcal och protein gäller också utan spara_egen_ratt', async () => {
      for (const gram of [0, 5001, 2_000_000_000]) {
        await forvantaFel(som(AGARE, (tx) => tx.query('update public.ingredienser set gram_per_portion = $1 where id = $2', [gram, ingrediens])))
      }
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.varor set kcal_per_100g = 901 where id = $1', [vara])))
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.varor set protein_per_100g = 100.5 where id = $1', [vara])))
      const ok = await som(AGARE, (tx) => tx.query('update public.varor set kcal_per_100g = 900, protein_per_100g = 100 where id = $1', [vara]))
      expect(ok.affectedRows).toBe(1)
    })

    it('läsaren ändrar inte rätter, ingredienser eller måltider, och den som inte är med ändrar och tar bort ingenting', async () => {
      for (const [sql, params] of [
        ["update public.ratter set namn = 'Läsarens' where id = $1", [egen]],
        ['update public.ingredienser set gram_per_portion = 10 where id = $1', [ingrediens]],
        ['update public.maltider set dag = 3 where id = $1', [rad]],
      ] as const) {
        const r = await som(LASARE, (tx) => tx.query(sql, [...params]))
        expect(r.affectedRows, sql).toBe(0)
      }
      for (const tabell of ['ratter', 'varor', 'ingredienser', 'maltider']) {
        const u = await som(UTOMSTAENDE, (tx) => tx.query(`update public.${tabell} set tur_id = tur_id where tur_id = $1`, [tur]))
        const d = await som(UTOMSTAENDE, (tx) => tx.query(`delete from public.${tabell} where tur_id = $1`, [tur]))
        expect([u.affectedRows, d.affectedRows], tabell).toEqual([0, 0])
      }
    })

    it('redigeraren flyttar inte en rad till en tur hen inte är med i', async () => {
      const ingen = await skapaTur(UTOMSTAENDE, 'Utomståendes tur')
      for (const [tabell, id] of [
        ['ratter', egen],
        ['varor', vara],
        ['maltider', rad],
      ] as const) {
        await forvantaFel(som(REDIGERARE, (tx) => tx.query(`update public.${tabell} set tur_id = $1 where id = $2`, [ingen, id])).then((r) => {
          if (r.affectedRows === 0) throw new Error('stoppad')
        }))
      }
    })

    it('ratter.ansvarig blir tom när deltagaren tas bort', async () => {
      const p = await som(AGARE, (tx) => tx.query<{ id: string }>("insert into public.deltagare (tur_id, namn) values ($1, 'Ansvarig en stund') returning id", [tur]))
      await som(AGARE, (tx) => tx.query('update public.ratter set ansvarig = $1 where id = $2', [p.rows[0].id, paseRatt]))
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [p.rows[0].id]))
      expect((await db.query('select ansvarig from public.ratter where id = $1', [paseRatt])).rows).toEqual([{ ansvarig: null }])
    })

    it('matkatalogen går inte att ändra för inloggade, och anon når inte kostbehoven', async () => {
      const har = async (roll: string, tabell: string, r: string) =>
        (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, tabell, r])).rows[0].ok
      for (const r of ['insert', 'update', 'delete', 'truncate']) expect(await har('authenticated', 'public.matprodukter', r), r).toBe(false)
      for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', 'public.kostbehov', r), r).toBe(false)
    })

    it('bockarna försvinner när turen raderas', async () => {
      const t = await skapaTur(AGARE, 'Tur som raderas med bockar')
      const v = await nyVara(AGARE, t, 'Bockvara som försvinner')
      const d = await deltagareFor(t, AGARE)
      await som(AGARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, vara_id) values ($1, $2, $3)', [t, d, v]))
      await som(AGARE, (tx) => tx.query('delete from public.turer where id = $1', [t]))
      expect((await db.query('select 1 from public.inkop_klart where tur_id = $1', [t])).rows).toHaveLength(0)
    })
  })

  describe('kostbehov', () => {
    // Samtycket sparas som en tidpunkt när personen själv sparar sina kostbehov.
    const satt = (vem: string, deltagare: string, utan = `array['gluten']`) =>
      som(vem, (tx) =>
        tx.query(`insert into public.kostbehov (deltagare_id, utan, samtycke_tid) values ($1, ${utan}, now())`, [deltagare]),
      )
    const andra = (vem: string, deltagare: string) =>
      som(vem, (tx) => tx.query('update public.kostbehov set vegansk = true, vegetarisk = true where deltagare_id = $1', [deltagare]))
    const taBort = (vem: string, deltagare: string) => som(vem, (tx) => tx.query('delete from public.kostbehov where deltagare_id = $1', [deltagare]))
    const nyPlatshallare = async (namn: string) => {
      const r = await som(AGARE, (tx) => tx.query<{ id: string }>('insert into public.deltagare (tur_id, namn) values ($1, $2) returning id', [tur, namn]))
      return r.rows[0].id
    }

    beforeAll(async () => {
      await satt(REDIGERARE, redigerarensDeltagare)
      await satt(AGARE, agarensDeltagare)
    })

    it('tar laktos bredvid allergenerna, men inget annat, och glutenfri och laktosfri kan inte bli sanna igen', async () => {
      await taBort(LASARE, lasarensDeltagare)
      await satt(LASARE, lasarensDeltagare, `array['laktos', 'mjolk']`)
      const r = await db.query<{ utan: string[] }>('select utan from public.kostbehov where deltagare_id = $1', [lasarensDeltagare])
      expect(r.rows[0].utan).toEqual(['laktos', 'mjolk'])
      await forvantaFel(som(LASARE, (tx) => tx.query(`update public.kostbehov set utan = array['laktosfri'] where deltagare_id = $1`, [lasarensDeltagare])))
      await forvantaFel(som(LASARE, (tx) => tx.query('update public.kostbehov set glutenfri = true where deltagare_id = $1', [lasarensDeltagare])))
      await forvantaFel(som(LASARE, (tx) => tx.query('update public.kostbehov set laktosfri = true where deltagare_id = $1', [lasarensDeltagare])))
      // Påsarna har kvar EU:s 14 allergener, utan laktos.
      await forvantaFel(db.query(`select array['laktos']::public.allergenlista`))
      await taBort(LASARE, lasarensDeltagare)
    })

    it('var och en kan ange, ändra och ta bort sina egna, även läsaren', async () => {
      await satt(LASARE, lasarensDeltagare, `array['notter']`)
      expect((await andra(LASARE, lasarensDeltagare)).affectedRows).toBe(1)
      expect((await taBort(LASARE, lasarensDeltagare)).affectedRows).toBe(1)
      await satt(LASARE, lasarensDeltagare, `array['notter']`)
    })

    it('får alltid en tidpunkt för samtycket, satt av databasen', async () => {
      const kod = await kodFor(tur)
      await som(NYKOMLING, (tx) => tx.query('select public.ga_med($1)', [kod]))
      const nykomling = await deltagareFor(tur, NYKOMLING)
      await som(NYKOMLING, (tx) => tx.query('insert into public.kostbehov (deltagare_id, vegetarisk) values ($1, true)', [nykomling]))
      await som(REDIGERARE, (tx) => tx.query('update public.kostbehov set samtycke_tid = null where deltagare_id = $1', [redigerarensDeltagare]))
      const r = await db.query<{ satt: boolean }>('select bool_and(samtycke_tid is not null) as satt from public.kostbehov where deltagare_id = any($1)', [
        [nykomling, redigerarensDeltagare],
      ])
      expect(r.rows).toEqual([{ satt: true }])
    })

    it('alla i turen ser dem, men ingen utanför', async () => {
      for (const vem of [AGARE, REDIGERARE, LASARE]) {
        const r = await som(vem, (tx) => tx.query('select deltagare_id from public.kostbehov where deltagare_id = $1', [redigerarensDeltagare]))
        expect(r.rows, vem).toHaveLength(1)
      }
      const r = await som(UTOMSTAENDE, (tx) => tx.query('select deltagare_id from public.kostbehov'))
      expect(r.rows).toHaveLength(0)
      await forvantaFel(somAnon((tx) => tx.query('select deltagare_id from public.kostbehov')))
    })

    it('ingen kan ange, ändra eller ta bort någon annans, inte ens ägaren', async () => {
      for (const [vem, deltagare] of [
        [AGARE, redigerarensDeltagare],
        [AGARE, lasarensDeltagare],
        [REDIGERARE, agarensDeltagare],
        [REDIGERARE, lasarensDeltagare],
        [LASARE, agarensDeltagare],
        [UTOMSTAENDE, agarensDeltagare],
      ]) {
        expect((await andra(vem, deltagare)).affectedRows, `${vem} ändrar`).toBe(0)
        expect((await taBort(vem, deltagare)).affectedRows, `${vem} tar bort`).toBe(0)
      }
      await forvantaFel(satt(AGARE, await deltagareFor(tur, NYKOMLING)))
      await forvantaFel(satt(REDIGERARE, await deltagareFor(tur, NYKOMLING)))
    })

    it('ingen anger kostbehov för en person utan konto, inte ägaren, redigeraren, läsaren eller någon utanför', async () => {
      const platshallare = await nyPlatshallare('Utan konto')
      for (const vem of [AGARE, REDIGERARE, LASARE, UTOMSTAENDE]) await forvantaFel(satt(vem, platshallare))
      await forvantaFel(satt(AGARE, lisa))
      await forvantaFel(satt(AGARE, hund))
    })

    it('ingen kan flytta sina kostbehov till någon annan', async () => {
      await forvantaFel(som(LASARE, (tx) => tx.query('update public.kostbehov set deltagare_id = $1 where deltagare_id = $2', [lisa, lasarensDeltagare])))
      const nykomling = await deltagareFor(tur, NYKOMLING)
      await forvantaFel(som(LASARE, (tx) => tx.query('update public.kostbehov set deltagare_id = $1 where deltagare_id = $2', [nykomling, lasarensDeltagare])))
    })

    it('tar bara emot de 14 allergenerna', async () => {
      await forvantaFel(som(LASARE, (tx) => tx.query(`update public.kostbehov set utan = array['jordgubbar'] where deltagare_id = $1`, [lasarensDeltagare])))
    })

    it('den som tar över en person utan konto kan sedan ange sina egna', async () => {
      const platshallare = await nyPlatshallare('Övertagen')
      const kod = await kodFor(tur)
      await som(TAR_OVER, (tx) => tx.query('select public.ga_med($1, $2)', [kod, platshallare]))
      await satt(TAR_OVER, platshallare)
      expect((await andra(AGARE, platshallare)).affectedRows).toBe(0)
      expect((await andra(TAR_OVER, platshallare)).affectedRows).toBe(1)
    })

    it('databasen sätter tiden för samtycket, också när appen skickar en annan', async () => {
      await som(REDIGERARE, (tx) => tx.query(`update public.kostbehov set samtycke_tid = '2099-01-01' where deltagare_id = $1`, [redigerarensDeltagare]))
      const r = await db.query<{ ok: boolean }>('select samtycke_tid <= now() as ok from public.kostbehov where deltagare_id = $1', [redigerarensDeltagare])
      expect(r.rows).toEqual([{ ok: true }])
    })

    it('appens upsert fungerar för den egna raden men inte för någon annans', async () => {
      const upsert = (vem: string, deltagare: string) =>
        som(vem, (tx) =>
          tx.query(
            `insert into public.kostbehov (deltagare_id, utan, samtycke_tid) values ($1, array['laktos'], now())
             on conflict (deltagare_id) do update set utan = excluded.utan, samtycke_tid = excluded.samtycke_tid`,
            [deltagare],
          ),
        )
      await upsert(REDIGERARE, redigerarensDeltagare)
      await forvantaFel(upsert(AGARE, redigerarensDeltagare))
    })

    it('ingen kan flytta sina kostbehov till sin egen rad i en annan tur, eftersom samtycket gäller en tur', async () => {
      const iAnnanTur = await deltagareFor(annanTur, AGARE)
      await forvantaFel(som(AGARE, (tx) => tx.query('update public.kostbehov set deltagare_id = $1 where deltagare_id = $2', [iAnnanTur, agarensDeltagare])))
    })

    it('den som är med i en annan tur ser bara sina egna kostbehov där, inte turens', async () => {
      const kod = await kodFor(annanTur)
      await som(UTOMSTAENDE, (tx) => tx.query('select public.ga_med($1)', [kod]))
      await satt(UTOMSTAENDE, await deltagareFor(annanTur, UTOMSTAENDE))
      const r = await som(UTOMSTAENDE, (tx) => tx.query<{ deltagare_id: string }>('select deltagare_id from public.kostbehov'))
      expect(r.rows.map((x) => x.deltagare_id)).toEqual([await deltagareFor(annanTur, UTOMSTAENDE)])
    })

    it('den som lämnar turen själv tar sina kostbehov med sig', async () => {
      // Nykomlingen sparade sina kostbehov i testet om tidpunkten ovan.
      const nykomling = await deltagareFor(tur, NYKOMLING)
      expect((await db.query('select 1 from public.kostbehov where deltagare_id = $1', [nykomling])).rows).toHaveLength(1)
      await som(NYKOMLING, (tx) => tx.query('delete from public.deltagare where id = $1', [nykomling]))
      expect((await db.query('select 1 from public.kostbehov where deltagare_id = $1', [nykomling])).rows).toHaveLength(0)
    })

    it('en borttagen deltagare förlorar åtkomsten och kostbehoven raderas', async () => {
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [lasarensDeltagare]))
      const kvar = await db.query('select 1 from public.kostbehov where deltagare_id = $1', [lasarensDeltagare])
      expect(kvar.rows).toHaveLength(0)
      for (const tabell of ['kostbehov', 'maltider', 'ratter', 'maltid_atare', 'inkop_klart', 'varor', 'ingredienser']) {
        const r = await som(LASARE, (tx) => tx.query(`select 1 from public.${tabell}`))
        expect(r.rows, tabell).toHaveLength(0)
      }
      const rad = (await db.query<{ id: string }>('select id from public.maltider where tur_id = $1 and bars_av is null limit 1', [tur])).rows[0].id
      await forvantaFel(som(LASARE, (tx) => tx.query('select public.ta_ratt($1)', [rad])))
      await forvantaFel(som(LASARE, (tx) => tx.query('select public.slapp_ratt($1)', [rad])))
      const vara = (await db.query<{ id: string }>('select id from public.varor where tur_id = $1 limit 1', [tur])).rows[0].id
      await forvantaFel(som(LASARE, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, vara_id) values ($1, $2, $3)', [tur, lasarensDeltagare, vara])))
      // Inte heller funktionerna för egna rätter släpper fram den som inte är med längre.
      await forvantaFel(som(LASARE, (tx) => tx.query(`select public.spara_egen_ratt($1, null, 'Smygrätt', '[]'::jsonb)`, [tur])))
      const egen = (await db.query<{ id: string }>('select id from public.ratter where tur_id = $1 and matprodukt_id is null limit 1', [tur])).rows[0].id
      await som(LASARE, (tx) => tx.query('select public.ta_bort_egen_ratt($1)', [egen])).catch(() => null)
      expect((await db.query('select 1 from public.ratter where id = $1', [egen])).rows).toHaveLength(1)
    })

    it('en borttagen redigerare förlorar rätten att ändra', async () => {
      const d = await deltagareFor(tur, REDIGERARE)
      await som(AGARE, (tx) => tx.query('delete from public.deltagare where id = $1', [d]))
      const r = await som(REDIGERARE, (tx) => tx.query("update public.ratter set namn = namn || ' ändrad' where tur_id = $1", [tur]))
      expect(r.affectedRows).toBe(0)
      await forvantaFel(som(REDIGERARE, (tx) => tx.query(`select public.spara_egen_ratt($1, null, 'Efteråt', '[]'::jsonb)`, [tur])))
    })
  })
})

describe('ett konto som raderas', () => {
  // Egna användare: Kim raderar sitt konto. Jon och Mia är med i Kims turer.
  const KIM = '00000000-0000-0000-0000-000000000ab1'
  const JON = '00000000-0000-0000-0000-000000000ab2'
  const MIA = '00000000-0000-0000-0000-000000000ab3'
  let medAndra: string
  let ensam: string
  let somRedigerare: string
  let kimsRad: string
  let platshallare: string
  let tvaAgare: string
  let lasareForst: string
  let kimsMaltid: string

  const deltagare = async (t: string) =>
    (await db.query<{ user_id: string | null; roll: string; namn: string }>('select user_id, roll, namn from public.deltagare where tur_id = $1 order by namn', [t])).rows

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${KIM}', 'kim@exempel.se'), ('${JON}', 'jon@exempel.se'), ('${MIA}', 'mia@exempel.se')`)
    // Kim äger en tur med Jon och Mia (Jon gick med först) och en person utan konto, och har kostbehov där.
    medAndra = await skapaTur(KIM, 'Kims tur med andra')
    const kod = await kodFor(medAndra)
    await som(JON, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(MIA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(KIM, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, sortering) values ($1, 'Utan konto', 0)`, [medAndra]))
    kimsRad = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [medAndra, KIM])).rows[0].id
    await som(KIM, (tx) => tx.query(`insert into public.kostbehov (deltagare_id, vegetarisk) values ($1, true)`, [kimsRad]))
    // En tur där ingen annan har konto.
    ensam = await skapaTur(KIM, 'Kims egen tur')
    await som(KIM, (tx) => tx.query(`insert into public.deltagare (tur_id, namn) values ($1, 'Bara namn')`, [ensam]))
    // En tur där Kim är redigerare hos Jon.
    somRedigerare = await skapaTur(JON, 'Jons tur')
    const jonsKod = await kodFor(somRedigerare)
    await som(KIM, (tx) => tx.query('select public.ga_med($1)', [jonsKod]))
    // Kim bär en rad, äter den ensam och har bockat av den i den första turen.
    const r = await som(KIM, (tx) => tx.query<{ id: string }>(`insert into public.ratter (tur_id, namn) values ($1, 'Kims gröt') returning id`, [medAndra]))
    kimsMaltid = (
      await som(KIM, (tx) =>
        tx.query<{ id: string }>(`insert into public.maltider (tur_id, dag, maltid, ratt_id, bars_av) values ($1, 1, 'frukost', $2, $3) returning id`, [medAndra, r.rows[0].id, kimsRad]),
      )
    ).rows[0].id
    await som(KIM, (tx) => tx.query('insert into public.maltid_atare (tur_id, maltid_id, deltagare_id) values ($1, $2, $3)', [medAndra, kimsMaltid, kimsRad]))
    const v = await som(KIM, (tx) => tx.query<{ id: string }>(`insert into public.varor (tur_id, namn) values ($1, 'Kims havregryn') returning id`, [medAndra]))
    await som(KIM, (tx) => tx.query('insert into public.inkop_klart (tur_id, deltagare_id, vara_id) values ($1, $2, $3)', [medAndra, kimsRad, v.rows[0].id]))
    // En tur där Kim har gjort en platshållare utan konto till ägare, och Jon är redigerare.
    platshallare = await skapaTur(KIM, 'Kims tur med platshållare')
    const p = await som(KIM, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Pelle') returning id`, [platshallare]))
    await som(KIM, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [p.rows[0].id]))
    const pk = await kodFor(platshallare)
    await som(JON, (tx) => tx.query('select public.ga_med($1)', [pk]))
    // En tur där Kim och Jon båda är ägare, och Mia redigerare.
    tvaAgare = await skapaTur(KIM, 'Kims och Jons tur')
    const tk = await kodFor(tvaAgare)
    await som(JON, (tx) => tx.query('select public.ga_med($1)', [tk]))
    await som(MIA, (tx) => tx.query('select public.ga_med($1)', [tk]))
    await som(KIM, (tx) => tx.query(`update public.deltagare set roll = 'owner' where tur_id = $1 and user_id = $2`, [tvaAgare, JON]))
    // En tur där Jon gick med först men är läsare, och Mia är redigerare.
    lasareForst = await skapaTur(KIM, 'Kims tur med läsare först')
    const lk = await kodFor(lasareForst)
    await som(JON, (tx) => tx.query('select public.ga_med($1)', [lk]))
    await som(MIA, (tx) => tx.query('select public.ga_med($1)', [lk]))
    await som(KIM, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where tur_id = $1 and user_id = $2`, [lasareForst, JON]))
  })

  it('tar bort personen och kostbehoven, gör nästa med konto till ägare och raderar turen där ingen annan har konto', async () => {
    await db.query('delete from auth.users where id = $1', [KIM])

    // Jon gick med först och blir ägare. Mia är kvar som redigerare, och personen utan konto är kvar.
    const kvar = await deltagare(medAndra)
    expect(kvar.map((d) => [d.user_id, d.roll]).sort()).toEqual([
      [JON, 'owner'],
      [MIA, 'editor'],
      [null, 'editor'],
    ].sort())
    expect((await db.query('select 1 from public.kostbehov where deltagare_id = $1', [kimsRad])).rows).toHaveLength(0)
    // Den nya ägaren kan ändra roller som en ägare.
    const mia = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [medAndra, MIA])).rows[0].id
    const ok = await som(JON, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [mia]))
    expect(ok.affectedRows).toBe(1)

    // Turen där ingen annan hade konto finns inte längre.
    expect(await turnamn(ensam)).toBeUndefined()
    // I Jons tur försvinner bara Kims rad.
    expect((await deltagare(somRedigerare)).map((d) => d.user_id)).toEqual([JON])
    expect(await turnamn(somRedigerare)).toBe('Jons tur')
    // Turen som Kim skapade finns kvar utan skapare.
    expect((await db.query('select skapad_av from public.turer where id = $1', [medAndra])).rows).toEqual([{ skapad_av: null }])
    // Ätarna och bockarna försvinner med Kims rad. Raden Kim bar blir utan bärare och ligger kvar i turen.
    expect((await db.query('select 1 from public.maltid_atare where deltagare_id = $1', [kimsRad])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.inkop_klart where deltagare_id = $1', [kimsRad])).rows).toHaveLength(0)
    expect((await db.query('select tur_id, bars_av from public.maltider where id = $1', [kimsMaltid])).rows).toEqual([{ tur_id: medAndra, bars_av: null }])
    // Profilen försvinner med kontot.
    expect((await db.query('select 1 from public.profiler where id = $1', [KIM])).rows).toHaveLength(0)
  })

  it('en ägare utan konto räknas inte, en annan ägare med konto behålls, och en redigerare går före en läsare', async () => {
    // Platshållaren Pelle var ägare, men utan konto. Jon blir ägare.
    expect((await deltagare(platshallare)).map((d) => [d.user_id, d.roll]).sort()).toEqual([
      [JON, 'owner'],
      [null, 'owner'],
    ].sort())
    // Jon var redan ägare. Mia förblir redigerare.
    expect((await deltagare(tvaAgare)).map((d) => [d.user_id, d.roll]).sort()).toEqual([
      [JON, 'owner'],
      [MIA, 'editor'],
    ].sort())
    // Jon gick med först men är läsare, så Mia, som är redigerare, blir ägare.
    expect((await deltagare(lasareForst)).map((d) => [d.user_id, d.roll]).sort()).toEqual([
      [JON, 'viewer'],
      [MIA, 'owner'],
    ].sort())
  })

  it('undantaget för ägarbyte gäller bara när en ny ägare utses vid en kontoradering', async () => {
    const t = await skapaTur(JON, 'Jons tur med två ägare')
    const kod = await kodFor(t)
    await som(MIA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const mia = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [t, MIA])).rows[0].id
    await som(JON, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [mia]))
    // Även med inställningen satt går det inte att nedgradera en ägare utan att vara ägare.
    await forvantaFel(
      db.transaction(async (tx) => {
        await tx.query(`select set_config('minvandring.konto_raderas', 'x', true)`)
        return tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [mia])
      }),
    )
    // En redigerare får ändra en rad utan konto, men inte dess roll.
    const p = await som(JON, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Platshållare') returning id`, [t]))
    await som(JON, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [mia]))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [p.rows[0].id])))
  })

  it('ingen inloggad kan själv göra någon till ägare utan att vara ägare', async () => {
    const t = await skapaTur(JON, 'Jons andra tur')
    const kod = await kodFor(t)
    await som(MIA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const mia = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [t, MIA])).rows[0].id
    const forsok = (p: Promise<unknown>) => p.catch(() => null)
    await forsok(som(MIA, (tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [mia])))
    // Inte heller som anon, eller med rollen authenticated utan inloggning, som när auth.uid() är tom.
    await forsok(somAnon((tx) => tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [mia])))
    await forsok(
      db.transaction(async (tx) => {
        await tx.exec('set local role authenticated;')
        return tx.query(`update public.deltagare set roll = 'owner' where id = $1`, [mia])
      }),
    )
    expect((await db.query('select roll from public.deltagare where id = $1', [mia])).rows).toEqual([{ roll: 'editor' }])
  })
})

describe('matplanens migrering mot befintliga rader', () => {
  // Migreringen byter namn med ett nytt datum innan den körs, så den hittas på namnet och inte på datumet.
  const matplan = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_matplan.sql'))!
  let gammal: PGlite

  const antal = async (sql: string) => (await gammal.query<{ n: number }>(`select count(*)::int as n from ${sql}`)).rows[0].n

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < matplan)
    // Rader som de gamla policyerna släppte igenom: en måltid utan rätt, en måltid och en ingrediens som pekar
    // in i en annan tur och en vara med en ansvarig från en annan tur.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values
        ('00000000-0000-0000-0000-0000000000a1', 'Tur ett', '${A}'),
        ('00000000-0000-0000-0000-0000000000a2', 'Tur två', '${A}');
      insert into public.ratter (id, tur_id, namn) values
        ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Gröt'),
        ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', 'Annan gröt');
      insert into public.varor (id, tur_id, namn, ansvarig) values
        ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 'Havregryn',
          (select id from public.deltagare where tur_id = '00000000-0000-0000-0000-0000000000a1')),
        ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a1', 'Russin',
          (select id from public.deltagare where tur_id = '00000000-0000-0000-0000-0000000000a2')),
        ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a2', 'Annat mjöl', null);
      insert into public.ingredienser (ratt_id, vara_id, gram_per_portion) values
        ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 90),
        ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c3', 10);
      insert into public.maltider (tur_id, dag, maltid, ratt_id) values
        ('00000000-0000-0000-0000-0000000000a1', 1, 'frukost', '00000000-0000-0000-0000-0000000000b1'),
        ('00000000-0000-0000-0000-0000000000a1', 1, 'lunch', null),
        ('00000000-0000-0000-0000-0000000000a1', 1, 'middag', '00000000-0000-0000-0000-0000000000b2');
    `)
    await korMigreringar(gammal, (f) => f >= matplan)
  })

  it('går igenom och behåller det som hör till rätt tur', async () => {
    expect(await antal(`public.maltider where ratt_id = '00000000-0000-0000-0000-0000000000b1'`)).toBe(1)
    expect(await antal(`public.ingredienser where vara_id = '00000000-0000-0000-0000-0000000000c1' and tur_id = '00000000-0000-0000-0000-0000000000a1'`)).toBe(1)
    expect(await antal(`public.varor where ansvarig is not null`)).toBe(1)
  })

  it('tar bort måltider utan rätt och det som pekar in i en annan tur', async () => {
    expect(await antal('public.maltider')).toBe(1)
    expect(await antal('public.ingredienser')).toBe(1)
    expect(await antal(`public.varor where id = '00000000-0000-0000-0000-0000000000c2' and ansvarig is null`)).toBe(1)
  })
})

describe('migreringen för vem som bär, mot befintliga rader', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_vem_ater_och_bar.sql'))!
  let gammal: PGlite
  const T = '00000000-0000-0000-0000-0000000000d1'
  const id = (n: string) => `00000000-0000-0000-0000-0000000000${n}`
  const barsAv = async (rad: string) => (await gammal.query<{ bars_av: string | null }>('select bars_av from public.maltider where id = $1', [rad])).rows[0].bars_av

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    // Ägaren och Lisa i samma tur. En påse med ansvarig, en egen rätt där alla varor har samma ansvariga och en där
    // varorna har olika eller saknar ansvarig.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Gammal tur', '${A}');
      insert into public.deltagare (id, tur_id, namn) values ('${id('e1')}', '${T}', 'Lisa');
      insert into public.matprodukter (id, marke, namn, maltid, vikt_torr_g, kcal, kalla)
        values ('${id('f1')}', 'Test', 'Påse', 'lunch_middag', 150, 600, 'https://exempel.se'),
          ('${id('f2')}', 'Test', 'Påse två', 'lunch_middag', 150, 600, 'https://exempel.se');
      insert into public.ratter (id, tur_id, namn, matprodukt_id, ansvarig) values
        ('${id('b1')}', '${T}', 'Test Påse', '${id('f1')}', '${id('e1')}'),
        ('${id('b2')}', '${T}', 'Gröt', null, null),
        ('${id('b3')}', '${T}', 'Soppa', null, null),
        ('${id('b4')}', '${T}', 'Test Påse två', '${id('f2')}', null);
      insert into public.varor (id, tur_id, namn, ansvarig) values
        ('${id('c1')}', '${T}', 'Havre', '${id('e1')}'),
        ('${id('c2')}', '${T}', 'Russin', '${id('e1')}'),
        ('${id('c3')}', '${T}', 'Buljong', '${id('e1')}'),
        ('${id('c4')}', '${T}', 'Nudlar', null);
      insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values
        ('${T}', '${id('b2')}', '${id('c1')}', 90), ('${T}', '${id('b2')}', '${id('c2')}', 10),
        ('${T}', '${id('b3')}', '${id('c3')}', 10), ('${T}', '${id('b3')}', '${id('c4')}', 80);
      insert into public.maltider (id, tur_id, dag, maltid, ratt_id) values
        ('${id('a1')}', '${T}', 1, 'lunch', '${id('b1')}'),
        ('${id('a2')}', '${T}', 1, 'frukost', '${id('b2')}'),
        ('${id('a3')}', '${T}', 1, 'middag', '${id('b3')}'),
        ('${id('a4')}', '${T}', 2, 'lunch', '${id('b4')}'),
        ('${id('a5')}', '${T}', 2, 'frukost', '${id('b2')}');
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('påsens ansvariga bär påsen, och en påse utan ansvarig bärs av ingen', async () => {
    expect(await barsAv(id('a1'))).toBe(id('e1'))
    expect(await barsAv(id('a4'))).toBeNull()
  })

  it('en egen rätt bärs av den ansvariga när alla varor har samma, annars av ingen', async () => {
    expect(await barsAv(id('a2'))).toBe(id('e1'))
    // Samma rätt i en måltid till får samma bärare.
    expect(await barsAv(id('a5'))).toBe(id('e1'))
    expect(await barsAv(id('a3'))).toBeNull()
  })

  it('ingen rad får ätare, så alla äter som förut', async () => {
    expect((await gammal.query('select 1 from public.maltid_atare')).rows).toHaveLength(0)
  })
})

describe('migreringen för laktos och turens dagar, mot befintliga rader', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_kostbehov_laktos_och_turdagar.sql'))!
  let gammal: PGlite
  const id = (n: string) => `00000000-0000-0000-0000-0000000000${n}`

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    // En tur med 3 dagars resa och 5 vandringsdagar, en med bara avresa och en med hemkomst före avresa. Lisa hade
    // både glutenfri och gluten, och laktosfri. Samtycket sattes 2020, och triggern skriver över tiden vid insert.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av, avresa, hemkomst, dagar) values
        ('${id('d1')}', 'För många dagar', '${A}', '2027-08-12', '2027-08-14', 5),
        ('${id('d2')}', 'Bara avresa', '${A}', '2027-08-12', null, 5),
        ('${id('d3')}', 'Omvända datum', '${A}', '2027-08-14', '2027-08-12', 5),
        ('${id('d4')}', 'Lagom', '${A}', '2027-08-12', '2027-08-14', 2);
      insert into public.deltagare (id, tur_id, namn) values ('${id('e1')}', '${id('d1')}', 'Lisa'), ('${id('e2')}', '${id('d1')}', 'Erik');
      insert into public.kostbehov (deltagare_id, vegetarisk, glutenfri, laktosfri, utan, samtycke_tid) values
        ('${id('e1')}', false, true, true, '{gluten,notter}', now()),
        ('${id('e2')}', true, false, false, '{agg}', now());
      alter table public.kostbehov disable trigger skydda_kostbehov;
      update public.kostbehov set samtycke_tid = '2020-01-01T00:00:00Z';
      alter table public.kostbehov enable trigger skydda_kostbehov;
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('gör glutenfri till gluten och laktosfri till laktos, utan dubbletter, och låter samtycket stå kvar', async () => {
    const r = await gammal.query<{ deltagare_id: string; vegetarisk: boolean; glutenfri: boolean; laktosfri: boolean; utan: string[]; samtycke: string }>(
      `select deltagare_id, vegetarisk, glutenfri, laktosfri, utan, to_char(samtycke_tid at time zone 'UTC', 'YYYY-MM-DD') as samtycke from public.kostbehov order by deltagare_id`,
    )
    expect(r.rows).toEqual([
      { deltagare_id: id('e1'), vegetarisk: false, glutenfri: false, laktosfri: false, utan: ['gluten', 'laktos', 'notter'], samtycke: '2020-01-01' },
      { deltagare_id: id('e2'), vegetarisk: true, glutenfri: false, laktosfri: false, utan: ['agg'], samtycke: '2020-01-01' },
    ])
  })

  it('slår på triggern för samtycket igen', async () => {
    const r = await gammal.query<{ tgenabled: string }>(`select tgenabled from pg_trigger where tgname = 'skydda_kostbehov'`)
    expect(r.rows).toEqual([{ tgenabled: 'O' }])
    await gammal.query(`update public.kostbehov set vegansk = true where deltagare_id = $1`, [id('e2')])
    const t = await gammal.query<{ ny: boolean }>(`select samtycke_tid > '2021-01-01' as ny from public.kostbehov where deltagare_id = $1`, [id('e2')])
    expect(t.rows).toEqual([{ ny: true }])
  })

  it('byter plats på omvända datum, sänker vandringsdagarna till resans dagar och rör inte turer med ett datum', async () => {
    const r = await gammal.query<{ namn: string; avresa: string | null; hemkomst: string | null; dagar: number }>(
      `select namn, avresa::text, hemkomst::text, dagar from public.turer order by id`,
    )
    expect(r.rows).toEqual([
      { namn: 'För många dagar', avresa: '2027-08-12', hemkomst: '2027-08-14', dagar: 3 },
      { namn: 'Bara avresa', avresa: '2027-08-12', hemkomst: null, dagar: 5 },
      { namn: 'Omvända datum', avresa: '2027-08-12', hemkomst: '2027-08-14', dagar: 3 },
      { namn: 'Lagom', avresa: '2027-08-12', hemkomst: '2027-08-14', dagar: 2 },
    ])
  })
})

describe('handlingslistans nycklar i databasen', () => {
  const tillatna = async (tabell: string, kolumn: string) => {
    const r = await db.query<{ def: string }>(
      `select pg_get_constraintdef(c.oid) as def from pg_constraint c
        where c.conrelid = $1::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%' || $2 || '%ANY%'`,
      [`public.${tabell}`, kolumn],
    )
    return [...(r.rows[0]?.def ?? '').matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])
  }

  it('enheterna i ingredienser och receptrader är desamma som i src/moduler/mat/logik/handla.ts', async () => {
    expect(await tillatna('ingredienser', 'enhet')).toEqual([...ENHETER])
    expect(await tillatna('receptrader', 'enhet')).toEqual([...ENHETER])
  })

  it('avdelningarna i varor är desamma som i src/moduler/mat/logik/handla.ts', async () => {
    expect(await tillatna('varor', 'avdelning')).toEqual(AVDELNINGAR.map((a) => a.nyckel))
  })
})

describe('handlingslistans migrering mot befintliga rader', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_handlingslista.sql'))!
  let gammal: PGlite
  const T = '00000000-0000-0000-0000-0000000000e1'

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Gammal tur', '${A}');
      insert into public.ratter (id, tur_id, namn) values ('00000000-0000-0000-0000-0000000000e2', '${T}', 'Gröt');
      insert into public.varor (id, tur_id, namn) values ('00000000-0000-0000-0000-0000000000e3', '${T}', 'Havregryn');
      insert into public.varor (id, tur_id, namn) values ('00000000-0000-0000-0000-0000000000e5', '${T}', 'Salt');
      insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values
        ('${T}', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3', 90),
        ('${T}', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e5', 0);
      insert into public.recept (id, user_id, namn) values ('00000000-0000-0000-0000-0000000000e4', '${A}', 'Gammalt recept');
      update public.varor set klart = true where id = '00000000-0000-0000-0000-0000000000e3';
      insert into public.deltagare (id, tur_id, namn) values
        ('00000000-0000-0000-0000-0000000000e6', '${T}', 'Lisa'),
        ('00000000-0000-0000-0000-0000000000f6', '${T}', 'Erik');
      -- Russin: i två rätter som bärs av Lisa och Erik, och i en rätt till som Lisa bär. Två bockar.
      -- Nötter: avbockad med Erik som ansvarig, men ingen bär en rad med dem. Erik får bocken.
      -- Soppa: en egen rätt med ratter.klart, som inte ger någon bock.
      insert into public.ratter (id, tur_id, namn, klart) values
        ('00000000-0000-0000-0000-0000000000f1', '${T}', 'Müsli', false),
        ('00000000-0000-0000-0000-0000000000f2', '${T}', 'Kaka', false),
        ('00000000-0000-0000-0000-0000000000f3', '${T}', 'Soppa', true),
        ('00000000-0000-0000-0000-0000000000f7', '${T}', 'Nötmix', false);
      insert into public.varor (id, tur_id, namn, klart, ansvarig) values
        ('00000000-0000-0000-0000-0000000000f4', '${T}', 'Russin', true, null),
        ('00000000-0000-0000-0000-0000000000f5', '${T}', 'Nötter', true, '00000000-0000-0000-0000-0000000000f6');
      insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values
        ('${T}', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f4', 20),
        ('${T}', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f4', 10),
        ('${T}', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000f4', 5),
        ('${T}', '00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000f5', 30);
      insert into public.maltider (tur_id, dag, maltid, ratt_id, bars_av) values
        ('${T}', 2, 'mellanmal', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f6'),
        ('${T}', 3, 'mellanmal', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e6'),
        ('${T}', 3, 'middag', '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000e6'),
        ('${T}', 3, 'lunch', '00000000-0000-0000-0000-0000000000f7', null);
      insert into public.matprodukter (id, marke, namn, maltid, vikt_torr_g, kcal, kalla)
        values ('00000000-0000-0000-0000-0000000000e7', 'Test', 'Påse', 'lunch_middag', 150, 600, 'https://exempel.se');
      insert into public.ratter (id, tur_id, namn, matprodukt_id, klart)
        values ('00000000-0000-0000-0000-0000000000e8', '${T}', 'Test Påse', '00000000-0000-0000-0000-0000000000e7', true);
      insert into public.maltider (tur_id, dag, maltid, ratt_id, bars_av) values
        ('${T}', 1, 'frukost', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e6'),
        ('${T}', 2, 'frukost', '00000000-0000-0000-0000-0000000000e2', null),
        ('${T}', 1, 'lunch', '00000000-0000-0000-0000-0000000000e8', '00000000-0000-0000-0000-0000000000e6');
      insert into public.receptrader (recept_id, user_id, vara, gram_per_portion)
        values ('00000000-0000-0000-0000-0000000000e4', '${A}', 'Bulgur', 80);
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('flyttar befintliga bockar till den som bär raden, och behåller de gamla kolumnerna', async () => {
    const r = await gammal.query('select deltagare_id, vara_id, ratt_id from public.inkop_klart order by vara_id nulls last, deltagare_id')
    expect(r.rows).toEqual([
      // Havregryn: Lisa bär gröten dag 1.
      { deltagare_id: '00000000-0000-0000-0000-0000000000e6', vara_id: '00000000-0000-0000-0000-0000000000e3', ratt_id: null },
      // Russin: en bock var för Lisa och Erik, och bara en för Lisa fast hon bär två rätter med russin.
      { deltagare_id: '00000000-0000-0000-0000-0000000000e6', vara_id: '00000000-0000-0000-0000-0000000000f4', ratt_id: null },
      { deltagare_id: '00000000-0000-0000-0000-0000000000f6', vara_id: '00000000-0000-0000-0000-0000000000f4', ratt_id: null },
      // Nötter: ingen bär dem, så den ansvariga Erik får bocken.
      { deltagare_id: '00000000-0000-0000-0000-0000000000f6', vara_id: '00000000-0000-0000-0000-0000000000f5', ratt_id: null },
      // Påsen: Lisa bär den. Soppan är en egen rätt och ger ingen bock.
      { deltagare_id: '00000000-0000-0000-0000-0000000000e6', vara_id: null, ratt_id: '00000000-0000-0000-0000-0000000000e8' },
    ])
    expect((await gammal.query('select klart from public.varor where klart')).rows).toHaveLength(3)
  })

  it('ger befintliga ingredienser och receptrader mängden i gram, och tar inte bort något', async () => {
    expect((await gammal.query("select mangd, enhet, gram_per_portion from public.ingredienser where vara_id in ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e5') order by gram_per_portion")).rows).toEqual([
      { mangd: null, enhet: null, gram_per_portion: 0 },
      { mangd: '90.00', enhet: 'g', gram_per_portion: 90 },
    ])
    expect((await gammal.query('select mangd, enhet, gram_per_portion from public.receptrader')).rows).toEqual([{ mangd: '80.00', enhet: 'g', gram_per_portion: 80 }])
  })
})

describe('skafferiet', () => {
  // Egna användare: Sara och Tor delar en tur, Ulla tas bort på slutet.
  const SARA = '00000000-0000-0000-0000-000000000031'
  const TOR = '00000000-0000-0000-0000-000000000032'
  const ULLA = '00000000-0000-0000-0000-000000000033'
  let gryta: string
  let grot: string
  let sarasRad: string

  const nyPase = async (namn: string) => {
    const r = await db.query<{ id: string }>(
      `insert into public.matprodukter (marke, namn, maltid, vikt_torr_g, kcal, kalla) values ('Skafferitest', $1, 'lunch_middag', 150, 600, 'https://exempel.se/pase') returning id`,
      [namn],
    )
    return r.rows[0].id
  }

  const sarasSkafferi = () => db.query<{ antal: number; user_id: string }>('select antal, user_id from public.skafferi where id = $1', [sarasRad])

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${SARA}', 'sara@exempel.se'), ('${TOR}', 'tor@exempel.se'), ('${ULLA}', 'ulla@exempel.se')`)
    // Sara och Tor delar en tur. Det ska inte ge Tor någon åtkomst till Saras skafferi.
    const tur = await skapaTur(SARA, 'Tur med skafferi')
    const kod = await kodFor(tur)
    await som(TOR, (tx) => tx.query('select public.ga_med($1)', [kod]))
    gryta = await nyPase('Skafferigryta')
    grot = await nyPase('Skafferigröt')
    const r = await som(SARA, (tx) =>
      tx.query<{ id: string }>(`insert into public.skafferi (matprodukt_id, antal, bast_fore) values ($1, 2, '2027-06-01') returning id`, [gryta]),
    )
    sarasRad = r.rows[0].id
    await som(SARA, (tx) => tx.query('insert into public.matfavoriter (matprodukt_id) values ($1)', [gryta]))
  })

  it('raden blir ens egen utan att user_id anges, och man ser den själv', async () => {
    expect((await sarasSkafferi()).rows).toEqual([{ antal: 2, user_id: SARA }])
    const r = await som(SARA, (tx) => tx.query<{ id: string }>('select id from public.skafferi'))
    expect(r.rows.map((x) => x.id)).toEqual([sarasRad])
    const f = await som(SARA, (tx) => tx.query<{ matprodukt_id: string; user_id: string }>('select matprodukt_id, user_id from public.matfavoriter'))
    expect(f.rows).toEqual([{ matprodukt_id: gryta, user_id: SARA }])
  })

  it('ägaren kan ändra antal och datum och ta bort', async () => {
    const andrad = await som(SARA, (tx) => tx.query(`update public.skafferi set antal = 3, bast_fore = null where id = $1`, [sarasRad]))
    expect(andrad.affectedRows).toBe(1)
    const r = await som(SARA, (tx) => tx.query<{ id: string }>('insert into public.skafferi (matprodukt_id) values ($1) returning id', [grot]))
    const borta = await som(SARA, (tx) => tx.query('delete from public.skafferi where id = $1', [r.rows[0].id]))
    expect(borta.affectedRows).toBe(1)
    await som(SARA, (tx) => tx.query('insert into public.matfavoriter (matprodukt_id) values ($1)', [grot]))
    const ingenFavorit = await som(SARA, (tx) => tx.query('delete from public.matfavoriter where matprodukt_id = $1', [grot]))
    expect(ingenFavorit.affectedRows).toBe(1)
  })

  it('någon annan ser inte skafferiet eller favoriterna, inte ens i samma tur', async () => {
    for (const vem of [TOR, C]) {
      expect((await som(vem, (tx) => tx.query('select id from public.skafferi'))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query('select matprodukt_id from public.matfavoriter'))).rows).toHaveLength(0)
    }
  })

  it('någon annan kan inte ändra eller ta bort raderna', async () => {
    const andrad = await som(TOR, (tx) => tx.query('update public.skafferi set antal = 99 where id = $1', [sarasRad]))
    expect(andrad.affectedRows).toBe(0)
    const borta = await som(TOR, (tx) => tx.query('delete from public.skafferi where id = $1', [sarasRad]))
    expect(borta.affectedRows).toBe(0)
    const favorit = await som(TOR, (tx) => tx.query('delete from public.matfavoriter where matprodukt_id = $1', [gryta]))
    expect(favorit.affectedRows).toBe(0)
    expect((await sarasSkafferi()).rows).toEqual([{ antal: 3, user_id: SARA }])
  })

  it('man kan inte lägga något hos någon annan eller ge bort sina rader', async () => {
    const rls = /row-level security/
    await expect(som(TOR, (tx) => tx.query(`insert into public.skafferi (matprodukt_id, user_id) values ($1, '${SARA}')`, [grot]))).rejects.toThrow(rls)
    await expect(som(TOR, (tx) => tx.query(`insert into public.matfavoriter (matprodukt_id, user_id) values ($1, '${SARA}')`, [grot]))).rejects.toThrow(rls)
    await expect(som(SARA, (tx) => tx.query(`update public.skafferi set user_id = '${TOR}' where id = $1`, [sarasRad]))).rejects.toThrow(rls)
    // En favorit går inte att ändra alls, bara lägga till och ta bort.
    await forvantaFel(som(SARA, (tx) => tx.query(`update public.matfavoriter set user_id = '${TOR}' where matprodukt_id = $1`, [gryta])))
    expect((await sarasSkafferi()).rows[0].user_id).toBe(SARA)
  })

  it('går inte att nå utan inloggning', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.skafferi')))
    await forvantaFel(somAnon((tx) => tx.query('select matprodukt_id from public.matfavoriter')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.skafferi (matprodukt_id, user_id) values ($1, '${SARA}')`, [grot])))
    await forvantaFel(somAnon((tx) => tx.query('update public.skafferi set antal = 5')))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.skafferi')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.matfavoriter (matprodukt_id, user_id) values ($1, '${SARA}')`, [grot])))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.matfavoriter')))
  })

  it('har bara de avsedda rättigheterna: inget för anon, och favoriter ändras inte', async () => {
    const har = async (roll: string, tabell: string, rattighet: string) =>
      (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, tabell, rattighet])).rows[0].ok
    for (const r of ['select', 'insert', 'update', 'delete']) {
      expect(await har('anon', 'public.skafferi', r)).toBe(false)
      expect(await har('anon', 'public.matfavoriter', r)).toBe(false)
      expect(await har('authenticated', 'public.skafferi', r)).toBe(true)
    }
    expect(await har('authenticated', 'public.matfavoriter', 'update')).toBe(false)
  })

  it('kräver ett antal mellan 1 och 999, en påse i katalogen och en rad per påse och bäst före', async () => {
    const r = await som(SARA, (tx) => tx.query<{ id: string }>('insert into public.skafferi (matprodukt_id) values ($1) returning id', [grot]))
    const grotRad = r.rows[0].id
    await forvantaFel(som(SARA, (tx) => tx.query('insert into public.skafferi (matprodukt_id, antal) values ($1, 0)', [crypto.randomUUID()])))
    await forvantaFel(som(SARA, (tx) => tx.query('update public.skafferi set antal = 0 where id = $1', [grotRad])))
    await forvantaFel(som(SARA, (tx) => tx.query('update public.skafferi set antal = 1000 where id = $1', [grotRad])))
    expect((await som(SARA, (tx) => tx.query('update public.skafferi set antal = 999 where id = $1', [grotRad]))).affectedRows).toBe(1)
    await forvantaFel(som(SARA, (tx) => tx.query('insert into public.skafferi (matprodukt_id) values ($1)', [crypto.randomUUID()])))
    // Samma påse med ett annat bäst före är en egen rad, men bara en gång per datum.
    const gammal = `insert into public.skafferi (matprodukt_id, bast_fore) values ($1, '2026-08-31') returning id`
    const gammalRad = (await som(SARA, (tx) => tx.query<{ id: string }>(gammal, [grot]))).rows[0].id
    await expect(som(SARA, (tx) => tx.query(gammal, [grot]))).rejects.toMatchObject({ code: '23505' })
    await expect(som(SARA, (tx) => tx.query('update public.skafferi set bast_fore = null where id = $1', [gammalRad]))).rejects.toMatchObject({ code: '23505' })
    await som(SARA, (tx) => tx.query('delete from public.skafferi where id = $1', [gammalRad]))
    // Samma påse två gånger, både som ny rad och genom att byta påse på en befintlig.
    const unik = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: '23505' })
    await unik(som(SARA, (tx) => tx.query('insert into public.skafferi (matprodukt_id) values ($1)', [grot])))
    await unik(som(SARA, (tx) => tx.query('update public.skafferi set matprodukt_id = $1 where id = $2', [grot, sarasRad])))
    await som(SARA, (tx) => tx.query('insert into public.matfavoriter (matprodukt_id) values ($1) on conflict do nothing', [gryta]))
    await unik(som(SARA, (tx) => tx.query('insert into public.matfavoriter (matprodukt_id) values ($1)', [gryta])))
    await som(SARA, (tx) => tx.query('delete from public.skafferi where id = $1', [grotRad]))
  })

  it('raderna försvinner när påsen tas bort ur katalogen', async () => {
    const pase = await nyPase('Skafferiutgående')
    await som(ULLA, async (tx) => {
      await tx.query('insert into public.skafferi (matprodukt_id) values ($1)', [pase])
      await tx.query('insert into public.matfavoriter (matprodukt_id) values ($1)', [pase])
    })
    await db.query('delete from public.matprodukter where id = $1', [pase])
    expect((await db.query('select 1 from public.skafferi where matprodukt_id = $1', [pase])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.matfavoriter where matprodukt_id = $1', [pase])).rows).toHaveLength(0)
  })

  it('skafferiet och favoriterna försvinner när kontot tas bort', async () => {
    await som(ULLA, async (tx) => {
      await tx.query('insert into public.skafferi (matprodukt_id) values ($1)', [grot])
      await tx.query('insert into public.matfavoriter (matprodukt_id) values ($1)', [grot])
    })
    await db.query('delete from auth.users where id = $1', [ULLA])
    expect((await db.query('select 1 from public.skafferi where user_id = $1', [ULLA])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.matfavoriter where user_id = $1', [ULLA])).rows).toHaveLength(0)
  })
})
describe('egna recept', () => {
  // Egna användare: Vera och Wilma delar en tur, Xenia tas bort på slutet.
  const VERA = '00000000-0000-0000-0000-000000000041'
  const WILMA = '00000000-0000-0000-0000-000000000042'
  const XENIA = '00000000-0000-0000-0000-000000000043'
  let verasRecept: string
  let verasRad: string

  const nyttRecept = async (vem: string, namn: string) =>
    (await som(vem, (tx) => tx.query<{ id: string }>('insert into public.recept (namn) values ($1) returning id', [namn]))).rows[0].id

  const nyRad = async (vem: string, recept: string, vara: string) =>
    (
      await som(vem, (tx) =>
        tx.query<{ id: string }>(
          'insert into public.receptrader (recept_id, vara, gram_per_portion, kcal_per_100g, protein_per_100g) values ($1, $2, 90, 380, 12.5) returning id',
          [recept, vara],
        ),
      )
    ).rows[0].id

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${VERA}', 'vera@exempel.se'), ('${WILMA}', 'wilma@exempel.se'), ('${XENIA}', 'xenia@exempel.se')`)
    // Vera och Wilma delar en tur. Det ska inte ge Wilma någon åtkomst till Veras recept.
    const tur = await skapaTur(VERA, 'Tur med recept')
    const kod = await kodFor(tur)
    await som(WILMA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    verasRecept = await nyttRecept(VERA, 'Veras gryta')
    verasRad = await nyRad(VERA, verasRecept, 'Couscous')
  })

  it('receptet och raderna blir ens egna utan att user_id anges, och man ser dem själv', async () => {
    const r = await som(VERA, (tx) => tx.query<{ namn: string; user_id: string }>('select namn, user_id from public.recept'))
    expect(r.rows).toEqual([{ namn: 'Veras gryta', user_id: VERA }])
    const rader = await som(VERA, (tx) => tx.query<{ vara: string; user_id: string }>('select vara, user_id from public.receptrader'))
    expect(rader.rows).toEqual([{ vara: 'Couscous', user_id: VERA }])
  })

  it('ägaren kan ändra och ta bort recept och rader', async () => {
    const id = await nyttRecept(VERA, 'Tillfälligt')
    const rad = await nyRad(VERA, id, 'Havregryn')
    expect((await som(VERA, (tx) => tx.query('update public.receptrader set gram_per_portion = 100 where id = $1', [rad]))).affectedRows).toBe(1)
    expect((await som(VERA, (tx) => tx.query(`update public.recept set namn = 'Tillfälligt nytt' where id = $1`, [id]))).affectedRows).toBe(1)
    expect((await som(VERA, (tx) => tx.query('delete from public.receptrader where id = $1', [rad]))).affectedRows).toBe(1)
    expect((await som(VERA, (tx) => tx.query('delete from public.recept where id = $1', [id]))).affectedRows).toBe(1)
  })

  it('raderna försvinner med receptet', async () => {
    const id = await nyttRecept(VERA, 'Försvinner')
    await nyRad(VERA, id, 'Ris')
    await som(VERA, (tx) => tx.query('delete from public.recept where id = $1', [id]))
    expect((await db.query('select 1 from public.receptrader where recept_id = $1', [id])).rows).toHaveLength(0)
  })

  it('någon annan ser inte recepten, inte ens i samma tur', async () => {
    for (const vem of [WILMA, C]) {
      expect((await som(vem, (tx) => tx.query('select id from public.recept'))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query('select id from public.receptrader'))).rows).toHaveLength(0)
    }
  })

  it('någon annan kan inte ändra eller ta bort recepten', async () => {
    expect((await som(WILMA, (tx) => tx.query(`update public.recept set namn = 'Wilmas nu' where id = $1`, [verasRecept]))).affectedRows).toBe(0)
    expect((await som(WILMA, (tx) => tx.query('update public.receptrader set gram_per_portion = 1 where id = $1', [verasRad]))).affectedRows).toBe(0)
    expect((await som(WILMA, (tx) => tx.query('delete from public.receptrader where id = $1', [verasRad]))).affectedRows).toBe(0)
    expect((await som(WILMA, (tx) => tx.query('delete from public.recept where id = $1', [verasRecept]))).affectedRows).toBe(0)
    const r = await db.query<{ namn: string }>('select namn from public.recept where id = $1', [verasRecept])
    expect(r.rows).toEqual([{ namn: 'Veras gryta' }])
  })

  it('man kan inte lägga något hos någon annan eller ge bort sina recept', async () => {
    const rls = /row-level security/
    await expect(som(WILMA, (tx) => tx.query(`insert into public.recept (namn, user_id) values ('Smugglat', '${VERA}')`))).rejects.toThrow(rls)
    // En rad i någon annans recept: med sitt eget user_id stoppas den av nyckeln, med ägarens av RLS.
    // Felet är detsamma oavsett om varan finns i receptet, så att det inte avslöjar något om innehållet.
    for (const vara of ['Smuggel', 'Couscous', 'COUSCOUS'])
      await expect(
        som(WILMA, (tx) => tx.query('insert into public.receptrader (recept_id, vara, gram_per_portion) values ($1, $2, 10)', [verasRecept, vara])),
      ).rejects.toMatchObject({ code: '23503' })
    await expect(
      som(WILMA, (tx) => tx.query(`insert into public.receptrader (recept_id, user_id, vara, gram_per_portion) values ($1, '${VERA}', 'Smuggel', 10)`, [verasRecept])),
    ).rejects.toThrow(rls)
    await expect(som(VERA, (tx) => tx.query(`update public.recept set user_id = '${WILMA}' where id = $1`, [verasRecept]))).rejects.toThrow(rls)
    await expect(som(VERA, (tx) => tx.query(`update public.receptrader set user_id = '${WILMA}' where id = $1`, [verasRad]))).rejects.toThrow(rls)
    // En egen rad kan inte flyttas in i någon annans recept.
    const wilmas = await nyttRecept(WILMA, 'Wilmas soppa')
    await expect(som(VERA, (tx) => tx.query('update public.receptrader set recept_id = $1 where id = $2', [wilmas, verasRad]))).rejects.toMatchObject({ code: '23503' })
    const r = await db.query<{ recept_id: string; user_id: string }>('select recept_id, user_id from public.receptrader where id = $1', [verasRad])
    expect(r.rows).toEqual([{ recept_id: verasRecept, user_id: VERA }])
  })

  it('går inte att nå utan inloggning', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.recept')))
    await forvantaFel(somAnon((tx) => tx.query('select id from public.receptrader')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.recept (namn, user_id) values ('Anonymt', '${VERA}')`)))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.receptrader')))
    await forvantaFel(somAnon((tx) => tx.query(`update public.recept set namn = 'Anonymt'`)))
    await forvantaFel(somAnon((tx) => tx.query('update public.receptrader set gram_per_portion = 1')))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.recept')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.receptrader (recept_id, user_id, vara, gram_per_portion) values ($1, '${VERA}', 'Anonym', 10)`, [verasRecept])))
  })

  it('någon annan kan inte läsa ett recept genom att ange id:t', async () => {
    expect((await som(WILMA, (tx) => tx.query('select id from public.recept where id = $1', [verasRecept]))).rows).toHaveLength(0)
    expect((await som(WILMA, (tx) => tx.query('select id from public.receptrader where recept_id = $1', [verasRecept]))).rows).toHaveLength(0)
  })

  it('har bara de avsedda rättigheterna: inget för anon', async () => {
    const har = async (roll: string, tabell: string, rattighet: string) =>
      (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, tabell, rattighet])).rows[0].ok
    for (const r of ['select', 'insert', 'update', 'delete'])
      for (const t of ['public.recept', 'public.receptrader']) {
        expect(await har('anon', t, r)).toBe(false)
        expect(await har('authenticated', t, r)).toBe(true)
      }
  })

  it('kräver namn, ett namn en gång per person, och gränserna från formuläret', async () => {
    const unik = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: '23505' })
    await forvantaFel(som(VERA, (tx) => tx.query(`insert into public.recept (namn) values ('  ')`)))
    await forvantaFel(som(VERA, (tx) => tx.query('insert into public.recept (namn) values ($1)', ['x'.repeat(81)])))
    await unik(som(VERA, (tx) => tx.query(`insert into public.recept (namn) values ('VERAS GRYTA')`)))
    // Samma namn går bra för någon annan.
    await nyttRecept(WILMA, 'Veras gryta')
    const fel = (kolumner: string, varden: string) =>
      forvantaFel(som(VERA, (tx) => tx.query(`insert into public.receptrader (recept_id, ${kolumner}) values ($1, ${varden})`, [verasRecept])))
    await fel('vara, gram_per_portion', `' ', 10`)
    await fel('vara, gram_per_portion', `'Noll', 0`)
    await fel('vara, gram_per_portion', `'För mycket', 5001`)
    await fel('vara, gram_per_portion, kcal_per_100g', `'Kcal', 10, 901`)
    await fel('vara, gram_per_portion, protein_per_100g', `'Protein', 10, 100.1`)
    await unik(som(VERA, (tx) => tx.query(`insert into public.receptrader (recept_id, vara, gram_per_portion) values ($1, 'COUSCOUS', 10)`, [verasRecept])))
    // Mellanslag i början och slutet sparas inte, så samma namn går inte att få in två gånger.
    await forvantaFel(som(VERA, (tx) => tx.query(`insert into public.recept (namn) values (' Veras gryta')`)))
    await fel('vara, gram_per_portion', `'Couscous ', 10`)
    await fel('vara, gram_per_portion', `'${'x'.repeat(81)}', 10`)
    await fel('vara, gram_per_portion, kcal_per_100g', `'Minus kcal', 10, -1`)
    await fel('vara, gram_per_portion, protein_per_100g', `'Minus protein', 10, -0.1`)
    // Ett annat recept kan inte döpas om till ett namn man redan har, och en rad kan inte ändras till fel värde.
    const annat = await nyttRecept(VERA, 'Veras soppa')
    await unik(som(VERA, (tx) => tx.query(`update public.recept set namn = 'VERAS GRYTA' where id = $1`, [annat])))
    await forvantaFel(som(VERA, (tx) => tx.query('update public.receptrader set gram_per_portion = 0 where id = $1', [verasRad])))
  })

  it('tar emot värdena på gränserna och tomma kcal och protein', async () => {
    const id = await nyttRecept(VERA, 'x'.repeat(80))
    const lagg = (vara: string, gram: number, kcal: number | null, protein: number | null) =>
      som(VERA, (tx) =>
        tx.query('insert into public.receptrader (recept_id, vara, gram_per_portion, kcal_per_100g, protein_per_100g) values ($1, $2, $3, $4, $5)', [id, vara, gram, kcal, protein]),
      )
    await lagg('y'.repeat(80), 1, 0, 0)
    await lagg('Max', 5000, 900, 100)
    await lagg('Okänd', 10, null, null)
    expect((await som(VERA, (tx) => tx.query('select id from public.receptrader where recept_id = $1', [id]))).rows).toHaveLength(3)
  })

  // Sparar receptet och alla rader i en transaktion, så att ett ändrat recept aldrig blir utan ingredienser.
  describe('spara_recept', () => {
    type Rad = { vara: string; gram: number; kcal?: number | null; protein?: number | null }
    const spara = async (vem: string, r: string | null, namn: string, rader: Rad[]) =>
      (
        await som(vem, (tx) =>
          tx.query<{ id: string }>('select public.spara_recept($1::uuid, $2::text, $3::jsonb) as id', [
            r,
            namn,
            JSON.stringify(rader.map((x) => ({ kcal: null, protein: null, ...x }))),
          ]),
        )
      ).rows[0].id

    const raderI = async (recept: string) =>
      (
        await db.query<{ vara: string; gram_per_portion: number; kcal_per_100g: number | null; protein_per_100g: string | null; sortering: number }>(
          'select vara, gram_per_portion, kcal_per_100g, protein_per_100g, sortering from public.receptrader where recept_id = $1 order by sortering',
          [recept],
        )
      ).rows

    const receptnamn = async (id: string) => (await db.query<{ namn: string }>('select namn from public.recept where id = $1', [id])).rows[0]?.namn

    it('sparar ett nytt recept och ändrar det med alla rader på nytt, i ordning', async () => {
      const id = await spara(VERA, null, 'Spara gryta', [{ vara: 'Couscous', gram: 90, kcal: 360, protein: 12.5 }, { vara: 'Ajvar', gram: 40 }])
      expect(await raderI(id)).toEqual([
        { vara: 'Couscous', gram_per_portion: 90, kcal_per_100g: 360, protein_per_100g: '12.5', sortering: 0 },
        { vara: 'Ajvar', gram_per_portion: 40, kcal_per_100g: null, protein_per_100g: null, sortering: 1 },
      ])
      expect(await spara(VERA, id, 'Sparad gryta', [{ vara: 'Bulgur', gram: 80 }])).toBe(id)
      expect(await receptnamn(id)).toBe('Sparad gryta')
      expect((await raderI(id)).map((r) => r.vara)).toEqual(['Bulgur'])
      const agare = await db.query<{ user_id: string }>('select user_id from public.recept where id = $1', [id])
      expect(agare.rows).toEqual([{ user_id: VERA }])
    })

    it('sparar ingenting när något går fel mitt i', async () => {
      const id = await spara(VERA, null, 'Orört recept', [{ vara: 'Linser', gram: 70 }])
      await forvantaFel(spara(VERA, id, 'Nytt namn', [{ vara: 'Nudlar', gram: 60 }, { vara: 'Fel', gram: 0 }]))
      await forvantaFel(spara(VERA, id, 'Nytt namn', [{ vara: 'Nudlar', gram: 60 }, { vara: 'NUDLAR', gram: 10 }]))
      for (const rader of ['{"vara": "Ris", "gram": 10}', '"Ris"'])
        await forvantaFel(som(VERA, (tx) => tx.query(`select public.spara_recept($1, 'Nytt namn', $2::jsonb)`, [id, rader])))
      expect(await receptnamn(id)).toBe('Orört recept')
      expect((await raderI(id)).map((r) => r.vara)).toEqual(['Linser'])

      await forvantaFel(spara(VERA, null, 'Aldrig sparat', [{ vara: 'Kikärtor', gram: 50 }, { vara: 'x'.repeat(81), gram: 10 }]))
      await forvantaFel(spara(VERA, null, 'orört RECEPT', [{ vara: 'Kikärtor', gram: 50 }]))
      expect((await db.query(`select 1 from public.recept where namn = 'Aldrig sparat'`)).rows).toHaveLength(0)
    })

    it('stoppar tomt namn, för långt namn och samma namn två gånger, oavsett stora och små bokstäver', async () => {
      await forvantaFel(spara(VERA, null, '   ', []))
      await forvantaFel(spara(VERA, null, 'x'.repeat(81), []))
      await spara(VERA, null, 'Unikt recept', [])
      await forvantaFel(spara(VERA, null, 'UNIKT RECEPT', []))
      expect((await spara(VERA, null, 'y'.repeat(80), [])).length).toBeGreaterThan(0)
    })

    it('sparar ett recept utan rader, och rader med mängd och enhet', async () => {
      const tomt = await spara(VERA, null, 'Tomt recept', [])
      expect(await raderI(tomt)).toEqual([])
      const r = (
        await som(VERA, (tx) =>
          tx.query<{ id: string }>('select public.spara_recept(null, $1::text, $2::jsonb) as id', [
            'Recept med mängder',
            JSON.stringify([{ vara: 'Mjöl', mangd: 1.5, enhet: 'dl', gram: 90 }, { vara: 'Pasta', mangd: 0.12, enhet: 'kg' }, { vara: 'Salt' }]),
          ]),
        )
      ).rows[0].id
      const rader = await db.query('select vara, mangd, enhet, gram_per_portion from public.receptrader where recept_id = $1 order by sortering', [r])
      expect(rader.rows).toEqual([
        { vara: 'Mjöl', mangd: '1.50', enhet: 'dl', gram_per_portion: 90 },
        { vara: 'Pasta', mangd: '0.12', enhet: 'kg', gram_per_portion: 120 },
        { vara: 'Salt', mangd: null, enhet: null, gram_per_portion: null },
      ])
      for (const rad of [
        { vara: 'Ris', mangd: 1, enhet: 'kopp' },
        { vara: 'Ris', mangd: 1 },
        { vara: 'Ris', mangd: 6, enhet: 'kg' },
        { vara: 'Ris', mangd: 0, enhet: 'st' },
      ])
        await forvantaFel(som(VERA, (tx) => tx.query(`select public.spara_recept(null, 'Stoppas recept', $1::jsonb)`, [JSON.stringify([rad])])))
      expect((await db.query(`select 1 from public.recept where namn = 'Stoppas recept'`)).rows).toHaveLength(0)
      const avrundat = (
        await som(VERA, (tx) => tx.query<{ id: string }>(`select public.spara_recept(null, 'Avrundat recept', '[{"vara": "Pasta", "mangd": 0.125, "enhet": "kg"}]'::jsonb) as id`))
      ).rows[0].id
      expect((await db.query('select mangd, gram_per_portion from public.receptrader where recept_id = $1', [avrundat])).rows).toEqual([{ mangd: '0.13', gram_per_portion: 130 }])
    })

    it('kan inte ändra någon annans recept, och inte skapa ett utan inloggning', async () => {
      const fore = await raderI(verasRecept)
      await forvantaFel(spara(WILMA, verasRecept, 'Wilmas nu', [{ vara: 'Smuggel', gram: 10 }]))
      expect(await receptnamn(verasRecept)).toBe('Veras gryta')
      expect(await raderI(verasRecept)).toEqual(fore)
      await forvantaFel(somAnon((tx) => tx.query(`select public.spara_recept(null, 'Anonymt', '[{"vara": "Ris", "gram": 10}]'::jsonb)`)))
      await forvantaFel(spara(WILMA, verasRecept, 'Wilmas nu', []))
      expect(await raderI(verasRecept)).toEqual(fore)
    })
  })

  it('recepten försvinner när kontot tas bort', async () => {
    const id = await nyttRecept(XENIA, 'Xenias gröt')
    await nyRad(XENIA, id, 'Havregryn')
    await db.query('delete from auth.users where id = $1', [XENIA])
    expect((await db.query('select 1 from public.recept where user_id = $1', [XENIA])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.receptrader where user_id = $1', [XENIA])).rows).toHaveLength(0)
  })
})

describe('packlistan', () => {
  // Egna användare, så att försöken att gå med i de andra testerna inte räknas mot spärren här.
  const PA = '00000000-0000-0000-0000-0000000000b1'
  const PB = '00000000-0000-0000-0000-0000000000b2'
  const PC = '00000000-0000-0000-0000-0000000000b3'
  const PD = '00000000-0000-0000-0000-0000000000b4'
  let tur: string
  let annanTur: string
  let anna: string
  let cilla: string
  let david: string
  let annanPerson: string
  let sovsack: string
  let talt: string
  let gemensamKarta: string

  const status = (rad: string, deltagare: string) =>
    db.query<{ packad: boolean; namn: string | null; vikt_g: number | null }>(
      'select packad, namn, vikt_g from public.packstatus where packrad_id = $1 and deltagare_id = $2',
      [rad, deltagare],
    )

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${PA}', 'pa@exempel.se'), ('${PB}', 'pb@exempel.se'), ('${PC}', 'pc@exempel.se'), ('${PD}', 'pd@exempel.se');`,
    )
    tur = await skapaTur(PA, 'Packtur')
    const kod = await kodFor(tur)
    await som(PC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(PD, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    anna = d.rows.find((r) => r.user_id === PA)!.id
    cilla = d.rows.find((r) => r.user_id === PC)!.id
    david = d.rows.find((r) => r.user_id === PD)!.id
    await som(PA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [david]))

    annanTur = await skapaTur(PB, 'Någon annans tur')
    const p = await som(PB, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Okänd', 'person') returning id`, [annanTur]),
    )
    annanPerson = p.rows[0].id

    const r = await som(PA, (tx) =>
      tx.query<{ id: string; namn: string }>(
        `insert into public.packrader (tur_id, namn, kategori, underkategori, alla) values ($1, 'Sovsäck', 'sova', 'sovsack', true)
         returning id, namn`,
        [tur],
      ),
    )
    sovsack = r.rows[0].id
    const t = await som(PC, (tx) =>
      tx.query<{ id: string }>(
        `insert into public.packrader (tur_id, namn, kategori, vikt_g, gemensam, bars_av) values ($1, 'Tält', 'talt', 1800, true, $2) returning id`,
        [tur, anna],
      ),
    )
    talt = t.rows[0].id
  })

  it('en rad har förrådets kategori och en underkategori som hör till den', async () => {
    const r = await db.query<{ kategori: string }>(`select kategori from public.packrader where id = $1`, [sovsack])
    expect(r.rows[0].kategori).toBe('sova')
    await forvantaFel(som(PA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, kategori) values ($1, 'Grej', 'Övrigt')`, [tur])))
    await forvantaFel(
      som(PA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, kategori, underkategori) values ($1, 'Grej', 'talt', 'sovsack')`, [tur])),
    )
    const utan = await som(PA, (tx) => tx.query<{ kategori: string }>(`insert into public.packrader (tur_id, namn) values ($1, 'Grej') returning kategori`, [tur]))
    expect(utan.rows[0].kategori).toBe('ovrigt')
  })

  it('en rad kan inte både vara gemensam och något som alla ska ha, och namnet får inte vara tomt', async () => {
    await forvantaFel(som(PA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, gemensam, alla) values ($1, 'Kåsa', true, true)`, [tur])))
    await forvantaFel(som(PA, (tx) => tx.query(`insert into public.packrader (tur_id, namn) values ($1, '  ')`, [tur])))
  })

  it('den som bär en rad måste vara med i turen', async () => {
    await forvantaFel(
      som(PA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, bars_av) values ($1, 'Kök', $2)`, [tur, annanPerson])),
    )
    await forvantaFel(som(PA, (tx) => tx.query(`update public.packrader set bars_av = $2 where id = $1`, [talt, annanPerson])))
  })

  it('en bock måste gälla en packrad och en deltagare i samma tur', async () => {
    await forvantaFel(
      som(PA, (tx) =>
        tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [sovsack, annanPerson, tur]),
      ),
    )
    // Fel tur på raden går inte heller, även om man har rätt att ändra den turen.
    await forvantaFel(
      som(PB, (tx) =>
        tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [sovsack, annanPerson, annanTur]),
      ),
    )
  })

  it('samma nya rad två gånger blir en rad, och bara den som får ändra lägger till den', async () => {
    const id = '00000000-0000-4000-8000-00000000f001'
    const laggTill = (vem: string, radId: string) =>
      som(vem, (tx) =>
        tx.query(
          `insert into public.packrader (id, tur_id, namn, kategori, underkategori, vikt_g, antal, gemensam, bars_av) values ($1, $2, 'Liten kastrull', 'kok', 'kastrull', 60, 2, true, $3)
           on conflict (id) do nothing`,
          [radId, tur, cilla],
        ),
      )
    expect((await laggTill(PA, id)).affectedRows).toBe(1)
    await som(PC, (tx) => tx.query('update public.packrader set antal = 1 where id = $1', [id]))
    // Andra gången händer inget, och det någon hann ändra står kvar.
    expect((await laggTill(PA, id)).affectedRows).toBe(0)
    expect((await db.query('select antal, bars_av from public.packrader where id = $1', [id])).rows).toEqual([{ antal: 1, bars_av: cilla }])
    await forvantaFel(laggTill(PD, '00000000-0000-4000-8000-00000000f002'))
    await forvantaFel(laggTill(PB, '00000000-0000-4000-8000-00000000f002'))
    await db.query('delete from public.packrader where id = $1', [id])
  })

  it('en öppen rad fylls bara om den är som man såg den, och aldrig av en läsare eller någon utanför turen', async () => {
    const r = await som(PA, (tx) =>
      tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, kategori, underkategori, gemensam) values ($1, 'Brännare', 'kok', 'brannare', true) returning id`, [tur]),
    )
    const id = r.rows[0].id
    const fyll = (vem: string, namn: string, vikt: number, bars: string) =>
      som(vem, (tx) =>
        tx.query(
          `update public.packrader set namn = $2, vikt_g = $3, bars_av = $4
           where id = $1 and namn = 'Brännare' and alla = false and antal = 1 and vikt_g is null and produkt_id is null and bars_av is null`,
          [id, namn, vikt, bars],
        ),
      )
    expect((await fyll(PD, 'Davids', 90, david)).affectedRows).toBe(0)
    expect((await fyll(PB, 'Utifrån', 90, anna)).affectedRows).toBe(0)
    expect((await fyll(PC, 'Cillas', 73, cilla)).affectedRows).toBe(1)
    // Anna såg raden som öppen men var tvåa, så Cillas står kvar.
    expect((await fyll(PA, 'Annas', 178, anna)).affectedRows).toBe(0)
    expect((await db.query('select namn, vikt_g, bars_av from public.packrader where id = $1', [id])).rows).toEqual([{ namn: 'Cillas', vikt_g: 73, bars_av: cilla }])
    await db.query('delete from public.packrader where id = $1', [id])
  })

  it('en läsare väljer sin egen sovsäck och bockar av den, men inte någon annans', async () => {
    await som(PD, (tx) =>
      tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g) values ($1, $2, $3, 'Mammut Nordic', 980)`, [
        sovsack,
        david,
        tur,
      ]),
    )
    await som(PD, (tx) => tx.query('update public.packstatus set packad = true where packrad_id = $1 and deltagare_id = $2', [sovsack, david]))
    expect((await status(sovsack, david)).rows[0]).toEqual({ packad: true, namn: 'Mammut Nordic', vikt_g: 980 })

    await forvantaFel(
      som(PD, (tx) =>
        tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn) values ($1, $2, $3, 'Smygbyte')`, [sovsack, cilla, tur]),
      ),
    )
    await som(PA, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [sovsack, cilla, tur]))
    const r = await som(PD, (tx) => tx.query(`update public.packstatus set vikt_g = 1 where packrad_id = $1 and deltagare_id = $2`, [sovsack, cilla]))
    expect(r.affectedRows).toBe(0)
  })

  it('en läsare säger att hen själv inte behöver sovsäcken, men inte åt någon annan, och alla i turen ser det', async () => {
    const inte = (vem: string) => som(vem, (tx) => tx.query<{ behovs_inte: boolean }>('select behovs_inte from public.packstatus where packrad_id = $1 and deltagare_id = $2', [sovsack, david]))
    const satt = (deltagare: string) =>
      som(PD, (tx) => tx.query('update public.packstatus set behovs_inte = true, namn = null, vikt_g = null, produkt_id = null, packad = false where packrad_id = $1 and deltagare_id = $2', [sovsack, deltagare]))
    // Den som inte behöver saken har ingen egen modell på raden.
    await forvantaFel(som(PD, (tx) => tx.query('update public.packstatus set behovs_inte = true where packrad_id = $1 and deltagare_id = $2', [sovsack, david])))
    expect((await satt(cilla)).affectedRows).toBe(0)
    expect((await satt(david)).affectedRows).toBe(1)
    expect((await inte(PC)).rows).toEqual([{ behovs_inte: true }])
    expect((await inte(PB)).rows).toEqual([])
    await som(PD, (tx) => tx.query(`update public.packstatus set behovs_inte = false, namn = 'Mammut Nordic', vikt_g = 980, packad = true where packrad_id = $1 and deltagare_id = $2`, [sovsack, david]))
    expect((await status(sovsack, david)).rows[0]).toEqual({ packad: true, namn: 'Mammut Nordic', vikt_g: 980 })
  })

  it('en läsare kan inte flytta sin bock till någon annan', async () => {
    await expect(
      som(PD, (tx) => tx.query('update public.packstatus set deltagare_id = $3 where packrad_id = $1 and deltagare_id = $2', [sovsack, david, anna])),
    ).rejects.toThrow(/row-level security/)
    expect((await status(sovsack, david)).rows).toHaveLength(1)
  })

  it('en läsare kan inte flytta sin bock till en packrad eller tur där hen inte hör hemma', async () => {
    // David är också med i en annan tur, med en egen packrad där.
    const egenTur = await skapaTur(PD, 'Davids egen tur')
    const r = await som(PD, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn) values ($1, 'Kåsa') returning id`, [egenTur]))
    await forvantaFel(
      som(PD, (tx) =>
        tx.query('update public.packstatus set packrad_id = $3, tur_id = $4 where packrad_id = $1 and deltagare_id = $2', [sovsack, david, r.rows[0].id, egenTur]),
      ),
    )
    await forvantaFel(
      som(PD, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [r.rows[0].id, david, egenTur])),
    )
    expect((await status(sovsack, david)).rows).toHaveLength(1)
  })

  it('en läsare tar bort sin egen bock men inte någon annans', async () => {
    await som(PD, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [talt, david, tur]))
    const egen = await som(PD, (tx) => tx.query('delete from public.packstatus where packrad_id = $1 and deltagare_id = $2', [talt, david]))
    expect(egen.affectedRows).toBe(1)
    const annans = await som(PD, (tx) => tx.query('delete from public.packstatus where packrad_id = $1 and deltagare_id = $2', [sovsack, cilla]))
    expect(annans.affectedRows).toBe(0)
  })

  it('en läsare kan inte ändra packraderna', async () => {
    const r = await som(PD, (tx) => tx.query(`update public.packrader set vikt_g = 1 where id = $1`, [talt]))
    expect(r.affectedRows).toBe(0)
    await forvantaFel(som(PD, (tx) => tx.query(`insert into public.packrader (tur_id, namn) values ($1, 'Läsarens sak')`, [tur])))
  })

  it('en redigerare ändrar allas rader och bockar', async () => {
    await som(PC, (tx) => tx.query(`update public.packrader set bars_av = $2 where id = $1`, [talt, cilla]))
    await som(PC, (tx) => tx.query(`update public.packstatus set namn = 'Lånad sovsäck', vikt_g = 1200 where packrad_id = $1 and deltagare_id = $2`, [sovsack, david]))
    expect((await status(sovsack, david)).rows[0]).toMatchObject({ namn: 'Lånad sovsäck', vikt_g: 1200 })
  })

  it('vem som helst i turen, även en läsare, tar på sig en gemensam sak som ingen bär, och släpper den igen', async () => {
    const k = await som(PA, (tx) =>
      tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, kategori, gemensam) values ($1, 'Kök', 'kok', true) returning id`, [tur]),
    )
    const kok = k.rows[0].id
    const rad = async () =>
      (await db.query<{ bars_av: string | null; namn: string; gemensam: boolean; dubblett_ok: boolean }>(
        'select bars_av, namn, gemensam, dubblett_ok from public.packrader where id = $1',
        [kok],
      )).rows[0]

    await som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [kok]))
    expect(await rad()).toEqual({ bars_av: david, namn: 'Kök', gemensam: true, dubblett_ok: false })
    // Att trycka igen ger inget fel.
    await som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [kok]))
    // Ingen kan ta en sak som någon annan redan tar med, eller släppa någon annans.
    await expect(som(PC, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [kok]))).rejects.toThrow(/tar redan med/)
    await expect(som(PC, (tx) => tx.query('select public.ta_med_gemensam($1, false)', [kok]))).rejects.toThrow(/tar inte med/)
    expect((await rad()).bars_av).toBe(david)

    await som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, false)', [kok]))
    expect((await rad()).bars_av).toBeNull()
    // Att släppa något som ingen bär går inte.
    await expect(som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, false)', [kok]))).rejects.toThrow(/tar inte med/)
  })

  it('funktionen rör inte rader som inte är gemensamma, och fungerar inte för den som står utanför', async () => {
    const r = await som(PA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn) values ($1, 'Annas pannlampa') returning id`, [tur]))
    await expect(som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [r.rows[0].id]))).rejects.toThrow(/är inte gemensam/)
    // En läsare som bär en rad som inte är gemensam kan inte släppa den.
    await som(PA, (tx) => tx.query('update public.packrader set bars_av = $2 where id = $1', [r.rows[0].id, david]))
    await expect(som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, false)', [r.rows[0].id]))).rejects.toThrow(/är inte gemensam/)

    const g = await som(PA, (tx) =>
      tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, gemensam) values ($1, 'Karta', true) returning id`, [tur]),
    )
    // Den som står utanför får samma svar för en rad som finns som för en som inte finns.
    await expect(som(PB, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [g.rows[0].id]))).rejects.toThrow(/finns inte eller är inte gemensam/)
    await expect(som(PB, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [crypto.randomUUID()]))).rejects.toThrow(
      /finns inte eller är inte gemensam/,
    )
    await forvantaFel(somAnon((tx) => tx.query('select public.ta_med_gemensam($1, true)', [g.rows[0].id])))
    const b = await db.query<{ bars_av: string | null }>('select bars_av from public.packrader where id = $1', [g.rows[0].id])
    expect(b.rows[0].bars_av).toBeNull()
    gemensamKarta = g.rows[0].id
  })

  it('en läsare kan inte svara på frågan om dubbletter, men en redigerare kan', async () => {
    const r = await som(PD, (tx) => tx.query(`update public.packrader set dubblett_ok = true where id = $1`, [talt]))
    expect(r.affectedRows).toBe(0)
    await som(PC, (tx) => tx.query(`update public.packrader set dubblett_ok = true where id = $1`, [talt]))
    const d = await db.query<{ dubblett_ok: boolean }>('select dubblett_ok from public.packrader where id = $1', [talt])
    expect(d.rows[0].dubblett_ok).toBe(true)
  })

  it('den som inte är med i turen och den som inte är inloggad ser ingenting', async () => {
    const rader = await som(PB, (tx) => tx.query('select id from public.packrader where tur_id = $1', [tur]))
    expect(rader.rows).toHaveLength(0)
    const bockar = await som(PB, (tx) => tx.query('select packrad_id from public.packstatus where tur_id = $1', [tur]))
    expect(bockar.rows).toHaveLength(0)
    const andrat = await som(PB, (tx) => tx.query(`update public.packstatus set packad = false where tur_id = $1`, [tur]))
    expect(andrat.affectedRows).toBe(0)
    await forvantaFel(somAnon((tx) => tx.query('select id from public.packrader')))
    await forvantaFel(somAnon((tx) => tx.query('select packrad_id from public.packstatus')))
  })

  it('en borttagen deltagare förlorar åtkomsten, och hens bockar försvinner', async () => {
    await som(PA, (tx) => tx.query('delete from public.deltagare where id = $1', [david]))
    const rader = await som(PD, (tx) => tx.query('select id from public.packrader where tur_id = $1', [tur]))
    expect(rader.rows).toHaveLength(0)
    expect((await status(sovsack, david)).rows).toHaveLength(0)
    await forvantaFel(som(PD, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [sovsack, david, tur])))
    await expect(som(PD, (tx) => tx.query('select public.ta_med_gemensam($1, true)', [gemensamKarta]))).rejects.toThrow(/finns inte eller är inte gemensam/)
  })

  it('när den som bär en rad tas bort finns raden kvar utan bärare', async () => {
    await som(PA, (tx) => tx.query('delete from public.deltagare where id = $1', [cilla]))
    const r = await db.query<{ bars_av: string | null; tur_id: string }>('select bars_av, tur_id from public.packrader where id = $1', [talt])
    expect(r.rows[0]).toEqual({ bars_av: null, tur_id: tur })
  })

  it('när en packrad tas bort försvinner dess bockar, och turen går att radera med allt i den', async () => {
    await som(PA, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad) values ($1, $2, $3, true)', [talt, anna, tur]))
    await som(PA, (tx) => tx.query('delete from public.packrader where id = $1', [talt]))
    expect((await status(talt, anna)).rows).toHaveLength(0)

    const k = await som(PA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, bars_av) values ($1, 'Kök', $2) returning id`, [tur, anna]))
    await som(PA, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id) values ($1, $2, $3)', [k.rows[0].id, anna, tur]))
    await som(PA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    const kvar = await db.query('select id from public.packrader where tur_id = $1', [tur])
    expect(kvar.rows).toHaveLength(0)
    const bockar = await db.query('select packrad_id from public.packstatus where tur_id = $1', [tur])
    expect(bockar.rows).toHaveLength(0)
  })
})

describe('packlistans migrering mot befintliga rader', () => {
  const packlista = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_packlista.sql'))!
  let gammal: PGlite
  const T1 = '00000000-0000-0000-0000-0000000000d1'
  const T2 = '00000000-0000-0000-0000-0000000000d2'

  const rad = async (namn: string) =>
    (await gammal.query<{ kategori: string; bars_av: string | null; vikt_g: number | null }>(
      'select kategori, bars_av, vikt_g from public.packrader where namn = $1',
      [namn],
    )).rows[0]

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < packlista)
    // Rader som det gamla schemat släppte igenom: kategorier som fri text, en bärare och en bock från en annan tur,
    // ett tomt namn och en orimlig vikt.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T1}', 'Tur ett', '${A}'), ('${T2}', 'Tur två', '${A}');
      insert into public.packrader (tur_id, namn, kategori, vikt_g) values
        ('${T1}', 'Sovsäck', 'Sova', 900),
        ('${T1}', 'Kåsa', 'kok', 50),
        ('${T1}', 'Tält', 'Tält och vindskydd', 1800),
        ('${T1}', 'Grej', 'Skräp', 200000),
        ('${T1}', '   ', 'Övrigt', null);
      insert into public.packrader (tur_id, namn, bars_av) values
        ('${T1}', 'Kök', (select id from public.deltagare where tur_id = '${T2}'));
      insert into public.packstatus (packrad_id, deltagare_id, packad) values
        ((select id from public.packrader where namn = 'Sovsäck'), (select id from public.deltagare where tur_id = '${T1}'), true),
        ((select id from public.packrader where namn = 'Kåsa'), (select id from public.deltagare where tur_id = '${T2}'), true);
    `)
    await korMigreringar(gammal, (f) => f >= packlista)
  })

  it('behåller kategorier skrivna som i förrådet och gör resten till Övrigt', async () => {
    expect((await rad('Sovsäck')).kategori).toBe('sova')
    expect((await rad('Kåsa')).kategori).toBe('kok')
    expect((await rad('Tält')).kategori).toBe('talt')
    expect((await rad('Grej')).kategori).toBe('ovrigt')
  })

  it('rättar tomma namn och orimliga vikter i stället för att stoppa', async () => {
    expect(await rad('Namnlös')).toMatchObject({ kategori: 'ovrigt' })
    expect((await rad('Grej')).vikt_g).toBeNull()
  })

  it('tar bort bärare och bockar från en annan tur, och ger bockarna turen', async () => {
    expect((await rad('Kök')).bars_av).toBeNull()
    const bockar = await gammal.query<{ tur_id: string }>('select tur_id from public.packstatus')
    expect(bockar.rows).toEqual([{ tur_id: T1 }])
  })
})

describe('dagsetapper', () => {
  // Egna användare, så att försöken att gå med i de andra testerna inte räknas mot spärren här.
  const EA = '00000000-0000-0000-0000-0000000000e1'
  const EB = '00000000-0000-0000-0000-0000000000e2'
  const EC = '00000000-0000-0000-0000-0000000000e3'
  const ED = '00000000-0000-0000-0000-0000000000e4'
  let tur: string
  let annanTur: string
  let dag1: string
  let davidsRad: string

  const etapp = (vem: string, turId: string, dag: number, ovrigt = `'Abisko', 'Abiskojaure', 15`) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>(`insert into public.etapper (tur_id, dag, fran, till, km) values ($1, $2, ${ovrigt}) returning id`, [turId, dag]),
    ).then((r) => r.rows[0].id)
  const synliga = (vem: string, turId: string) => som(vem, (tx) => tx.query('select id from public.etapper where tur_id = $1', [turId])).then((r) => r.rows.length)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${EA}', 'ea@exempel.se'), ('${EB}', 'eb@exempel.se'), ('${EC}', 'ec@exempel.se'), ('${ED}', 'ed@exempel.se');`,
    )
    tur = await skapaTur(EA, 'Etapptur')
    const kod = await kodFor(tur)
    await som(EC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(ED, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1 and user_id = $2', [tur, ED])
    davidsRad = d.rows[0].id
    await som(EA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [davidsRad]))
    annanTur = await skapaTur(EB, 'Någon annans etapper')
    dag1 = await etapp(EA, tur, 1)
  })

  it('ägaren och redigeraren lägger till och ändrar etapper', async () => {
    const dag2 = await etapp(EC, tur, 2, `'Abiskojaure', 'Alesjaure', 20.5`)
    const r = await som(EC, (tx) => tx.query(`update public.etapper set natt = 'Alesjaure fjällstuga', boende = 'stuga', bokad = true where id = $1`, [dag2]))
    expect(r.affectedRows).toBe(1)
    const ny = await db.query<{ km: string; bokad: boolean }>('select km, bokad from public.etapper where id = $1', [dag2])
    expect(ny.rows[0]).toEqual({ km: '20.5', bokad: true })
  })

  it('läsaren ser etapperna men kan inte ändra dem', async () => {
    expect(await synliga(ED, tur)).toBeGreaterThan(0)
    await forvantaFel(etapp(ED, tur, 3))
    const andrad = await som(ED, (tx) => tx.query(`update public.etapper set km = 1 where id = $1`, [dag1]))
    expect(andrad.affectedRows).toBe(0)
    const borta = await som(ED, (tx) => tx.query('delete from public.etapper where id = $1', [dag1]))
    expect(borta.affectedRows).toBe(0)
  })

  it('den som inte är med i turen ser och ändrar ingenting', async () => {
    expect(await synliga(EB, tur)).toBe(0)
    await forvantaFel(etapp(EB, tur, 4))
    const andrad = await som(EB, (tx) => tx.query(`update public.etapper set km = 1 where id = $1`, [dag1]))
    expect(andrad.affectedRows).toBe(0)
    const borta = await som(EB, (tx) => tx.query('delete from public.etapper where id = $1', [dag1]))
    expect(borta.affectedRows).toBe(0)
    await forvantaFel(somAnon((tx) => tx.query('select id from public.etapper')))
    await forvantaFel(somAnon((tx) => tx.query(`insert into public.etapper (tur_id, dag) values ($1, 9)`, [tur])))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.etapper')))
  })

  it('ingen kan flytta en etapp till en tur där hen inte får ändra', async () => {
    await forvantaFel(som(EA, (tx) => tx.query('update public.etapper set tur_id = $1 where id = $2', [annanTur, dag1])))
  })

  it('en dag har bara en etapp, och dagen ligger mellan 1 och 30', async () => {
    await forvantaFel(etapp(EA, tur, 1))
    await forvantaFel(etapp(EA, tur, 0))
    await forvantaFel(etapp(EA, tur, 31))
  })

  it('fälten har gränser, och bara stugor och annat boende kan vara bokade', async () => {
    await forvantaFel(etapp(EA, tur, 5, `'  ', 'Till', 10`))
    await forvantaFel(etapp(EA, tur, 5, `'Från', 'Till', 0`))
    await forvantaFel(etapp(EA, tur, 5, `'Från', 'Till', 100`))
    await forvantaFel(etapp(EA, tur, 5, `'${'x'.repeat(81)}', 'Till', 10`))
    await forvantaFel(som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, boende, bokad) values ($1, 6, 'talt', true)`, [tur])))
    await forvantaFel(som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, boende) values ($1, 6, 'hotell')`, [tur])))
    await forvantaFel(som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, bokad) values ($1, 7, true)`, [tur])))
    await som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, boende, bokad) values ($1, 6, 'annat', true)`, [tur]))
  })

  it('har leden dagen är planerad efter, som redigeraren sätter men inte läsaren', async () => {
    const satt = (vem: string, led: string | null) => som(vem, (tx) => tx.query('update public.etapper set led = $1 where id = $2', [led, dag1]))
    expect((await satt(EC, 'Padjelantaleden')).affectedRows).toBe(1)
    expect((await satt(ED, 'Kungsleden')).affectedRows).toBe(0)
    expect((await satt(EB, 'Kungsleden')).affectedRows).toBe(0)
    expect((await som(ED, (tx) => tx.query('select led from public.etapper where id = $1', [dag1]))).rows).toEqual([{ led: 'Padjelantaleden' }])
    await forvantaFel(satt(EA, '  '))
    await forvantaFel(satt(EA, 'x'.repeat(121)))
    await satt(EA, null)
  })

  it('har boendet Ingen övernattning, som aldrig kan vara bokat', async () => {
    await som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, till, boende) values ($1, 8, 'Hemma', 'ingen')`, [tur]))
    await forvantaFel(som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, boende, bokad) values ($1, 9, 'ingen', true)`, [tur])))
    const r = await db.query<{ boende: string; bokad: boolean }>('select boende, bokad from public.etapper where tur_id = $1 and dag = 8', [tur])
    expect(r.rows).toEqual([{ boende: 'ingen', bokad: false }])
    // En bokad stuga kan inte bli Ingen övernattning så länge den är bokad, om appen skulle glömma att ta bort bocken.
    await som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, boende, bokad) values ($1, 10, 'stuga', true)`, [tur]))
    await forvantaFel(som(EC, (tx) => tx.query(`update public.etapper set boende = 'ingen' where tur_id = $1 and dag = 10`, [tur])))
    // Redigeraren kan välja det, läsaren kan inte ändra boendet.
    const redigerare = await som(EC, (tx) => tx.query(`update public.etapper set boende = 'ingen', bokad = false where tur_id = $1 and dag = 10`, [tur]))
    expect(redigerare.affectedRows).toBe(1)
    const lasare = await som(ED, (tx) => tx.query(`update public.etapper set boende = 'ingen' where tur_id = $1 and dag = 6`, [tur]))
    expect(lasare.affectedRows).toBe(0)
  })

  it('redigeraren ritar dagens linje, läsaren och andra kan inte ändra den', async () => {
    const linje = JSON.stringify([
      [18.79, 68.35],
      [18.65, 68.29],
    ])
    const r = await som(EC, (tx) => tx.query('update public.etapper set linje = $1 where id = $2', [linje, dag1]))
    expect(r.affectedRows).toBe(1)
    const sparad = await som(ED, (tx) => tx.query<{ linje: number[][] }>('select linje from public.etapper where id = $1', [dag1]))
    expect(sparad.rows[0].linje).toEqual(JSON.parse(linje))
    const lasare = await som(ED, (tx) => tx.query('update public.etapper set linje = null where id = $1', [dag1]))
    expect(lasare.affectedRows).toBe(0)
    const annan = await som(EB, (tx) => tx.query('update public.etapper set linje = null where id = $1', [dag1]))
    expect(annan.affectedRows).toBe(0)
    expect((await som(EB, (tx) => tx.query('select linje from public.etapper where id = $1', [dag1]))).rows).toEqual([])
  })

  it('linjen har 2 till 1000 punkter med longitud och latitud inom gränserna', async () => {
    const satt = (l: unknown) => som(EA, (tx) => tx.query('update public.etapper set linje = $1 where id = $2', [JSON.stringify(l), dag1]))
    await forvantaFel(satt([[18.79, 68.35]]))
    await forvantaFel(satt({ typ: 'linje' }))
    await forvantaFel(satt([18.79, 68.35]))
    await forvantaFel(satt([[18.79, 68.35], { lng: 18.6, lat: 68.3 }]))
    await forvantaFel(satt([[18.79, 68.35], [18.6]]))
    await forvantaFel(satt([[18.79, 68.35], ['18.6', 68.3]]))
    await forvantaFel(satt([[18.79, 68.35], [181, 68.3]]))
    await forvantaFel(satt([[18.79, 68.35], [18.6, 91]]))
    await forvantaFel(satt(Array.from({ length: 1001 }, (_, i) => [18 + i / 10000, 68])))
    // JSON-värdet null nekas. Den tomma linjen är SQL:s null, se nedan.
    await forvantaFel(satt(null))
    // Långa tal fyller inte raden: högst 64 kB.
    await forvantaFel(som(EA, (tx) => tx.query(`update public.etapper set linje = ('[[18.' || repeat('1', 70000) || ', 68], [18.6, 68.3]]')::jsonb where id = $1`, [dag1])))
    expect((await satt([[-180, -90], [180, 90]])).affectedRows).toBe(1)
    expect((await satt(Array.from({ length: 1000 }, (_, i) => [18 + i / 10000, 68]))).affectedRows).toBe(1)
    const tom = await som(EA, (tx) => tx.query('update public.etapper set linje = null where id = $1', [dag1]))
    expect(tom.affectedRows).toBe(1)
  })

  it('en ny etapp med en ogiltig linje nekas, och läsaren kan inte lägga till en linje', async () => {
    await forvantaFel(som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, linje) values ($1, 11, '[[18, 68]]')`, [tur])))
    await forvantaFel(
      som(EA, (tx) =>
        tx.query(`insert into public.etapper (tur_id, dag, linje) values ($1, 1, '[[18, 68], [18.1, 68]]') on conflict (tur_id, dag) do update set linje = '[[18, 68]]'`, [tur]),
      ),
    )
    await forvantaFel(som(ED, (tx) => tx.query(`insert into public.etapper (tur_id, dag, linje) values ($1, 12, '[[18, 68], [18.1, 68]]')`, [tur])))
    await som(EA, (tx) => tx.query(`insert into public.etapper (tur_id, dag, linje) values ($1, 12, '[[18, 68], [18.1, 68]]')`, [tur]))
  })

  it('kontrollen av linjen går inte att anropa, och etapperna ligger i Realtime med replica identity default', async () => {
    expect(await kanAnropa('authenticated', 'public.skydda_etapplinje()')).toBe(false)
    expect(await kanAnropa('anon', 'public.skydda_etapplinje()')).toBe(false)
    const p = await db.query(`select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'etapper'`)
    expect(p.rows).toHaveLength(1)
    const r = await db.query<{ r: string }>(`select relreplident as r from pg_class where oid = 'public.etapper'::regclass`)
    expect(r.rows[0].r).toBe('d')
  })

  it('boendena i appen är samma som i databasens check', async () => {
    const r = await db.query<{ def: string }>(`select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'etapper_boende_check'`)
    const iDatabasen = [...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1]).sort()
    expect(iDatabasen).toEqual(BOENDEN.map((b) => b.nyckel).sort())
  })

  it('en borttagen deltagare ser inte längre etapperna, och en borttagen redigerare ändrar dem inte', async () => {
    await som(EA, (tx) => tx.query('delete from public.deltagare where id = $1', [davidsRad]))
    expect(await synliga(ED, tur)).toBe(0)
    const ecRad = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, EC])).rows[0].id
    await som(EA, (tx) => tx.query('delete from public.deltagare where id = $1', [ecRad]))
    expect(await synliga(EC, tur)).toBe(0)
    await forvantaFel(etapp(EC, tur, 8))
    expect((await som(EC, (tx) => tx.query('update public.etapper set km = 1 where id = $1', [dag1]))).affectedRows).toBe(0)
    expect((await som(EC, (tx) => tx.query('delete from public.etapper where id = $1', [dag1]))).affectedRows).toBe(0)
  })

  it('etapperna försvinner med turen', async () => {
    await som(EA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    const r = await db.query('select 1 from public.etapper where tur_id = $1', [tur])
    expect(r.rows).toHaveLength(0)
  })
})

describe('längdgränser på textkolumnerna', () => {
  // Egna användare, så att namnen och turerna inte påverkar de andra testerna.
  const LA = '00000000-0000-0000-0000-00000000aa01'
  const LB = '00000000-0000-0000-0000-00000000aa02'
  const LC = '00000000-0000-0000-0000-00000000aa03'
  const LD = '00000000-0000-0000-0000-00000000aa04'
  const LE = '00000000-0000-0000-0000-00000000aa05'
  let tur: string
  const text = (n: number) => 'x'.repeat(n)
  /** Stoppas av en längdgräns, och inte av något annat. Gränserna heter <tabell>_<kolumn>_langd. */
  const forvantaLangd = (p: Promise<unknown>) => expect(p).rejects.toThrow(/_langd/)
  const profilnamn = async (id: string) => (await db.query<{ namn: string }>('select namn from public.profiler where id = $1', [id])).rows[0]?.namn

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${LA}', 'la@exempel.se', '{"namn": "Lova"}')`)
    tur = await skapaTur(LA, 'Tur med gränser')
  })

  it('turens namn, destination och startpunkt får vara högst 80 tecken', async () => {
    await som(LA, (tx) => tx.query('update public.turer set namn = $2, destination = $2, startpunkt = $2 where id = $1', [tur, text(80)]))
    for (const kolumn of ['namn', 'destination', 'startpunkt']) {
      await forvantaLangd(som(LA, (tx) => tx.query(`update public.turer set ${kolumn} = $2 where id = $1`, [tur, text(81)])))
    }
    await forvantaLangd(som(LA, (tx) => tx.query('insert into public.turer (id, namn) values ($1, $2)', [crypto.randomUUID(), text(81)])))
  })

  it('profilens och deltagarens namn får vara högst 40 tecken', async () => {
    await forvantaLangd(som(LA, (tx) => tx.query('update public.profiler set namn = $2 where id = $1', [LA, text(41)])))
    await som(LA, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, $2, 'person')`, [tur, text(40)]))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ) values ($1, $2, 'person')`, [tur, text(41)])))
  })

  it('ett profilnamn på 40 tecken följer med till deltagaren, både när profilen ändras och vid ga_med', async () => {
    await som(LA, (tx) => tx.query('update public.profiler set namn = $2 where id = $1', [LA, 'L'.repeat(40)]))
    const egen = await db.query<{ namn: string }>('select namn from public.deltagare where user_id = $1 and tur_id = $2', [LA, tur])
    expect(egen.rows).toEqual([{ namn: 'L'.repeat(40) }])

    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [LE, 'le@exempel.se', JSON.stringify({ namn: 'E'.repeat(40) })])
    const kod = await kodFor(tur)
    await som(LE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const ny = await db.query<{ namn: string }>('select namn from public.deltagare where user_id = $1 and tur_id = $2', [LE, tur])
    expect(ny.rows).toEqual([{ namn: 'E'.repeat(40) }])
  })

  it('ett nytt konto får ett kortat namn i stället för att stoppas, från mejladressen och från formuläret', async () => {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [LB, `${'a'.repeat(60)}@exempel.se`])
    expect(await profilnamn(LB)).toBe('a'.repeat(40))
    // Mellanslag före och efter tas bort, också där namnet kortas.
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [LC, 'lc@exempel.se', JSON.stringify({ namn: `  ${'b'.repeat(39)} ccc` })])
    expect(await profilnamn(LC)).toBe('b'.repeat(39))
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [LD, 'ld@exempel.se', JSON.stringify({ namn: '  Doris  ' })])
    expect(await profilnamn(LD)).toBe('Doris')
  })

  it('ett nytt konto via Google får namnet från Google, men formulärets namn går först', async () => {
    const nytt = async (epost: string, metadata: Record<string, string>) => {
      const id = crypto.randomUUID()
      await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id, epost, JSON.stringify(metadata)])
      return profilnamn(id)
    }
    expect(await nytt('g1@gmail.com', { full_name: ' Greta Garbo ', name: 'Greta G', email: 'g1@gmail.com' })).toBe('Greta Garbo')
    expect(await nytt('g2@gmail.com', { name: 'Gustav' })).toBe('Gustav')
    expect(await nytt('g3@gmail.com', { full_name: 'G'.repeat(50) })).toBe('G'.repeat(40))
    // Ett tomt namn från Google hoppas över.
    expect(await nytt('gunnel@gmail.com', { full_name: '  ', name: '' })).toBe('gunnel')
    expect(await nytt('g4@gmail.com', { namn: 'Från formuläret', full_name: 'Från Google' })).toBe('Från formuläret')
    expect(await nytt('g5@gmail.com', { namn: ' ', full_name: 'Gösta' })).toBe('Gösta')
  })

  it('rättens och varans namn och varans kategori får vara högst 80 tecken, varans anteckning högst 300', async () => {
    await som(LA, (tx) => tx.query('insert into public.ratter (tur_id, namn) values ($1, $2)', [tur, text(80)]))
    await forvantaLangd(som(LA, (tx) => tx.query('insert into public.ratter (tur_id, namn) values ($1, $2)', [tur, text(81)])))
    await som(LA, (tx) => tx.query('insert into public.varor (tur_id, namn, kategori, notering) values ($1, $2, $2, $3)', [tur, text(80), text(300)]))
    await forvantaLangd(som(LA, (tx) => tx.query('insert into public.varor (tur_id, namn) values ($1, $2)', [tur, text(81)])))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.varor (tur_id, namn, kategori) values ($1, 'Vara 2', $2)`, [tur, text(81)])))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.varor (tur_id, namn, notering) values ($1, 'Vara 3', $2)`, [tur, text(301)])))
  })

  it('anteckningen på en packrad och namnet och anteckningen på en sak i förrådet har sina gränser', async () => {
    await som(LA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, notering) values ($1, 'Kåsa', $2)`, [tur, text(300)]))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, notering) values ($1, 'Kåsa 2', $2)`, [tur, text(301)])))
    await som(LA, (tx) => tx.query(`insert into public.forradssaker (namn, kategori, notering) values ($1, 'ovrigt', $2)`, [text(80), text(300)]))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.forradssaker (namn, kategori) values ($1, 'ovrigt')`, [text(81)])))
    await forvantaLangd(som(LA, (tx) => tx.query(`insert into public.forradssaker (namn, kategori, notering) values ('Spork', 'ovrigt', $1)`, [text(301)])))
  })

  it('en påse i katalogen har märke och namn på högst 80 tecken tillsammans, så att den ryms som rätt', async () => {
    expect((await db.query('select 1 from public.matprodukter where char_length(marke) + 1 + char_length(namn) > 80')).rows).toHaveLength(0)
    await forvantaLangd(
      db.query(`insert into public.matprodukter (marke, namn, maltid, vikt_torr_g, kcal, kalla) values ($1, $2, 'lunch_middag', 150, 600, 'https://exempel.se')`, [
        'M'.repeat(20),
        'N'.repeat(60),
      ]),
    )
  })
})

describe('anteckningar och lärdomar', () => {
  // Egna användare: NA äger turen, NB är redigerare, NC läsare och ND är inte med.
  const NA = '00000000-0000-0000-0000-0000000000f1'
  const NB = '00000000-0000-0000-0000-0000000000f2'
  const NC = '00000000-0000-0000-0000-0000000000f3'
  const ND = '00000000-0000-0000-0000-0000000000f4'
  let tur: string
  let annanTur: string
  let ncRad: string

  const anteckna = (vem: string, turId: string, text: string, privat = false) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.anteckningar (tur_id, text, privat) values ($1, $2, $3) returning id', [turId, text, privat]),
    ).then((r) => r.rows[0].id)
  const synligaAnteckningar = (vem: string, turId: string) =>
    som(vem, (tx) => tx.query<{ text: string }>('select text from public.anteckningar where tur_id = $1 order by text', [turId])).then((r) =>
      r.rows.map((x) => x.text),
    )
  const lardom = (vem: string, turId: string | null, text: string, amne = 'mat') =>
    som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.lardomar (tur_id, amne, text) values ($1, $2, $3) returning id', [turId, amne, text]),
    ).then((r) => r.rows[0].id)
  const minaLardomar = (vem: string) =>
    som(vem, (tx) => tx.query<{ text: string; tur_namn: string | null }>('select text, tur_namn from public.lardomar order by text')).then((r) => r.rows)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${NA}', 'na@exempel.se'), ('${NB}', 'nb@exempel.se'), ('${NC}', 'nc@exempel.se'), ('${ND}', 'nd@exempel.se');`,
    )
    tur = await skapaTur(NA, 'Anteckningstur')
    const kod = await kodFor(tur)
    await som(NB, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(NC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    ncRad = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, NC])).rows[0].id
    await som(NA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [ncRad]))
    annanTur = await skapaTur(ND, 'Någon annans tur')
  })

  describe('anteckningar', () => {
    it('alla i turen, även läsaren, skriver egna, och delade syns för alla i turen', async () => {
      await anteckna(NA, tur, 'Ägarens delade')
      await anteckna(NC, tur, 'Läsarens delade')
      for (const vem of [NA, NB, NC]) expect(await synligaAnteckningar(vem, tur)).toEqual(['Läsarens delade', 'Ägarens delade'])
    })

    it('en privat anteckning syns bara för den som skrev den', async () => {
      await anteckna(NB, tur, 'Redigerarens privata', true)
      expect(await synligaAnteckningar(NB, tur)).toContain('Redigerarens privata')
      expect(await synligaAnteckningar(NA, tur)).not.toContain('Redigerarens privata')
      expect(await synligaAnteckningar(NC, tur)).not.toContain('Redigerarens privata')
    })

    it('ingen skriver en anteckning i någon annans namn eller sätter tiderna själv', async () => {
      await forvantaFel(som(NB, (tx) => tx.query('insert into public.anteckningar (tur_id, user_id, text) values ($1, $2, $3)', [tur, NA, 'Falsk'])))
      await forvantaFel(som(NB, (tx) => tx.query(`insert into public.anteckningar (tur_id, text, skapad) values ($1, 'Gammal', '2020-01-01')`, [tur])))
    })

    it('man ändrar bara sina egna, och anteckningen kan inte flyttas', async () => {
      const id = await anteckna(NC, tur, 'Ska ändras')
      // PGlite har bara millisekunder i now(), så skapandet och ändringen kan få samma tid. Skapad flyttas därför
      // bakåt, så att jämförelsen nedan inte beror på klockan.
      await db.query(`update public.anteckningar set skapad = skapad - interval '1 minute' where id = $1`, [id])
      expect((await som(NA, (tx) => tx.query(`update public.anteckningar set text = 'Ägaren ändrade' where id = $1`, [id]))).affectedRows).toBe(0)
      expect((await som(NB, (tx) => tx.query(`update public.anteckningar set text = 'Redigeraren ändrade' where id = $1`, [id]))).affectedRows).toBe(0)
      expect((await som(NC, (tx) => tx.query(`update public.anteckningar set text = 'Ändrad', privat = true where id = $1`, [id]))).affectedRows).toBe(1)
      await forvantaFel(som(NC, (tx) => tx.query('update public.anteckningar set tur_id = $1 where id = $2', [annanTur, id])))
      await forvantaFel(som(NC, (tx) => tx.query('update public.anteckningar set user_id = $1 where id = $2', [NA, id])))
      const r = await db.query<{ text: string; privat: boolean; nyare: boolean }>('select text, privat, andrad > skapad as nyare from public.anteckningar where id = $1', [id])
      expect(r.rows[0]).toEqual({ text: 'Ändrad', privat: true, nyare: true })
      await forvantaFel(som(NC, (tx) => tx.query(`update public.anteckningar set andrad = now(), skapad = now() where id = $1`, [id])))
      expect((await som(NA, (tx) => tx.query('update public.anteckningar set privat = false where id = $1', [id]))).affectedRows).toBe(0)
    })

    it('tabellen skickar ändringar till appen', async () => {
      const r = await db.query(`select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'anteckningar'`)
      expect(r.rows).toHaveLength(1)
    })

    it('ägaren tar bort andras delade men inte privata, och redigeraren och läsaren bara sina egna', async () => {
      const delad = await anteckna(NB, tur, 'Delad att ta bort')
      const privat = await anteckna(NB, tur, 'Privat att behålla', true)
      const lasarens = await anteckna(NC, tur, 'Läsarens att behålla')
      expect((await som(NC, (tx) => tx.query('delete from public.anteckningar where id = $1', [delad]))).affectedRows).toBe(0)
      expect((await som(NB, (tx) => tx.query('delete from public.anteckningar where id = $1', [lasarens]))).affectedRows).toBe(0)
      expect((await som(NA, (tx) => tx.query('delete from public.anteckningar where id = $1', [privat]))).affectedRows).toBe(0)
      expect((await som(NA, (tx) => tx.query('delete from public.anteckningar where id = $1', [delad]))).affectedRows).toBe(1)
      expect((await som(NB, (tx) => tx.query('delete from public.anteckningar where id = $1', [privat]))).affectedRows).toBe(1)
    })

    it('den som inte är med i turen ser och ändrar ingenting, och anon når ingenting', async () => {
      const id = await anteckna(NA, tur, 'Bara för gruppen')
      expect(await synligaAnteckningar(ND, tur)).toEqual([])
      await forvantaFel(anteckna(ND, tur, 'Utifrån'))
      expect((await som(ND, (tx) => tx.query(`update public.anteckningar set text = 'x' where id = $1`, [id]))).affectedRows).toBe(0)
      expect((await som(ND, (tx) => tx.query('delete from public.anteckningar where id = $1', [id]))).affectedRows).toBe(0)
      await forvantaFel(somAnon((tx) => tx.query('select id from public.anteckningar')))
      await forvantaFel(somAnon((tx) => tx.query(`insert into public.anteckningar (tur_id, text) values ($1, 'x')`, [tur])))
      await forvantaFel(somAnon((tx) => tx.query(`update public.anteckningar set text = 'x'`)))
      await forvantaFel(somAnon((tx) => tx.query('delete from public.anteckningar')))
    })

    it('fälten har gränser', async () => {
      await forvantaFel(anteckna(NA, tur, '   '))
      await forvantaFel(anteckna(NA, tur, 'x'.repeat(2001)))
    })
  })

  describe('lärdomar', () => {
    it('är personliga, även när man delar en tur', async () => {
      await lardom(NA, tur, 'Ägarens lärdom')
      await lardom(NB, null, 'Redigerarens lärdom utan tur', 'packning')
      expect((await minaLardomar(NA)).map((l) => l.text)).toEqual(['Ägarens lärdom'])
      expect((await minaLardomar(NB)).map((l) => l.text)).toEqual(['Redigerarens lärdom utan tur'])
      expect(await minaLardomar(NC)).toEqual([])
      const id = (await db.query<{ id: string }>(`select id from public.lardomar where text = 'Ägarens lärdom'`)).rows[0].id
      expect((await som(NB, (tx) => tx.query(`update public.lardomar set text = 'x' where id = $1`, [id]))).affectedRows).toBe(0)
      expect((await som(NB, (tx) => tx.query('delete from public.lardomar where id = $1', [id]))).affectedRows).toBe(0)
      await forvantaFel(somAnon((tx) => tx.query('select id from public.lardomar')))
      await forvantaFel(somAnon((tx) => tx.query(`insert into public.lardomar (amne, text) values ('mat', 'x')`)))
      await forvantaFel(somAnon((tx) => tx.query(`update public.lardomar set text = 'x'`)))
      await forvantaFel(somAnon((tx) => tx.query('delete from public.lardomar')))
    })

    it('ägaren ändrar och tar bort sina egna, men byter inte ägare', async () => {
      const id = await lardom(NB, null, 'Att ändra')
      expect((await som(NB, (tx) => tx.query(`update public.lardomar set text = 'Ändrad', amne = 'sova' where id = $1`, [id]))).affectedRows).toBe(1)
      await forvantaFel(som(NB, (tx) => tx.query('update public.lardomar set user_id = $1 where id = $2', [NA, id])))
      expect((await som(NB, (tx) => tx.query('delete from public.lardomar where id = $1', [id]))).affectedRows).toBe(1)
    })

    it('turens namn sätts av databasen och går inte att skriva', async () => {
      await lardom(NC, tur, 'Läsarens lärdom')
      expect(await minaLardomar(NC)).toEqual([{ text: 'Läsarens lärdom', tur_namn: 'Anteckningstur' }])
      await forvantaFel(som(NC, (tx) => tx.query(`insert into public.lardomar (amne, text, tur_namn) values ('mat', 'x', 'Påhittad')`)))
      await forvantaFel(som(NC, (tx) => tx.query(`update public.lardomar set tur_namn = 'Påhittad'`)))
    })

    it('en lärdom kan bara knytas till en tur man är med i, och inte i någon annans namn', async () => {
      await forvantaFel(lardom(NA, annanTur, 'Fel tur'))
      await forvantaFel(som(NA, (tx) => tx.query(`insert into public.lardomar (user_id, amne, text) values ($1, 'mat', 'x')`, [NB])))
      await forvantaFel(som(NA, (tx) => tx.query(`update public.lardomar set tur_id = $1`, [annanTur])))
    })

    it('ämnet och texten har gränser, och ämnena är desamma som i src/moduler/komihag/logik/lardomar.ts', async () => {
      await forvantaFel(lardom(NA, null, 'x', 'hund'))
      await forvantaFel(lardom(NA, null, '  '))
      await forvantaFel(lardom(NA, null, 'x'.repeat(301)))
      const r = await db.query<{ def: string }>(
        `select pg_get_constraintdef(c.oid) as def from pg_constraint c where c.conrelid = 'public.lardomar'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%amne%'`,
      )
      expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])).toEqual(AMNEN.map((a) => a.nyckel))
    })
  })

  it('en borttagen deltagare ser inte längre turens anteckningar, förlorar sina privata men behåller sina lärdomar', async () => {
    const delad = await anteckna(NC, tur, 'Läsarens delade som blir kvar')
    await anteckna(NC, tur, 'Läsarens privata som försvinner', true)
    await som(NA, (tx) => tx.query('delete from public.deltagare where id = $1', [ncRad]))
    expect(await synligaAnteckningar(NC, tur)).toEqual([])
    await forvantaFel(anteckna(NC, tur, 'Efteråt'))
    await forvantaFel(lardom(NC, tur, 'Efteråt'))
    expect((await som(NC, (tx) => tx.query(`update public.anteckningar set text = 'x' where id = $1`, [delad]))).affectedRows).toBe(0)
    expect((await som(NC, (tx) => tx.query('delete from public.anteckningar where id = $1', [delad]))).affectedRows).toBe(0)
    const kvar = await db.query<{ text: string }>('select text from public.anteckningar where tur_id = $1 and user_id = $2 order by text', [tur, NC])
    expect(kvar.rows.map((r) => r.text)).not.toContain('Läsarens privata som försvinner')
    expect(kvar.rows.map((r) => r.text)).toContain('Läsarens delade som blir kvar')
    expect((await minaLardomar(NC)).map((l) => l.text)).toEqual(['Läsarens lärdom'])
  })

  it('anteckningarna försvinner med turen, och lärdomarna blir kvar med turens namn', async () => {
    await som(NA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect((await db.query('select 1 from public.anteckningar where tur_id = $1', [tur])).rows).toHaveLength(0)
    const r = await db.query<{ tur_id: string | null; tur_namn: string }>(`select tur_id, tur_namn from public.lardomar where text = 'Ägarens lärdom'`)
    expect(r.rows[0]).toEqual({ tur_id: null, tur_namn: 'Anteckningstur' })
  })
})

describe('notiser', () => {
  // Egna användare, så att försöken att gå med i de andra testerna inte räknas mot spärren här.
  // Ola äger turen, Rut är redigerare, Lis är läsare, Max går med via länken och Tim är inte med.
  const OLA = '00000000-0000-0000-0000-0000000001a1'
  const RUT = '00000000-0000-0000-0000-0000000001a2'
  const LIS = '00000000-0000-0000-0000-0000000001a3'
  const MAX = '00000000-0000-0000-0000-0000000001a4'
  const TIM = '00000000-0000-0000-0000-0000000001a5'
  let tur: string
  let kod: string

  interface Rad {
    id: string
    typ: string
    text: string
    lank: string
    fran_user_id: string | null
    last: string | null
  }
  const notiser = (vem: string, t = tur) =>
    som(vem, (tx) =>
      tx.query<Rad>('select id, typ, text, lank, fran_user_id, last from public.notiser where tur_id = $1 order by skapad', [t]),
    ).then((r) => r.rows)
  const mottagare = (t = tur) =>
    db.query<{ user_id: string }>('select user_id from public.notiser where tur_id = $1', [t]).then((r) => r.rows.map((x) => x.user_id).sort())

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values
      ('${OLA}', 'ola@exempel.se'), ('${RUT}', 'rut@exempel.se'), ('${LIS}', 'lis@exempel.se'), ('${MAX}', 'max@exempel.se'), ('${TIM}', 'tim@exempel.se')`)
    await db.query(`update public.profiler set namn = 'Max' where id = '${MAX}'`)
    tur = await skapaTur(OLA, 'Notistur')
    kod = await kodFor(tur)
    await som(RUT, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(LIS, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(OLA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where tur_id = $1 and user_id = $2`, [tur, LIS]))
    await db.query('delete from public.notiser where tur_id = $1', [tur])
  })

  it('ägaren och redigeraren får en notis när någon går med via länken, inte läsaren eller den som går med', async () => {
    await som(MAX, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await mottagare()).toEqual([OLA, RUT].sort())
    const [n] = await notiser(OLA)
    expect(n).toMatchObject({ typ: 'gick_med', text: 'Max gick med i Notistur', lank: `/tur/${tur}#deltagare`, fran_user_id: MAX, last: null })
    expect(await notiser(LIS)).toEqual([])
    expect(await notiser(MAX)).toEqual([])
  })

  it('ger ingen ny notis när samma person öppnar länken igen, och ingen när en tur skapas', async () => {
    await som(MAX, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await mottagare()).toHaveLength(2)
    const egen = await skapaTur(TIM, 'Tims egen tur')
    expect(await mottagare(egen)).toEqual([])
  })

  it('den som lämnar och går med igen samma dygn ger ingen ny notis', async () => {
    await som(MAX, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, MAX]))
    await db.query(`update public.profiler set namn = 'Annat namn' where id = '${MAX}'`)
    await som(MAX, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await mottagare()).toEqual([OLA, RUT].sort())
    expect((await notiser(OLA)).map((n) => n.text)).toEqual(['Max gick med i Notistur'])
    await db.query(`update public.profiler set namn = 'Max' where id = '${MAX}'`)
  })

  it('ger ingen notis när en redigerare lägger till en person utan konto eller när någon får en ny roll', async () => {
    await som(RUT, (tx) => tx.query(`insert into public.deltagare (tur_id, namn, typ, sortering) values ($1, 'Utan konto', 'person', 9)`, [tur]))
    await som(OLA, (tx) => tx.query(`update public.deltagare set roll = 'editor' where tur_id = $1 and user_id = $2`, [tur, LIS]))
    await som(OLA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where tur_id = $1 and user_id = $2`, [tur, LIS]))
    expect(await mottagare()).toEqual([OLA, RUT].sort())
  })

  it('ger en notis när någon tar över en person utan konto, men inte när ägaren lägger till en person utan konto', async () => {
    const t = await skapaTur(OLA, 'Tur med platshållare för notiser')
    const k = await kodFor(t)
    const r = await som(OLA, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ, sortering) values ($1, 'Tim', 'person', 1) returning id`, [t]),
    )
    expect(await mottagare(t)).toEqual([])
    await db.query(`update public.profiler set namn = 'Tim' where id = '${TIM}'`)
    await som(TIM, (tx) => tx.query('select public.ga_med($1, $2)', [k, r.rows[0].id]))
    expect(await mottagare(t)).toEqual([OLA])
    expect((await notiser(OLA, t))[0]).toMatchObject({ text: 'Tim gick med i Tur med platshållare för notiser', lank: `/tur/${t}#deltagare`, fran_user_id: TIM })
  })

  it('en annan användare ser, ändrar och tar inte bort notiserna', async () => {
    const [n] = await notiser(OLA)
    for (const vem of [RUT, TIM]) {
      const r = await som(vem, (tx) => tx.query('select id from public.notiser where id = $1', [n.id]))
      expect(r.rows, vem).toHaveLength(0)
      const u = await som(vem, (tx) => tx.query('update public.notiser set last = now() where id = $1', [n.id]))
      expect(u.affectedRows, vem).toBe(0)
      const d = await som(vem, (tx) => tx.query('delete from public.notiser where id = $1', [n.id]))
      expect(d.affectedRows, vem).toBe(0)
    }
    expect((await notiser(OLA))[0].last).toBeNull()
  })

  it('ingen kan skapa en notis, och bara last går att ändra', async () => {
    await forvantaFel(som(OLA, (tx) => tx.query(`insert into public.notiser (user_id, typ, text) values ($1, 'gick_med', 'Falsk')`, [OLA])))
    await forvantaFel(som(OLA, (tx) => tx.query(`insert into public.notiser (user_id, typ, text) values ($1, 'gick_med', 'Falsk')`, [RUT])))
    const [n] = await notiser(OLA)
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.notiser set text = 'Ändrad' where id = $1`, [n.id])))
    await forvantaFel(som(OLA, (tx) => tx.query('update public.notiser set user_id = $2 where id = $1', [n.id, RUT])))
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.notiser set lank = '/hem' where id = $1`, [n.id])))
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.notiser set typ = 'gick_med' where id = $1`, [n.id])))
    await forvantaFel(som(OLA, (tx) => tx.query('update public.notiser set tur_id = null where id = $1', [n.id])))
    await forvantaFel(som(OLA, (tx) => tx.query('update public.notiser set fran_user_id = $2 where id = $1', [n.id, OLA])))
    await forvantaFel(som(OLA, (tx) => tx.query('update public.notiser set skapad = now() where id = $1', [n.id])))
  })

  it('man markerar sina egna som lästa och tar bort sina egna', async () => {
    const u = await som(OLA, (tx) => tx.query('update public.notiser set last = now() where last is null'))
    expect(u.affectedRows).toBeGreaterThan(0)
    expect((await notiser(OLA)).every((n) => n.last !== null)).toBe(true)
    // Redigerarens notis är fortfarande oläst.
    expect((await notiser(RUT))[0].last).toBeNull()
    const [n] = await notiser(OLA)
    const d = await som(OLA, (tx) => tx.query('delete from public.notiser where id = $1', [n.id]))
    expect(d.affectedRows).toBe(1)
  })

  it('anon når ingenting', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.notiser')))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.notiser')))
    await forvantaFel(somAnon((tx) => tx.query('update public.notiser set last = now()')))
  })

  it('ligger i Realtime med replica identity default, så att en borttagning bara skickar id', async () => {
    const p = await db.query(`select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notiser'`)
    expect(p.rows).toHaveLength(1)
    const r = await db.query<{ r: string }>(`select relreplident as r from pg_class where oid = 'public.notiser'::regclass`)
    expect(r.rows[0].r).toBe('d')
  })

  it('en sökväg till en annan webbplats och en okänd sort stoppas, och sorterna är desamma som i src/moduler/vanner/logik/notiser.ts', async () => {
    await forvantaFel(db.query(`insert into public.notiser (user_id, typ, text, lank) values ($1, 'gick_med', 'x', '//annan.se')`, [OLA]))
    await forvantaFel(db.query(`insert into public.notiser (user_id, typ, text, lank) values ($1, 'gick_med', 'x', 'https://annan.se')`, [OLA]))
    await forvantaFel(db.query(`insert into public.notiser (user_id, typ, text) values ($1, 'okand', 'x')`, [OLA]))
    const r = await db.query<{ def: string }>(
      `select pg_get_constraintdef(c.oid) as def from pg_constraint c where c.conrelid = 'public.notiser'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%typ%'`,
    )
    expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])).toEqual([...NOTISTYPER])
  })

  it('den som lämnar turen eller tas bort förlorar sina notiser om turen, men de andras ligger kvar', async () => {
    expect(await notiser(RUT)).toHaveLength(1)
    const ola = (await notiser(OLA)).length
    await som(RUT, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, RUT]))
    expect(await mottagare()).not.toContain(RUT)
    expect(await notiser(OLA)).toHaveLength(ola)
    await som(OLA, (tx) => tx.query(`update public.deltagare set roll = 'editor' where tur_id = $1 and user_id = $2`, [tur, LIS]))
    await som(RUT, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await notiser(LIS)).toHaveLength(1)
    await som(OLA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, LIS]))
    expect(await mottagare()).not.toContain(LIS)
    expect(await mottagare()).toContain(OLA)
  })

  it('notiserna försvinner med turen', async () => {
    expect(await mottagare()).not.toEqual([])
    await som(OLA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect(await mottagare()).toEqual([])
  })

  it('notiserna försvinner med mottagarens konto, och notiserna från en person när hen raderar sitt konto', async () => {
    const t = await skapaTur(OLA, 'Tur före kontoradering')
    const k = await kodFor(t)
    await som(MAX, (tx) => tx.query('select public.ga_med($1)', [k]))
    await som(TIM, (tx) => tx.query('select public.ga_med($1)', [k]))
    // Max är redigerare och får också en notis när Tim går med.
    expect(await mottagare(t)).toEqual([MAX, OLA, OLA].sort())
    await db.query('delete from auth.users where id = $1', [MAX])
    expect((await notiser(OLA, t)).map((n) => n.fran_user_id)).toEqual([TIM])
    await db.query('delete from auth.users where id = $1', [OLA])
    expect((await db.query('select 1 from public.notiser where user_id = $1', [OLA])).rows).toHaveLength(0)
  })
})

describe('vänner', () => {
  // Egna användare, så att spärrarna här inte påverkas av de andra testerna.
  const ANNA = '00000000-0000-0000-0000-0000000002a1'
  const BO = '00000000-0000-0000-0000-0000000002a2'
  const CIA = '00000000-0000-0000-0000-0000000002a3'
  const DAN = '00000000-0000-0000-0000-0000000002a4'
  const EVA = '00000000-0000-0000-0000-0000000002a5'
  const FIA = '00000000-0000-0000-0000-0000000002a6'
  const GUS = '00000000-0000-0000-0000-0000000002a7'
  const HUGO = '00000000-0000-0000-0000-0000000002a8'
  const IDA = '00000000-0000-0000-0000-0000000002a9'
  const JON = '00000000-0000-0000-0000-0000000002aa'
  const KIM = '00000000-0000-0000-0000-0000000002ab'
  const LEO = '00000000-0000-0000-0000-0000000002ac'
  const MIA = '00000000-0000-0000-0000-0000000002ad'
  const NOR = '00000000-0000-0000-0000-0000000002ae'
  const NAMN: Record<string, string> = {
    [ANNA]: 'Anna', [BO]: 'Bo', [CIA]: 'Cia', [DAN]: 'Dan', [EVA]: 'Eva', [FIA]: 'Fia', [GUS]: 'Gus', [HUGO]: 'Hugo', [IDA]: 'Ida', [JON]: 'Jon', [KIM]: 'Kim', [LEO]: 'Leo', [MIA]: 'Mia',
  }
  const epost = (id: string) => `${NAMN[id].toLowerCase()}@vanner.se`

  const fraga = <T extends Record<string, unknown>>(vem: string, sql: string, p: unknown[] = []) =>
    som(vem, (tx) => tx.query<T>(sql, p)).then((r) => r.rows)
  const skicka = (vem: string, adress: string) => fraga(vem, 'select public.skicka_vanforfragan($1)', [adress])
  const skickaTill = (vem: string, person: string) => fraga(vem, 'select public.skicka_vanforfragan_till($1)', [person])
  const skickadeRader = (vem: string) => fraga<{ id: string; visas: string; skapad: string }>(vem, 'select id, visas, skapad from public.mina_skickade()')
  const skickade = (vem: string) => skickadeRader(vem).then((r) => r.map((x) => x.visas).sort())
  const inkommande = (vem: string) => fraga<{ id: string; fran_user_id: string; namn: string }>(vem, 'select id, fran_user_id, namn from public.mina_forfragningar()')
  const svara = (vem: string, id: string, ja: boolean) => fraga(vem, 'select public.svara_vanforfragan($1, $2)', [id, ja])
  const angra = (vem: string, id: string) => fraga(vem, 'select public.angra_vanforfragan($1)', [id])
  const taBort = (vem: string, person: string) => fraga(vem, 'select public.ta_bort_van($1)', [person])
  const vanner = (vem: string) => fraga<{ user_id: string }>(vem, 'select user_id from public.mina_vanner()').then((r) => r.map((x) => x.user_id))
  /** Notiserna om vänner som appen visar: en notis om en förfrågan som är borta visas inte. */
  const vannotiser = (vem: string) =>
    db
      .query<{ typ: string; text: string; fran_user_id: string }>(
        `select typ, text, fran_user_id from public.notiser
          where user_id = $1 and typ <> 'gick_med' and not (typ = 'vanforfragan' and vanforfragan_id is null)
          order by skapad, text`,
        [vem],
      )
      .then((r) => r.rows)
  /** Alla rader i notiser till en person, också de som inte visas. */
  const allaNotisrader = (vem: string) => db.query('select 1 from public.notiser where user_id = $1', [vem]).then((r) => r.rows.length)
  const antalPar = (a: string, b: string) =>
    db
      .query('select 1 from public.vanskap where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid)', [a, b])
      .then((r) => r.rows.length)
  const lank = (vem: string, ny = false) =>
    fraga<{ kod: string; giltig_till: string }>(vem, `select kod, giltig_till from public.${ny ? 'ny_vanlank' : 'min_vanlank'}()`).then((r) => r[0])
  const lankInfo = (vem: string, kod: string) =>
    fraga<{ i: { namn: string; egen: boolean; redan_van: boolean } | null }>(vem, 'select public.vanlank_info($1) as i', [kod]).then((r) => r[0].i)
  const bliVan = (vem: string, kod: string) => fraga<{ a: string | null }>(vem, 'select public.bli_van_via_lank($1) as a', [kod]).then((r) => r[0].a)
  /** Flyttar en persons förfrågningar och spärrar bakåt i tiden. */
  const aldra = async (fran: string, dagar: number) => {
    await db.query(`update public.vanforfragningar set skapad = skapad - make_interval(days => $2) where fran_user_id = $1`, [fran, dagar])
    await db.query(
      `update public.vanparsparr set nekad = nekad - make_interval(days => $2), senaste_notis = senaste_notis - make_interval(days => $2) where fran_user_id = $1`,
      [fran, dagar],
    )
  }
  const tur = async (agare: string, med: string, namn: string) => {
    const t = await skapaTur(agare, namn)
    const k = await kodFor(t)
    await som(med, (tx) => tx.query('select public.ga_med($1)', [k]))
    return t
  }

  beforeAll(async () => {
    const alla = Object.keys(NAMN)
    await db.query(`insert into auth.users (id, email) values ${alla.map((id) => `('${id}', '${epost(id)}')`).join(', ')}`)
    for (const id of alla) await db.query('update public.profiler set namn = $2 where id = $1', [id, NAMN[id]])
  })

  it('tabellerna går inte att nå direkt, varken för inloggade eller anon', async () => {
    for (const t of ['vanforfragningar', 'vanparsparr', 'vanskap', 'vanlankar', 'vanforsok']) {
      await forvantaFel(som(ANNA, (tx) => tx.query(`select 1 from public.${t}`)))
      await forvantaFel(somAnon((tx) => tx.query(`select 1 from public.${t}`)))
    }
    await forvantaFel(som(ANNA, (tx) => tx.query('insert into public.vanskap (user_a, user_b) values ($1, $2)', [ANNA, BO])))
    await forvantaFel(som(ANNA, (tx) => tx.query('insert into public.vanforfragningar (fran_user_id, till_user_id) values ($1, $2)', [ANNA, BO])))
  })

  it('en förfrågan via mejladress ger mottagaren en notis och syns som väntande hos den som skickade', async () => {
    await skicka(ANNA, epost(BO))
    expect(await skickade(ANNA)).toEqual([epost(BO)])
    const [f] = await inkommande(BO)
    expect(f).toMatchObject({ fran_user_id: ANNA, namn: 'Anna' })
    expect(await vannotiser(BO)).toEqual([{ typ: 'vanforfragan', text: 'Anna vill bli din vän', fran_user_id: ANNA }])
  })

  it('adressen hittas oavsett stora och små bokstäver, och samma adress igen gör ingenting', async () => {
    const forut = await skickadeRader(ANNA)
    await skicka(ANNA, '  BO@Vanner.SE ')
    expect(await skickadeRader(ANNA)).toEqual(forut)
    expect(await allaNotisrader(BO)).toBe(1)
    // Bara exakt adress, ingen sökning på delar.
    await skicka(ANNA, 'bo@vanner.s')
    expect(await allaNotisrader(BO)).toBe(1)
  })

  it('en adress utan konto, ens egen adress och en felaktig adress', async () => {
    await skicka(ANNA, 'ingen@vanner.se')
    await skicka(ANNA, epost(ANNA))
    expect(await skickade(ANNA)).toEqual([epost(ANNA), 'bo@vanner.s', epost(BO), 'ingen@vanner.se'].sort())
    expect(await vannotiser(ANNA)).toEqual([])
    await forvantaFel(skicka(ANNA, 'inte en adress'))
  })

  it('en obekräftad adress behandlas som en adress utan konto', async () => {
    await db.query(`insert into auth.users (id, email, email_confirmed_at) values ($1, 'obekraftad@vanner.se', null)`, [NOR])
    const notiser = await allaNotisrader(NOR)
    await skicka(ANNA, 'obekraftad@vanner.se')
    expect(await allaNotisrader(NOR)).toBe(notiser)
    expect(await inkommande(NOR)).toEqual([])
    const rader = await skickadeRader(ANNA)
    const obekraftad = rader.find((x) => x.visas === 'obekraftad@vanner.se')!
    const utanKonto = rader.find((x) => x.visas === 'ingen@vanner.se')!
    expect(Object.keys(obekraftad)).toEqual(Object.keys(utanKonto))
    const intern = await db.query<{ till_user_id: string | null }>(`select till_user_id from public.vanforfragningar where till_epost = 'obekraftad@vanner.se'`)
    expect(intern.rows).toEqual([{ till_user_id: null }])
  })

  it('den som skickar får bara adressen, tiden och id:t', async () => {
    const r = await som(ANNA, (tx) => tx.query('select * from public.mina_skickade()'))
    expect(r.fields.map((f) => f.name)).toEqual(['id', 'visas', 'skapad'])
  })

  it('bara mottagaren kan svara, och ett ja gör dem till vänner och tar bort just den förfrågan', async () => {
    const [f] = await inkommande(BO)
    await forvantaFel(svara(ANNA, f.id, true))
    await forvantaFel(svara(CIA, f.id, true))
    expect(await antalPar(ANNA, BO)).toBe(0)
    await svara(BO, f.id, true)
    expect(await antalPar(ANNA, BO)).toBe(1)
    expect(await vanner(ANNA)).toEqual([BO])
    expect(await vanner(BO)).toEqual([ANNA])
    expect(await vannotiser(ANNA)).toEqual([{ typ: 'van_godkand', text: 'Bo godkände din vänförfrågan', fran_user_id: BO }])
    expect(await inkommande(BO)).toEqual([])
    expect(await vannotiser(BO)).toEqual([])
    expect(await skickade(ANNA)).not.toContain(epost(BO))
    await forvantaFel(svara(BO, f.id, true))
  })

  it('en förfrågan till en vän ser ut som alla andra hos den som skickar, och mottagaren ser den inte', async () => {
    await skicka(ANNA, epost(BO))
    expect(await skickade(ANNA)).toContain(epost(BO))
    expect(await inkommande(BO)).toEqual([])
    expect(await vannotiser(BO)).toEqual([])
    expect(await antalPar(ANNA, BO)).toBe(1)
  })

  it('ett par kan bara finnas en gång, med det minsta id:t först', async () => {
    await forvantaFel(db.query('insert into public.vanskap (user_a, user_b) values ($1, $2)', [BO, ANNA]))
    await forvantaFel(db.query('insert into public.vanskap (user_a, user_b) values ($1, $2)', [ANNA, BO]))
    await forvantaFel(db.query('insert into public.vanskap (user_a, user_b) values ($1, $1)', [ANNA]))
  })

  it('två som frågar varandra blir vänner en gång, när den ena svarar ja, och den andras ja ändrar inget', async () => {
    // Testet kör allt på en anslutning, så låset för två anrop i samma ögonblick prövas inte här.
    await skicka(EVA, epost(FIA))
    await skicka(FIA, epost(EVA))
    expect(await antalPar(EVA, FIA)).toBe(0)
    const [tillFia] = await inkommande(FIA)
    const [tillEva] = await inkommande(EVA)
    await svara(FIA, tillFia.id, true)
    expect(await antalPar(EVA, FIA)).toBe(1)
    // Fias förfrågan till Eva och notisen om den döljs, så Eva ser bara att Fia godkände.
    expect(await inkommande(EVA)).toEqual([])
    expect(await vannotiser(EVA)).toEqual([{ typ: 'van_godkand', text: 'Fia godkände din vänförfrågan', fran_user_id: FIA }])
    expect(await vannotiser(FIA)).toEqual([])
    await forvantaFel(svara(EVA, tillEva.id, true))
    expect(await antalPar(EVA, FIA)).toBe(1)
    // Fia ser fortfarande sin skickade förfrågan, som alla andra.
    expect(await skickade(FIA)).toEqual([epost(EVA)])
  })

  it('båda svarar ja på var sin förfrågan: fortfarande ett par', async () => {
    const r = await db.query<{ id: string; fran_user_id: string }>(
      'insert into public.vanforfragningar (fran_user_id, till_user_id, synlig) values ($1, $2, true), ($2, $1, true) returning id, fran_user_id',
      [IDA, JON],
    )
    await svara(JON, r.rows.find((x) => x.fran_user_id === IDA)!.id, true)
    await forvantaFel(svara(IDA, r.rows.find((x) => x.fran_user_id === JON)!.id, true))
    expect(await antalPar(IDA, JON)).toBe(1)
    expect(await vannotiser(JON)).toEqual([])
    expect(await vannotiser(IDA)).toEqual([{ typ: 'van_godkand', text: 'Jon godkände din vänförfrågan', fran_user_id: JON }])
  })

  it('en nekad förfrågan syns som väntande, och samma person ger ingen ny notis på 30 dagar', async () => {
    await tur(CIA, DAN, 'Cias och Dans tur')
    await skicka(CIA, epost(DAN))
    const [f] = await inkommande(DAN)
    await svara(DAN, f.id, false)
    expect(await inkommande(DAN)).toEqual([])
    expect(await vannotiser(DAN)).toEqual([])
    expect(await skickade(CIA)).toEqual([epost(DAN)])
    expect(await vannotiser(CIA)).toEqual([])

    // Ångra och skicka igen, via adressen och via turen: väntande hos Cia, men ingenting hos Dan.
    const [rad] = await skickadeRader(CIA)
    await angra(CIA, rad.id)
    await skicka(CIA, epost(DAN))
    await skickaTill(CIA, DAN)
    expect(await skickade(CIA)).toEqual(['Dan', epost(DAN)])
    expect(await inkommande(DAN)).toEqual([])
    expect(await vannotiser(DAN)).toEqual([])

    // Att ta bort en vän man inte har tar inte bort spärren.
    await taBort(CIA, DAN)
    const id = (await skickadeRader(CIA)).find((x) => x.visas === 'Dan')!.id
    await angra(CIA, id)
    await skickaTill(CIA, DAN)
    expect(await vannotiser(DAN)).toEqual([])

    // Efter 30 dagar är förfrågningarna borta, och en ny ger en notis igen.
    await aldra(CIA, 31)
    expect(await skickade(CIA)).toEqual([])
    await skickaTill(CIA, DAN)
    expect(await vannotiser(DAN)).toEqual([{ typ: 'vanforfragan', text: 'Cia vill bli din vän', fran_user_id: CIA }])
  })

  it('nekad, utan svar och utan konto ser likadana ut hos den som skickar: ångra och skicka igen ger en ny rad', async () => {
    // Gus skickar till Hugo (har konto, nekar) och till en adress utan konto.
    await skicka(GUS, epost(HUGO))
    await skicka(GUS, 'saknas@vanner.se')
    const [f] = await inkommande(HUGO)
    await svara(HUGO, f.id, false)
    const forut = await skickadeRader(GUS)
    for (const r of forut) await angra(GUS, r.id)
    expect(await skickade(GUS)).toEqual([])
    await skicka(GUS, epost(HUGO))
    await skicka(GUS, 'saknas@vanner.se')
    const efter = await skickadeRader(GUS)
    expect(efter).toHaveLength(2)
    for (const r of efter) {
      expect(forut.map((x) => x.id)).not.toContain(r.id)
      expect(new Date(r.skapad).getTime()).toBeGreaterThanOrEqual(Math.max(...forut.map((x) => new Date(x.skapad).getTime())))
    }
    // Båda raderna försvinner 30 dagar efter att de skickades, inte senare.
    await aldra(GUS, 29)
    expect(await skickade(GUS)).toHaveLength(2)
    await aldra(GUS, 1)
    expect(await skickade(GUS)).toEqual([])
  })

  it('att ta bort en vän man inte har ändrar inte ens skickade förfrågningar', async () => {
    await skicka(KIM, epost(HUGO))
    await skicka(KIM, 'okand@vanner.se')
    const forut = await skickadeRader(KIM)
    await taBort(KIM, HUGO)
    expect(await skickadeRader(KIM)).toEqual(forut)
  })

  it('ångra och skicka igen ger mottagaren högst en notis per dygn', async () => {
    const [f] = await inkommande(HUGO)
    expect(f.fran_user_id).toBe(KIM)
    for (let i = 0; i < 3; i++) {
      const r = (await skickadeRader(KIM)).find((x) => x.visas === epost(HUGO))!
      await angra(KIM, r.id)
      await skicka(KIM, epost(HUGO))
    }
    expect(await vannotiser(HUGO)).toEqual([{ typ: 'vanforfragan', text: 'Kim vill bli din vän', fran_user_id: KIM }])
    // Förfrågan syns ändå i listan, en gång.
    expect((await inkommande(HUGO)).map((x) => x.fran_user_id)).toEqual([KIM])
  })

  it('att ångra tar inte bort mottagarens notis, den döljs', async () => {
    const rader = await allaNotisrader(HUGO)
    const r = (await skickadeRader(KIM)).find((x) => x.visas === epost(HUGO))!
    await angra(KIM, r.id)
    expect(await allaNotisrader(HUGO)).toBe(rader)
    expect(await vannotiser(HUGO)).toEqual([])
    expect(await inkommande(HUGO)).toEqual([])
  })

  it('den som skickade kan ångra, men ingen annan', async () => {
    await skicka(KIM, epost(JON))
    const r = (await skickadeRader(KIM)).find((x) => x.visas === epost(JON))!
    await angra(JON, r.id)
    await angra(ANNA, r.id)
    expect(await skickade(KIM)).toContain(epost(JON))
    await angra(KIM, r.id)
    expect(await skickade(KIM)).not.toContain(epost(JON))
  })

  it('en förfrågan till någon man har vandrat med kräver en gemensam tur', async () => {
    await forvantaFel(skickaTill(JON, KIM))
    await forvantaFel(skickaTill(JON, JON))
    await tur(JON, KIM, 'Jons och Kims tur')
    const ihop = await fraga<{ user_id: string; namn: string; turer_ihop: number }>(JON, 'select user_id, namn, turer_ihop from public.vandrat_ihop()')
    expect(ihop).toEqual([{ user_id: KIM, namn: 'Kim', turer_ihop: 1 }])
    await skickaTill(JON, KIM)
    expect(await fraga(JON, 'select * from public.vandrat_ihop()')).toEqual([])
    expect(await skickade(JON)).toContain('Kim')
    expect(await vannotiser(KIM)).toEqual([{ typ: 'vanforfragan', text: 'Jon vill bli din vän', fran_user_id: JON }])
    const [f] = await inkommande(KIM)
    await svara(KIM, f.id, true)
    const v = (await fraga<{ user_id: string; namn: string; turer_ihop: number; senaste_tur: string }>(JON, 'select * from public.mina_vanner()')).find((x) => x.user_id === KIM)
    expect(v).toMatchObject({ user_id: KIM, namn: 'Kim', turer_ihop: 1, senaste_tur: 'Jons och Kims tur' })
  })

  it('vänlänken är densamma tills den går ut, och då skapas en ny av sig själv', async () => {
    const a = await lank(CIA)
    expect(a.kod).toMatch(/^[0-9a-f]{32}$/)
    expect((await lank(CIA)).kod).toBe(a.kod)
    await db.query(`update public.vanlankar set giltig_till = now() - interval '1 minute' where user_id = $1`, [CIA])
    const b = await lank(CIA)
    expect(b.kod).not.toBe(a.kod)
    expect(new Date(b.giltig_till).getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 3600_000)
    expect(await lankInfo(EVA, a.kod)).toBeNull()
  })

  it('den som trycker Bli vänner på en vänlänk blir vän direkt, och ägaren får en notis', async () => {
    const { kod } = await lank(CIA)
    expect(await lankInfo(EVA, kod)).toEqual({ namn: 'Cia', egen: false, redan_van: false })
    expect(await lankInfo(CIA, kod)).toEqual({ namn: 'Cia', egen: true, redan_van: false })
    await forvantaFel(bliVan(CIA, kod))
    expect(await bliVan(EVA, ` ${kod.toUpperCase()} `)).toBe(CIA)
    expect(await antalPar(CIA, EVA)).toBe(1)
    expect(await vannotiser(CIA)).toEqual([{ typ: 'van_via_lank', text: 'Eva blev din vän via din vänlänk', fran_user_id: EVA }])
    expect(await lankInfo(EVA, kod)).toEqual({ namn: 'Cia', egen: false, redan_van: true })
    await bliVan(EVA, kod)
    expect(await antalPar(CIA, EVA)).toBe(1)
  })

  it('bli vän via länken och ta bort vänskapen om och om igen ger ägaren högst en notis per dygn', async () => {
    const { kod } = await lank(CIA)
    for (let i = 0; i < 3; i++) {
      await taBort(EVA, CIA)
      expect(await antalPar(CIA, EVA)).toBe(0)
      await bliVan(EVA, kod)
    }
    expect((await vannotiser(CIA)).filter((n) => n.typ === 'van_via_lank')).toHaveLength(1)
  })

  it('en ny vänlänk gör den gamla ogiltig', async () => {
    const gammal = await lank(CIA)
    const ny = await lank(CIA, true)
    expect(ny.kod).not.toBe(gammal.kod)
    expect(await lankInfo(FIA, gammal.kod)).toBeNull()
    expect(await bliVan(FIA, gammal.kod)).toBeNull()
    expect(await antalPar(CIA, FIA)).toBe(0)
    expect(await lankInfo(FIA, ny.kod)).toMatchObject({ namn: 'Cia' })
  })

  it('den som har tagits bort som vän kan inte bli vän igen via länken på 30 dagar, och ser samma sak som för en felaktig länk', async () => {
    expect(await antalPar(CIA, EVA)).toBe(1)
    const { kod } = await lank(CIA)
    await taBort(CIA, EVA)
    expect(await antalPar(CIA, EVA)).toBe(0)
    const forsok = async () => (await db.query(`select 1 from public.vanforsok where user_id = $1 and typ = 'lank'`, [EVA])).rows.length
    const fore = await forsok()
    expect(await lankInfo(EVA, kod)).toBeNull()
    expect(await bliVan(EVA, kod)).toBeNull()
    expect(await forsok()).toBe(fore + 2)
    expect(await antalPar(CIA, EVA)).toBe(0)
    // En förfrågan från Eva ger inte heller någon notis.
    await skicka(EVA, epost(CIA))
    expect((await vannotiser(CIA)).filter((n) => n.typ === 'vanforfragan' && n.fran_user_id === EVA)).toEqual([])
    // Länken fungerar fortfarande för andra, och efter 30 dagar för Eva igen.
    expect(await lankInfo(GUS, kod)).toMatchObject({ namn: 'Cia' })
    await db.query(`update public.vanparsparr set nekad = nekad - interval '31 days' where fran_user_id = $1 and till_user_id = $2`, [EVA, CIA])
    expect(await bliVan(EVA, kod)).toBe(CIA)
  })

  it('ingen annan ser ens vänner, förfrågningar eller vänlänk', async () => {
    expect(await vanner(DAN)).toEqual([])
    expect(await inkommande(ANNA)).toEqual([])
    expect(await skickade(DAN)).toEqual([])
    expect(await fraga(DAN, 'select * from public.vandrat_ihop()')).toEqual([{ user_id: CIA, namn: 'Cia', bild_uppdaterad: null, turer_ihop: 1 }])
  })

  it('efter tio felaktiga vänlänkar på en timme stoppas det', async () => {
    for (let i = 0; i < 10; i++) expect(await lankInfo(DAN, `fel${i}`)).toBeNull()
    await forvantaFel(lankInfo(DAN, 'fel10'))
    await forvantaFel(bliVan(DAN, (await lank(CIA)).kod))
  })

  it('högst 20 förfrågningar per dygn', async () => {
    await db.query('delete from public.vanforsok where user_id = $1', [FIA])
    for (let i = 0; i < 20; i++) await skicka(FIA, `person${i}@vanner.se`)
    await forvantaFel(skicka(FIA, 'person20@vanner.se'))
    await forvantaFel(skickaTill(FIA, EVA))
  })

  it('en vän ser ens profilbild men inte profilen, och efter att vänskapen tagits bort ser hen inte bilden', async () => {
    const bild = `${ANNA}/bild`
    await som(ANNA, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('profilbilder', $1)`, [bild]))
    const ser = (vem: string) =>
      som(vem, (tx) => tx.query(`select 1 from storage.objects where bucket_id = 'profilbilder' and name = $1`, [bild])).then((r) => r.rows.length === 1)
    expect(await ser(BO)).toBe(true)
    expect(await ser(CIA)).toBe(false)
    expect(await fraga(BO, 'select namn from public.profiler where id = $1', [ANNA])).toEqual([])
    const forut = await skickadeRader(ANNA)
    await taBort(ANNA, BO)
    expect(await antalPar(ANNA, BO)).toBe(0)
    expect(await vanner(ANNA)).toEqual([])
    expect(await vanner(BO)).toEqual([])
    expect(await ser(BO)).toBe(false)
    // Annas notis om vänskapen är borta, och hennes skickade förfrågningar är orörda.
    expect(await vannotiser(ANNA)).toEqual([])
    expect(await skickadeRader(ANNA)).toEqual(forut)
  })

  it('raderar mottagaren sitt konto ligger förfrågan till adressen kvar hos den som skickade', async () => {
    await skicka(IDA, epost(GUS))
    await skickaTill(IDA, JON).catch(() => undefined)
    expect(await skickade(IDA)).toContain(epost(GUS))
    await db.query('delete from auth.users where id = $1', [GUS])
    expect(await skickade(IDA)).toContain(epost(GUS))
  })

  it('raderar mottagaren sitt konto försvinner en förfrågan till personen, och kontot går att radera', async () => {
    await tur(DAN, LEO, 'Dans och Leos tur')
    await skickaTill(DAN, LEO)
    expect(await skickade(DAN)).toEqual(['Leo'])
    await db.query('delete from auth.users where id = $1', [LEO])
    expect(await skickade(DAN)).toEqual([])
  })

  it('att bli vän via länken ändrar inte ens skickade förfrågningar, men döljer mottagarens notis', async () => {
    await skicka(JON, epost(CIA))
    expect(await vannotiser(CIA)).toContainEqual({ typ: 'vanforfragan', text: 'Jon vill bli din vän', fran_user_id: JON })
    const forut = await skickadeRader(JON)
    await bliVan(JON, (await lank(CIA)).kod)
    expect(await antalPar(JON, CIA)).toBe(1)
    expect(await skickadeRader(JON)).toEqual(forut)
    expect((await vannotiser(CIA)).filter((n) => n.typ === 'vanforfragan')).toEqual([])
    expect(await inkommande(CIA)).toEqual([])
  })

  it('raderar den som skickade sitt konto blir notisen anonym och dold, men tas inte bort', async () => {
    await skicka(MIA, epost(KIM))
    const rader = await allaNotisrader(KIM)
    await db.query('delete from auth.users where id = $1', [MIA])
    expect(await allaNotisrader(KIM)).toBe(rader)
    expect(await vannotiser(KIM)).not.toContainEqual(expect.objectContaining({ typ: 'vanforfragan', fran_user_id: MIA }))
    const r = await db.query<{ text: string }>(`select text from public.notiser where user_id = $1 and typ = 'vanforfragan' and fran_user_id is null`, [KIM])
    expect(r.rows.map((x) => x.text)).toEqual(['En vänförfrågan'])
  })

  it('allt försvinner med kontot', async () => {
    await lank(EVA)
    await skicka(EVA, 'nagon@vanner.se')
    await skicka(EVA, epost(KIM))
    await db.query('delete from auth.users where id = $1', [EVA])
    for (const [t, k] of [
      ['vanskap', 'user_a'],
      ['vanskap', 'user_b'],
      ['vanforfragningar', 'fran_user_id'],
      ['vanforfragningar', 'till_user_id'],
      ['vanparsparr', 'fran_user_id'],
      ['vanparsparr', 'till_user_id'],
      ['vanlankar', 'user_id'],
      ['vanforsok', 'user_id'],
    ])
      expect((await db.query(`select 1 from public.${t} where ${k} = $1`, [EVA])).rows, `${t}.${k}`).toHaveLength(0)
    expect((await db.query('select 1 from public.notiser where fran_user_id = $1', [EVA])).rows).toHaveLength(0)
    expect(await vanner(FIA)).toEqual([])
  })
})

describe('egna rätter hemma och favoritrecept', () => {
  // Egna användare: Siv och Tage delar en tur. Det ska inte ge Tage någon åtkomst till Sivs rader.
  const SIV = '00000000-0000-0000-0000-000000000051'
  const TAGE = '00000000-0000-0000-0000-000000000052'
  let sivsRecept: string
  let tagesRecept: string
  let sivsRatt: string

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${SIV}', 'siv@exempel.se'), ('${TAGE}', 'tage@exempel.se')`)
    const tur = await skapaTur(SIV, 'Tur med hemmarätter')
    const kod = await kodFor(tur)
    await som(TAGE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    sivsRecept = (await som(SIV, (tx) => tx.query<{ id: string }>(`insert into public.recept (namn) values ('Korvstroganoff') returning id`))).rows[0].id
    tagesRecept = (await som(TAGE, (tx) => tx.query<{ id: string }>(`insert into public.recept (namn) values ('Tages gryta') returning id`))).rows[0].id
    sivsRatt = (
      await som(SIV, (tx) =>
        tx.query<{ id: string }>(
          `insert into public.skafferiratter (namn, portioner, bast_fore, recept_id) values ('Mammas korvstroganoff', 5, '2027-03-01', $1) returning id`,
          [sivsRecept],
        ),
      )
    ).rows[0].id
    await som(SIV, (tx) => tx.query(`insert into public.receptfavoriter (receptkatalog_id) values ('aprikosgrot')`))
    await som(SIV, (tx) => tx.query('insert into public.receptfavoriter (recept_id) values ($1)', [sivsRecept]))
    // Tage har en stjärna och en rätt kopplad till sitt eget recept, så att raderingen av kontot prövar båda.
    await som(TAGE, (tx) => tx.query('insert into public.receptfavoriter (recept_id) values ($1)', [tagesRecept]))
    await som(TAGE, (tx) => tx.query(`insert into public.skafferiratter (namn, recept_id) values ('Tages gryta hemma', $1)`, [tagesRecept]))
  })

  it('raderna blir ens egna utan att user_id anges, och ägaren ändrar och tar bort', async () => {
    const r = await som(SIV, (tx) => tx.query<{ namn: string; portioner: number; user_id: string }>('select namn, portioner, user_id from public.skafferiratter'))
    expect(r.rows).toEqual([{ namn: 'Mammas korvstroganoff', portioner: 5, user_id: SIV }])
    expect((await som(SIV, (tx) => tx.query('select id from public.receptfavoriter'))).rows).toHaveLength(2)
    expect((await som(SIV, (tx) => tx.query('update public.skafferiratter set portioner = 4, bast_fore = null where id = $1', [sivsRatt]))).affectedRows).toBe(1)
    const ny = await som(SIV, (tx) => tx.query<{ id: string }>(`insert into public.skafferiratter (namn, receptkatalog_id) values ('Torkad gröt', 'aprikosgrot') returning id`))
    expect((await som(SIV, (tx) => tx.query('delete from public.skafferiratter where id = $1', [ny.rows[0].id]))).affectedRows).toBe(1)
  })

  it('någon annan ser inte, ändrar inte och tar inte bort raderna, inte ens i samma tur', async () => {
    for (const vem of [TAGE, C]) {
      expect((await som(vem, (tx) => tx.query(`select id from public.skafferiratter where user_id = '${SIV}'`))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query(`select id from public.receptfavoriter where user_id = '${SIV}'`))).rows).toHaveLength(0)
    }
    // Tage ser bara sina egna rader.
    const tages = await som(TAGE, (tx) => tx.query<{ user_id: string }>('select user_id from public.skafferiratter'))
    expect(tages.rows.every((x) => x.user_id === TAGE)).toBe(true)
    expect((await som(TAGE, (tx) => tx.query('update public.skafferiratter set portioner = 99 where id = $1', [sivsRatt]))).affectedRows).toBe(0)
    expect((await som(TAGE, (tx) => tx.query('delete from public.skafferiratter where id = $1', [sivsRatt]))).affectedRows).toBe(0)
    expect((await som(TAGE, (tx) => tx.query(`delete from public.receptfavoriter where user_id = '${SIV}'`))).affectedRows).toBe(0)
    expect((await db.query<{ portioner: number }>('select portioner from public.skafferiratter where id = $1', [sivsRatt])).rows).toEqual([{ portioner: 4 }])
  })

  it('man kan inte lägga något hos någon annan, ge bort sina rader eller koppla till någon annans recept', async () => {
    const rls = /row-level security/
    await expect(som(TAGE, (tx) => tx.query(`insert into public.skafferiratter (namn, user_id) values ('Smyg', '${SIV}')`))).rejects.toThrow(rls)
    await expect(som(TAGE, (tx) => tx.query(`insert into public.receptfavoriter (receptkatalog_id, user_id) values ('aprikosgrot', '${SIV}')`))).rejects.toThrow(rls)
    await expect(som(SIV, (tx) => tx.query(`update public.skafferiratter set user_id = '${TAGE}' where id = $1`, [sivsRatt]))).rejects.toThrow(rls)
    // Ett eget recept måste ha samma ägare som raden.
    await forvantaFel(som(SIV, (tx) => tx.query(`insert into public.skafferiratter (namn, recept_id) values ('Lånad', $1)`, [tagesRecept])))
    await forvantaFel(som(SIV, (tx) => tx.query('insert into public.receptfavoriter (recept_id) values ($1)', [tagesRecept])))
    await forvantaFel(som(SIV, (tx) => tx.query('update public.skafferiratter set recept_id = $1 where id = $2', [tagesRecept, sivsRatt])))
    // En stjärna ändras inte, den läggs till eller tas bort.
    await forvantaFel(som(SIV, (tx) => tx.query(`update public.receptfavoriter set receptkatalog_id = 'havregryta'`)))
    // Åt andra hållet: Tage kan inte koppla en rätt eller en stjärna till Sivs recept.
    await forvantaFel(som(TAGE, (tx) => tx.query(`insert into public.skafferiratter (namn, recept_id) values ('Lånad', $1)`, [sivsRecept])))
    await forvantaFel(som(TAGE, (tx) => tx.query('insert into public.receptfavoriter (recept_id) values ($1)', [sivsRecept])))
  })

  it('går inte att nå utan inloggning, och har bara de avsedda rättigheterna', async () => {
    const har = async (roll: string, t: string, r: string) => (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, t, r])).rows[0].ok
    for (const t of ['public.skafferiratter', 'public.receptfavoriter']) {
      await forvantaFel(somAnon((tx) => tx.query(`select 1 from ${t}`)))
      await forvantaFel(somAnon((tx) => tx.query(`delete from ${t}`)))
      for (const r of ['select', 'insert', 'update', 'delete']) {
        expect(await har('anon', t, r), `anon ${t} ${r}`).toBe(false)
        expect(await har('public', t, r), `public ${t} ${r}`).toBe(false)
      }
      for (const r of ['select', 'insert', 'delete']) expect(await har('authenticated', t, r), `authenticated ${t} ${r}`).toBe(true)
      const rls = await db.query('select relrowsecurity from pg_class where oid = $1::regclass', [t])
      expect(rls.rows).toEqual([{ relrowsecurity: true }])
    }
    expect(await har('authenticated', 'public.receptfavoriter', 'update')).toBe(false)
    expect(await har('authenticated', 'public.skafferiratter', 'update')).toBe(true)
  })

  it('kräver portioner 1 till 999, ett namn, högst ett recept och ett unikt namn per person och bäst före', async () => {
    for (const fel of [
      `insert into public.skafferiratter (namn, portioner) values ('Noll', 0)`,
      `insert into public.skafferiratter (namn, portioner) values ('Tusen', 1000)`,
      `insert into public.skafferiratter (namn) values ('')`,
      `insert into public.skafferiratter (namn) values (' Mellanslag')`,
      `insert into public.skafferiratter (namn, recept_id, receptkatalog_id) values ('Båda', '${sivsRecept}', 'aprikosgrot')`,
      `insert into public.skafferiratter (namn) values ('MAMMAS KORVSTROGANOFF')`,
      `insert into public.receptfavoriter (recept_id) values (null)`,
      `insert into public.receptfavoriter (recept_id, receptkatalog_id) values ('${sivsRecept}', 'aprikosgrot')`,
      `insert into public.receptfavoriter (receptkatalog_id) values ('aprikosgrot')`,
      `insert into public.receptfavoriter (receptkatalog_id) values ('finns-inte')`,
    ])
      await forvantaFel(som(SIV, (tx) => tx.query(fel)))
    expect((await som(SIV, (tx) => tx.query('update public.skafferiratter set portioner = 999 where id = $1', [sivsRatt]))).affectedRows).toBe(1)
    // Samma rätt med ett annat bäst före är en egen rad, men bara en gång per datum.
    const daterad = `insert into public.skafferiratter (namn, bast_fore) values ('Mammas korvstroganoff', '2026-08-31')`
    expect((await som(SIV, (tx) => tx.query(daterad))).affectedRows).toBe(1)
    await expect(som(SIV, (tx) => tx.query(daterad))).rejects.toMatchObject({ code: '23505' })
    await som(SIV, (tx) => tx.query(`delete from public.skafferiratter where bast_fore = '2026-08-31'`))
    // Tage får ha en rätt med samma namn.
    expect((await som(TAGE, (tx) => tx.query(`insert into public.skafferiratter (namn) values ('Mammas korvstroganoff')`))).affectedRows).toBe(1)
  })

  it('när receptet tas bort finns rätten kvar utan koppling, och stjärnan försvinner', async () => {
    await som(SIV, (tx) => tx.query('delete from public.recept where id = $1', [sivsRecept]))
    const r = await db.query<{ recept_id: string | null; user_id: string }>('select recept_id, user_id from public.skafferiratter where id = $1', [sivsRatt])
    expect(r.rows).toEqual([{ recept_id: null, user_id: SIV }])
    expect((await db.query('select 1 from public.receptfavoriter where user_id = $1 and recept_id is not null', [SIV])).rows).toHaveLength(0)
  })

  it('när ett av MinVandrings recept tas bort finns rätten kvar utan koppling, och stjärnan försvinner', async () => {
    await db.query(
      "insert into public.receptkatalog (id, namn, maltid, portioner, kok_kravs, torkning_hemma, beskrivning, mangder, inspirerat_av, inspirerat_av_url, status) values ('skafferitest', 'Test', 'middag', 1, true, false, 'Text', 'egna', 'Någon', 'https://x.se', 'otestat')",
    )
    const ratt = await som(SIV, (tx) => tx.query<{ id: string }>(`insert into public.skafferiratter (namn, receptkatalog_id) values ('Från katalogen', 'skafferitest') returning id`))
    await som(SIV, (tx) => tx.query(`insert into public.receptfavoriter (receptkatalog_id) values ('skafferitest')`))
    await db.query(`delete from public.receptkatalog where id = 'skafferitest'`)
    const r = await db.query('select receptkatalog_id from public.skafferiratter where id = $1', [ratt.rows[0].id])
    expect(r.rows).toEqual([{ receptkatalog_id: null }])
    expect((await db.query(`select 1 from public.receptfavoriter where receptkatalog_id = 'skafferitest'`)).rows).toHaveLength(0)
  })

  it('försvinner med kontot', async () => {
    await db.query(`delete from auth.users where id = '${TAGE}'`)
    expect((await db.query(`select 1 from public.skafferiratter where user_id = '${TAGE}'`)).rows).toHaveLength(0)
    expect((await db.query(`select 1 from public.receptfavoriter where user_id = '${TAGE}'`)).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.recept where id = $1', [tagesRecept])).rows).toHaveLength(0)
  })
})

describe('varufavoriter', () => {
  // Egna användare. Vera och Ulf är med i samma tur, så att det syns att stjärnorna är personliga även då.
  const VERA = '00000000-0000-0000-0000-0000000005d1'
  const ULF = '00000000-0000-0000-0000-0000000005d2'
  let vara: string
  let annanVara: string
  const LIVSMEDEL = 999911
  const ANNAT_LIVSMEDEL = 999912

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ('${VERA}', 'vera@exempel.se'), ('${ULF}', 'ulf@exempel.se')`)
    const tur = await skapaTur(VERA, 'Tur med favoriter')
    const kod = await kodFor(tur)
    await som(ULF, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const ny = async (namn: string) =>
      (
        await db.query<{ id: string }>(
          `insert into public.varukatalog (marke, namn, kategori, forpackning_g, kcal_per_100g, kalla) values ('Testmärke', $1, 'brod', 500, 250, 'https://exempel.se') returning id`,
          [namn],
        )
      ).rows[0].id
    vara = await ny('Favoritbröd')
    annanVara = await ny('Annat bröd')
    await db.query(`insert into public.livsmedel (nummer, namn) values (${LIVSMEDEL}, 'Favoritlivsmedel'), (${ANNAT_LIVSMEDEL}, 'Annat livsmedel')`)
    await som(VERA, (tx) => tx.query('insert into public.varufavoriter (varukatalog_id) values ($1)', [vara]))
    await som(VERA, (tx) => tx.query(`insert into public.varufavoriter (livsmedel_nummer) values (${LIVSMEDEL})`))
    await som(ULF, (tx) => tx.query('insert into public.varufavoriter (varukatalog_id) values ($1)', [vara]))
  })

  it('raderna blir ens egna utan att user_id anges, och ägaren läser och tar bort', async () => {
    const r = await som(VERA, (tx) => tx.query<{ user_id: string }>('select user_id from public.varufavoriter'))
    expect(r.rows).toEqual([{ user_id: VERA }, { user_id: VERA }])
    await som(VERA, (tx) => tx.query('insert into public.varufavoriter (varukatalog_id) values ($1)', [annanVara]))
    expect((await som(VERA, (tx) => tx.query('delete from public.varufavoriter where varukatalog_id = $1', [annanVara]))).affectedRows).toBe(1)
  })

  it('någon annan ser inte och tar inte bort stjärnorna, inte ens i samma tur', async () => {
    for (const vem of [ULF, C]) {
      expect((await som(vem, (tx) => tx.query(`select id from public.varufavoriter where user_id = '${VERA}'`))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query(`delete from public.varufavoriter where user_id = '${VERA}'`))).affectedRows).toBe(0)
    }
    expect((await db.query(`select 1 from public.varufavoriter where user_id = '${VERA}'`)).rows).toHaveLength(2)
  })

  it('man kan inte lägga en stjärna hos någon annan eller ändra en stjärna', async () => {
    await expect(som(ULF, (tx) => tx.query(`insert into public.varufavoriter (livsmedel_nummer, user_id) values (${ANNAT_LIVSMEDEL}, '${VERA}')`))).rejects.toThrow(/row-level security/)
    await forvantaFel(som(VERA, (tx) => tx.query(`update public.varufavoriter set livsmedel_nummer = ${ANNAT_LIVSMEDEL} where livsmedel_nummer = ${LIVSMEDEL}`)))
  })

  it('kräver precis en vara eller ett livsmedel, som finns, och en stjärna per sak', async () => {
    for (const fel of [
      'insert into public.varufavoriter (varukatalog_id) values (null)',
      `insert into public.varufavoriter (varukatalog_id, livsmedel_nummer) values ('${annanVara}', ${ANNAT_LIVSMEDEL})`,
      `insert into public.varufavoriter (varukatalog_id) values ('${vara}')`,
      `insert into public.varufavoriter (livsmedel_nummer) values (${LIVSMEDEL})`,
      `insert into public.varufavoriter (varukatalog_id) values ('00000000-0000-0000-0000-00000000dead')`,
      'insert into public.varufavoriter (livsmedel_nummer) values (999919)',
    ])
      await forvantaFel(som(VERA, (tx) => tx.query(fel)))
  })

  it('går inte att nå utan inloggning, och har bara de avsedda rättigheterna', async () => {
    const har = async (roll: string, r: string) => (await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [roll, 'public.varufavoriter', r])).rows[0].ok
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.varufavoriter')))
    await forvantaFel(somAnon((tx) => tx.query('delete from public.varufavoriter')))
    await forvantaFel(somAnon((tx) => tx.query('insert into public.varufavoriter (varukatalog_id) values ($1)', [annanVara])))
    for (const r of ['select', 'insert', 'update', 'delete']) {
      expect(await har('anon', r), `anon ${r}`).toBe(false)
      expect(await har('public', r), `public ${r}`).toBe(false)
    }
    for (const r of ['select', 'insert', 'delete']) expect(await har('authenticated', r), `authenticated ${r}`).toBe(true)
    expect(await har('authenticated', 'update')).toBe(false)
    const rls = await db.query(`select relrowsecurity from pg_class where oid = 'public.varufavoriter'::regclass`)
    expect(rls.rows).toEqual([{ relrowsecurity: true }])
  })

  it('stjärnan försvinner med varan, livsmedlet och kontot', async () => {
    await db.query('delete from public.varukatalog where id = $1', [vara])
    expect((await db.query('select 1 from public.varufavoriter where varukatalog_id = $1', [vara])).rows).toHaveLength(0)
    await db.query(`delete from public.livsmedel where nummer = ${LIVSMEDEL}`)
    expect((await db.query(`select 1 from public.varufavoriter where livsmedel_nummer = ${LIVSMEDEL}`)).rows).toHaveLength(0)
    await som(ULF, (tx) => tx.query(`insert into public.varufavoriter (livsmedel_nummer) values (${ANNAT_LIVSMEDEL})`))
    await db.query(`delete from auth.users where id = '${ULF}'`)
    expect((await db.query(`select 1 from public.varufavoriter where user_id = '${ULF}'`)).rows).toHaveLength(0)
    await db.query('delete from public.varukatalog where id = $1', [annanVara])
    await db.query(`delete from public.livsmedel where nummer = ${ANNAT_LIVSMEDEL}`)
  })
})

describe('vänner i turer', () => {
  // Egna användare. Åsa äger turen och Bo är redigerare där. Åsa är vän med Cecilia, David, Ella och Lina, Bo med
  // Filip. Gösta är ingens vän från början. Lina är läsare i turen.
  const ASA = '00000000-0000-0000-0000-0000000003a1'
  const BO = '00000000-0000-0000-0000-0000000003a2'
  const CECILIA = '00000000-0000-0000-0000-0000000003a3'
  const DAVID = '00000000-0000-0000-0000-0000000003a4'
  const ELLA = '00000000-0000-0000-0000-0000000003a5'
  const FILIP = '00000000-0000-0000-0000-0000000003a6'
  const GOSTA = '00000000-0000-0000-0000-0000000003a7'
  const LINA = '00000000-0000-0000-0000-0000000003a8'
  const NAMN: Record<string, string> = {
    [ASA]: 'Åsa', [BO]: 'Bo', [CECILIA]: 'Cecilia', [DAVID]: 'David', [ELLA]: 'Ella', [FILIP]: 'Filip', [GOSTA]: 'Gösta', [LINA]: 'Lina',
  }
  let tur: string

  const vanner = (a: string, b: string) =>
    db.query('insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [a, b])
  const laggTill = (vem: string, t: string, personer: string[]) =>
    som(vem, (tx) => tx.query<{ antal: number }>('select public.lagg_till_vanner($1, $2) as antal', [t, personer])).then((r) => r.rows[0].antal)
  const deltagare = (t: string) =>
    db
      .query<{ user_id: string; roll: string; namn: string }>(
        'select user_id, roll, namn from public.deltagare where tur_id = $1 and user_id is not null order by namn',
        [t],
      )
      .then((r) => r.rows)
  const tillagdNotiser = (vem: string) =>
    db
      .query<{ text: string; lank: string; fran_user_id: string }>(
        `select text, lank, fran_user_id from public.notiser where user_id = $1 and typ = 'tillagd_i_tur' order by skapad`,
        [vem],
      )
      .then((r) => r.rows)

  beforeAll(async () => {
    const alla = Object.keys(NAMN)
    await db.query(`insert into auth.users (id, email) values ${alla.map((id) => `('${id}', '${id}@turvanner.se')`).join(', ')}`)
    for (const id of alla) await db.query('update public.profiler set namn = $2 where id = $1', [id, NAMN[id]])
    for (const v of [CECILIA, DAVID, ELLA, LINA]) await vanner(ASA, v)
    await vanner(BO, FILIP)
    tur = await skapaTur(ASA, 'Kungsleden med vänner')
    const k = await kodFor(tur)
    for (const v of [BO, LINA]) await som(v, (tx) => tx.query('select public.ga_med($1)', [k]))
    await som(ASA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where tur_id = $1 and user_id = $2`, [tur, LINA]))
  })

  it('ägaren lägger till sina vänner som redigerare, och de får en notis', async () => {
    expect(await laggTill(ASA, tur, [CECILIA, DAVID])).toBe(2)
    const d = await deltagare(tur)
    expect(d.filter((x) => [CECILIA, DAVID].includes(x.user_id))).toEqual([
      { user_id: CECILIA, roll: 'editor', namn: 'Cecilia' },
      { user_id: DAVID, roll: 'editor', namn: 'David' },
    ])
    expect(await tillagdNotiser(CECILIA)).toEqual([{ text: 'Åsa lade till dig i Kungsleden med vänner', lank: `/tur/${tur}`, fran_user_id: ASA }])
    // De ser turen direkt.
    const r = await som(DAVID, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(r.rows).toHaveLength(1)
  })

  it('den som redan är med, ens egen person och dubbletter hoppas över', async () => {
    expect(await laggTill(ASA, tur, [CECILIA, ASA, CECILIA])).toBe(0)
    expect(await tillagdNotiser(CECILIA)).toHaveLength(1)
  })

  it('bara den som lägger tills egna vänner läggs till, inte någon annans', async () => {
    // Filip är Bos vän, inte Åsas. Gösta är ingens vän.
    expect(await laggTill(ASA, tur, [FILIP, GOSTA])).toBe(0)
    expect((await deltagare(tur)).map((x) => x.user_id)).not.toContain(FILIP)
    expect(await tillagdNotiser(FILIP)).toEqual([])
    // Bo är redigerare och kan lägga till sin egen vän.
    expect(await laggTill(BO, tur, [FILIP])).toBe(1)
    expect(await tillagdNotiser(FILIP)).toEqual([{ text: 'Bo lade till dig i Kungsleden med vänner', lank: `/tur/${tur}`, fran_user_id: BO }])
  })

  it('en läsare och den som inte är med i turen kan inte lägga till någon', async () => {
    await vanner(LINA, GOSTA)
    await forvantaFel(laggTill(LINA, tur, [GOSTA]))
    const annan = await skapaTur(GOSTA, 'Göstas tur')
    await forvantaFel(laggTill(ASA, annan, [ELLA]))
    expect((await deltagare(annan)).map((x) => x.user_id)).toEqual([GOSTA])
  })

  it('anon kan inte anropa funktionen', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select public.lagg_till_vanner($1, $2)', [tur, [ELLA]])))
  })

  it('det går fortfarande inte att lägga in någon annans konto direkt', async () => {
    await forvantaFel(som(ASA, (tx) => tx.query('insert into public.deltagare (tur_id, user_id, namn) values ($1, $2, $3)', [tur, ELLA, 'Ella'])))
    // Inte heller med inställningen satt för hand: RLS-policyn kräver fortfarande att user_id är tomt.
    await forvantaFel(
      som(ASA, async (tx) => {
        await tx.query(`select set_config('minvandring.lagg_till_vanner', $1, true)`, [tur])
        return tx.query('insert into public.deltagare (tur_id, user_id, namn) values ($1, $2, $3)', [tur, ELLA, 'Ella'])
      }),
    )
    expect((await deltagare(tur)).map((x) => x.user_id)).not.toContain(ELLA)
  })

  it('högst 50 åt gången', async () => {
    await forvantaFel(laggTill(ASA, tur, Array.from({ length: 51 }, () => crypto.randomUUID())))
  })

  it('den som har lagts till kan lämna turen och ser den sedan inte', async () => {
    await som(DAVID, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, DAVID]))
    const r = await som(DAVID, (tx) => tx.query('select id from public.turer where id = $1', [tur]))
    expect(r.rows).toHaveLength(0)
  })

  it('ingen får notisen "gick med" när en vän läggs till', async () => {
    const r = await db.query(`select 1 from public.notiser where tur_id = $1 and typ = 'gick_med' and fran_user_id = any($2)`, [tur, [CECILIA, DAVID, FILIP]])
    expect(r.rows).toHaveLength(0)
  })

  it('ta bort och lägga till igen ger ingen ny notis, varken när ägaren tar bort eller när man lämnar själv', async () => {
    expect(await laggTill(ASA, tur, [ELLA])).toBe(1)
    await som(ASA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, ELLA]))
    expect(await laggTill(ASA, tur, [ELLA])).toBe(1)
    await som(ELLA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, ELLA]))
    expect(await laggTill(ASA, tur, [ELLA])).toBe(1)
    // Notisen försvann när Ella togs bort, och ingen ny kom.
    expect(await tillagdNotiser(ELLA)).toHaveLength(0)
  })

  it('högst tre notiser per dygn från samma person, räknat över alla turer', async () => {
    const forut = (await tillagdNotiser(CECILIA)).length
    for (let i = 0; i < 4; i++) {
      const t = await skapaTur(ASA, `Extratur ${i}`)
      expect(await laggTill(ASA, t, [CECILIA])).toBe(1)
    }
    // Cecilia fick en notis om Kungsleden tidigare samma dygn, så två till ryms.
    expect((await tillagdNotiser(CECILIA)).length).toBe(forut + 2)
  })

  it('en tur som inte finns, tomma listor och null', async () => {
    await forvantaFel(laggTill(ASA, crypto.randomUUID(), [ELLA]))
    expect(await laggTill(ASA, tur, [])).toBe(0)
    expect(await som(ASA, (tx) => tx.query<{ a: number }>('select public.lagg_till_vanner($1, null) as a', [tur])).then((r) => r.rows[0].a)).toBe(0)
  })

  it('efter funktionen är undantaget borta, även i samma transaktion', async () => {
    await forvantaFel(
      som(ASA, async (tx) => {
        await tx.query('select public.lagg_till_vanner($1, $2)', [tur, [ELLA]])
        const r = await tx.query<{ v: string }>(`select coalesce(current_setting('minvandring.lagg_till_vanner', true), '') as v`)
        expect(r.rows[0].v).toBe('')
        return tx.query('insert into public.deltagare (tur_id, user_id, namn) values ($1, $2, $3)', [tur, GOSTA, 'Gösta'])
      }),
    )
  })

  it('undantaget släpper inte igenom att en platshållare får någon annans konto', async () => {
    const r = await som(ASA, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Platshållare', 'person') returning id`, [tur]),
    )
    await forvantaFel(
      som(ASA, async (tx) => {
        await tx.query(`select set_config('minvandring.lagg_till_vanner', $1, true)`, [tur])
        return tx.query('update public.deltagare set user_id = $2 where id = $1', [r.rows[0].id, GOSTA])
      }),
    )
  })

  it('en vän som har tagits bort kan inte läggas till', async () => {
    await som(ASA, (tx) => tx.query('select public.ta_bort_van($1)', [DAVID]))
    expect(await laggTill(ASA, tur, [DAVID])).toBe(0)
  })

  it('en redigerare som har tagits bort ur turen kan inte lägga till sina vänner', async () => {
    await som(ASA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, BO]))
    await forvantaFel(laggTill(BO, tur, [FILIP]))
  })

  it('notistyperna är desamma som i src/moduler/vanner/logik/notiser.ts', async () => {
    const r = await db.query<{ def: string }>(
      `select pg_get_constraintdef(c.oid) as def from pg_constraint c where c.conrelid = 'public.notiser'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%typ%'`,
    )
    expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])).toEqual([...NOTISTYPER])
  })
})

describe('egna kök', () => {
  const sak = (vem: string, namn: string, kategori = 'kok', underkategori: string | null = null) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.forradssaker (namn, kategori, underkategori) values ($1, $2, $3) returning id', [namn, kategori, underkategori]),
    ).then((r) => r.rows[0].id)
  const spara = (vem: string, kok: string | null, namn: string, delar: string[]) =>
    som(vem, (tx) => tx.query<{ id: string }>('select public.spara_kok($1, $2, $3) as id', [kok, namn, delar])).then((r) => r.rows[0].id)
  const delar = (kok: string) =>
    db.query<{ sak_id: string }>('select sak_id from public.kokdelar where kok_id = $1 order by sak_id', [kok]).then((r) => r.rows.map((x) => x.sak_id))
  const kokFor = (vem: string) => som(vem, (tx) => tx.query<{ namn: string }>('select namn from public.kok order by namn')).then((r) => r.rows.map((x) => x.namn))
  let brannare: string
  let kastrull: string
  let gas: string
  let sommar: string

  beforeAll(async () => {
    brannare = await sak(A, 'Annas brännare i köket', 'kok', 'brannare')
    kastrull = await sak(A, 'Annas kastrull i köket', 'kok', 'kastrull')
    gas = await sak(A, 'Annas gas i köket', 'kok', 'bransle')
  })

  it('ägaren sparar ett kök med namn och delar, och andras saker hoppas över', async () => {
    const bertils = await sak(B, 'Bertils kastrull')
    sommar = await spara(A, null, '  Sommarköket ', [brannare, kastrull, gas, bertils, crypto.randomUUID(), gas])
    expect(await kokFor(A)).toContain('Sommarköket')
    expect(await delar(sommar)).toEqual([brannare, kastrull, gas].sort())
    const r = await db.query<{ user_id: string }>('select user_id from public.kokdelar where kok_id = $1 limit 1', [sommar])
    expect(r.rows[0].user_id).toBe(A)
  })

  it('samma sak kan ingå i flera kök, och delarna går att byta', async () => {
    const vinter = await spara(A, null, 'Vinterköket', [brannare, gas])
    expect(await delar(vinter)).toEqual([brannare, gas].sort())
    expect(await delar(sommar)).toContain(brannare)
    await spara(A, vinter, 'Vinterköket', [brannare])
    expect(await delar(vinter)).toEqual([brannare])
    await som(A, (tx) => tx.query('delete from public.kokdelar where kok_id = $1 and sak_id = $2', [vinter, brannare]))
    expect(await delar(vinter)).toEqual([])
    await som(A, (tx) => tx.query('insert into public.kokdelar (kok_id, sak_id) values ($1, $2)', [vinter, kastrull]))
    expect(await delar(vinter)).toEqual([kastrull])
  })

  it('namnet är unikt per person oavsett stora och små bokstäver, och högst 40 tecken', async () => {
    await expect(spara(A, null, 'SOMMARKÖKET', [])).rejects.toThrow(/kok_unikt_namn/)
    await expect(spara(A, null, 'x'.repeat(41), [])).rejects.toThrow()
    await expect(spara(A, null, '   ', [])).rejects.toThrow()
    const bertils = await spara(B, null, 'Sommarköket', [])
    expect(await kokFor(B)).toEqual(['Sommarköket'])
    await som(B, (tx) => tx.query('delete from public.kok where id = $1', [bertils]))
  })

  it('bara köksutrustning ingår i ett kök', async () => {
    const talt = await sak(A, 'Annas tält bredvid köket', 'talt', 'talt')
    await expect(spara(A, sommar, 'Sommarköket', [brannare, talt])).rejects.toThrow(/Bara köksutrustning/)
    await forvantaFel(som(A, (tx) => tx.query('insert into public.kokdelar (kok_id, sak_id) values ($1, $2)', [sommar, talt])))
    expect(await delar(sommar)).toEqual([brannare, kastrull, gas].sort())
  })

  it('ingen annan ser, ändrar eller lägger till i någon annans kök', async () => {
    expect(await kokFor(B)).toEqual([])
    expect((await som(B, (tx) => tx.query('select 1 from public.kokdelar'))).rows).toEqual([])
    await expect(spara(B, sommar, 'Kapat', [])).rejects.toThrow(/Hittar inget kök/)
    const bertils = await sak(B, 'Bertils gas')
    await forvantaFel(som(B, (tx) => tx.query('insert into public.kokdelar (kok_id, sak_id) values ($1, $2)', [sommar, bertils])))
    await forvantaFel(som(B, (tx) => tx.query(`insert into public.kokdelar (kok_id, sak_id, user_id) values ($1, $2, '${A}')`, [sommar, bertils])))
    await forvantaFel(som(B, (tx) => tx.query(`insert into public.kok (namn, user_id) values ('Smugglat', '${A}')`)))
    expect((await som(B, (tx) => tx.query(`update public.kok set namn = 'Bertils' where id = $1`, [sommar]))).affectedRows).toBe(0)
    expect((await som(B, (tx) => tx.query('delete from public.kok where id = $1', [sommar]))).affectedRows).toBe(0)
    expect((await som(B, (tx) => tx.query('delete from public.kokdelar where kok_id = $1', [sommar]))).affectedRows).toBe(0)
    expect(await delar(sommar)).toEqual([brannare, kastrull, gas].sort())
  })

  it('ägaren kan inte lägga någon annans sak i sitt kök, ge bort köket eller ändra en del', async () => {
    const bertils = await sak(B, 'Bertils sak till Annas kök')
    const annasEgen = await sak(A, 'Annas kåsa till test')
    await forvantaFel(som(A, (tx) => tx.query('insert into public.kokdelar (kok_id, sak_id) values ($1, $2)', [sommar, bertils])))
    await forvantaFel(som(A, (tx) => tx.query(`update public.kok set user_id = '${B}' where id = $1`, [sommar])))
    await forvantaFel(som(A, (tx) => tx.query('update public.kokdelar set sak_id = $1 where kok_id = $2', [annasEgen, sommar])))
    expect(await delar(sommar)).toEqual([brannare, kastrull, gas].sort())
  })

  it('rättigheterna: RLS är på, anon har inga, och delarna går inte att ändra', async () => {
    const har = async (roll: string, tabell: string, vad: string) =>
      (await db.query<{ r: boolean }>(`select has_table_privilege($1, $2, $3) as r`, [roll, `public.${tabell}`, vad])).rows[0].r
    for (const t of ['kok', 'kokdelar']) {
      for (const r of ['select', 'insert', 'update', 'delete']) expect(await har('anon', t, r), `${t} ${r}`).toBe(false)
      expect((await db.query(`select relrowsecurity from pg_class where oid = 'public.${t}'::regclass`)).rows).toEqual([{ relrowsecurity: true }])
    }
    expect(await har('authenticated', 'kokdelar', 'update')).toBe(false)
    expect(await kanAnropa('anon', 'public.spara_kok(uuid, text, uuid[])')).toBe(false)
  })

  it('nyckeln stoppar en del från någon annans förråd även förbi RLS', async () => {
    const bertils = await sak(B, 'Bertils kåsa')
    await expect(db.query('insert into public.kokdelar (kok_id, sak_id, user_id) values ($1, $2, $3)', [sommar, bertils, A])).rejects.toThrow()
    await expect(db.query('insert into public.kokdelar (kok_id, sak_id, user_id) values ($1, $2, $3)', [sommar, bertils, B])).rejects.toThrow()
  })

  it('anon når inga kök', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.kok')))
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.kokdelar')))
  })

  it('en sak som tas bort eller flyttas ur Kök försvinner ur köket, och ett borttaget kök lämnar sakerna kvar', async () => {
    const tandare = await sak(A, 'Annas tändare')
    const spork = await sak(A, 'Annas spork')
    const kok = await spara(A, null, 'Köket som tas bort', [tandare, spork, brannare])
    await som(A, (tx) => tx.query('delete from public.forradssaker where id = $1', [tandare]))
    await som(A, (tx) => tx.query(`update public.forradssaker set kategori = 'ovrigt' where id = $1`, [spork]))
    expect(await delar(kok)).toEqual([brannare])
    await som(A, (tx) => tx.query(`update public.forradssaker set kategori = 'kok' where id = $1`, [spork]))
    expect(await delar(kok)).toEqual([brannare])
    await som(A, (tx) => tx.query('delete from public.kok where id = $1', [kok]))
    expect(await delar(kok)).toEqual([])
    expect((await db.query('select 1 from public.forradssaker where id = any($1)', [[brannare, spork]])).rows).toHaveLength(2)
  })

  it('ett kök har högst 50 delar', async () => {
    const fler: string[] = []
    for (let i = 0; i < 51; i++) fler.push(await sak(A, `Kåsa ${i}`))
    await expect(spara(A, null, 'För stort', fler)).rejects.toThrow(/högst 50/)
    const kok = await spara(A, null, 'Fullt', fler.slice(0, 50))
    await forvantaFel(som(A, (tx) => tx.query('insert into public.kokdelar (kok_id, sak_id) values ($1, $2)', [kok, fler[50]])))
    await som(A, (tx) => tx.query('delete from public.forradssaker where id = any($1)', [fler]))
    await som(A, (tx) => tx.query('delete from public.kok where id = $1', [kok]))
  })

  it('ett konto med kök går att ta bort, och köken försvinner med det', async () => {
    const K = '00000000-0000-0000-0000-0000000000c3'
    await db.query(`insert into auth.users (id, email) values ('${K}', 'egnakok@exempel.se')`)
    const b = await sak(K, 'Brännare', 'kok', 'brannare')
    await spara(K, null, 'Mitt kök', [b])
    await db.query('delete from auth.users where id = $1', [K])
    expect((await db.query('select 1 from public.kok where user_id = $1', [K])).rows).toHaveLength(0)
  })
})

describe('egna kök: köken från kok_id flyttas', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_egna_kok.sql'))!
  let gammal: PGlite
  const id = (n: string) => `00000000-0000-0000-0000-0000000005${n}`

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    // Anna har två brännare med samma namn, båda med delar, och en ensam brännare. Bertil har ett komplett kök med gas.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se'), ('${B}', 'bertil@exempel.se');
      insert into public.forradssaker (id, user_id, namn, kategori, underkategori, skapad) values
        ('${id('01')}', '${A}', 'Primus Lite+', 'kok', 'brannare', '2026-01-01'),
        ('${id('02')}', '${A}', 'primus lite+', 'kok', 'brannare', '2026-02-01'),
        ('${id('03')}', '${A}', 'Ensam brännare', 'kok', 'brannare', '2026-01-01'),
        ('${id('05')}', '${A}', 'Primus Lite+ (2)', 'kok', 'brannare', '2026-01-15'),
        ('${id('06')}', '${A}', '${'Långt namn '.repeat(5)}', 'kok', 'komplett_kok', '2026-03-01'),
        ('${id('04')}', '${B}', 'Trangia 27', 'kok', 'komplett_kok', '2026-01-01');
      insert into public.forradssaker (id, user_id, namn, kategori, underkategori, kok_id) values
        ('${id('11')}', '${A}', 'Kastrull', 'kok', 'kastrull', '${id('01')}'),
        ('${id('12')}', '${A}', 'Gas', 'kok', 'bransle', '${id('01')}'),
        ('${id('13')}', '${A}', 'Gas två', 'kok', 'bransle', '${id('02')}'),
        ('${id('14')}', '${B}', 'Sprit', 'kok', 'bransle', '${id('04')}'),
        ('${id('15')}', '${A}', 'Gas tre', 'kok', 'bransle', '${id('05')}'),
        ('${id('16')}', '${A}', 'Gas fyra', 'kok', 'bransle', '${id('06')}');
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('varje brännare med delar blir ett kök med brännarens namn, och ett upptaget namn får en siffra', async () => {
    const r = await gammal.query<{ user_id: string; namn: string; delar: string[] }>(`
      select k.user_id, k.namn, array_agg(d.sak_id::text order by d.sak_id) as delar
        from public.kok k join public.kokdelar d on d.kok_id = k.id group by k.id order by k.user_id, k.namn`)
    expect(r.rows).toEqual([
      { user_id: A, namn: 'Långt namn Långt namn Långt namn Långt n', delar: [id('06'), id('16')] },
      { user_id: A, namn: 'Primus Lite+', delar: [id('01'), id('11'), id('12')] },
      { user_id: A, namn: 'Primus Lite+ (2)', delar: [id('05'), id('15')] },
      { user_id: A, namn: 'primus lite+ (3)', delar: [id('02'), id('13')] },
      { user_id: B, namn: 'Trangia 27', delar: [id('04'), id('14')] },
    ])
  })

  it('kok_id töms', async () => {
    const r = await gammal.query('select 1 from public.forradssaker where kok_id is not null')
    expect(r.rows).toHaveLength(0)
  })
})

describe('grupper', () => {
  // Egna användare. Rut är vän med Sam, Tea och Ulf. Sam är också vän med Ulf. Vera är ingens vän.
  const RUT = '00000000-0000-0000-0000-0000000004a1'
  const SAM = '00000000-0000-0000-0000-0000000004a2'
  const TEA = '00000000-0000-0000-0000-0000000004a3'
  const ULF = '00000000-0000-0000-0000-0000000004a4'
  const VERA = '00000000-0000-0000-0000-0000000004a5'
  let fjallganget: string

  const vanner = (a: string, b: string) =>
    db.query('insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [a, b])
  const spara = (vem: string, grupp: string | null, namn: string, medlemmar: string[]) =>
    som(vem, (tx) => tx.query<{ id: string }>('select public.spara_grupp($1, $2, $3) as id', [grupp, namn, medlemmar])).then((r) => r.rows[0].id)
  const medlemmar = (grupp: string) =>
    db.query<{ medlem_id: string }>('select medlem_id from public.gruppmedlemmar where grupp_id = $1 order by medlem_id', [grupp]).then((r) => r.rows.map((x) => x.medlem_id))
  const grupperFor = (vem: string) =>
    som(vem, (tx) => tx.query<{ namn: string }>('select namn from public.grupper order by namn')).then((r) => r.rows.map((x) => x.namn))

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ${[RUT, SAM, TEA, ULF, VERA].map((id) => `('${id}', '${id}@grupper.se')`).join(', ')}`)
    for (const v of [SAM, TEA, ULF]) await vanner(RUT, v)
    await vanner(SAM, ULF)
  })

  it('ägaren sparar en grupp med sina vänner, och andra än vänner hoppas över', async () => {
    fjallganget = await spara(RUT, null, '  Fjällgänget ', [SAM, TEA, VERA, RUT, SAM])
    expect(await grupperFor(RUT)).toEqual(['Fjällgänget'])
    expect(await medlemmar(fjallganget)).toEqual([SAM, TEA].sort())
  })

  it('medlemmarna får ingen notis, och en grupp som skapas direkt får den inloggade som ägare', async () => {
    const notiser = async () => (await db.query('select 1 from public.notiser where user_id = any($1)', [[SAM, TEA, ULF]])).rows.length
    const fore = await notiser()
    await spara(RUT, null, 'Tyst grupp', [SAM, TEA, ULF])
    expect(await notiser()).toBe(fore)
    const id = crypto.randomUUID()
    await som(RUT, (tx) => tx.query(`insert into public.grupper (id, namn) values ($1, 'Direkt')`, [id]))
    const r = await db.query<{ user_id: string }>('select user_id from public.grupper where id = $1', [id])
    expect(r.rows[0].user_id).toBe(RUT)
    await forvantaFel(som(RUT, (tx) => tx.query(`insert into public.grupper (id, namn) values ($1, ' DIREKT ')`, [crypto.randomUUID()])))
    await som(RUT, (tx) => tx.query(`delete from public.grupper where namn in ('Tyst grupp', 'Direkt')`))
  })

  it('en ändring byter namn och ersätter medlemmarna', async () => {
    expect(await spara(RUT, fjallganget, 'Fjällgänget 2027', [TEA, ULF])).toBe(fjallganget)
    expect(await grupperFor(RUT)).toEqual(['Fjällgänget 2027'])
    expect(await medlemmar(fjallganget)).toEqual([TEA, ULF].sort())
  })

  it('samma namn bara en gång per person, oavsett stora och små bokstäver, och namnet har gränser', async () => {
    await forvantaFel(spara(RUT, null, 'FJÄLLGÄNGET 2027', [SAM]))
    await forvantaFel(spara(RUT, null, '   ', [SAM]))
    await forvantaFel(spara(RUT, null, 'x'.repeat(41), [SAM]))
    // En annan person får använda samma namn.
    await spara(SAM, null, 'Fjällgänget 2027', [ULF])
  })

  it('grupperna är privata: ingen annan ser, ändrar eller tar bort dem, inte ens medlemmarna', async () => {
    for (const vem of [TEA, ULF, VERA]) {
      expect(await grupperFor(vem), vem).toEqual([])
      const m = await som(vem, (tx) => tx.query('select 1 from public.gruppmedlemmar where grupp_id = $1', [fjallganget]))
      expect(m.rows, vem).toHaveLength(0)
      const u = await som(vem, (tx) => tx.query(`update public.grupper set namn = 'Kapad' where id = $1`, [fjallganget]))
      expect(u.affectedRows, vem).toBe(0)
      const d = await som(vem, (tx) => tx.query('delete from public.grupper where id = $1', [fjallganget]))
      expect(d.affectedRows, vem).toBe(0)
      const dm = await som(vem, (tx) => tx.query('delete from public.gruppmedlemmar where grupp_id = $1', [fjallganget]))
      expect(dm.affectedRows, vem).toBe(0)
    }
    // Ingen kan flytta en rad eller en grupp, inte heller ägaren.
    await forvantaFel(som(RUT, (tx) => tx.query('update public.gruppmedlemmar set medlem_id = $2 where grupp_id = $1', [fjallganget, SAM])))
    await forvantaFel(som(RUT, (tx) => tx.query('update public.grupper set user_id = $2 where id = $1', [fjallganget, SAM])))
    await forvantaFel(spara(VERA, fjallganget, 'Kapad', []))
    expect(await grupperFor(RUT)).toEqual(['Fjällgänget 2027'])
  })

  it('man kan inte lägga in en rad i någon annans grupp eller lägga till någon som inte är ens vän', async () => {
    await expect(
      som(SAM, (tx) => tx.query('insert into public.gruppmedlemmar (grupp_id, medlem_id) values ($1, $2)', [fjallganget, RUT])),
    ).rejects.toThrow('Hittar ingen grupp')
    // Även med en vän som redan är med i gruppen blir svaret detsamma.
    await expect(
      som(SAM, (tx) => tx.query('insert into public.gruppmedlemmar (grupp_id, medlem_id) values ($1, $2)', [fjallganget, ULF])),
    ).rejects.toThrow('Hittar ingen grupp')
    await forvantaFel(som(RUT, (tx) => tx.query('insert into public.gruppmedlemmar (grupp_id, medlem_id) values ($1, $2)', [fjallganget, VERA])))
    await forvantaFel(som(RUT, (tx) => tx.query('insert into public.grupper (id, namn, user_id) values ($1, $2, $3)', [crypto.randomUUID(), 'Annans', SAM])))
    expect(await medlemmar(fjallganget)).toEqual([TEA, ULF].sort())
  })

  it('ägaren lägger till en vän och tar bort en medlem direkt', async () => {
    await som(RUT, (tx) => tx.query('insert into public.gruppmedlemmar (grupp_id, medlem_id) values ($1, $2)', [fjallganget, SAM]))
    await som(RUT, (tx) => tx.query('delete from public.gruppmedlemmar where grupp_id = $1 and medlem_id = $2', [fjallganget, TEA]))
    expect(await medlemmar(fjallganget)).toEqual([SAM, ULF].sort())
  })

  it('högst 50 medlemmar, både via spara_grupp och direkt', async () => {
    const MANGA = '00000000-0000-0000-0000-0000000004b0'
    const vannerna = Array.from({ length: 51 }, (_, i) => `00000000-0000-0000-0000-0000000004${(0xc0 + i).toString(16).padStart(2, '0')}`)
    await db.query(`insert into auth.users (id, email) values ${[MANGA, ...vannerna].map((id) => `('${id}', '${id}@grupper.se')`).join(', ')}`)
    for (const v of vannerna) await vanner(MANGA, v)
    await forvantaFel(spara(MANGA, null, 'För många', vannerna))
    const g = await spara(MANGA, null, 'Femtio', vannerna.slice(0, 50))
    expect(await medlemmar(g)).toHaveLength(50)
    await expect(
      som(MANGA, (tx) => tx.query('insert into public.gruppmedlemmar (grupp_id, medlem_id) values ($1, $2)', [g, vannerna[50]])),
    ).rejects.toThrow('högst 50')
  })

  it('anon når ingenting', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.grupper')))
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.gruppmedlemmar')))
    await forvantaFel(somAnon((tx) => tx.query('select public.spara_grupp(null, $1, $2)', ['x', []])))
  })

  it('en vän som tas bort försvinner ur gruppen, åt båda håll', async () => {
    const samsGrupp = (await som(SAM, (tx) => tx.query<{ id: string }>('select id from public.grupper'))).rows[0].id
    expect(await medlemmar(samsGrupp)).toEqual([ULF])
    const ulfsGrupp = await spara(ULF, null, 'Ulfs grupp', [SAM, RUT])
    expect(await medlemmar(ulfsGrupp)).toEqual([RUT, SAM].sort())
    await som(ULF, (tx) => tx.query('select public.ta_bort_van($1)', [SAM]))
    expect(await medlemmar(samsGrupp)).toEqual([])
    expect(await medlemmar(ulfsGrupp)).toEqual([RUT])
    expect(await medlemmar(fjallganget)).toEqual([SAM, ULF].sort())
  })

  it('att ta bort gruppen tar bort medlemmarna, och allt försvinner med kontot', async () => {
    const t = await spara(RUT, null, 'Tillfällig', [TEA])
    await som(RUT, (tx) => tx.query('delete from public.grupper where id = $1', [t]))
    expect(await medlemmar(t)).toEqual([])
    // Ulf raderar sitt konto: han försvinner ur Ruts grupp.
    await db.query('delete from auth.users where id = $1', [ULF])
    expect(await medlemmar(fjallganget)).toEqual([SAM])
    // Rut raderar sitt konto: grupperna och medlemmarna försvinner.
    await db.query('delete from auth.users where id = $1', [RUT])
    expect((await db.query('select 1 from public.grupper where user_id = $1', [RUT])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.gruppmedlemmar where user_id = $1', [RUT])).rows).toHaveLength(0)
  })
})

describe('packlistor (mallar)', () => {
  // Egna användare: Mia äger turen, Nils är redigerare, Olle läsare. Pia är inte med.
  const MIA = '00000000-0000-0000-0000-0000000000c1'
  const NILS = '00000000-0000-0000-0000-0000000000c2'
  const OLLE = '00000000-0000-0000-0000-0000000000c3'
  const PIA = '00000000-0000-0000-0000-0000000000c4'
  let tur: string
  let nyTur: string
  let mia: string
  let nils: string
  let olle: string

  const rader = (t: string) =>
    db.query<{ namn: string; bars_av: string | null; alla: boolean; gemensam: boolean; vikt_g: number | null }>(
      'select namn, bars_av, alla, gemensam, vikt_g from public.packrader where tur_id = $1 order by sortering, namn',
      [t],
    )

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${MIA}', 'mia@exempel.se'), ('${NILS}', 'nils@exempel.se'), ('${OLLE}', 'olle@exempel.se'), ('${PIA}', 'pia@exempel.se');`,
    )
    tur = await skapaTur(MIA, 'Kungsleden')
    const kod = await kodFor(tur)
    await som(NILS, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(OLLE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    mia = d.rows.find((r) => r.user_id === MIA)!.id
    nils = d.rows.find((r) => r.user_id === NILS)!.id
    olle = d.rows.find((r) => r.user_id === OLLE)!.id
    await som(MIA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [olle]))

    await som(MIA, async (tx) => {
      await tx.query(
        `insert into public.packrader (tur_id, namn, kategori, underkategori, vikt_g, bars_av, sortering) values
           ($1, 'Mias ryggsäck', 'packning', null, 1200, $2, 1),
           ($1, 'Nils ryggsäck', 'packning', null, 1500, $3, 2),
           ($1, 'Tält', 'talt', 'talt', 1800, $3, 3)`,
        [tur, mia, nils],
      )
      await tx.query(`update public.packrader set gemensam = true where tur_id = $1 and namn = 'Tält'`, [tur])
      await tx.query(
        `insert into public.packrader (tur_id, namn, kategori, underkategori, vikt_g, alla, sortering) values ($1, 'Sovsäck', 'sova', 'sovsack', 1000, true, 4)`,
        [tur],
      )
      await tx.query(`insert into public.packrader (tur_id, namn, bars_av, med) values ($1, 'Stannar hemma', $2, false)`, [tur, mia])
    })
    // Mias egen sovsäck på raden som alla ska ha.
    await som(MIA, (tx) =>
      tx.query(
        `insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g)
         select id, $2, $1, 'Mias dunsäck', 800 from public.packrader where tur_id = $1 and namn = 'Sovsäck'`,
        [tur, mia],
      ),
    )
    // Nils har en egen modell också. Den ska inte hamna i någon annans mall.
    await som(NILS, (tx) =>
      tx.query(
        `insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g)
         select id, $2, $1, 'Nils sovsäck', 1100 from public.packrader where tur_id = $1 and namn = 'Sovsäck'`,
        [tur, nils],
      ),
    )
    nyTur = await skapaTur(MIA, 'Sarek')
    const k2 = await kodFor(nyTur)
    await som(NILS, (tx) => tx.query('select public.ga_med($1)', [k2]))
    await som(OLLE, (tx) => tx.query('select public.ga_med($1)', [k2]))
    const o2 = await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [nyTur, OLLE])
    await som(MIA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [o2.rows[0].id]))
  })

  it('en mall tar med det jag bär, det gemensamma och min modell av det alla ska ha, men inte andras saker', async () => {
    const m = await som(MIA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, ' Fjällen ') as id`, [tur]))
    const id = m.rows[0].id
    const mall = await som(MIA, (tx) => tx.query<{ namn: string; fran_tur_namn: string; user_id: string }>('select namn, fran_tur_namn, user_id from public.packmallar where id = $1', [id]))
    expect(mall.rows).toEqual([{ namn: 'Fjällen', fran_tur_namn: 'Kungsleden', user_id: MIA }])
    const r = await som(MIA, (tx) =>
      tx.query<{ namn: string; alla: boolean; gemensam: boolean; vikt_g: number; egen_namn: string | null; egen_vikt_g: number | null }>(
        'select namn, alla, gemensam, vikt_g, egen_namn, egen_vikt_g from public.packmallrader where mall_id = $1 order by sortering',
        [id],
      ),
    )
    expect(r.rows).toEqual([
      { namn: 'Mias ryggsäck', alla: false, gemensam: false, vikt_g: 1200, egen_namn: null, egen_vikt_g: null },
      { namn: 'Tält', alla: false, gemensam: true, vikt_g: 1800, egen_namn: null, egen_vikt_g: null },
      { namn: 'Sovsäck', alla: true, gemensam: false, vikt_g: 1000, egen_namn: 'Mias dunsäck', egen_vikt_g: 800 },
    ])
  })

  it('en läsare får spara en mall, men den som inte är med får inte', async () => {
    const m = await som(OLLE, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Olles') as id`, [tur]))
    const r = await som(OLLE, (tx) =>
      tx.query<{ namn: string; egen_namn: string | null }>('select namn, egen_namn from public.packmallrader where mall_id = $1 order by sortering', [m.rows[0].id]),
    )
    expect(r.rows).toEqual([
      { namn: 'Tält', egen_namn: null },
      { namn: 'Sovsäck', egen_namn: null },
    ])
    await forvantaFel(som(PIA, (tx) => tx.query(`select public.spara_packmall($1, 'Pias')`, [tur])))
    expect((await db.query('select 1 from public.packmallar where user_id = $1', [PIA])).rows).toHaveLength(0)
  })

  it('det jag har markerat Behövs inte för mig följer inte med i min mall, men i andras', async () => {
    const valj = (behovsInte: boolean) =>
      som(OLLE, (tx) =>
        tx.query(
          `insert into public.packstatus (packrad_id, deltagare_id, tur_id, behovs_inte)
           select id, $2, $1, $3 from public.packrader where tur_id = $1 and namn = 'Sovsäck'
           on conflict (packrad_id, deltagare_id) do update set behovs_inte = excluded.behovs_inte`,
          [tur, olle, behovsInte],
        ),
      )
    const sparade = async (vem: string, namn: string) => {
      const m = await som(vem, (tx) => tx.query<{ id: string }>('select public.spara_packmall($1, $2) as id', [tur, namn]))
      const r = await som(vem, (tx) => tx.query<{ namn: string }>('select namn from public.packmallrader where mall_id = $1 order by sortering', [m.rows[0].id]))
      await som(vem, (tx) => tx.query('delete from public.packmallar where id = $1', [m.rows[0].id]))
      return r.rows.map((x) => x.namn)
    }
    await valj(true)
    expect(await sparade(OLLE, 'Utan sovsäck')).toEqual(['Tält'])
    expect(await sparade(MIA, 'Med sovsäck')).toEqual(['Mias ryggsäck', 'Tält', 'Sovsäck'])
    // Ångrar jag valet följer raden med igen.
    await valj(false)
    expect(await sparade(OLLE, 'Med sovsäck')).toEqual(['Tält', 'Sovsäck'])
    // Valet gäller bara rader som alla ska ha. Är raden gemensam i stället räknas det inte.
    await valj(true)
    await som(MIA, (tx) => tx.query(`update public.packrader set alla = false, gemensam = true where tur_id = $1 and namn = 'Sovsäck'`, [tur]))
    expect(await sparade(OLLE, 'Gemensam')).toEqual(['Tält', 'Sovsäck'])
    await som(MIA, (tx) => tx.query(`update public.packrader set alla = true, gemensam = false where tur_id = $1 and namn = 'Sovsäck'`, [tur]))
    await valj(false)
  })

  it('samma namn två gånger och ett tomt namn stoppas', async () => {
    await forvantaFel(som(MIA, (tx) => tx.query(`select public.spara_packmall($1, 'fjällen')`, [tur])))
    await forvantaFel(som(MIA, (tx) => tx.query(`select public.spara_packmall($1, '  ')`, [tur])))
  })

  it('någon annan ser, ändrar eller tar inte bort mina mallar, inte ens i samma tur', async () => {
    for (const vem of [NILS, PIA]) {
      expect((await som(vem, (tx) => tx.query(`select id from public.packmallar where user_id = $1`, [MIA]))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query(`select id from public.packmallrader where user_id = $1`, [MIA]))).rows).toHaveLength(0)
      expect((await som(vem, (tx) => tx.query(`update public.packmallar set namn = 'Stulen' where user_id = $1`, [MIA]))).affectedRows).toBe(0)
      expect((await som(vem, (tx) => tx.query(`delete from public.packmallrader where user_id = $1`, [MIA]))).affectedRows).toBe(0)
    }
    const mall = await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1 limit 1`, [MIA])
    // En rad i någon annans mall går inte att lägga in, och en mall går inte att flytta till någon annan.
    await forvantaFel(som(NILS, (tx) => tx.query(`insert into public.packmallrader (mall_id, namn) values ($1, 'Smygrad')`, [mall.rows[0].id])))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packmallar set user_id = $1 where id = $2`, [NILS, mall.rows[0].id])))
    // Raderna går inte heller att flytta till någon annans mall eller till någon annan.
    const nilsMall = (await som(NILS, (tx) => tx.query<{ id: string }>(`insert into public.packmallar (namn) values ('Nils tomma') returning id`))).rows[0].id
    await forvantaFel(som(MIA, (tx) => tx.query('update public.packmallrader set mall_id = $1 where user_id = $2', [nilsMall, MIA])))
    await forvantaFel(som(MIA, (tx) => tx.query('update public.packmallrader set user_id = $1 where user_id = $2', [NILS, MIA])))
    expect((await som(NILS, (tx) => tx.query(`update public.packmallrader set namn = 'x' where user_id = $1`, [MIA]))).affectedRows).toBe(0)
    expect((await som(NILS, (tx) => tx.query('delete from public.packmallar where user_id = $1', [MIA]))).affectedRows).toBe(0)
    await som(NILS, (tx) => tx.query('delete from public.packmallar where id = $1', [nilsMall]))
  })

  it('min egen modell sparas bara på rader som alla ska ha', async () => {
    const mall = (await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1 limit 1`, [MIA])).rows[0].id
    await forvantaFel(som(MIA, (tx) => tx.query(`insert into public.packmallrader (mall_id, namn, egen_namn) values ($1, 'Kniv', 'Min kniv')`, [mall])))
    await forvantaFel(som(MIA, (tx) => tx.query(`insert into public.packmallrader (mall_id, namn, sortering) values ($1, 'Kniv', 2147483647)`, [mall])))
  })

  it('storleken på en rad följer med från turen till mallen och från mallen till en ny tur', async () => {
    await som(MIA, (tx) => tx.query(`update public.packrader set storlek = 'L' where tur_id = $1 and namn = 'Mias ryggsäck'`, [tur]))
    const id = (await som(MIA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Med storlek') as id`, [tur]))).rows[0].id
    const imall = await som(MIA, (tx) => tx.query<{ storlek: string | null }>(`select storlek from public.packmallrader where mall_id = $1 and namn = 'Mias ryggsäck'`, [id]))
    expect(imall.rows).toEqual([{ storlek: 'L' }])
    const t2 = await skapaTur(MIA, 'Storleksturen')
    await som(MIA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [id, t2]))
    const iTur = await som(MIA, (tx) => tx.query<{ storlek: string | null }>(`select storlek from public.packrader where tur_id = $1 and namn = 'Mias ryggsäck'`, [t2]))
    expect(iTur.rows).toEqual([{ storlek: 'L' }])
    // Samma regel som i förrådet: ingen tom storlek och högst 12 tecken, i båda tabellerna.
    const rad = `where tur_id = $1 and namn = 'Mias ryggsäck'`
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packrader set storlek = '  ' ${rad}`, [t2])))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packrader set storlek = 'XXXXXXXXXXXXX' ${rad}`, [t2])))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packmallrader set storlek = ' ' where mall_id = $1 and namn = 'Mias ryggsäck'`, [id])))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packmallrader set storlek = 'XXXXXXXXXXXXX' where mall_id = $1 and namn = 'Mias ryggsäck'`, [id])))
    // En rad som alla ska ha delas av alla och har ingen storlek.
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packrader set storlek = 'M' where tur_id = $1 and alla`, [t2])))
    await forvantaFel(som(MIA, (tx) => tx.query(`update public.packmallrader set storlek = 'M' where mall_id = $1 and alla`, [id])))
    // En läsare och den som inte är med sätter ingen storlek i turen.
    expect((await som(OLLE, (tx) => tx.query(`update public.packrader set storlek = 'S' where tur_id = $1`, [tur]))).affectedRows).toBe(0)
    expect((await som(PIA, (tx) => tx.query(`update public.packrader set storlek = 'S' where tur_id = $1`, [tur]))).affectedRows).toBe(0)
    await som(MIA, (tx) => tx.query(`update public.packrader set storlek = null where tur_id = $1`, [tur]))
    await som(MIA, (tx) => tx.query('delete from public.packmallar where id = $1', [id]))
    await som(MIA, (tx) => tx.query('delete from public.turer where id = $1', [t2]))
  })

  it('ägaren byter namn på och tar bort sin mall, och raderna försvinner med den', async () => {
    const m = await som(MIA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Tillfällig') as id`, [tur]))
    const id = m.rows[0].id
    expect((await som(MIA, (tx) => tx.query(`update public.packmallar set namn = 'Tillfällig 2' where id = $1`, [id]))).affectedRows).toBe(1)
    expect((await som(MIA, (tx) => tx.query('delete from public.packmallar where id = $1', [id]))).affectedRows).toBe(1)
    expect((await db.query('select 1 from public.packmallrader where mall_id = $1', [id])).rows).toHaveLength(0)
  })

  it('en mall läggs sist i en tur: det jag bar bär jag, det gemensamma bär ingen', async () => {
    const m = await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1 and namn = 'Fjällen'`, [MIA])
    await som(MIA, (tx) => tx.query(`insert into public.packrader (tur_id, namn, sortering) values ($1, 'Finns redan', 5)`, [nyTur]))
    const n = await som(MIA, (tx) => tx.query<{ n: number }>('select public.anvand_packmall($1, $2) as n', [m.rows[0].id, nyTur]))
    expect(n.rows[0].n).toBe(3)
    const miaNy = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [nyTur, MIA])).rows[0].id
    expect((await rader(nyTur)).rows).toEqual([
      { namn: 'Finns redan', bars_av: null, alla: false, gemensam: false, vikt_g: null },
      { namn: 'Mias ryggsäck', bars_av: miaNy, alla: false, gemensam: false, vikt_g: 1200 },
      { namn: 'Tält', bars_av: null, alla: false, gemensam: true, vikt_g: 1800 },
      { namn: 'Sovsäck', bars_av: null, alla: true, gemensam: false, vikt_g: 1000 },
    ])
    // Min dunsäck blir min modell på raden, inte allas.
    const s = await db.query<{ deltagare_id: string; namn: string; vikt_g: number; packad: boolean }>(
      `select s.deltagare_id, s.namn, s.vikt_g, s.packad from public.packstatus s join public.packrader r on r.id = s.packrad_id
       where r.tur_id = $1`,
      [nyTur],
    )
    expect(s.rows).toEqual([{ deltagare_id: miaNy, namn: 'Mias dunsäck', vikt_g: 800, packad: false }])
  })

  it('en redigerare lägger sin egen mall i turen, men en läsare och den som inte är med får inte', async () => {
    const nm = await som(NILS, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Nils lista') as id`, [tur]))
    const fore = (await rader(nyTur)).rows.length
    expect((await som(NILS, (tx) => tx.query<{ n: number }>('select public.anvand_packmall($1, $2) as n', [nm.rows[0].id, nyTur]))).rows[0].n).toBe(3)
    expect((await rader(nyTur)).rows.length).toBe(fore + 3)

    const om = await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1`, [OLLE])
    await forvantaFel(som(OLLE, (tx) => tx.query('select public.anvand_packmall($1, $2)', [om.rows[0].id, nyTur])))
    const pm = await som(PIA, (tx) => tx.query<{ id: string }>(`insert into public.packmallar (namn) values ('Pias egen') returning id`))
    await forvantaFel(som(PIA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [pm.rows[0].id, nyTur])))
    expect((await rader(nyTur)).rows.length).toBe(fore + 3)
  })

  it('man kan inte lägga någon annans mall i en tur', async () => {
    const m = await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1 and namn = 'Fjällen'`, [MIA])
    const fore = (await rader(nyTur)).rows.length
    await forvantaFel(som(NILS, (tx) => tx.query('select public.anvand_packmall($1, $2)', [m.rows[0].id, nyTur])))
    expect((await rader(nyTur)).rows.length).toBe(fore)
  })

  it('den som tas bort ur turen kan inte längre spara eller lägga till mallar där, men behåller sina mallar', async () => {
    const nm = (await db.query<{ id: string }>(`select id from public.packmallar where user_id = $1 and namn = 'Nils lista'`, [NILS])).rows[0].id
    await som(MIA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [nyTur, NILS]))
    const fore = (await rader(nyTur)).rows.length
    await forvantaFel(som(NILS, (tx) => tx.query(`select public.spara_packmall($1, 'Efteråt')`, [nyTur])))
    await forvantaFel(som(NILS, (tx) => tx.query('select public.anvand_packmall($1, $2)', [nm, nyTur])))
    expect((await rader(nyTur)).rows.length).toBe(fore)
    expect((await som(NILS, (tx) => tx.query<{ namn: string }>('select namn from public.packmallar'))).rows).toEqual([{ namn: 'Nils lista' }])
  })

  it('en mall finns kvar när turen tas bort, och försvinner med kontot', async () => {
    await som(MIA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect((await som(MIA, (tx) => tx.query(`select fran_tur_namn from public.packmallar where namn = 'Fjällen'`))).rows).toEqual([{ fran_tur_namn: 'Kungsleden' }])
    await db.query('delete from auth.users where id = $1', [OLLE])
    expect((await db.query('select 1 from public.packmallar where user_id = $1', [OLLE])).rows).toHaveLength(0)
    expect((await db.query('select 1 from public.packmallrader where user_id = $1', [OLLE])).rows).toHaveLength(0)
  })

  it('anon når ingenting', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.packmallar')))
    await forvantaFel(somAnon((tx) => tx.query('select id from public.packmallrader')))
  })
})

describe('att göra i turen', () => {
  // Egna användare: Ulla äger turen, Vide är redigerare, Wiktor läsare och Xavi är inte med.
  const ULLA = '00000000-0000-0000-0000-0000000000d1'
  const VIDE = '00000000-0000-0000-0000-0000000000d2'
  const WIKTOR = '00000000-0000-0000-0000-0000000000d3'
  const XAVI = '00000000-0000-0000-0000-0000000000d4'
  let tur: string
  let annanTur: string
  let ulla: string
  let wiktor: string
  let hund: string
  let wiktorsUppgift: string

  const ny = (vem: string, text: string, ansvarig: string | null = null, t = tur) =>
    som(vem, (tx) => tx.query<{ id: string }>('insert into public.uppgifter (tur_id, text, ansvarig) values ($1, $2, $3) returning id', [t, text, ansvarig]))

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${ULLA}', 'ulla@exempel.se'), ('${VIDE}', 'vide@exempel.se'), ('${WIKTOR}', 'wiktor@exempel.se'), ('${XAVI}', 'xavi@exempel.se');`,
    )
    tur = await skapaTur(ULLA, 'Uppgiftstur')
    const kod = await kodFor(tur)
    await som(VIDE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(WIKTOR, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    ulla = d.rows.find((r) => r.user_id === ULLA)!.id
    wiktor = d.rows.find((r) => r.user_id === WIKTOR)!.id
    await som(ULLA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [wiktor]))
    hund = (await som(ULLA, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Otto', 'hund') returning id`, [tur]))).rows[0].id
    annanTur = await skapaTur(XAVI, 'Någon annans tur')
    wiktorsUppgift = (await ny(ULLA, 'Köp gas', wiktor)).rows[0].id
  })

  it('alla i turen ser uppgifterna, men inte den som inte är med', async () => {
    for (const vem of [ULLA, VIDE, WIKTOR]) expect((await som(vem, (tx) => tx.query('select id from public.uppgifter where tur_id = $1', [tur]))).rows.length, vem).toBeGreaterThan(0)
    expect((await som(XAVI, (tx) => tx.query('select id from public.uppgifter where tur_id = $1', [tur]))).rows).toHaveLength(0)
  })

  it('ägare och redigerare lägger till, ändrar och tar bort, men inte en läsare eller någon utanför', async () => {
    const id = (await ny(VIDE, 'Boka stugor')).rows[0].id
    expect((await som(VIDE, (tx) => tx.query(`update public.uppgifter set klart_till = '2027-07-01', ansvarig = $2 where id = $1`, [id, ulla]))).affectedRows).toBe(1)
    await forvantaFel(ny(WIKTOR, 'Läsarens uppgift'))
    await forvantaFel(ny(XAVI, 'Inbrytarens uppgift'))
    expect((await som(WIKTOR, (tx) => tx.query(`update public.uppgifter set text = 'Ändrad' where id = $1`, [id]))).affectedRows).toBe(0)
    expect((await som(XAVI, (tx) => tx.query(`delete from public.uppgifter where id = $1`, [id]))).affectedRows).toBe(0)
    expect((await som(ULLA, (tx) => tx.query('delete from public.uppgifter where id = $1', [id]))).affectedRows).toBe(1)
  })

  it('texten får inte vara tom eller för lång, och den ansvarige måste vara en person i samma tur', async () => {
    await forvantaFel(ny(ULLA, '  '))
    await forvantaFel(ny(ULLA, 'a'.repeat(201)))
    await forvantaFel(ny(ULLA, 'Hunden ansvarar', hund))
    const annan = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1', [annanTur])).rows[0].id
    await forvantaFel(ny(ULLA, 'Fel tur', annan))
    // Samma regler när en befintlig uppgift ändras.
    await forvantaFel(som(ULLA, (tx) => tx.query('update public.uppgifter set ansvarig = $1 where id = $2', [hund, wiktorsUppgift])))
    await forvantaFel(som(ULLA, (tx) => tx.query('update public.uppgifter set ansvarig = $1 where id = $2', [annan, wiktorsUppgift])))
  })

  it('ingen kan flytta en uppgift till en tur där hen inte får ändra', async () => {
    await forvantaFel(som(ULLA, (tx) => tx.query('update public.uppgifter set tur_id = $1 where id = $2', [annanTur, wiktorsUppgift])))
  })

  it('en läsare ändrar inte klar direkt och tar inte bort, inte ens sin egen uppgift, men en redigerare tar bort', async () => {
    expect((await som(WIKTOR, (tx) => tx.query('update public.uppgifter set klar = true where id = $1', [wiktorsUppgift]))).affectedRows).toBe(0)
    expect((await som(WIKTOR, (tx) => tx.query('delete from public.uppgifter where id = $1', [wiktorsUppgift]))).affectedRows).toBe(0)
    const id = (await ny(ULLA, 'Tillfällig')).rows[0].id
    expect((await som(VIDE, (tx) => tx.query('delete from public.uppgifter where id = $1', [id]))).affectedRows).toBe(1)
  })

  it('den ansvarige, även en läsare, bockar av sin egen uppgift men ingen annans', async () => {
    const r = await som(WIKTOR, (tx) => tx.query<{ ok: boolean }>('select public.bocka_uppgift($1, true) as ok', [wiktorsUppgift]))
    expect(r.rows[0].ok).toBe(true)
    expect((await db.query<{ klar: boolean }>('select klar from public.uppgifter where id = $1', [wiktorsUppgift])).rows[0].klar).toBe(true)
    const ullas = (await ny(ULLA, 'Skriv ut kartan', ulla)).rows[0].id
    expect((await som(WIKTOR, (tx) => tx.query<{ ok: boolean }>('select public.bocka_uppgift($1, true) as ok', [ullas]))).rows[0].ok).toBe(false)
    expect((await som(XAVI, (tx) => tx.query<{ ok: boolean }>('select public.bocka_uppgift($1, true) as ok', [ullas]))).rows[0].ok).toBe(false)
    expect((await db.query<{ klar: boolean }>('select klar from public.uppgifter where id = $1', [ullas])).rows[0].klar).toBe(false)
  })

  it('den som tas bort ur turen förlorar åtkomsten och uppgiften blir utan ansvarig', async () => {
    await som(ULLA, (tx) => tx.query('delete from public.deltagare where id = $1', [wiktor]))
    expect((await db.query<{ ansvarig: string | null }>('select ansvarig from public.uppgifter where id = $1', [wiktorsUppgift])).rows[0].ansvarig).toBeNull()
    expect((await som(WIKTOR, (tx) => tx.query('select id from public.uppgifter where tur_id = $1', [tur]))).rows).toHaveLength(0)
    expect((await som(WIKTOR, (tx) => tx.query<{ ok: boolean }>('select public.bocka_uppgift($1, false) as ok', [wiktorsUppgift]))).rows[0].ok).toBe(false)
  })

  it('en person som blir hund slutar vara ansvarig', async () => {
    const p = (await som(ULLA, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Kim', 'person') returning id`, [tur]))).rows[0].id
    const id = (await ny(ULLA, 'Kims uppgift', p)).rows[0].id
    await som(ULLA, (tx) => tx.query(`update public.deltagare set typ = 'hund' where id = $1`, [p]))
    expect((await db.query<{ ansvarig: string | null }>('select ansvarig from public.uppgifter where id = $1', [id])).rows[0].ansvarig).toBeNull()
  })

  it('uppgifterna försvinner med turen, och anon når ingenting', async () => {
    await forvantaFel(somAnon((tx) => tx.query('select id from public.uppgifter')))
    await forvantaFel(somAnon((tx) => tx.query('select public.bocka_uppgift($1, true)', [wiktorsUppgift])))
    await som(ULLA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    expect((await db.query('select 1 from public.uppgifter where tur_id = $1', [tur])).rows).toHaveLength(0)
  })

  it('ligger i Realtime med replica identity default', async () => {
    const p = await db.query(`select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'uppgifter'`)
    expect(p.rows).toHaveLength(1)
    // En borttagning skickar bara id, eftersom Realtime skickar borttagningar till alla som lyssnar.
    const r = await db.query<{ r: string }>(`select relreplident as r from pg_class where oid = 'public.uppgifter'::regclass`)
    expect(r.rows[0].r).toBe('d')
  })
})

describe('omröstningar i turen', () => {
  // Egna användare: Olga äger turen, Per är redigerare, Rita läsare och Sven är inte med.
  const OLGA = '00000000-0000-0000-0000-0000000006b1'
  const PER = '00000000-0000-0000-0000-0000000006b2'
  const RITA = '00000000-0000-0000-0000-0000000006b3'
  const SVEN = '00000000-0000-0000-0000-0000000006b4'
  const DATUM = [
    { avresa: '2027-07-01', hemkomst: '2027-07-05', dagar: 4 },
    { avresa: '2027-08-01', hemkomst: '2027-08-05' },
  ]
  const PLATSER = [{ namn: ' Sarek ', kommentar: '' }, { namn: 'Padjelanta', kommentar: 'Stugor hela vägen' }]
  const deltagare: Record<string, string> = {}
  let tur: string
  let datum: string
  let alternativ: string[]

  const skapa = (vem: string, sort: string, val: unknown, fraga = 'När går vi?', t = tur) =>
    som(vem, (tx) => tx.query<{ id: string }>('select public.skapa_omrostning($1, $2, $3, $4) as id', [t, sort, fraga, JSON.stringify(val)])).then((r) => r.rows[0].id)
  const rosta = (vem: string, a: string, svar: string | null) =>
    som(vem, (tx) => tx.query<{ ok: boolean }>('select public.rosta($1, $2) as ok', [a, svar])).then((r) => r.rows[0].ok)
  const avsluta = (vem: string, o: string, val: string | null) =>
    som(vem, (tx) => tx.query<{ ok: boolean }>('select public.avsluta_omrostning($1, $2) as ok', [o, val])).then((r) => r.rows[0].ok)
  const oppna = (vem: string, o: string) => som(vem, (tx) => tx.query<{ ok: boolean }>('select public.oppna_omrostning($1) as ok', [o])).then((r) => r.rows[0].ok)
  const alternativen = async (o: string) =>
    (await db.query<{ id: string }>('select id from public.omrostningsalternativ where omrostning_id = $1 order by sortering', [o])).rows.map((r) => r.id)
  const svaren = async (a: string) =>
    Object.fromEntries((await db.query<{ deltagare_id: string; svar: string }>('select deltagare_id, svar from public.omrostningssvar where alternativ_id = $1', [a])).rows.map((r) => [r.deltagare_id, r.svar]))

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${OLGA}', 'olga@exempel.se'), ('${PER}', 'per@exempel.se'), ('${RITA}', 'rita@exempel.se'), ('${SVEN}', 'sven@exempel.se');`)
    tur = await skapaTur(OLGA, 'Rösttur')
    const kod = await kodFor(tur)
    for (const vem of [PER, RITA]) await som(vem, (tx) => tx.query('select public.ga_med($1)', [kod]))
    for (const r of (await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])).rows) deltagare[r.user_id] = r.id
    await som(OLGA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [deltagare[RITA]]))
    datum = await skapa(OLGA, 'datum', DATUM)
    alternativ = await alternativen(datum)
  })

  it('ägare och redigerare skapar, men inte en läsare eller någon utanför', async () => {
    const id = await skapa(PER, 'plats', PLATSER, ' Vart går vi? ')
    expect((await db.query('select fraga, avslutad, valt from public.omrostningar where id = $1', [id])).rows).toEqual([{ fraga: 'Vart går vi?', avslutad: null, valt: null }])
    expect((await db.query('select namn, kommentar from public.omrostningsalternativ where omrostning_id = $1 order by sortering', [id])).rows).toEqual([
      { namn: 'Sarek', kommentar: null },
      { namn: 'Padjelanta', kommentar: 'Stugor hela vägen' },
    ])
    for (const vem of [RITA, SVEN]) await forvantaFel(skapa(vem, 'plats', PLATSER))
  })

  it('alla andra med konto i turen, även en läsare, får en notis utan mejl, som försvinner med omröstningen', async () => {
    const id = await skapa(PER, 'plats', PLATSER, 'Stuga eller tält?')
    const om = async () =>
      (await db.query<{ user_id: string }>('select user_id, typ, text, lank, fran_user_id, mejl from public.notiser where nyckel = $1 order by user_id', [`omrostning:${id}`])).rows
    const namn = (await db.query<{ namn: string }>('select public.profilnamn($1) as namn', [PER])).rows[0].namn
    const notis = { typ: 'omrostning', text: `${namn} vill att ni röstar i Rösttur: Stuga eller tält?`, lank: `/tur/${tur}#omrostningar`, fran_user_id: PER, mejl: null }
    expect(await om()).toEqual([OLGA, RITA].map((user_id) => ({ user_id, ...notis })))
    // Bara mottagaren själv ser den.
    expect((await som(RITA, (tx) => tx.query('select 1 from public.notiser where nyckel = $1', [`omrostning:${id}`]))).rows).toHaveLength(1)
    expect((await som(SVEN, (tx) => tx.query('select 1 from public.notiser where nyckel = $1', [`omrostning:${id}`]))).rows).toHaveLength(0)
    // En annan omröstning samma dag ger en egen notis, och de påverkar inte varandra.
    const annan = await skapa(PER, 'plats', PLATSER)
    await som(OLGA, (tx) => tx.query('delete from public.omrostningar where id = $1', [annan]))
    expect(await om()).toHaveLength(2)
    await som(OLGA, (tx) => tx.query('delete from public.omrostningar where id = $1', [id]))
    expect(await om()).toHaveLength(0)
  })

  it('högst fem notiser per dygn från samma person, i alla turer tillsammans, och omröstningen skapas ändå', async () => {
    await db.query(`delete from public.notiser where typ = 'omrostning'`)
    const antal = async () => (await db.query(`select 1 from public.notiser where typ = 'omrostning' and user_id = $1`, [RITA])).rows.length
    const andra = await skapaTur(OLGA, 'A'.repeat(80))
    const kod = await kodFor(andra)
    await som(RITA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    for (let i = 0; i < 3; i++) await skapa(OLGA, 'plats', PLATSER, `Fråga ${i}`)
    // Långa namn och frågor ryms.
    for (let i = 0; i < 3; i++) expect(await skapa(OLGA, 'plats', PLATSER, 'f'.repeat(120), andra)).toBeTruthy()
    expect(await antal()).toBe(5)
    // En annan person når fram, och nästa dygn också samma person.
    await skapa(PER, 'plats', PLATSER)
    expect(await antal()).toBe(6)
    await db.query(`update public.notiser set skapad = now() - interval '25 hours' where typ = 'omrostning'`)
    await skapa(OLGA, 'plats', PLATSER)
    expect(await antal()).toBe(7)
    // Den som tas bort ur turen förlorar notiserna om den och får inga nya.
    await som(OLGA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [andra, RITA]))
    await skapa(OLGA, 'plats', PLATSER, 'Efteråt', andra)
    expect((await db.query('select 1 from public.notiser where tur_id = $1 and user_id = $2', [andra, RITA])).rows).toHaveLength(0)
  })

  it('en deltagare utan konto och en hund med konto får ingen notis, och turen går att radera med notiser kvar', async () => {
    const t = await skapaTur(OLGA, 'Med hund')
    const kod = await kodFor(t)
    for (const vem of [PER, RITA]) await som(vem, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await db.query(`update public.deltagare set typ = 'hund' where tur_id = $1 and user_id = $2`, [t, PER])
    await som(OLGA, (tx) => tx.query(`insert into public.deltagare (tur_id, namn) values ($1, 'Utan konto')`, [t]))
    await db.query(`delete from public.notiser where typ = 'omrostning'`)
    await skapa(OLGA, 'plats', PLATSER, 'Vart?', t)
    expect((await db.query(`select user_id from public.notiser where typ = 'omrostning'`)).rows).toEqual([{ user_id: RITA }])
    await som(OLGA, (tx) => tx.query('delete from public.turer where id = $1', [t]))
    expect((await db.query(`select 1 from public.notiser where tur_id = $1`, [t])).rows).toHaveLength(0)
  })

  it('stoppar fel antal alternativ, fel sort och ogiltiga datum, och sparar då ingenting', async () => {
    const antal = async () => (await db.query('select 1 from public.omrostningar where tur_id = $1', [tur])).rows.length
    const fore = await antal()
    const fel: [string, unknown, string?][] = [
      ['plats', [PLATSER[0]]],
      ['plats', Array.from({ length: 9 }, (_, i) => ({ namn: `Led ${i}` }))],
      ['plats', { namn: 'Sarek' }],
      ['plats', null],
      ['plats', [PLATSER[0], { namn: '  ' }]],
      ['plats', DATUM],
      ['datum', PLATSER],
      ['datum', [DATUM[0], { avresa: '2027-08-05', hemkomst: '2027-08-01' }]],
      ['datum', [DATUM[0], { avresa: '2027-08-01', hemkomst: '2027-08-02', dagar: 3 }]],
      ['datum', [DATUM[0], { avresa: '2027-08-01' }]],
      ['datum', [DATUM[0], { avresa: '2027-08-01', hemkomst: 'infinity' }]],
      ['datum', [DATUM[0], { ...DATUM[1], dagar: 0 }]],
      ['datum', [DATUM[0], { avresa: '2027-08-01', hemkomst: '2027-09-30', dagar: 31 }]],
      ['datum', [DATUM[0], { ...DATUM[1], namn: 'Sarek' }]],
      ['plats', [PLATSER[0], { namn: 'Sarek', avresa: '2027-08-01' }]],
      ['plats', [PLATSER[0], { namn: 'a'.repeat(81) }]],
      ['plats', [PLATSER[0], { namn: 'Sarek', kommentar: 'a'.repeat(201) }]],
      ['annat', PLATSER],
      ['plats', PLATSER, '  '],
      ['plats', PLATSER, 'a'.repeat(121)],
    ]
    for (const [sort, val, fraga] of fel) await forvantaFel(skapa(OLGA, sort, val, fraga))
    expect(await antal()).toBe(fore)
    // Åtta alternativ går, och sorten eget.
    expect(await alternativen(await skapa(OLGA, 'eget', Array.from({ length: 8 }, (_, i) => ({ namn: `Val ${i}` })), 'Stuga eller tält?'))).toHaveLength(8)
  })

  it('en tur har högst 30 omröstningar', async () => {
    const t = await skapaTur(OLGA, 'Många frågor')
    await db.query(`insert into public.omrostningar (tur_id, typ, fraga) select $1, 'eget', 'Fråga ' || n from generate_series(1, 29) n`, [t])
    await skapa(OLGA, 'plats', PLATSER, 'Den trettionde', t)
    await forvantaFel(skapa(OLGA, 'plats', PLATSER, 'En för mycket', t))
  })

  it('alla i turen, även en läsare, svarar för sig själva, ändrar sig och tar bort svaret', async () => {
    expect(await rosta(RITA, alternativ[0], 'passar')).toBe(true)
    expect(await rosta(RITA, alternativ[0], 'kanske')).toBe(true)
    expect(await rosta(PER, alternativ[0], 'passar_inte')).toBe(true)
    expect(await rosta(PER, alternativ[1], 'passar')).toBe(true)
    expect(await svaren(alternativ[0])).toEqual({ [deltagare[RITA]]: 'kanske', [deltagare[PER]]: 'passar_inte' })
    expect(await rosta(PER, alternativ[1], null)).toBe(true)
    expect(await svaren(alternativ[1])).toEqual({})
    await forvantaFel(rosta(PER, alternativ[1], 'ja'))
    expect(await rosta(SVEN, alternativ[0], 'passar')).toBe(false)
  })

  it('alla i turen ser omröstningen och svaren, men inte den som inte är med', async () => {
    for (const tabell of ['omrostningar', 'omrostningsalternativ', 'omrostningssvar']) {
      const se = async (vem: string) => (await som(vem, (tx) => tx.query(`select 1 from public.${tabell} where tur_id = $1`, [tur]))).rows.length
      for (const vem of [OLGA, PER, RITA]) expect(await se(vem), tabell).toBeGreaterThan(0)
      expect(await se(SVEN), tabell).toBe(0)
      await forvantaFel(somAnon((tx) => tx.query(`select 1 from public.${tabell}`)))
    }
  })

  it('ingen, inte ens ägaren, skriver direkt i tabellerna', async () => {
    const fragor = [
      `insert into public.omrostningar (tur_id, typ, fraga) values ('${tur}', 'eget', 'Utan alternativ')`,
      `update public.omrostningar set fraga = 'Ändrad' where id = '${datum}'`,
      `insert into public.omrostningsalternativ (omrostning_id, tur_id, typ, avresa, hemkomst, sortering) values ('${datum}', '${tur}', 'datum', '2027-09-01', '2027-09-02', 3)`,
      `update public.omrostningsalternativ set avresa = '2027-07-02' where id = '${alternativ[0]}'`,
      `delete from public.omrostningsalternativ where id = '${alternativ[0]}'`,
      `insert into public.omrostningssvar (alternativ_id, deltagare_id, tur_id, svar) values ('${alternativ[1]}', '${deltagare[RITA]}', '${tur}', 'passar')`,
      `update public.omrostningssvar set svar = 'passar' where deltagare_id = '${deltagare[RITA]}'`,
      `delete from public.omrostningssvar where deltagare_id = '${deltagare[RITA]}'`,
    ]
    for (const fraga of fragor) await forvantaFel(som(OLGA, (tx) => tx.query(fraga)))
  })

  it('ägare och redigerare avslutar med ett eget alternativ, och då går det inte att svara förrän den öppnas igen', async () => {
    const annat = (await alternativen(await skapa(OLGA, 'plats', PLATSER)))[0]
    for (const vem of [RITA, SVEN]) expect(await avsluta(vem, datum, alternativ[0])).toBe(false)
    await forvantaFel(avsluta(OLGA, datum, annat))
    expect(await avsluta(PER, datum, alternativ[0])).toBe(true)
    const rad = async () => (await db.query<{ stangd: boolean; valt: string | null }>('select avslutad is not null as stangd, valt from public.omrostningar where id = $1', [datum])).rows[0]
    expect(await rad()).toEqual({ stangd: true, valt: alternativ[0] })
    const fore = await svaren(alternativ[0])
    expect(await rosta(RITA, alternativ[0], 'passar')).toBe(false)
    expect(await rosta(RITA, alternativ[0], null)).toBe(false)
    expect(await svaren(alternativ[0])).toEqual(fore)
    for (const vem of [RITA, SVEN]) expect(await oppna(vem, datum)).toBe(false)
    expect(await oppna(OLGA, datum)).toBe(true)
    expect(await rad()).toEqual({ stangd: false, valt: null })
    expect(await rosta(RITA, alternativ[0], 'passar')).toBe(true)
    // Valet går att ändra i en avslutad omröstning, utan att tiden den avslutades ändras.
    await avsluta(OLGA, datum, alternativ[0])
    await db.query(`update public.omrostningar set avslutad = '2027-01-01' where id = $1`, [datum])
    await avsluta(OLGA, datum, alternativ[1])
    expect((await db.query(`select avslutad = '2027-01-01' as samma, valt from public.omrostningar where id = $1`, [datum])).rows).toEqual([{ samma: true, valt: alternativ[1] }])
    // Går också att avsluta utan att välja.
    expect(await avsluta(OLGA, datum, null)).toBe(true)
    expect(await oppna(OLGA, datum)).toBe(true)
  })

  it('bara ägare och redigerare tar bort, också en avslutad med valt alternativ, och allt i den försvinner', async () => {
    const id = await skapa(OLGA, 'plats', PLATSER)
    const [a] = await alternativen(id)
    await rosta(RITA, a, 'passar')
    await avsluta(OLGA, id, a)
    const taBort = async (vem: string) => (await som(vem, (tx) => tx.query('delete from public.omrostningar where id = $1', [id]))).affectedRows
    expect(await taBort(RITA)).toBe(0)
    expect(await taBort(SVEN)).toBe(0)
    expect(await taBort(PER)).toBe(1)
    expect(await alternativen(id)).toEqual([])
    expect(await svaren(a)).toEqual({})
  })

  it('en kopierad tur får inga omröstningar', async () => {
    const kopia = (await som(OLGA, (tx) => tx.query<{ id: string }>('select public.kopiera_tur($1, $2, null) as id', [tur, 'Kopia']))).rows[0].id
    expect((await db.query('select 1 from public.omrostningar where tur_id = $1', [kopia])).rows).toHaveLength(0)
  })

  it('en hund svarar inte, och svaren försvinner när en person blir hund', async () => {
    const [a] = await alternativen(await skapa(OLGA, 'plats', PLATSER))
    await rosta(PER, a, 'passar')
    await som(OLGA, (tx) => tx.query(`update public.deltagare set typ = 'hund' where id = $1`, [deltagare[PER]]))
    expect(await svaren(a)).toEqual({})
    expect(await rosta(PER, a, 'passar')).toBe(false)
    await som(OLGA, (tx) => tx.query(`update public.deltagare set typ = 'person' where id = $1`, [deltagare[PER]]))
  })

  it('den som tas bort ur turen förlorar åtkomsten och svaren, även i en avslutad omröstning', async () => {
    await rosta(RITA, alternativ[0], 'passar')
    await rosta(PER, alternativ[0], 'kanske')
    await avsluta(OLGA, datum, alternativ[0])
    await som(OLGA, (tx) => tx.query('delete from public.deltagare where id = $1', [deltagare[RITA]]))
    expect(await svaren(alternativ[0])).toEqual({ [deltagare[PER]]: 'kanske' })
    await oppna(OLGA, datum)
    expect(await rosta(RITA, alternativ[0], 'passar')).toBe(false)
    for (const tabell of ['omrostningar', 'omrostningsalternativ', 'omrostningssvar']) expect((await som(RITA, (tx) => tx.query(`select 1 from public.${tabell} where tur_id = $1`, [tur]))).rows, tabell).toHaveLength(0)
  })

  it('en borttagen redigerare kan inte längre skapa, avsluta, öppna eller ta bort', async () => {
    const t = await skapaTur(OLGA, 'Kort tur')
    const kod = await kodFor(t)
    await som(RITA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const id = await skapa(RITA, 'plats', PLATSER, 'Vart?', t)
    await som(OLGA, (tx) => tx.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [t, RITA]))
    await forvantaFel(skapa(RITA, 'plats', PLATSER, 'Igen?', t))
    expect(await avsluta(RITA, id, null)).toBe(false)
    expect(await oppna(RITA, id)).toBe(false)
    expect((await som(RITA, (tx) => tx.query('delete from public.omrostningar where id = $1', [id]))).affectedRows).toBe(0)
  })

  it('ett konto som är ensamt i en tur med ett valt alternativ går att radera', async () => {
    const t = await skapaTur(SVEN, 'Svens tur')
    const id = await skapa(SVEN, 'plats', PLATSER, 'Vart?', t)
    const [a] = await alternativen(id)
    await rosta(SVEN, a, 'passar')
    await avsluta(SVEN, id, a)
    await db.query('delete from auth.users where id = $1', [SVEN])
    expect((await db.query('select 1 from public.omrostningar where id = $1', [id])).rows).toHaveLength(0)
  })

  it('svaren försvinner med kontot och allt försvinner med turen', async () => {
    await db.query('delete from auth.users where id = $1', [PER])
    expect(await svaren(alternativ[0])).toEqual({})
    await avsluta(OLGA, datum, alternativ[0])
    await som(OLGA, (tx) => tx.query('delete from public.turer where id = $1', [tur]))
    for (const tabell of ['omrostningar', 'omrostningsalternativ', 'omrostningssvar']) expect((await db.query(`select 1 from public.${tabell} where tur_id = $1`, [tur])).rows, tabell).toHaveLength(0)
  })

  it('sorterna och svaren i databasen är desamma som i appen', async () => {
    const nycklar = async (villkor: string) =>
      [...(await db.query<{ def: string }>('select pg_get_constraintdef(oid) as def from pg_constraint where conname = $1', [villkor])).rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])
    expect(await nycklar('omrostningar_typ_check')).toEqual(OMROSTNINGSTYPER.map((t) => t.varde))
    expect(await nycklar('omrostningssvar_svar_check')).toEqual(SVARSVAL.map((s) => s.varde))
  })

  it('omröstningarna och svaren ligger i Realtime, och en borttagning skickar bara nyckeln', async () => {
    const p = await db.query<{ t: string }>(`select tablename as t from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'omrostning%' order by 1`)
    expect(p.rows.map((r) => r.t)).toEqual(['omrostningar', 'omrostningssvar'])
    const r = await db.query<{ r: string }>(`select distinct relreplident as r from pg_class where relname in ('omrostningar', 'omrostningssvar')`)
    expect(r.rows).toEqual([{ r: 'd' }])
  })
})

describe('mejl', () => {
  // Egna användare: Ada och Bo har bekräftade adresser, Obekräftad har det inte.
  const ADA = '00000000-0000-0000-0000-0000000005a1'
  const BO = '00000000-0000-0000-0000-0000000005a2'
  const OBEKRAFTAD = '00000000-0000-0000-0000-0000000005a3'

  beforeAll(async () => {
    await db.exec(`
      insert into auth.users (id, email) values ('${ADA}', 'ada@exempel.se'), ('${BO}', 'bo@exempel.se');
      insert into auth.users (id, email, email_confirmed_at) values ('${OBEKRAFTAD}', 'ny@exempel.se', null);
    `)
  })

  /** En notis som databasen skapar, som triggrarna gör. Ger mejlstatusen. */
  async function notis(till: string, typ = 'tillagd_i_tur') {
    const r = await db.query<{ id: string; mejl: string | null }>(`insert into public.notiser (user_id, typ, text) values ($1, $2, 'Oscar lade till dig i Sarek') returning id, mejl`, [till, typ])
    return r.rows[0]
  }

  const avregKod = async (vem: string) => (await db.query<{ kod: string }>('select public.avregistreringskod($1) as kod', [vem])).rows[0].kod

  it('ger notisen ska för en bekräftad adress, och hoppar över obekräftade och sorter som inte mejlas', async () => {
    expect((await notis(ADA)).mejl).toBe('ska')
    expect((await notis(OBEKRAFTAD)).mejl).toBe('hoppas_over')
    expect((await notis(ADA, 'gick_med')).mejl).toBeNull()
  })

  it('sparar ett val som appen gör: ändrar raden utan user_id, och skapar den när den saknas', async () => {
    const andra = (pa: boolean) => som(OBEKRAFTAD, (tx) => tx.query(`update public.notisinstallningar set mejl_vanforfragan = ${pa} where user_id = '${OBEKRAFTAD}' returning user_id`))
    expect((await andra(false)).rows).toEqual([])
    await som(OBEKRAFTAD, (tx) => tx.query(`insert into public.notisinstallningar (user_id, mejl_vanforfragan) values ('${OBEKRAFTAD}', false)`))
    expect((await andra(true)).rows).toEqual([{ user_id: OBEKRAFTAD }])
    // upsert från appen skriver också user_id, och det nekar databasen. Därför används den inte.
    await forvantaFel(
      som(OBEKRAFTAD, (tx) =>
        tx.query(`insert into public.notisinstallningar (user_id, mejl_vanforfragan) values ('${OBEKRAFTAD}', false) on conflict (user_id) do update set user_id = excluded.user_id, mejl_vanforfragan = excluded.mejl_vanforfragan`),
      ),
    )
    await db.query(`delete from public.notisinstallningar where user_id = '${OBEKRAFTAD}'`)
  })

  it('följer inställningen per sort, och bara ägaren läser och ändrar sina inställningar', async () => {
    await som(BO, (tx) => tx.query(`insert into public.notisinstallningar (user_id, mejl_tillagd_i_tur) values ('${BO}', false)`))
    expect((await notis(BO)).mejl).toBe('hoppas_over')
    expect((await notis(BO, 'vanforfragan')).mejl).toBe('ska')
    expect((await som(ADA, (tx) => tx.query(`select * from public.notisinstallningar where user_id = '${BO}'`))).rows).toEqual([])
    const andrade = await som(ADA, (tx) => tx.query(`update public.notisinstallningar set mejl_tillagd_i_tur = true where user_id = '${BO}'`))
    expect(andrade.affectedRows).toBe(0)
    await forvantaFel(som(ADA, (tx) => tx.query(`insert into public.notisinstallningar (user_id) values ('${OBEKRAFTAD}')`)))
    // Avregistreringen och koden går inte att ändra direkt.
    await forvantaFel(som(BO, (tx) => tx.query(`update public.notisinstallningar set avregistrerad = null where user_id = '${BO}'`)))
    await forvantaFel(som(BO, (tx) => tx.query(`update public.notisinstallningar set avregistreringskod = 'x' where user_id = '${BO}'`)))
    // Mejlstatusen på notiserna går inte heller att ändra.
    await forvantaFel(som(BO, (tx) => tx.query(`update public.notiser set mejl = 'ska' where user_id = '${BO}'`)))
  })

  it('avregistrera fungerar utan inloggning, bara med rätt kod och bara för den personen', async () => {
    const kod = await avregKod(ADA)
    expect(kod).toMatch(/^[0-9a-f]{48}$/)
    expect(await kanAnropa('anon', 'public.avregistrera(text)')).toBe(true)
    const fel = kod.slice(0, -1) + (kod.endsWith('0') ? '1' : '0')
    await somAnon((tx) => tx.query(`select public.avregistrera('fel')`))
    await somAnon((tx) => tx.query('select public.avregistrera($1)', [fel]))
    expect((await db.query(`select 1 from public.notisinstallningar where avregistrerad is not null and user_id = '${ADA}'`)).rows).toHaveLength(0)
    await somAnon((tx) => tx.query('select public.avregistrera($1)', [kod]))
    const r = await db.query<{ user_id: string }>(`select user_id from public.notisinstallningar where avregistrerad is not null and user_id in ('${ADA}', '${BO}')`)
    expect(r.rows).toEqual([{ user_id: ADA }])
    expect((await notis(ADA)).mejl).toBe('hoppas_over')
    // anon når inget annat.
    await forvantaFel(somAnon((tx) => tx.query('select * from public.notisinstallningar')))
    await forvantaFel(somAnon((tx) => tx.query('select public.mejl_pa_igen()')))
    // Slå på igen, bara för sig själv.
    await som(BO, (tx) => tx.query('select public.mejl_pa_igen()'))
    expect((await db.query(`select 1 from public.notisinstallningar where avregistrerad is not null and user_id = '${ADA}'`)).rows).toHaveLength(1)
    await som(ADA, (tx) => tx.query('select public.mejl_pa_igen()'))
    expect((await notis(ADA)).mejl).toBe('ska')
  })

  it('kön hoppar över lästa, dolda och avregistrerade notiser och ger bara bekräftade adresser, och bara service_role når den', async () => {
    expect(await kanAnropa('authenticated', 'public.mejlko(integer)')).toBe(false)
    expect(await kanAnropa('authenticated', 'public.mejl_markera(uuid, boolean)')).toBe(false)
    for (const f of ['public.mejlko(integer)', 'public.mejl_markera(uuid, boolean)']) {
      const r = await db.query<{ ok: boolean }>("select has_function_privilege('service_role', $1, 'execute') as ok", [f])
      expect(r.rows[0].ok, f).toBe(true)
    }
    const last = await notis(ADA)
    await db.query('update public.notiser set last = now() where id = $1', [last.id])
    const dold = await notis(ADA, 'vanforfragan')
    const ko = await db.query<{ id: string; epost: string; kod: string }>('select * from public.mejlko(50)')
    const ids = ko.rows.map((r) => r.id)
    expect(ids).not.toContain(last.id)
    expect(ids).not.toContain(dold.id)
    const adresser = ko.rows.map((r) => r.epost)
    expect(adresser).toContain('ada@exempel.se')
    expect(adresser).not.toContain('ny@exempel.se')
    const ada = ko.rows.find((r) => r.epost === 'ada@exempel.se')!
    expect(ada.kod).toBe(await avregKod(ADA))
    expect((await db.query<{ mejl: string }>('select mejl from public.notiser where id = $1', [last.id])).rows[0].mejl).toBe('hoppas_over')
    // Raderna är lämnade: ett anrop till får dem inte igen.
    expect((await db.query('select * from public.mejlko(50)')).rows).toEqual([])
    expect((await db.query<{ mejl: string }>('select mejl from public.notiser where id = $1', [ada.id])).rows[0].mejl).toBe('skickas')
    await db.query('select public.mejl_markera($1, true)', [ada.id])
    expect((await db.query<{ mejl: string }>('select mejl from public.notiser where id = $1', [ada.id])).rows[0].mejl).toBe('skickat')
    // Ett skickat mejl går inte att markera om.
    await db.query('select public.mejl_markera($1, false)', [ada.id])
    expect((await db.query<{ mejl: string }>('select mejl from public.notiser where id = $1', [ada.id])).rows[0].mejl).toBe('skickat')
    for (const r of ko.rows.filter((x) => x.id !== ada.id)) await db.query('select public.mejl_markera($1, true)', [r.id])
  })

  it('försöker ett misslyckat mejl igen högst tre gånger, och en lämnad notis som aldrig besvarades igen', async () => {
    const n = await notis(ADA)
    for (let i = 0; i < 3; i++) {
      const ko = await db.query<{ id: string }>('select id from public.mejlko(50)')
      expect(ko.rows.map((r) => r.id), `försök ${i + 1}`).toContain(n.id)
      for (const r of ko.rows) await db.query('select public.mejl_markera($1, $2)', [r.id, r.id !== n.id])
    }
    expect((await db.query<{ id: string }>('select id from public.mejlko(50)')).rows.map((r) => r.id)).not.toContain(n.id)
    expect((await db.query<{ mejl: string }>('select mejl from public.notiser where id = $1', [n.id])).rows[0].mejl).toBe('hoppas_over')
    // Lämnad för elva minuter sedan utan svar: försöks igen.
    const h = await notis(ADA)
    expect((await db.query<{ id: string }>('select id from public.mejlko(50)')).rows.map((r) => r.id)).toContain(h.id)
    await db.query(`update public.notiser set mejl_lamnad = now() - interval '11 minutes' where id = $1`, [h.id])
    expect((await db.query<{ id: string }>('select id from public.mejlko(50)')).rows.map((r) => r.id)).toContain(h.id)
    await db.query('select public.mejl_markera($1, true)', [h.id])
  })

  it('kontrollerar valen och adressen igen när mejlet ska skickas', async () => {
    const n = await notis(ADA)
    await som(ADA, (tx) => tx.query(`insert into public.notisinstallningar (user_id, mejl_tillagd_i_tur) values ('${ADA}', false) on conflict (user_id) do update set mejl_tillagd_i_tur = false`))
    expect((await db.query<{ id: string }>('select id from public.mejlko(50)')).rows.map((r) => r.id)).not.toContain(n.id)
    await som(ADA, (tx) => tx.query(`update public.notisinstallningar set mejl_tillagd_i_tur = true where user_id = '${ADA}'`))
    const m = await notis(ADA)
    await db.query(`update auth.users set email_confirmed_at = null where id = '${ADA}'`)
    expect((await db.query<{ id: string }>('select id from public.mejlko(50)')).rows.map((r) => r.id)).not.toContain(m.id)
    await db.query(`update auth.users set email_confirmed_at = now() where id = '${ADA}'`)
  })

  it('stoppar de spärrade kolumnerna också när raden skapas, och mejlkolumnerna på notiserna', async () => {
    const DORA = '00000000-0000-0000-0000-0000000005a5'
    await db.query(`insert into auth.users (id, email) values ($1, 'dora@exempel.se')`, [DORA])
    await forvantaFel(som(DORA, (tx) => tx.query(`insert into public.notisinstallningar (user_id, avregistrerad) values ('${DORA}', now())`)))
    await forvantaFel(som(DORA, (tx) => tx.query(`insert into public.notisinstallningar (user_id, avregistreringskod) values ('${DORA}', 'kand')`)))
    await forvantaFel(som(DORA, (tx) => tx.query(`update public.notiser set mejl_forsok = 0 where user_id = '${DORA}'`)))
    await forvantaFel(som(DORA, (tx) => tx.query(`update public.notiser set mejl_lamnad = null where user_id = '${DORA}'`)))
    expect(await kanAnropa('authenticated', 'public.avregistrera(text)')).toBe(true)
  })

  it('byter koden när mejlen slås på igen, så att en gammal länk inte stänger av dem', async () => {
    const FIA = '00000000-0000-0000-0000-0000000005a6'
    await db.query(`insert into auth.users (id, email) values ($1, 'fia@exempel.se')`, [FIA])
    const gammal = await avregKod(FIA)
    await somAnon((tx) => tx.query('select public.avregistrera($1)', [gammal]))
    await som(FIA, (tx) => tx.query('select public.mejl_pa_igen()'))
    const ny = await avregKod(FIA)
    expect(ny).not.toBe(gammal)
    await somAnon((tx) => tx.query('select public.avregistrera($1)', [gammal]))
    expect((await db.query(`select 1 from public.notisinstallningar where user_id = '${FIA}' and avregistrerad is not null`)).rows).toEqual([])
  })

  it('skickar högst tio mejl per dygn till samma person, misslyckade inräknade', async () => {
    const CILLA = '00000000-0000-0000-0000-0000000005a4'
    await db.query(`insert into auth.users (id, email) values ($1, 'cilla@exempel.se')`, [CILLA])
    const status: (string | null)[] = []
    for (let i = 0; i < 12; i++) status.push((await notis(CILLA)).mejl)
    expect(status.filter((s) => s === 'ska')).toHaveLength(10)
    expect(status.slice(10)).toEqual(['hoppas_over', 'hoppas_over'])
    // Misslyckas alla tio räknas de ändå, så att nästa omgång inte ger tio till.
    const ko = await db.query<{ id: string; epost: string }>('select id, epost from public.mejlko(50)')
    for (const r of ko.rows) await db.query('select public.mejl_markera($1, $2)', [r.id, r.epost !== 'cilla@exempel.se'])
    expect((await notis(CILLA)).mejl).toBe('hoppas_over')
  })

  it('jobbet schemaläggs och anropar funktionen bara när något väntar och Vault har adressen och hemligheten', async () => {
    expect((await db.query<{ command: string }>(`select command from cron.job where jobname = 'skicka-mejl'`)).rows).toEqual([{ command: 'select public.kor_mejlko()' }])
    await db.exec('delete from net.anrop')
    await db.query('select public.kor_mejlko()')
    expect((await db.query('select * from net.anrop')).rows).toHaveLength(0)
    await db.exec(`insert into vault.decrypted_secrets values ('skicka_mejl_url', 'https://exempel.supabase.co/functions/v1/skicka-mejl'), ('cron_hemlighet', 'hemligt')`)
    await db.query('select public.kor_mejlko()')
    const anrop = await db.query<{ url: string; headers: { Authorization: string } }>('select url, headers from net.anrop')
    expect(anrop.rows).toEqual([{ url: 'https://exempel.supabase.co/functions/v1/skicka-mejl', headers: expect.objectContaining({ Authorization: 'Bearer hemligt' }) }])
    await db.exec(`update public.notiser set mejl = 'skickat' where mejl in ('ska', 'fel'); delete from net.anrop`)
    await db.query('select public.kor_mejlko()')
    expect((await db.query('select * from net.anrop')).rows).toHaveLength(0)
  })

  it('har en kolumn för varje mejlval i appen (MEJLVAL i src/moduler/konto/logik/mejl.ts)', async () => {
    const r = await db.query<{ k: string }>(`select column_name as k from information_schema.columns where table_schema = 'public' and table_name = 'notisinstallningar'`)
    expect(r.rows.map((x) => x.k)).toEqual(expect.arrayContaining(MEJLVAL.map((m) => m.nyckel)))
  })

  it('inställningarna försvinner med kontot', async () => {
    await db.query('delete from auth.users where id = $1', [BO])
    expect((await db.query(`select 1 from public.notisinstallningar where user_id = '${BO}'`)).rows).toEqual([])
  })
})

describe('påminnelser', () => {
  // Pia äger turen och Per är med. Ulf är inte med.
  const PIA = '00000000-0000-0000-0000-0000000006a1'
  const PER = '00000000-0000-0000-0000-0000000006a2'
  const ULF = '00000000-0000-0000-0000-0000000006a3'
  let tur: string
  let IDAG: string
  let OM1: string
  const idag = async () => (await db.query<{ d: string }>(`select to_char((now() at time zone 'Europe/Stockholm')::date, 'YYYY-MM-DD') as d`)).rows[0].d
  const om = async (dagar: number) => (await db.query<{ d: string }>(`select to_char((now() at time zone 'Europe/Stockholm')::date + $1::int, 'YYYY-MM-DD') as d`, [dagar])).rows[0].d

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${PIA}', 'pia@exempel.se'), ('${PER}', 'per@exempel.se'), ('${ULF}', 'ulf@exempel.se')`)
    tur = await skapaTur(PIA, 'Padjelanta')
    const kod = await kodFor(tur)
    await som(PER, (tx) => tx.query('select public.ga_med($1)', [kod]))
    IDAG = await idag()
    OM1 = await om(1)
  })

  const notiser = async (vem: string, typ: string) =>
    (await db.query<{ text: string; lank: string; mejl: string | null }>('select text, lank, mejl from public.notiser where user_id = $1 and typ = $2 order by skapad', [vem, typ])).rows

  it('är personliga: A ser inte B:s påminnelser och kan inte koppla en till en tur hen inte är med i', async () => {
    await som(PER, (tx) => tx.query(`insert into public.paminnelser (tur_id, text, datum) values ($1, 'Boka tåget', $2)`, [tur, OM1]))
    expect((await som(PIA, (tx) => tx.query('select * from public.paminnelser'))).rows).toEqual([])
    expect((await som(PER, (tx) => tx.query('select text from public.paminnelser'))).rows).toEqual([{ text: 'Boka tåget' }])
    await forvantaFel(som(ULF, (tx) => tx.query(`insert into public.paminnelser (tur_id, text, datum) values ($1, 'Smyg', $2)`, [tur, OM1])))
    await forvantaFel(som(ULF, (tx) => tx.query(`insert into public.paminnelser (user_id, text, datum) values ('${PER}', 'Åt någon annan', $1)`, [OM1])))
    const andrade = await som(PIA, (tx) => tx.query(`update public.paminnelser set text = 'Hackad' where user_id = '${PER}'`))
    expect(andrade.affectedRows).toBe(0)
    await forvantaFel(som(PER, (tx) => tx.query(`update public.paminnelser set skickad = now()`)))
    await forvantaFel(somAnon((tx) => tx.query('select * from public.paminnelser')))
  })

  it('blir en notis den valda dagen, en gång, och jobbet går inte att anropa från appen', async () => {
    expect(await kanAnropa('authenticated', 'public.dagliga_paminnelser()')).toBe(false)
    await som(PIA, (tx) => tx.query(`insert into public.paminnelser (text, datum) values ('Köp gas', $1)`, [IDAG]))
    await db.query('select public.dagliga_paminnelser()')
    await db.query('select public.dagliga_paminnelser()')
    const r = await notiser(PIA, 'paminnelse')
    expect(r).toEqual([{ text: 'Påminnelse: Köp gas', lank: '/hem', mejl: 'ska' }])
    // Pers påminnelse är till i morgon och har inte kommit än.
    expect(await notiser(PER, 'paminnelse')).toEqual([])
  })

  it('påminner en vecka och en dag före avresan, en gång, och inte den som har lämnat turen', async () => {
    await db.query('update public.turer set avresa = $1 where id = $2', [await om(7), tur])
    await db.query('select public.dagliga_paminnelser()')
    await db.query('select public.dagliga_paminnelser()')
    // Nya användare utan sparade val får mejlen före avresan (20261207100000_installningar).
    for (const vem of [PIA, PER]) expect(await notiser(vem, 'auto_paminnelse'), vem).toEqual([{ text: 'Padjelanta börjar om en vecka.', lank: `/tur/${tur}`, mejl: 'ska' }])
    expect(await notiser(ULF, 'auto_paminnelse')).toEqual([])
    // Per lämnar. Hans påminnelse finns kvar utan turen, och han får inget när turen börjar i morgon.
    await db.query('delete from public.deltagare where tur_id = $1 and user_id = $2', [tur, PER])
    expect((await db.query<{ tur_id: string | null }>(`select tur_id from public.paminnelser where user_id = '${PER}'`)).rows).toEqual([{ tur_id: null }])
    await db.query('update public.turer set avresa = $1 where id = $2', [await om(1), tur])
    await db.query('select public.dagliga_paminnelser()')
    expect((await notiser(PIA, 'auto_paminnelse')).map((n) => n.text)).toEqual(['Padjelanta börjar om en vecka.', 'I morgon börjar Padjelanta.'])
    // Notiserna om turen försvann när han lämnade den, som för alla notiser om en tur.
    expect(await notiser(PER, 'auto_paminnelse')).toEqual([])
  })

  it('mejlar inte automatiska påminnelser till den som har stängt av dem', async () => {
    await som(PIA, (tx) => tx.query(`insert into public.notisinstallningar (user_id, mejl_auto_paminnelser) values ('${PIA}', false)`))
    await db.query('update public.turer set avresa = $1 where id = $2', [await om(7), tur])
    await db.query(`delete from public.notiser where user_id = '${PIA}' and typ = 'auto_paminnelse'`)
    await db.query('select public.dagliga_paminnelser()')
    expect((await notiser(PIA, 'auto_paminnelse')).map((n) => n.mejl)).toEqual(['hoppas_over'])
    await som(PIA, (tx) => tx.query(`update public.notisinstallningar set mejl_auto_paminnelser = true where user_id = '${PIA}'`))
  })
  it('påminner igen när avresan flyttas, men inte när dagarna eller reservdagarna ändras', async () => {
    await db.query('update public.turer set avresa = $1 where id = $2', [await om(7), tur])
    await db.query('select public.dagliga_paminnelser()')
    await db.query('update public.turer set dagar = dagar + 2, reservdagar = reservdagar + 1 where id = $1', [tur])
    await db.query('select public.dagliga_paminnelser()')
    expect((await notiser(PIA, 'auto_paminnelse')).map((n) => n.text)).toEqual(['Padjelanta börjar om en vecka.'])
    // Påminnelsen gällde ett tidigare datum (turen flyttades en vecka framåt efter att den kom). Inför det nya datumet
    // kommer en ny.
    await db.query(`update public.notiser set nyckel = replace(nyckel, $1, $2) where user_id = $3`, [await om(7), await om(0), PIA])
    await db.query('select public.dagliga_paminnelser()')
    expect((await notiser(PIA, 'auto_paminnelse')).map((n) => n.text)).toEqual(['Padjelanta börjar om en vecka.', 'Padjelanta börjar om en vecka.'])
  })

  it('städar lästa notiser äldre än 90 dagar och dolda förfrågningar äldre än 30 dagar', async () => {
    const gammal = await db.query<{ id: string }>(`insert into public.notiser (user_id, typ, text, last, skapad) values ('${PIA}', 'gick_med', 'Gammal', now() - interval '91 days', now() - interval '100 days') returning id`)
    const oläst = await db.query<{ id: string }>(`insert into public.notiser (user_id, typ, text, skapad) values ('${PIA}', 'gick_med', 'Oläst', now() - interval '100 days') returning id`)
    const dold = await db.query<{ id: string }>(`insert into public.notiser (user_id, typ, text, skapad) values ('${PIA}', 'vanforfragan', 'Dold', now() - interval '31 days') returning id`)
    await db.query('select public.dagliga_paminnelser()')
    const kvar = await db.query<{ id: string }>('select id from public.notiser where id = any($1)', [[gammal.rows[0].id, oläst.rows[0].id, dold.rows[0].id]])
    expect(kvar.rows.map((r) => r.id)).toEqual([oläst.rows[0].id])
  })

  it('schemaläggs kl. 05.00 UTC, och påminnelserna försvinner med kontot', async () => {
    expect((await db.query(`select schedule, command from cron.job where jobname = 'paminnelser'`)).rows).toEqual([{ schedule: '0 5 * * *', command: 'select public.dagliga_paminnelser()' }])
    await db.query('delete from auth.users where id = $1', [PER])
    expect((await db.query(`select 1 from public.paminnelser where user_id = '${PER}'`)).rows).toEqual([])
  })
})

describe('kopiera en tur', () => {
  const KA = '00000000-0000-0000-0000-0000000001b1'
  const KB = '00000000-0000-0000-0000-0000000001b2'
  const KC = '00000000-0000-0000-0000-0000000001b3'
  const KUTOM = '00000000-0000-0000-0000-0000000001b4'
  let tur: string
  let ka: string
  let kb: string

  const kopiera = (vem: string, kalla: string, namn = 'Fjälltur 2027', avresa: string | null = '2027-08-02') =>
    som(vem, (tx) => tx.query<{ id: string }>('select public.kopiera_tur($1, $2, $3) as id', [kalla, namn, avresa])).then((r) => r.rows[0].id)
  const rader = (sql: string, t: string) => db.query(sql, [t]).then((r) => r.rows)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${KA}', 'ka@exempel.se'), ('${KB}', 'kb@exempel.se'), ('${KC}', 'kc@exempel.se'), ('${KUTOM}', 'kutom@exempel.se');`,
    )
    tur = await skapaTur(KA, 'Kungsleden 2026')
    await som(KA, (tx) => tx.query(`update public.turer set destination = 'Abisko', avresa = '2026-08-03', hemkomst = '2026-08-09', dagar = 5 where id = $1`, [tur]))
    const kod = await kodFor(tur)
    await som(KB, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(KC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const d = await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [tur])
    ka = d.rows.find((x) => x.user_id === KA)!.id
    kb = d.rows.find((x) => x.user_id === KB)!.id
    const kc = d.rows.find((x) => x.user_id === KC)!.id
    await som(KA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [kc]))

    await som(KA, async (tx) => {
      await tx.query(`insert into public.etapper (tur_id, dag, fran, till, km, natt, boende, bokad, linje, led) values ($1, 1, 'Abisko', 'Abiskojaure', 15, 'Abiskojaure', 'stuga', true, '[[18.79, 68.35], [18.59, 68.29]]', 'Kungsleden')`, [tur])
      await tx.query(`insert into public.packrader (tur_id, namn, bars_av) values ($1, 'Annas tält', $2), ($1, 'Bertils kamera', $3)`, [tur, ka, kb])
      await tx.query(`insert into public.packrader (tur_id, namn, gemensam, bars_av) values ($1, 'Kök', true, $2)`, [tur, kb])
      await tx.query(`insert into public.packrader (tur_id, namn) values ($1, 'Karta')`, [tur])
      const alla = await tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, alla) values ($1, 'Sovsäck', true) returning id`, [tur])
      await tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad, namn, vikt_g) values ($1, $2, $3, true, 'Min dunsäck', 900), ($1, $4, $3, true, 'Bertils säck', 1200)`, [alla.rows[0].id, ka, tur, kb])
      const vara = await tx.query<{ id: string }>(`insert into public.varor (tur_id, namn, kcal_per_100g, ansvarig) values ($1, 'Havregryn', 370, $2) returning id`, [tur, kb])
      const ratt = await tx.query<{ id: string }>(`insert into public.ratter (tur_id, namn) values ($1, 'Gröt') returning id`, [tur])
      await tx.query(`insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion) values ($1, $2, $3, 90)`, [tur, ratt.rows[0].id, vara.rows[0].id])
      const m = await tx.query<{ id: string }>(`insert into public.maltider (tur_id, dag, maltid, ratt_id, bars_av) values ($1, 1, 'frukost', $2, $3) returning id`, [tur, ratt.rows[0].id, kb])
      await tx.query(`insert into public.maltid_atare (maltid_id, deltagare_id, tur_id) values ($1, $2, $3)`, [m.rows[0].id, kb, tur])
      await tx.query(`insert into public.uppgifter (tur_id, text, ansvarig, klart_till, klar) values ($1, 'Boka stugor', $2, '2026-06-01', true)`, [tur, kb])
      await tx.query(`insert into public.anteckningar (tur_id, text) values ($1, 'Hemligt')`, [tur])
    })
    // Det som är känsligt eller hör till någon annan och aldrig ska följa med.
    await som(KB, async (tx) => {
      await tx.query('insert into public.kostbehov (deltagare_id, vegetarisk) values ($1, true)', [kb])
      const v = await tx.query<{ id: string }>('select id from public.varor where tur_id = $1', [tur])
      await tx.query('insert into public.inkop_klart (tur_id, deltagare_id, vara_id) values ($1, $2, $3)', [tur, kb, v.rows[0].id])
      await tx.query(`insert into public.anteckningar (tur_id, text, privat) values ($1, 'Bertils privata', true)`, [tur])
    })
  })

  const ingetKansligt = async (ny: string) => {
    expect(await rader('select 1 from public.kostbehov k join public.deltagare d on d.id = k.deltagare_id where d.tur_id = $1', ny)).toEqual([])
    expect(await rader('select 1 from public.inkop_klart where tur_id = $1', ny)).toEqual([])
    expect(await rader('select 1 from public.anteckningar where tur_id = $1', ny)).toEqual([])
  }

  it('ger en ny tur där den som kopierar är ensam ägare, med nya datum', async () => {
    const ny = await kopiera(KA, tur)
    expect(ny).not.toBe(tur)
    const t = await rader('select namn, destination, avresa::text, hemkomst::text, dagar from public.turer where id = $1', ny)
    expect(t).toEqual([{ namn: 'Fjälltur 2027', destination: 'Abisko', avresa: '2027-08-02', hemkomst: '2027-08-08', dagar: 5 }])
    expect(await rader('select user_id, roll from public.deltagare where tur_id = $1', ny)).toEqual([{ user_id: KA, roll: 'owner' }])
    expect(await rader('select 1 from public.inbjudningar where tur_id = $1', ny)).toHaveLength(1)
  })

  it('tar med etapperna, packlistan, maten och Att göra men inte det som hör till andra', async () => {
    const ny = await kopiera(KA, tur, 'Andra kopian')
    const jag = (await rader('select id from public.deltagare where tur_id = $1', ny))[0].id
    expect(await rader('select dag, km, bokad, linje, led from public.etapper where tur_id = $1', ny)).toEqual([
      { dag: 1, km: '15.0', bokad: false, linje: [[18.79, 68.35], [18.59, 68.29]], led: 'Kungsleden' },
    ])
    const pack = await rader('select namn, bars_av, gemensam, alla from public.packrader where tur_id = $1 order by namn', ny)
    expect(pack).toEqual([
      { namn: 'Annas tält', bars_av: jag, gemensam: false, alla: false },
      { namn: 'Karta', bars_av: null, gemensam: false, alla: false },
      { namn: 'Kök', bars_av: null, gemensam: true, alla: false },
      { namn: 'Sovsäck', bars_av: null, gemensam: false, alla: true },
    ])
    expect(await rader('select namn, vikt_g, packad from public.packstatus where tur_id = $1', ny)).toEqual([{ namn: 'Min dunsäck', vikt_g: 900, packad: false }])
    expect(await rader('select namn, ansvarig from public.varor where tur_id = $1', ny)).toEqual([{ namn: 'Havregryn', ansvarig: null }])
    const m = await rader(
      'select m.dag, m.maltid, m.bars_av, r.namn, r.tur_id = m.tur_id as samma from public.maltider m join public.ratter r on r.id = m.ratt_id where m.tur_id = $1',
      ny,
    )
    expect(m).toEqual([{ dag: 1, maltid: 'frukost', bars_av: null, namn: 'Gröt', samma: true }])
    const ingrediens = await rader('select i.gram_per_portion, v.tur_id = i.tur_id as samma from public.ingredienser i join public.varor v on v.id = i.vara_id where i.tur_id = $1', ny)
    expect(ingrediens).toEqual([{ gram_per_portion: 90, samma: true }])
    expect(await rader('select 1 from public.maltid_atare where tur_id = $1', ny)).toEqual([])
    expect(await rader('select text, ansvarig, klart_till, klar from public.uppgifter where tur_id = $1', ny)).toEqual([{ text: 'Boka stugor', ansvarig: null, klart_till: null, klar: false }])
    await ingetKansligt(ny)
  })

  it('en redigerare får med det hen själv bar och sin egen modell, inte ägarens', async () => {
    const ny = await kopiera(KB, tur, 'Bertils kopia')
    const jag = (await rader('select id from public.deltagare where tur_id = $1', ny))[0].id
    expect(await rader('select namn, bars_av from public.packrader where tur_id = $1 order by namn', ny)).toEqual([
      { namn: 'Bertils kamera', bars_av: jag },
      { namn: 'Karta', bars_av: null },
      { namn: 'Kök', bars_av: null },
      { namn: 'Sovsäck', bars_av: null },
    ])
    expect(await rader('select namn, vikt_g, packad from public.packstatus where tur_id = $1', ny)).toEqual([{ namn: 'Bertils säck', vikt_g: 1200, packad: false }])
    await ingetKansligt(ny)
  })

  it('tar med det man själv inte behöver, men inte de andras val', async () => {
    const stavar = (await som(KA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, alla) values ($1, 'Stavar', true) returning id`, [tur]))).rows[0].id
    await som(KB, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, behovs_inte) values ($1, $2, $3, true)', [stavar, kb, tur]))
    const val = (ny: string) => rader(`select s.behovs_inte, s.namn, s.packad from public.packstatus s join public.packrader r on r.id = s.packrad_id where s.tur_id = $1 and r.namn = 'Stavar'`, ny)
    expect(await val(await kopiera(KB, tur, 'Bertil utan stavar'))).toEqual([{ behovs_inte: true, namn: null, packad: false }])
    expect(await val(await kopiera(KA, tur, 'Anna med stavar'))).toEqual([])
    await som(KA, (tx) => tx.query('delete from public.packrader where id = $1', [stavar]))
  })

  it('en läsare kan kopiera turen till en egen tur, men inte ändra originalet', async () => {
    const ny = await kopiera(KC, tur, 'Cillas kopia', null)
    expect(await rader('select user_id, roll from public.deltagare where tur_id = $1', ny)).toEqual([{ user_id: KC, roll: 'owner' }])
    expect(await rader('select avresa, hemkomst from public.turer where id = $1', ny)).toEqual([{ avresa: null, hemkomst: null }])
    // Läsaren bar inget, så bara det gemensamma, det alla ska ha och det som ingen bar följer med.
    expect((await rader('select namn from public.packrader where tur_id = $1 order by namn', ny)).map((r) => r.namn)).toEqual(['Karta', 'Kök', 'Sovsäck'])
    expect(await rader('select 1 from public.packstatus where tur_id = $1', ny)).toEqual([])
    await ingetKansligt(ny)
    // Originalet är oförändrat, och läsaren kan fortfarande inte ändra det.
    expect(await rader('select bokad from public.etapper where tur_id = $1', tur)).toEqual([{ bokad: true }])
    expect(await rader('select klar from public.uppgifter where tur_id = $1', tur)).toEqual([{ klar: true }])
    expect((await rader('select namn from public.packstatus where tur_id = $1 order by namn', tur)).map((r) => r.namn)).toEqual(['Bertils säck', 'Min dunsäck'])
    const andrad = await som(KC, (tx) => tx.query('update public.etapper set km = 1 where tur_id = $1', [tur]))
    expect(andrad.affectedRows).toBe(0)
  })

  it('den som inte är med i turen kan inte kopiera den, och anon kan inte anropa funktionen', async () => {
    await forvantaFel(kopiera(KUTOM, tur))
    await forvantaFel(somAnon((tx) => tx.query('select public.kopiera_tur($1, $2, null)', [tur, 'Stöld'])))
    expect(await kanAnropa('anon', 'public.kopiera_tur(uuid, text, date)')).toBe(false)
    expect(await kanAnropa('authenticated', 'public.kopiera_tur(uuid, text, date)')).toBe(true)
  })

  it('kräver ett namn med rimlig längd, och en nekad kopia lämnar ingen tur efter sig', async () => {
    const fore = (await db.query('select count(*)::int as n from public.turer')).rows[0]
    await forvantaFel(kopiera(KA, tur, '   '))
    await forvantaFel(kopiera(KA, tur, 'x'.repeat(500)))
    expect((await db.query('select count(*)::int as n from public.turer')).rows[0]).toEqual(fore)
  })

  it('en borttagen deltagare kan inte längre kopiera turen', async () => {
    await som(KA, (tx) => tx.query('delete from public.deltagare where id = $1', [kb]))
    await forvantaFel(kopiera(KB, tur))
  })
})

describe('inställningar', () => {
  const ISA = '00000000-0000-0000-0000-0000000007a1'
  const IDA = '00000000-0000-0000-0000-0000000007a2'

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${ISA}', 'isa@exempel.se'), ('${IDA}', 'ida@exempel.se')`)
  })

  it('sparar utseendet på profilen, bara för en själv och bara giltiga val', async () => {
    await som(ISA, (tx) => tx.query(`update public.profiler set tema = 'mork' where id = '${ISA}'`))
    expect((await som(ISA, (tx) => tx.query(`select tema from public.profiler where id = '${ISA}'`))).rows).toEqual([{ tema: 'mork' }])
    expect((await som(IDA, (tx) => tx.query(`select tema from public.profiler where id = '${ISA}'`))).rows).toEqual([])
    const andrade = await som(IDA, (tx) => tx.query(`update public.profiler set tema = 'ljus' where id = '${ISA}'`))
    expect(andrade.affectedRows).toBe(0)
    await forvantaFel(som(ISA, (tx) => tx.query(`update public.profiler set tema = 'bla' where id = '${ISA}'`)))
    await som(ISA, (tx) => tx.query(`update public.profiler set tema = null where id = '${ISA}'`))
    await forvantaFel(somAnon((tx) => tx.query('select tema from public.profiler')))
  })

  it('stänger av alla mejl för den inloggade och bara den, och mejl_pa_igen slår på dem med valen kvar', async () => {
    expect(await kanAnropa('anon', 'public.stang_av_mejl()')).toBe(false)
    await forvantaFel(somAnon((tx) => tx.query('select public.stang_av_mejl()')))
    await som(IDA, (tx) => tx.query(`insert into public.notisinstallningar (user_id, mejl_vanforfragan) values ('${IDA}', false)`))
    await som(ISA, (tx) => tx.query('select public.stang_av_mejl()'))
    await som(ISA, (tx) => tx.query('select public.stang_av_mejl()'))
    const r = await db.query<{ user_id: string }>(`select user_id from public.notisinstallningar where avregistrerad is not null and user_id in ('${ISA}', '${IDA}')`)
    expect(r.rows).toEqual([{ user_id: ISA }])
    const n = await db.query<{ mejl: string }>(`insert into public.notiser (user_id, typ, text) values ($1, 'tillagd_i_tur', 'x') returning mejl`, [ISA])
    expect(n.rows[0].mejl).toBe('hoppas_over')
    await som(IDA, (tx) => tx.query('select public.stang_av_mejl()'))
    await som(IDA, (tx) => tx.query('select public.mejl_pa_igen()'))
    const val = await som(IDA, (tx) => tx.query(`select mejl_vanforfragan, avregistrerad from public.notisinstallningar where user_id = '${IDA}'`))
    expect(val.rows).toEqual([{ mejl_vanforfragan: false, avregistrerad: null }])
  })
})

describe('migreringen för kostbehov på profilen, mot befintliga deltagare', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_kostbehov_pa_profilen.sql'))!
  let gammal: PGlite
  const T = '00000000-0000-4000-8000-0000000000f1'

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    // B lades till i A:s tur innan migreringen, och Hunden och Utan konto har inget konto.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se'), ('${B}', 'bo@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Gammal tur', '${A}');
      insert into public.deltagare (tur_id, user_id, namn, roll, typ) values
        ('${T}', '${B}', 'Bo', 'editor', 'person'),
        ('${T}', null, 'Utan konto', 'editor', 'person'), ('${T}', null, 'Hunden', 'editor', 'hund');
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('döljer profilens kostbehov för alla befintliga deltagare med konto tills de själva öppnar turen', async () => {
    const r = await gammal.query<{ user_id: string; orsak: string }>(
      `select d.user_id, h.orsak from public.profilkost_dold h join public.deltagare d on d.id = h.deltagare_id order by d.user_id`,
    )
    expect(r.rows).toEqual([
      { user_id: A, orsak: 'tillagd' },
      { user_id: B, orsak: 'tillagd' },
    ])
    await gammal.exec(`insert into public.profilkostbehov (user_id, vegansk) values ('${B}', true)`)
    const somI = <R,>(vem: string, sql: string) =>
      gammal.transaction(async (tx) => {
        await tx.exec(`set local role authenticated; set local request.jwt.claim.sub = '${vem}';`)
        return (await tx.query<R>(sql)).rows
      })
    const las = (vem: string) => somI<{ fran_profil: boolean }>(vem, `select fran_profil from public.kostbehov_i_tur('${T}')`)
    expect(await las(A)).toEqual([])
    expect(await somI<{ v: boolean }>(B, `select public.visa_profilkost_i_tur('${T}') v`)).toEqual([{ v: true }])
    expect(await las(A)).toEqual([{ fran_profil: true }])
  })
})

describe('migreringen för viktgränsen, mot befintliga deltagare', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_viktgrans.sql'))!
  let gammal: PGlite

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    await gammal.exec(`
      insert into public.turer (id, namn) values ('${B}', 'Gammal tur');
      insert into public.deltagare (tur_id, namn, max_barvikt_kg) values ('${B}', 'Anna', default), ('${B}', 'Bo', 12.5);
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('tar bort de automatiska 20 kilona men behåller en gräns som någon har satt', async () => {
    const r = await gammal.query(`select namn, max_barvikt_kg from public.deltagare where namn in ('Anna', 'Bo') order by namn`)
    expect(r.rows).toEqual([{ namn: 'Anna', max_barvikt_kg: null }, { namn: 'Bo', max_barvikt_kg: '12.5' }])
  })
})

describe('migreringen för inställningar, mot befintliga rader', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_installningar.sql'))!
  let gammal: PGlite

  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
    // A har aldrig ändrat något, B har slagit på mejlen före avresan och C har stängt av vänförfrågningarna.
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se'), ('${B}', 'bo@exempel.se'), ('${C}', 'cia@exempel.se');
      insert into public.notisinstallningar (user_id, mejl_auto_paminnelser) values ('${B}', true);
      insert into public.notisinstallningar (user_id, mejl_vanforfragan) values ('${C}', false);
    `)
    await korMigreringar(gammal, (f) => f >= fil)
  })

  it('låter befintliga användare behålla sitt val för mejlen före avresan', async () => {
    const r = await gammal.query<{ user_id: string; mejl_auto_paminnelser: boolean; mejl_vanforfragan: boolean }>(
      `select user_id, mejl_auto_paminnelser, mejl_vanforfragan from public.notisinstallningar order by user_id`,
    )
    expect(r.rows).toEqual([
      { user_id: A, mejl_auto_paminnelser: false, mejl_vanforfragan: true },
      { user_id: B, mejl_auto_paminnelser: true, mejl_vanforfragan: true },
      { user_id: C, mejl_auto_paminnelser: false, mejl_vanforfragan: false },
    ])
    const a = await gammal.query<{ mejl: string }>(`insert into public.notiser (user_id, typ, text) values ($1, 'auto_paminnelse', 'x') returning mejl`, [A])
    expect(a.rows[0].mejl).toBe('hoppas_over')
  })

  it('slår på mejlen före avresan för nya användare', async () => {
    await gammal.exec(`insert into auth.users (id, email) values ('${D}', 'dan@exempel.se')`)
    const d = await gammal.query<{ mejl: string }>(`insert into public.notiser (user_id, typ, text) values ($1, 'auto_paminnelse', 'x') returning mejl`, [D])
    expect(d.rows[0].mejl).toBe('ska')
    await gammal.query(`insert into public.notisinstallningar (user_id) values ($1)`, [D])
    expect((await gammal.query<{ v: boolean }>(`select mejl_auto_paminnelser as v from public.notisinstallningar where user_id = $1`, [D])).rows).toEqual([{ v: true }])
  })
})

describe('om dig', () => {
  const OLA = '00000000-0000-0000-0000-0000000008a1'
  const OVE = '00000000-0000-0000-0000-0000000008a2'

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${OLA}', 'ola@exempel.se'), ('${OVE}', 'ove@exempel.se')`)
    // Ola och Ove är med i samma tur och är vänner, och ändå ser Ove inget av Olas Om dig.
    const tur = await skapaTur(OLA, 'Kungsleden')
    const kod = await kodFor(tur)
    await som(OVE, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await db.query(`insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))`, [OLA, OVE])
  })

  it('sparas av ägaren och syns för ingen annan, inte i samma tur och inte för en vän', async () => {
    await som(OLA, (tx) => tx.query(`update public.profiler set hemkommun = '2480', vandringsniva = 'van', modellval = 'dam' where id = '${OLA}'`))
    expect((await som(OLA, (tx) => tx.query(`select hemkommun, vandringsniva, modellval from public.profiler where id = '${OLA}'`))).rows).toEqual([
      { hemkommun: '2480', vandringsniva: 'van', modellval: 'dam' },
    ])
    expect((await som(OVE, (tx) => tx.query(`select hemkommun from public.profiler where id = '${OLA}'`))).rows).toEqual([])
    const andrade = await som(OVE, (tx) => tx.query(`update public.profiler set hemkommun = '0180' where id = '${OLA}'`))
    expect(andrade.affectedRows).toBe(0)
    await forvantaFel(somAnon((tx) => tx.query('select hemkommun from public.profiler')))
  })

  it('har samma nycklar i checkarna som i appen', async () => {
    for (const [villkor, lista] of [['profiler_vandringsniva', NIVAER], ['profiler_modellval', MODELLVAL]] as const) {
      const r = await db.query<{ def: string }>('select pg_get_constraintdef(oid) as def from pg_constraint where conname = $1', [villkor])
      expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1]), villkor).toEqual(lista.map((n) => n.nyckel))
    }
  })

  it('stoppar ogiltiga värden och går att tömma', async () => {
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.profiler set hemkommun = 'Umeå' where id = '${OLA}'`)))
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.profiler set hemkommun = '248' where id = '${OLA}'`)))
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.profiler set vandringsniva = 'expert' where id = '${OLA}'`)))
    await forvantaFel(som(OLA, (tx) => tx.query(`update public.profiler set modellval = 'barn' where id = '${OLA}'`)))
    await som(OLA, (tx) => tx.query(`update public.profiler set hemkommun = null, vandringsniva = null, modellval = null where id = '${OLA}'`))
    expect((await db.query(`select hemkommun, vandringsniva, modellval from public.profiler where id = '${OLA}'`)).rows).toEqual([
      { hemkommun: null, vandringsniva: null, modellval: null },
    ])
  })
})

describe('kostbehov på profilen', () => {
  const KIA = '00000000-0000-0000-0000-0000000009a1'
  const KAJ = '00000000-0000-0000-0000-0000000009a2'
  const KIM = '00000000-0000-0000-0000-0000000009a3'
  let tT = ''
  let tU = ''
  let kiaT = ''
  let kiaU = ''

  type Rad = { deltagare_id: string; vegetarisk: boolean; utan: string[]; fran_profil: boolean }
  const iTur = async (vem: string, tur: string) =>
    (await som(vem, (tx) => tx.query<Rad>('select deltagare_id, vegetarisk, utan, fran_profil from public.kostbehov_i_tur($1) order by deltagare_id', [tur]))).rows
  const deltagareFor = async (tur: string, vem: string) =>
    (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, vem])).rows[0].id

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${KIA}', 'kia@exempel.se'), ('${KAJ}', 'kaj@exempel.se'), ('${KIM}', 'kim@exempel.se')`)
    // Kaj äger T och U, och Kia är med i båda. Kim är inte med i någon.
    tT = await skapaTur(KAJ, 'Tur T')
    tU = await skapaTur(KAJ, 'Tur U')
    for (const tur of [tT, tU]) {
      const kod = await kodFor(tur)
      await som(KIA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    }
    kiaT = await deltagareFor(tT, KIA)
    kiaU = await deltagareFor(tU, KIA)
    await som(KIA, (tx) => tx.query(`insert into public.profilkostbehov (vegetarisk, utan) values (true, '{notter}')`))
  })

  it('läses bara av ägaren direkt, inte av någon i samma tur', async () => {
    expect((await som(KIA, (tx) => tx.query('select vegetarisk from public.profilkostbehov'))).rows).toEqual([{ vegetarisk: true }])
    expect((await som(KAJ, (tx) => tx.query('select * from public.profilkostbehov'))).rows).toEqual([])
    expect((await som(KIM, (tx) => tx.query('select * from public.profilkostbehov'))).rows).toEqual([])
    const andrade = await som(KAJ, (tx) => tx.query(`update public.profilkostbehov set vegansk = true where user_id = '${KIA}'`))
    expect(andrade.affectedRows).toBe(0)
    await forvantaFel(som(KAJ, (tx) => tx.query(`insert into public.profilkostbehov (user_id) values ('${KIA}')`)))
    await forvantaFel(somAnon((tx) => tx.query('select * from public.profilkostbehov')))
  })

  it('syns för deltagarna i turen genom kostbehov_i_tur, men inte för den som inte är med', async () => {
    expect(await iTur(KAJ, tT)).toEqual([{ deltagare_id: kiaT, vegetarisk: true, utan: ['notter'], fran_profil: true }])
    expect(await iTur(KIM, tT)).toEqual([])
    expect(await kanAnropa('anon', 'public.kostbehov_i_tur(uuid)')).toBe(false)
  })

  it('har ett eget fält och de tre nya valen, som följer samma regler som resten', async () => {
    const annat = async (vem: string, tur: string) =>
      (await som(vem, (tx) => tx.query<{ annat: string | null; utan: string[] }>('select annat, utan from public.kostbehov_i_tur($1)', [tur]))).rows
    await som(KIA, (tx) => tx.query(`update public.profilkostbehov set annat = 'kiwi', utan = '{notter,baljvaxter,bovete,pinjenotter}'`))
    expect(await annat(KAJ, tT)).toEqual([{ annat: 'kiwi', utan: ['notter', 'baljvaxter', 'bovete', 'pinjenotter'] }])
    expect(await annat(KIM, tT)).toEqual([])
    // Turens egen rad går före, också för det egna fältet.
    await som(KIA, (tx) => tx.query(`insert into public.kostbehov (deltagare_id, annat) values ($1, 'paprika')`, [kiaT]))
    expect(await annat(KAJ, tT)).toEqual([{ annat: 'paprika', utan: [] }])
    const andrade = await som(KAJ, (tx) => tx.query(`update public.kostbehov set annat = 'x' where deltagare_id = $1`, [kiaT]))
    expect(andrade.affectedRows).toBe(0)
    for (const fel of ['', ' kiwi', 'x'.repeat(81)]) {
      await forvantaFel(som(KIA, (tx) => tx.query('update public.profilkostbehov set annat = $1', [fel])))
      await forvantaFel(som(KIA, (tx) => tx.query('update public.kostbehov set annat = $1 where deltagare_id = $2', [fel, kiaT])))
    }
    await som(KIA, (tx) => tx.query('delete from public.kostbehov where deltagare_id = $1', [kiaT]))
    await som(KIA, (tx) => tx.query(`update public.profilkostbehov set annat = null, utan = '{notter}'`))
  })

  it('kan döljas i en tur, bara av personen själv, och syns fortfarande i en annan tur', async () => {
    await forvantaFel(som(KAJ, (tx) => tx.query('insert into public.profilkost_dold (deltagare_id) values ($1)', [kiaT])))
    await som(KIA, (tx) => tx.query('insert into public.profilkost_dold (deltagare_id) values ($1)', [kiaT]))
    expect((await som(KAJ, (tx) => tx.query('select * from public.profilkost_dold'))).rows).toEqual([])
    expect(await iTur(KAJ, tT)).toEqual([])
    expect((await iTur(KAJ, tU)).map((r) => r.deltagare_id)).toEqual([kiaU])
    await som(KIA, (tx) => tx.query('delete from public.profilkost_dold where deltagare_id = $1', [kiaT]))
    expect((await iTur(KAJ, tT)).map((r) => r.fran_profil)).toEqual([true])
  })

  it('går efter turens egen rad, som fungerar som förut', async () => {
    await som(KIA, (tx) => tx.query(`insert into public.kostbehov (deltagare_id, vegansk, utan, samtycke_tid) values ($1, true, '{agg}', now())`, [kiaT]))
    expect(await iTur(KAJ, tT)).toEqual([{ deltagare_id: kiaT, vegetarisk: false, utan: ['agg'], fran_profil: false }])
    expect((await iTur(KAJ, tU)).map((r) => r.fran_profil)).toEqual([true])
    await som(KIA, (tx) => tx.query('delete from public.kostbehov where deltagare_id = $1', [kiaT]))
  })

  it('läses också av en läsare i turen', async () => {
    await som(KAJ, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [kiaU]))
    expect((await iTur(KIA, tU)).map((r) => r.deltagare_id)).toEqual([kiaU])
  })

  it('sätter tiden för samtycket och går inte att flytta till någon annan', async () => {
    await db.query(`update public.profilkostbehov set samtycke_tid = '2020-01-01' where user_id = $1`, [KIA])
    expect((await db.query<{ ny: boolean }>(`select samtycke_tid > '2021-01-01' as ny from public.profilkostbehov where user_id = $1`, [KIA])).rows).toEqual([{ ny: true }])
    await forvantaFel(som(KIA, (tx) => tx.query(`update public.profilkostbehov set user_id = '${KIM}' where user_id = '${KIA}'`)))
    await forvantaFel(som(KIA, (tx) => tx.query(`update public.profilkostbehov set utan = '{akta}' where user_id = '${KIA}'`)))
  })

  it('syns inte längre för turen när personen tas bort ur den, och dolda rader försvinner med deltagaren', async () => {
    await som(KIA, (tx) => tx.query('insert into public.profilkost_dold (deltagare_id) values ($1)', [kiaU]))
    await som(KAJ, (tx) => tx.query('delete from public.deltagare where id = $1', [kiaT]))
    expect(await iTur(KAJ, tT)).toEqual([])
    await som(KAJ, (tx) => tx.query('delete from public.deltagare where id = $1', [kiaU]))
    expect((await db.query('select * from public.profilkost_dold where deltagare_id = $1', [kiaU])).rows).toEqual([])
    // Kia själv når inte längre turen.
    expect(await iTur(KIA, tU)).toEqual([])
  })

  it('är dolda för en tur där en vän lade till en, tills man själv öppnar turen', async () => {
    await db.query(`insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing`, [KIA, KAJ])
    const tur = await skapaTur(KAJ, 'Tur med vän')
    await som(KAJ, (tx) => tx.query('select public.lagg_till_vanner($1, $2)', [tur, [KIA]]))
    const kia = await deltagareFor(tur, KIA)
    expect(await iTur(KAJ, tur)).toEqual([])
    expect((await som(KIA, (tx) => tx.query('select orsak from public.profilkost_dold where deltagare_id = $1', [kia]))).rows).toEqual([{ orsak: 'tillagd' }])
    // Kaj kan inte visa dem åt Kia, och funktionen gör ingenting för Kaj.
    const borta = await som(KAJ, (tx) => tx.query('delete from public.profilkost_dold where deltagare_id = $1', [kia]))
    expect(borta.affectedRows).toBe(0)
    expect((await som(KAJ, (tx) => tx.query<{ v: boolean }>('select public.visa_profilkost_i_tur($1) v', [tur]))).rows[0].v).toBe(false)
    expect(await iTur(KAJ, tur)).toEqual([])
    // Kia sätter aldrig 'tillagd' själv.
    await forvantaFel(som(KIA, (tx) => tx.query(`update public.profilkost_dold set orsak = 'tillagd' where deltagare_id = $1`, [kia])))
    // Första gången Kia öppnar turen visas de, och appen får veta det. Andra gången händer inget.
    expect((await som(KIA, (tx) => tx.query<{ v: boolean }>('select public.visa_profilkost_i_tur($1) v', [tur]))).rows[0].v).toBe(true)
    expect((await iTur(KAJ, tur)).map((r) => [r.deltagare_id, r.fran_profil])).toEqual([[kia, true]])
    expect((await som(KIA, (tx) => tx.query<{ v: boolean }>('select public.visa_profilkost_i_tur($1) v', [tur]))).rows[0].v).toBe(false)
  })

  it('ändras aldrig automatiskt när man själv har dolt dem', async () => {
    const tur = await skapaTur(KAJ, 'Tur med eget val')
    const kod = await kodFor(tur)
    await som(KIA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const kia = await deltagareFor(tur, KIA)
    await forvantaFel(som(KIA, (tx) => tx.query(`insert into public.profilkost_dold (deltagare_id, orsak) values ($1, 'tillagd')`, [kia])))
    await som(KIA, (tx) => tx.query('insert into public.profilkost_dold (deltagare_id) values ($1)', [kia]))
    expect((await som(KIA, (tx) => tx.query<{ v: boolean }>('select public.visa_profilkost_i_tur($1) v', [tur]))).rows[0].v).toBe(false)
    expect(await iTur(KAJ, tur)).toEqual([])
    expect((await som(KIA, (tx) => tx.query('select orsak from public.profilkost_dold where deltagare_id = $1', [kia]))).rows).toEqual([{ orsak: 'eget' }])
  })

  it('kan inte döljas igen av ägaren med en update av user_id', async () => {
    await db.query(`insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing`, [KIA, KAJ])
    const tur = await skapaTur(KAJ, 'Tur med update')
    await som(KAJ, (tx) => tx.query('select public.lagg_till_vanner($1, $2)', [tur, [KIA]]))
    const kia = await deltagareFor(tur, KIA)
    await som(KIA, (tx) => tx.query('select public.visa_profilkost_i_tur($1)', [tur]))
    await som(KAJ, (tx) => tx.query('update public.deltagare set user_id = user_id where id = $1', [kia]))
    expect((await iTur(KAJ, tur)).map((r) => [r.deltagare_id, r.fran_profil])).toEqual([[kia, true]])
  })

  it('ger falskt när turen har en egen rad eller profilen saknar kostbehov', async () => {
    await db.query(`insert into public.vanskap (user_a, user_b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing`, [KIM, KAJ])
    const tur = await skapaTur(KAJ, 'Tur för Kim')
    await som(KAJ, (tx) => tx.query('select public.lagg_till_vanner($1, $2)', [tur, [KIM]]))
    // Kim har inga kostbehov på profilen: döljningen tas bort, men det finns inget att säga.
    expect((await som(KIM, (tx) => tx.query<{ v: boolean }>('select public.visa_profilkost_i_tur($1) v', [tur]))).rows[0].v).toBe(false)
    expect((await som(KIM, (tx) => tx.query('select 1 from public.profilkost_dold'))).rows).toEqual([])
  })

  it('syns när man själv tar över en person utan konto, men aldrig för en person utan konto eller en hund', async () => {
    const tur = await skapaTur(KAJ, 'Tur med hund')
    const ids = await som(KAJ, (tx) =>
      tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn, typ) values ($1, 'Kia utan konto', 'person'), ($1, 'Hunden', 'hund') returning id`, [tur]),
    )
    expect(await iTur(KAJ, tur)).toEqual([])
    const kod = await kodFor(tur)
    await som(KIA, (tx) => tx.query('select public.ga_med($1, $2)', [kod, ids.rows[0].id]))
    expect((await iTur(KAJ, tur)).map((r) => [r.deltagare_id, r.fran_profil])).toEqual([[ids.rows[0].id, true]])
  })

  it('ger ingenting för en tur man inte är med i eller ett okänt id', async () => {
    expect(await iTur(KIM, tU)).toEqual([])
    expect(await iTur(KAJ, crypto.randomUUID())).toEqual([])
  })

  it('tas bort av ägaren, vilket återkallar samtycket', async () => {
    await som(KIA, (tx) => tx.query('delete from public.profilkostbehov'))
    expect((await db.query('select * from public.profilkostbehov where user_id = $1', [KIA])).rows).toEqual([])
  })
})

describe('alltid med', () => {
  const ALA = '00000000-0000-0000-0000-000000000aa1'
  const ALB = '00000000-0000-0000-0000-000000000aa2'
  const ALC = '00000000-0000-0000-0000-000000000aa3'
  let tur = ''
  let annan = ''
  let alaSak = ''

  const deltagareFor = async (t: string, vem: string) =>
    (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [t, vem])).rows[0]?.id
  const privat = async (vem: string, t: string) =>
    (await som(vem, (tx) => tx.query<{ deltagare_id: string; vikt_g: string }>('select deltagare_id, vikt_g::text from public.privat_vikt_i_tur($1) order by deltagare_id', [t]))).rows

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${ALA}', 'ala@exempel.se'), ('${ALB}', 'alb@exempel.se'), ('${ALC}', 'alc@exempel.se')`)
    // Alb äger turen och Ala är med. Alc är inte med. Ala har en egen tur som Alb inte är med i.
    tur = await skapaTur(ALB, 'Tur med privata saker')
    annan = await skapaTur(ALC, 'Alcs tur')
    const kod = await kodFor(tur)
    await som(ALA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const r = await som(ALA, (tx) =>
      tx.query<{ id: string }>(`insert into public.alltid_med (namn, typ, vikt_g) values ('Medicin', 'medicin', 40), ('Glasögon', 'ovrigt', 80), ('Plåster', 'ovrigt', null) returning id`),
    )
    alaSak = r.rows[0].id
  })

  it('syns bara för ägaren, också för ägaren av en tur där hen är med', async () => {
    expect((await som(ALA, (tx) => tx.query('select namn from public.alltid_med order by namn'))).rows.map((r) => (r as { namn: string }).namn)).toEqual(['Glasögon', 'Medicin', 'Plåster'])
    expect((await som(ALB, (tx) => tx.query('select * from public.alltid_med'))).rows).toEqual([])
    expect((await som(ALB, (tx) => tx.query(`update public.alltid_med set namn = 'x' where id = $1`, [alaSak]))).affectedRows).toBe(0)
    expect((await som(ALB, (tx) => tx.query('delete from public.alltid_med where id = $1', [alaSak]))).affectedRows).toBe(0)
    await forvantaFel(som(ALB, (tx) => tx.query(`insert into public.alltid_med (user_id, namn) values ($1, 'Smygsak')`, [ALA])))
    await forvantaFel(som(ALA, (tx) => tx.query(`update public.alltid_med set user_id = $1 where id = $2`, [ALB, alaSak])))
    await forvantaFel(somAnon((tx) => tx.query('select * from public.alltid_med')))
    await forvantaFel(somAnon((tx) => tx.query('select * from public.alltid_med_packad')))
  })

  it('bockas bara av ägaren och bara i en tur där hen är med', async () => {
    const ala = await deltagareFor(tur, ALA)
    const alb = await deltagareFor(tur, ALB)
    await som(ALA, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [alaSak, ala]))
    expect((await som(ALB, (tx) => tx.query('select * from public.alltid_med_packad'))).rows).toEqual([])
    // Alb kan inte bocka Alas sak, varken på sin egen eller på Alas deltagare.
    await forvantaFel(som(ALB, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [alaSak, alb])))
    await forvantaFel(som(ALB, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id, user_id) values ($1, $2, $3)', [alaSak, ala, ALA])))
    expect((await som(ALB, (tx) => tx.query('delete from public.alltid_med_packad'))).affectedRows).toBe(0)
    // Ala kan inte bocka på någon annans deltagare eller i en tur hen inte är med i.
    await forvantaFel(som(ALA, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [alaSak, alb])))
    const alc = await deltagareFor(annan, ALC)
    await forvantaFel(som(ALA, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [alaSak, alc])))
  })

  it('ger andra i turen bara summan av vikten, och ingen utanför turen', async () => {
    const ala = await deltagareFor(tur, ALA)
    expect(await privat(ALB, tur)).toEqual([{ deltagare_id: ala, vikt_g: '120' }])
    expect(await privat(ALA, tur)).toEqual([{ deltagare_id: ala, vikt_g: '120' }])
    expect(await privat(ALC, tur)).toEqual([])
    await forvantaFel(somAnon((tx) => tx.query('select * from public.privat_vikt_i_tur($1)', [tur])))
  })

  it('ger ingen rad för den som bara har saker utan vikt', async () => {
    const t = await skapaTur(ALC, 'Utan vikter')
    await som(ALC, (tx) => tx.query(`insert into public.alltid_med (namn) values ('Utan vikt')`))
    expect(await privat(ALC, t)).toEqual([])
  })

  it('följer inte med när turen kopieras eller sparas som packlista', async () => {
    await som(ALA, (tx) => tx.query(`select public.kopiera_tur($1, 'Kopia', null)`, [tur]))
    await som(ALA, (tx) => tx.query(`select public.spara_packmall($1, 'Min mall')`, [tur]))
    expect((await db.query(`select 1 from public.packrader where namn in ('Medicin', 'Glasögon', 'Plåster')`)).rows).toEqual([])
    expect((await db.query(`select 1 from public.packmallrader where namn in ('Medicin', 'Glasögon', 'Plåster')`)).rows).toEqual([])
  })

  it('låter ägaren ändra och ta bort sitt eget, men aldrig flytta en bock', async () => {
    const ala = await deltagareFor(tur, ALA)
    const alb = await deltagareFor(tur, ALB)
    const r = await som(ALA, (tx) => tx.query<{ id: string }>(`insert into public.alltid_med (namn, vikt_g) values ('Tillfällig', 5) returning id`))
    const sak = r.rows[0].id
    expect((await som(ALA, (tx) => tx.query(`update public.alltid_med set namn = 'Ny', vikt_g = 6 where id = $1`, [sak]))).affectedRows).toBe(1)
    await som(ALA, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [sak, ala]))
    await forvantaFel(som(ALA, (tx) => tx.query('update public.alltid_med_packad set deltagare_id = $1 where sak_id = $2', [alb, sak])))
    expect((await som(ALA, (tx) => tx.query('delete from public.alltid_med_packad where sak_id = $1', [sak]))).affectedRows).toBe(1)
    expect((await som(ALA, (tx) => tx.query('delete from public.alltid_med where id = $1', [sak]))).affectedRows).toBe(1)
    // Alb kan inte bocka sin egen sak på Alas deltagare.
    const albSak = (await som(ALB, (tx) => tx.query<{ id: string }>(`insert into public.alltid_med (namn) values ('Albs sak') returning id`))).rows[0].id
    await forvantaFel(som(ALB, (tx) => tx.query('insert into public.alltid_med_packad (sak_id, deltagare_id) values ($1, $2)', [albSak, ala])))
    await som(ALB, (tx) => tx.query('delete from public.alltid_med where id = $1', [albSak]))
  })

  it('tar bort summan när man själv lämnar turen', async () => {
    const t = await skapaTur(ALB, 'Tur att lämna')
    const kod = await kodFor(t)
    await som(ALA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await privat(ALB, t)).toHaveLength(1)
    const ala = await deltagareFor(t, ALA)
    await som(ALA, (tx) => tx.query('delete from public.deltagare where id = $1', [ala]))
    expect(await privat(ALB, t)).toEqual([])
  })

  it('har samma typer i checken som i appen', async () => {
    const r = await db.query<{ def: string }>(`select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'alltid_med_typ'`)
    expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])).toEqual(ALLTID_MED_TYPER.map((t) => t.nyckel))
  })

  it('stoppar felaktiga värden och den 51:a saken', async () => {
    for (const varden of [`('', 'ovrigt', null)`, `('${'x'.repeat(61)}', 'ovrigt', null)`, `('Mat', 'mat', null)`, `('Minus', 'ovrigt', -1)`]) {
      await forvantaFel(som(ALB, (tx) => tx.query(`insert into public.alltid_med (namn, typ, vikt_g) values ${varden}`)))
    }
    await som(ALB, (tx) => tx.query(`insert into public.alltid_med (namn) select 'Sak ' || g from generate_series(1, 50) g`))
    await forvantaFel(som(ALB, (tx) => tx.query(`insert into public.alltid_med (namn) values ('Sak 51')`)))
  })

  it('tar bort bockarna och summan när deltagaren tas bort ur turen', async () => {
    const ala = await deltagareFor(tur, ALA)
    await som(ALB, (tx) => tx.query('delete from public.deltagare where id = $1', [ala]))
    expect((await db.query('select 1 from public.alltid_med_packad where deltagare_id = $1', [ala])).rows).toEqual([])
    expect(await privat(ALB, tur)).toEqual([])
    expect(await privat(ALA, tur)).toEqual([])
  })
})

describe('Hela turen i matplanen', () => {
  const HA = '00000000-0000-0000-0000-0000000002e1'
  const HB = '00000000-0000-0000-0000-0000000002e2'
  const HC = '00000000-0000-0000-0000-0000000002e3'
  const HUTOM = '00000000-0000-0000-0000-0000000002e4'
  let tur: string
  let ratt: string
  let lasaren: string

  const rader = (sql: string, params: unknown[]) => db.query(sql, params).then((r) => r.rows)
  const lagg = (vem: string, dag: number | null, maltid: string, reservdag = false) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.maltider (tur_id, dag, reservdag, maltid, ratt_id) values ($1, $2, $3, $4, $5) returning id', [tur, dag, reservdag, maltid, ratt]),
    ).then((r) => r.rows[0].id)
  const spara = (vem: string, dag: number | null, maltid: string, delad: boolean, namn = 'Choklad') =>
    som(vem, (tx) =>
      tx.query<{ id: string }>(
        `select public.spara_egen_ratt($1::uuid, null, $2, '[{"vara": "Mjölkchoklad", "mangd": 10, "enhet": "st", "gram": 20}]'::jsonb, $3::int, $4::text, 0, false, $5) as id`,
        [tur, namn, dag, maltid, delad],
      ),
    ).then((r) => r.rows[0].id)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${HA}', 'ha@exempel.se'), ('${HB}', 'hb@exempel.se'), ('${HC}', 'hc@exempel.se'), ('${HUTOM}', 'hutom@exempel.se');`,
    )
    tur = await skapaTur(HA, 'Tur med snacks')
    await som(HA, (tx) => tx.query('update public.turer set dagar = 3, reservdagar = 1 where id = $1', [tur]))
    const kod = await kodFor(tur)
    await som(HB, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(HC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    lasaren = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, HC])).rows[0].id
    await som(HA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasaren]))
    ratt = (await som(HA, (tx) => tx.query<{ id: string }>(`insert into public.ratter (tur_id, namn) values ($1, 'Nötter') returning id`, [tur]))).rows[0].id
  })

  it('tar en rad i Hela turen utan dag, men inte med en dag, på en reservdag eller en måltid utan dag', async () => {
    const id = await lagg(HB, null, 'turen')
    expect(await rader('select dag, reservdag, maltid, delas from public.maltider where id = $1', [id])).toEqual([{ dag: null, reservdag: false, maltid: 'turen', delas: false }])
    await forvantaFel(lagg(HB, 1, 'turen'))
    await forvantaFel(lagg(HB, null, 'turen', true))
    await forvantaFel(lagg(HB, null, 'lunch'))
    await forvantaFel(lagg(HB, 1, 'fika'))
    // Vanliga måltider fungerar som förut.
    await lagg(HB, 1, 'lunch')
    await lagg(HB, 1, 'frukost', true)
  })

  it('har Hela turen i checken på maltid, så att namnet på constrainten finns kvar', async () => {
    const r = await db.query<{ def: string }>(`select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'maltider_maltid_check'`)
    expect([...r.rows[0].def.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])).toEqual(['frukost', 'lunch', 'middag', 'mellanmal', 'turen'])
  })

  it('läsaren kan inte lägga till i Hela turen, men kan ta och släppa en rad åt sig själv', async () => {
    await forvantaFel(lagg(HC, null, 'turen'))
    const id = await lagg(HA, null, 'turen')
    const tog = await som(HC, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [id]))
    expect(tog.rows[0].ok).toBe(true)
    expect(await rader('select bars_av from public.maltider where id = $1', [id])).toEqual([{ bars_av: lasaren }])
    const slappte = await som(HC, (tx) => tx.query<{ ok: boolean }>('select public.slapp_ratt($1) as ok', [id]))
    expect(slappte.rows[0].ok).toBe(true)
    // Läsaren kan inte göra raden delad.
    const andrad = await som(HC, (tx) => tx.query('update public.maltider set delas = true where id = $1', [id]))
    expect(andrad.affectedRows).toBe(0)
    // Redigeraren kan.
    const ok = await som(HB, (tx) => tx.query('update public.maltider set delas = true where id = $1', [id]))
    expect(ok.affectedRows).toBe(1)
  })

  it('ätarna fungerar på en rad i Hela turen, och en utomstående ser ingenting', async () => {
    const id = await lagg(HA, null, 'turen')
    await som(HA, (tx) => tx.query('insert into public.maltid_atare (tur_id, maltid_id, deltagare_id) values ($1, $2, $3)', [tur, id, lasaren]))
    expect(await rader('select deltagare_id from public.maltid_atare where maltid_id = $1', [id])).toEqual([{ deltagare_id: lasaren }])
    const sett = await som(HUTOM, (tx) => tx.query(`select 1 from public.maltider where tur_id = $1 and maltid = 'turen'`, [tur]))
    expect(sett.rows).toEqual([])
    await forvantaFel(lagg(HUTOM, null, 'turen'))
    await forvantaFel(spara(HUTOM, null, 'turen', true, 'Smyg'))
  })

  it('spara_egen_ratt lägger en rätt i Hela turen, delad eller per person', async () => {
    const delad = await spara(HB, null, 'turen', true)
    expect(await rader('select dag, maltid, delas from public.maltider where ratt_id = $1', [delad])).toEqual([{ dag: null, maltid: 'turen', delas: true }])
    const perPerson = await spara(HB, null, 'turen', false, 'Chips')
    expect(await rader('select delas from public.maltider where ratt_id = $1', [perPerson])).toEqual([{ delas: false }])
    // En dag på Hela turen stoppas av checken, och då sparas ingenting.
    await forvantaFel(spara(HB, 2, 'turen', true, 'Godis'))
    expect(await rader(`select 1 from public.ratter where tur_id = $1 and namn = 'Godis'`, [tur])).toEqual([])
    await forvantaFel(spara(HC, null, 'turen', true, 'Läsarens godis'))
  })

  it('Kopiera tur tar med Hela turen och delas, utan bärare och ätare', async () => {
    const id = (await spara(HA, null, 'turen', true, 'Kaffe'))
    await som(HA, (tx) => tx.query(`update public.maltider set bars_av = (select id from public.deltagare where tur_id = $1 and user_id = $2) where ratt_id = $3`, [tur, HA, id]))
    const ny = (await som(HB, (tx) => tx.query<{ id: string }>('select public.kopiera_tur($1, $2, null) as id', [tur, 'Kopia med snacks']))).rows[0].id
    const kopior = await rader(
      `select m.dag, m.reservdag, m.delas, m.bars_av, r.namn from public.maltider m join public.ratter r on r.id = m.ratt_id
        where m.tur_id = $1 and m.maltid = 'turen' order by r.namn`,
      [ny],
    )
    expect(kopior.find((k) => k.namn === 'Kaffe')).toEqual({ dag: null, reservdag: false, delas: true, bars_av: null, namn: 'Kaffe' })
    expect(kopior.filter((k) => k.namn === 'Chips')).toEqual([{ dag: null, reservdag: false, delas: false, bars_av: null, namn: 'Chips' }])
    expect(await rader('select 1 from public.maltid_atare where tur_id = $1', [ny])).toEqual([])
    // Vanliga måltider följer med som förut.
    expect(await rader(`select dag, reservdag from public.maltider where tur_id = $1 and maltid = 'frukost'`, [ny])).toEqual([{ dag: 1, reservdag: true }])
  })
})

describe('Alla delar i matplanen', () => {
  const DA = '00000000-0000-0000-0000-0000000002f1'
  const DB = '00000000-0000-0000-0000-0000000002f2'
  const DC = '00000000-0000-0000-0000-0000000002f3'
  const DUTOM = '00000000-0000-0000-0000-0000000002f4'
  let tur: string
  let ratt: string
  let agaren: string

  const rader = (sql: string, params: unknown[]) => db.query(sql, params).then((r) => r.rows)
  const lagg = (vem: string, dag: number | null, maltid: string, allaDelar: boolean) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>('insert into public.maltider (tur_id, dag, maltid, ratt_id, alla_delar) values ($1, $2, $3, $4, $5) returning id', [tur, dag, maltid, ratt, allaDelar]),
    ).then((r) => r.rows[0].id)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${DA}', 'da@exempel.se'), ('${DB}', 'db@exempel.se'), ('${DC}', 'dc@exempel.se'), ('${DUTOM}', 'dutom@exempel.se');`,
    )
    tur = await skapaTur(DA, 'Tur med delar')
    await som(DA, (tx) => tx.query('update public.turer set dagar = 3 where id = $1', [tur]))
    const kod = await kodFor(tur)
    await som(DB, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(DC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const lasaren = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, DC])).rows[0].id
    await som(DA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasaren]))
    agaren = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, DA])).rows[0].id
    ratt = (await som(DA, (tx) => tx.query<{ id: string }>(`insert into public.ratter (tur_id, namn) values ($1, 'Pasta') returning id`, [tur]))).rows[0].id
  })

  it('en rad där alla bär sin del har ingen bärare', async () => {
    const id = await lagg(DB, 1, 'middag', true)
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: true, bars_av: null }])
    // Bärare och Alla delar samtidigt stoppas av checken, både när raden läggs till och när den ändras.
    await expect(som(DB, (tx) => tx.query('insert into public.maltider (tur_id, dag, maltid, ratt_id, alla_delar, bars_av) values ($1, 1, $2, $3, true, $4)', [tur, 'lunch', ratt, agaren]))).rejects.toThrow(/maltider_alla_delar_utan_barare/)
    await expect(som(DB, (tx) => tx.query('update public.maltider set bars_av = $2 where id = $1', [id, agaren]))).rejects.toThrow(/maltider_alla_delar_utan_barare/)
    // Byta till en bärare för hela raden, och tillbaka, i samma uppdatering.
    await som(DB, (tx) => tx.query('update public.maltider set bars_av = $2, alla_delar = false where id = $1', [id, agaren]))
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: false, bars_av: agaren }])
    await som(DB, (tx) => tx.query('update public.maltider set bars_av = null, alla_delar = true where id = $1', [id]))
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: true, bars_av: null }])
  })

  it('gäller Snacks och fika per person och dag, men aldrig det som är för hela gruppen', async () => {
    const id = await lagg(DA, null, 'turen', true)
    expect(await rader('select maltid, alla_delar, delas from public.maltider where id = $1', [id])).toEqual([{ maltid: 'turen', alla_delar: true, delas: false }])
    // Kaffe för hela gruppen delas inte upp: varken som ny rad eller genom att göra en rad med Alla delar till gruppens.
    await expect(som(DA, (tx) => tx.query(`insert into public.maltider (tur_id, maltid, ratt_id, alla_delar, delas) values ($1, 'turen', $2, true, true)`, [tur, ratt]))).rejects.toThrow(/maltider_alla_delar_inte_delas/)
    await expect(som(DA, (tx) => tx.query('update public.maltider set delas = true where id = $1', [id]))).rejects.toThrow(/maltider_alla_delar_inte_delas/)
    // Byter man till hela gruppen får raden en bärare i samma uppdatering.
    await som(DA, (tx) => tx.query('update public.maltider set delas = true, alla_delar = false, bars_av = $2 where id = $1', [id, agaren]))
    expect(await rader('select alla_delar, delas, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: false, delas: true, bars_av: agaren }])
  })

  it('läsaren kan varken välja Alla delar eller ta en sådan rad åt sig själv', async () => {
    const vanlig = await lagg(DA, 2, 'lunch', false)
    const andrad = await som(DC, (tx) => tx.query('update public.maltider set alla_delar = true where id = $1', [vanlig]))
    expect(andrad.affectedRows).toBe(0)
    await forvantaFel(lagg(DC, 2, 'middag', true))
    const delad = await lagg(DA, 2, 'middag', true)
    const tog = await som(DC, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [delad]))
    expect(tog.rows[0].ok).toBe(false)
    // Inte heller ägaren tar en sådan rad med ta_ratt. Hen byter bärare för hela raden i stället.
    const agarenTog = await som(DA, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [delad]))
    expect(agarenTog.rows[0].ok).toBe(false)
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [delad])).toEqual([{ alla_delar: true, bars_av: null }])
    // En vanlig rad tar läsaren som förut.
    const tar = await som(DC, (tx) => tx.query<{ ok: boolean }>('select public.ta_ratt($1) as ok', [vanlig]))
    expect(tar.rows[0].ok).toBe(true)
  })

  it('en utomstående ser och ändrar ingenting', async () => {
    const id = await lagg(DA, 3, 'frukost', false)
    const sett = await som(DUTOM, (tx) => tx.query('select 1 from public.maltider where tur_id = $1', [tur]))
    expect(sett.rows).toEqual([])
    const andrad = await som(DUTOM, (tx) => tx.query('update public.maltider set alla_delar = true where id = $1', [id]))
    expect(andrad.affectedRows).toBe(0)
    await forvantaFel(lagg(DUTOM, 3, 'lunch', true))
  })

  it('slapp_ratt, spara_egen_ratt för hela gruppen och en borttagen ätare krockar inte med Alla delar', async () => {
    const id = await lagg(DA, 1, 'frukost', true)
    const slappt = await som(DC, (tx) => tx.query<{ ok: boolean }>('select public.slapp_ratt($1) as ok', [id]))
    expect(slappt.rows[0].ok).toBe(false)
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: true, bars_av: null }])
    await som(DA, (tx) => tx.query(`select public.spara_egen_ratt($1, null, 'Kaffe', '[]'::jsonb, null, 'turen', 0, false, true)`, [tur]))
    expect(await rader(`select m.alla_delar, m.delas from public.maltider m join public.ratter r on r.id = m.ratt_id where r.namn = 'Kaffe' and m.tur_id = $1`, [tur])).toEqual([{ alla_delar: false, delas: true }])
    // En ätare som tas bort ur turen: raden finns kvar med Alla delar.
    const utan = (await som(DA, (tx) => tx.query<{ id: string }>(`insert into public.deltagare (tur_id, namn) values ($1, 'Utan konto') returning id`, [tur]))).rows[0].id
    await som(DA, (tx) => tx.query('insert into public.maltid_atare (tur_id, maltid_id, deltagare_id) values ($1, $2, $3)', [tur, id, utan]))
    await som(DA, (tx) => tx.query('delete from public.deltagare where id = $1', [utan]))
    expect(await rader('select alla_delar, bars_av from public.maltider where id = $1', [id])).toEqual([{ alla_delar: true, bars_av: null }])
  })

  it('Kopiera tur tar med Alla delar', async () => {
    const ny = (await som(DB, (tx) => tx.query<{ id: string }>('select public.kopiera_tur($1, $2, null) as id', [tur, 'Kopia med delar']))).rows[0].id
    const gamla = await rader('select dag, maltid, alla_delar from public.maltider where tur_id = $1 order by maltid, dag, alla_delar, sortering', [tur])
    const kopior = await rader('select dag, maltid, alla_delar, bars_av from public.maltider where tur_id = $1 order by maltid, dag, alla_delar, sortering', [ny])
    expect(kopior.map(({ bars_av: _b, ...k }) => k)).toEqual(gamla)
    expect(kopior.some((k) => k.alla_delar)).toBe(true)
    expect(kopior.every((k) => k.bars_av === null)).toBe(true)
  })
})

describe('Snacks och fika per person för hela turen', () => {
  const PA = '00000000-0000-0000-0000-000000000301'
  const PB = '00000000-0000-0000-0000-000000000302'
  const PC = '00000000-0000-0000-0000-000000000303'
  const PUTOM = '00000000-0000-0000-0000-000000000304'
  let tur: string
  let ratt: string

  const rader = (sql: string, params: unknown[]) => db.query(sql, params).then((r) => r.rows)
  const spara = (vem: string, namn: string, delad: boolean, forTuren: boolean, maltid = 'turen', dag: number | null = null) =>
    som(vem, (tx) =>
      tx.query<{ id: string }>(
        `select public.spara_egen_ratt($1::uuid, null, $2, '[{"vara": "Nötter", "mangd": 200, "enhet": "g"}]'::jsonb, $3::int, $4::text, 0, false, $5, $6) as id`,
        [tur, namn, dag, maltid, delad, forTuren],
      ),
    ).then((r) => r.rows[0].id)

  beforeAll(async () => {
    await db.exec(
      `insert into auth.users (id, email) values ('${PA}', 'pa@exempel.se'), ('${PB}', 'pb@exempel.se'), ('${PC}', 'pc@exempel.se'), ('${PUTOM}', 'putom@exempel.se');`,
    )
    tur = await skapaTur(PA, 'Tur med nötter')
    await som(PA, (tx) => tx.query('update public.turer set dagar = 4 where id = $1', [tur]))
    const kod = await kodFor(tur)
    await som(PB, (tx) => tx.query('select public.ga_med($1)', [kod]))
    await som(PC, (tx) => tx.query('select public.ga_med($1)', [kod]))
    const lasaren = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, PC])).rows[0].id
    await som(PA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [lasaren]))
    ratt = (await som(PA, (tx) => tx.query<{ id: string }>(`insert into public.ratter (tur_id, namn) values ($1, 'Russin') returning id`, [tur]))).rows[0].id
  })

  it('spara_egen_ratt lägger en sak per person för hela turen i samma transaktion', async () => {
    const r = await spara(PB, 'Nötter', false, true)
    expect(await rader('select maltid, dag, delas, per_tur from public.maltider where ratt_id = $1', [r])).toEqual([{ maltid: 'turen', dag: null, delas: false, per_tur: true }])
    // Utan for_turen är det per person och dag, som förut.
    const choklad = await spara(PB, 'Choklad', false, false)
    expect(await rader('select per_tur from public.maltider where ratt_id = $1', [choklad])).toEqual([{ per_tur: false }])
    // null räknas som false.
    const godis = (
      await som(PB, (tx) => tx.query<{ id: string }>(`select public.spara_egen_ratt($1::uuid, null, 'Godis', '[]'::jsonb, null, 'turen', 0, false, false, null) as id`, [tur]))
    ).rows[0].id
    expect(await rader('select per_tur from public.maltider where ratt_id = $1', [godis])).toEqual([{ per_tur: false }])
  })

  it('läget finns bara i Hela turen och aldrig samtidigt som för hela gruppen', async () => {
    await expect(spara(PA, 'Kaffe', true, true)).rejects.toThrow(/maltider_per_tur_inte_delas/)
    expect(await rader(`select 1 from public.ratter where tur_id = $1 and namn = 'Kaffe'`, [tur])).toEqual([])
    await expect(spara(PA, 'Gröt', false, true, 'frukost', 1)).rejects.toThrow(/maltider_per_tur_bara_turen/)
    await expect(som(PA, (tx) => tx.query(`insert into public.maltider (tur_id, dag, maltid, ratt_id, per_tur) values ($1, 1, 'lunch', $2, true)`, [tur, ratt]))).rejects.toThrow(
      /maltider_per_tur_bara_turen/,
    )
    // Alla delar går med per person för hela turen.
    const id = (await som(PA, (tx) => tx.query<{ id: string }>(`insert into public.maltider (tur_id, maltid, ratt_id, per_tur, alla_delar) values ($1, 'turen', $2, true, true) returning id`, [tur, ratt]))).rows[0].id
    expect(await rader('select per_tur, alla_delar from public.maltider where id = $1', [id])).toEqual([{ per_tur: true, alla_delar: true }])
  })

  it('läsaren och en utomstående ändrar inte läget', async () => {
    const id = (await som(PA, (tx) => tx.query<{ id: string }>(`insert into public.maltider (tur_id, maltid, ratt_id) values ($1, 'turen', $2) returning id`, [tur, ratt]))).rows[0].id
    expect((await som(PC, (tx) => tx.query('update public.maltider set per_tur = true where id = $1', [id]))).affectedRows).toBe(0)
    expect((await som(PUTOM, (tx) => tx.query('update public.maltider set per_tur = true where id = $1', [id]))).affectedRows).toBe(0)
    await expect(spara(PC, 'Läsarens nötter', false, true)).rejects.toThrow()
    await expect(spara(PUTOM, 'Smyg', false, true)).rejects.toThrow()
    expect((await som(PB, (tx) => tx.query('update public.maltider set per_tur = true where id = $1', [id]))).affectedRows).toBe(1)
  })

  it('Kopiera tur tar med läget', async () => {
    const ny = (await som(PB, (tx) => tx.query<{ id: string }>('select public.kopiera_tur($1, $2, null) as id', [tur, 'Kopia med nötter']))).rows[0].id
    const kopior = await rader(
      `select r.namn, m.per_tur, m.delas from public.maltider m join public.ratter r on r.id = m.ratt_id where m.tur_id = $1 and r.namn in ('Nötter', 'Choklad') order by r.namn`,
      [ny],
    )
    expect(kopior).toEqual([
      { namn: 'Choklad', per_tur: false, delas: false },
      { namn: 'Nötter', per_tur: true, delas: false },
    ])
  })
})

describe('turen minns saken', () => {
  // Saga äger turerna, Rut är redigerare, Lars läsare. Udda är inte med.
  const SAGA = '00000000-0000-0000-0000-0000000002c1'
  const RUT = '00000000-0000-0000-0000-0000000002c2'
  const LARS = '00000000-0000-0000-0000-0000000002c3'
  const UDDA = '00000000-0000-0000-0000-0000000002c4'
  const ALLA = [SAGA, RUT, LARS, UDDA]
  let tur: string
  let gammalTur: string
  let person: Record<string, string>
  let sagasTalt: string
  let rutsTalt: string
  let sagasSack: string
  let larsSack: string
  let taltrad: string
  let sackrad: string

  const nySak = (vem: string, namn: string, vikt: number | null, kategori = 'talt') =>
    som(vem, (tx) => tx.query<{ id: string }>('insert into public.forradssaker (namn, kategori, vikt_g) values ($1, $2, $3) returning id', [namn, kategori, vikt])).then((r) => r.rows[0].id)
  const koppla = (vem: string, rad: string, t: string, sak: string) =>
    som(vem, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3) on conflict (packrad_id, user_id) do update set packrad_id = excluded.packrad_id, tur_id = excluded.tur_id, sak_id = excluded.sak_id', [rad, t, sak]))
  const kopplingar = async (rad: string) =>
    (await db.query<{ user_id: string; sak_id: string }>('select user_id, sak_id from public.packrad_sak where packrad_id = $1 order by user_id', [rad])).rows
  const rad = async (id: string) => (await db.query<{ namn: string; vikt_g: number | null; storlek: string | null }>('select namn, vikt_g, storlek from public.packrader where id = $1', [id])).rows[0]
  const nyRad = (t: string, namn: string, bar: string | null, alla = false) =>
    som(SAGA, (tx) => tx.query<{ id: string }>('insert into public.packrader (tur_id, namn, vikt_g, bars_av, alla) values ($1, $2, $3, $4, $5) returning id', [t, namn, alla ? null : 1400, bar, alla])).then((r) => r.rows[0].id)
  const uppdatera = (vem: string, sak: string, turer: string[]) =>
    som(vem, (tx) => tx.query<{ n: number }>('select public.uppdatera_turer_fran_sak($1, $2) as n', [sak, turer])).then((r) => r.rows[0].n)
  const deltagareI = async (t: string) =>
    Object.fromEntries((await db.query<{ id: string; user_id: string }>('select id, user_id from public.deltagare where tur_id = $1', [t])).rows.map((d) => [d.user_id, d.id]))

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ${ALLA.map((u, i) => `('${u}', 'sak${i}@exempel.se')`).join()};`)
    tur = await skapaTur(SAGA, 'Sarek 2099')
    await som(SAGA, (tx) => tx.query(`update public.turer set avresa = '2099-07-01', hemkomst = '2099-07-05' where id = $1`, [tur]))
    gammalTur = await skapaTur(SAGA, 'Padjelanta 2020')
    await som(SAGA, (tx) => tx.query(`update public.turer set avresa = '2020-07-01', hemkomst = '2020-07-05' where id = $1`, [gammalTur]))
    const kod = await kodFor(tur)
    for (const u of [RUT, LARS]) await som(u, (tx) => tx.query('select public.ga_med($1)', [kod]))
    person = await deltagareI(tur)
    await som(SAGA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [person[LARS]]))
    sagasTalt = await nySak(SAGA, 'Hilleberg Nallo', 1400)
    rutsTalt = await nySak(RUT, 'Ruts tält', 2000)
    sagasSack = await nySak(SAGA, 'Sagas säck', 900, 'sova')
    larsSack = await nySak(LARS, 'Lars säck', 1100, 'sova')
    taltrad = await nyRad(tur, 'Hilleberg Nallo', person[SAGA])
    sackrad = await nyRad(tur, 'Sovsäck', null, true)
    for (const [u, namn, vikt] of [[SAGA, 'Sagas säck', 900], [LARS, 'Lars säck', 1100]] as const)
      await som(u, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g, packad) values ($1, $2, $3, $4, $5, true)', [sackrad, person[u], tur, namn, vikt]))
    await koppla(SAGA, taltrad, tur, sagasTalt)
    await koppla(SAGA, sackrad, tur, sagasSack)
    await koppla(LARS, sackrad, tur, larsSack)
  })

  it('bara jag ser mina kopplingar, inte ens den som äger turen ser andras', async () => {
    const ser = (vem: string) => som(vem, (tx) => tx.query<{ sak_id: string }>('select sak_id from public.packrad_sak')).then((r) => r.rows.map((x) => x.sak_id).sort())
    expect(await ser(SAGA)).toEqual([sagasTalt, sagasSack].sort())
    expect(await ser(LARS)).toEqual([larsSack])
    expect(await ser(RUT)).toEqual([])
    expect(await ser(UDDA)).toEqual([])
    await forvantaFel(somAnon((tx) => tx.query('select 1 from public.packrad_sak')))
  })

  it('ingen ändrar eller tar bort andras, eller kopplar åt någon annan', async () => {
    expect((await som(SAGA, (tx) => tx.query('delete from public.packrad_sak where user_id = $1', [LARS]))).affectedRows).toBe(0)
    expect((await som(RUT, (tx) => tx.query('update public.packrad_sak set sak_id = $1', [rutsTalt]))).affectedRows).toBe(0)
    await forvantaFel(som(SAGA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, user_id, sak_id) values ($1, $2, $3, $4)', [taltrad, tur, RUT, rutsTalt])))
    await forvantaFel(som(SAGA, (tx) => tx.query('update public.packrad_sak set user_id = $1, sak_id = $2 where packrad_id = $3', [RUT, rutsTalt, taltrad])))
  })

  it('saken måste vara min, raden höra till turen och jag vara med', async () => {
    await forvantaFel(koppla(RUT, taltrad, tur, sagasTalt))
    await forvantaFel(koppla(SAGA, taltrad, gammalTur, sagasTalt))
    const uddasSak = await nySak(UDDA, 'Uddas tält', 1000)
    await forvantaFel(koppla(UDDA, taltrad, tur, uddasSak))
  })

  it('uppdaterar raden och min modell, men inte bocken, andras modell eller andras rader', async () => {
    await som(SAGA, (tx) => tx.query(`update public.forradssaker set namn = 'Nallo med lätta pinnar', vikt_g = 1200, storlek = 'L' where id = $1`, [sagasTalt]))
    expect(await rad(taltrad)).toMatchObject({ namn: 'Hilleberg Nallo', vikt_g: 1400 })
    expect(await uppdatera(SAGA, sagasTalt, [tur])).toBe(1)
    expect(await rad(taltrad)).toEqual({ namn: 'Nallo med lätta pinnar', vikt_g: 1200, storlek: 'L' })
    expect(await kopplingar(taltrad)).toEqual([{ user_id: SAGA, sak_id: sagasTalt }])

    await som(LARS, (tx) => tx.query(`update public.forradssaker set namn = 'Lars nya säck', vikt_g = 1000 where id = $1`, [larsSack]))
    // En läsare får uppdatera sin egen modell.
    expect(await uppdatera(LARS, larsSack, [tur])).toBe(1)
    const m = await db.query('select namn, vikt_g, packad from public.packstatus where packrad_id = $1 order by namn', [sackrad])
    expect(m.rows).toEqual([{ namn: 'Lars nya säck', vikt_g: 1000, packad: true }, { namn: 'Sagas säck', vikt_g: 900, packad: true }])
    expect(await rad(sackrad)).toMatchObject({ namn: 'Sovsäck', vikt_g: null })
    expect(await kopplingar(sackrad)).toHaveLength(2)
  })

  it('en läsare ändrar inte gruppens rader, och ingen uppdaterar från någon annans sak', async () => {
    const larsTalt = await nySak(LARS, 'Lars tält', 3000)
    const r = await nyRad(tur, 'Lars tält', person[LARS])
    await koppla(LARS, r, tur, larsTalt)
    await som(LARS, (tx) => tx.query('update public.forradssaker set vikt_g = 2500 where id = $1', [larsTalt]))
    expect(await uppdatera(LARS, larsTalt, [tur])).toBe(0)
    expect((await rad(r)).vikt_g).toBe(1400)
    await forvantaFel(uppdatera(RUT, sagasTalt, [tur]))
    await forvantaFel(somAnon((tx) => tx.query('select public.uppdatera_turer_fran_sak($1, $2)', [sagasTalt, [tur]])))
  })

  it('en tur som är slut ändras aldrig, och en tur som inte är vald lämnas', async () => {
    const jag = (await deltagareI(gammalTur))[SAGA]
    const gammal = await nyRad(gammalTur, 'Hilleberg Nallo', jag)
    await koppla(SAGA, gammal, gammalTur, sagasTalt)
    expect(await uppdatera(SAGA, sagasTalt, [gammalTur])).toBe(0)
    expect(await rad(gammal)).toMatchObject({ namn: 'Hilleberg Nallo', vikt_g: 1400 })
    expect(await uppdatera(SAGA, sagasTalt, [])).toBe(0)
    // Utan hemkomst räknas vandringsdagarna, och utan datum är turen inte slut.
    const utan = await skapaTur(SAGA, 'Någon gång')
    const u = await nyRad(utan, 'Hilleberg Nallo', (await deltagareI(utan))[SAGA])
    await koppla(SAGA, u, utan, sagasTalt)
    expect(await uppdatera(SAGA, sagasTalt, [gammalTur, utan])).toBe(1)
    await som(SAGA, (tx) => tx.query(`update public.turer set avresa = '2020-01-01', dagar = 3 where id = $1`, [utan]))
    expect(await uppdatera(SAGA, sagasTalt, [utan])).toBe(0)
  })

  it('en sak utan vikt nollar inte vikten i turen', async () => {
    const sak = await nySak(SAGA, 'Kåsa', null)
    const r = await nyRad(tur, 'Kåsa', person[SAGA])
    await koppla(SAGA, r, tur, sak)
    expect(await uppdatera(SAGA, sak, [tur])).toBe(1)
    expect((await rad(r)).vikt_g).toBe(1400)
  })

  it('kopplingen försvinner när någon annan byter saken på raden, men inte när vikten eller bäraren ändras', async () => {
    const sak = await nySak(SAGA, 'Gammalt kök', 400)
    const r = await nyRad(tur, 'Gammalt kök', person[SAGA])
    await koppla(SAGA, r, tur, sak)
    await som(RUT, (tx) => tx.query('update public.packrader set vikt_g = 390, bars_av = $1 where id = $2', [person[RUT], r]))
    expect(await kopplingar(r)).toHaveLength(1)
    await som(RUT, (tx) => tx.query(`update public.packrader set namn = 'Ruts kök' where id = $1`, [r]))
    expect(await kopplingar(r)).toEqual([])
  })

  it('kopplingen försvinner när jag byter min modell, och bara min', async () => {
    await som(LARS, (tx) => tx.query(`update public.packstatus set namn = 'Lånad säck' where packrad_id = $1 and deltagare_id = $2`, [sackrad, person[LARS]]))
    expect(await kopplingar(sackrad)).toEqual([{ user_id: SAGA, sak_id: sagasSack }])
    // En bock rör den inte.
    await som(SAGA, (tx) => tx.query('update public.packstatus set packad = false where packrad_id = $1 and deltagare_id = $2', [sackrad, person[SAGA]]))
    expect(await kopplingar(sackrad)).toHaveLength(1)
  })

  it('till och från Alla har var sin följer kopplingen med den som bär', async () => {
    const sak = await nySak(SAGA, 'Mitt liggunderlag', 500, 'sova')
    const r = await nyRad(tur, 'Mitt liggunderlag', person[SAGA])
    await koppla(SAGA, r, tur, sak)
    await som(SAGA, async (tx) => {
      await tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g) values ($1, $2, $3, 'Mitt liggunderlag', 500)`, [r, person[SAGA], tur])
      await tx.query(`update public.packrader set namn = 'Liggunderlag', alla = true, bars_av = null, vikt_g = null where id = $1`, [r])
    })
    expect(await kopplingar(r)).toEqual([{ user_id: SAGA, sak_id: sak }])
    // Raden blir Ruts. Då är det inte min sak längre.
    await som(RUT, (tx) => tx.query(`update public.packrader set namn = 'Ruts underlag', alla = false, bars_av = $1 where id = $2`, [person[RUT], r]))
    expect(await kopplingar(r)).toEqual([])
  })

  it('kopplingen står inte kvar när raden blir något annat på väg från Alla har var sin, eller när jag väljer en ny modell', async () => {
    const sak = await nySak(SAGA, 'Sagas underlag', 500, 'sova')
    const r = await nyRad(tur, 'Underlag', null, true)
    await koppla(SAGA, r, tur, sak)
    await som(RUT, (tx) => tx.query(`update public.packrader set namn = 'Gruppens tält', alla = false, bars_av = $1 where id = $2`, [person[SAGA], r]))
    expect(await kopplingar(r)).toEqual([])
    // Med min modell på raden är det fortfarande min sak, också när jag har döpt om den i förrådet.
    const r2 = await nyRad(tur, 'Underlag', null, true)
    await som(SAGA, (tx) => tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn) values ($1, $2, $3, 'Sagas underlag')`, [r2, person[SAGA], tur]))
    await koppla(SAGA, r2, tur, sak)
    await som(SAGA, (tx) => tx.query(`update public.forradssaker set namn = 'Omdöpt underlag' where id = $1`, [sak]))
    await som(RUT, (tx) => tx.query(`update public.packrader set namn = 'Sagas underlag', alla = false, bars_av = $1 where id = $2`, [person[SAGA], r2]))
    expect(await kopplingar(r2)).toHaveLength(1)
    // En ny modell på en rad som var kopplad utan modell.
    const r3 = await nyRad(tur, 'Underlag', null, true)
    await koppla(SAGA, r3, tur, sak)
    await som(SAGA, (tx) => tx.query('insert into public.packstatus (packrad_id, deltagare_id, tur_id, packad) values ($1, $2, $3, true)', [r3, person[SAGA], tur]))
    expect(await kopplingar(r3)).toHaveLength(1)
    await som(SAGA, (tx) => tx.query('delete from public.packstatus where packrad_id = $1', [r3]))
    await som(SAGA, (tx) => tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn) values ($1, $2, $3, 'Lånat')`, [r3, person[SAGA], tur]))
    expect(await kopplingar(r3)).toEqual([])
  })

  it('en redigerare får samma fel vare sig raden är kopplad eller inte', async () => {
    const okopplad = await nyRad(tur, 'Sax', person[SAGA])
    const fel = async (sql: string, p: unknown[]) => som(RUT, (tx) => tx.query(sql, p)).then(() => 'inget fel', (e: Error) => e.message)
    expect(await kopplingar(taltrad)).toHaveLength(1)
    for (const id of [taltrad, okopplad]) {
      expect(await fel('update public.packrader set id = gen_random_uuid() where id = $1', [id])).toBe('En rad i packlistan kan inte flyttas')
      expect(await fel('update public.packrader set tur_id = $2 where id = $1', [id, gammalTur])).toBe('En rad i packlistan kan inte flyttas')
    }
  })

  it('när två har kopplat samma gemensamma rad försvinner bara den andras när raden blir min sak', async () => {
    const mitt = await nySak(SAGA, 'Kök', 400)
    const ruts = await nySak(RUT, 'Kök', 500)
    const r = await nyRad(tur, 'Kök', person[RUT])
    await koppla(SAGA, r, tur, mitt)
    await koppla(RUT, r, tur, ruts)
    await som(RUT, (tx) => tx.query(`update public.forradssaker set namn = 'Ruts nya kök' where id = $1`, [ruts]))
    expect(await uppdatera(RUT, ruts, [tur])).toBe(1)
    expect(await kopplingar(r)).toEqual([{ user_id: RUT, sak_id: ruts }])
  })

  it('en sak utan storlek behåller storleken i turen', async () => {
    const sak = await nySak(SAGA, 'Byxa', 300, 'klader')
    const r = await nyRad(tur, 'Byxa', person[SAGA])
    await som(SAGA, (tx) => tx.query(`update public.packrader set storlek = 'M' where id = $1`, [r]))
    await koppla(SAGA, r, tur, sak)
    await uppdatera(SAGA, sak, [tur])
    expect(await rad(r)).toEqual({ namn: 'Byxa', vikt_g: 300, storlek: 'M' })
  })

  it('i en sparad lista försvinner kopplingen när raden blir en annan sak, men inte när antalet ändras', async () => {
    const mall = (await som(SAGA, (tx) => tx.query<{ id: string }>(`insert into public.packmallar (namn) values ('Egen') returning id`))).rows[0].id
    const nyMallrad = () =>
      som(SAGA, (tx) => tx.query<{ id: string }>(`insert into public.packmallrader (mall_id, namn, alla, egen_namn, sak_id) values ($1, 'Säck', true, 'Sagas säck', $2) returning id`, [mall, sagasSack])).then((r) => r.rows[0].id)
    const andra = async (id: string, set: string) => {
      await som(SAGA, (tx) => tx.query(`update public.packmallrader set ${set} where id = $1`, [id]))
      return (await db.query<{ sak_id: string | null }>('select sak_id from public.packmallrader where id = $1', [id])).rows[0].sak_id
    }
    const m = await nyMallrad()
    expect(await andra(m, 'antal = 2')).toBe(sagasSack)
    expect(await andra(m, `namn = 'Sovsäck'`)).toBe(sagasSack)
    expect(await andra(m, 'alla = false, gemensam = true, egen_namn = null')).toBeNull()
    expect(await andra(await nyMallrad(), `egen_namn = 'Lånad'`)).toBeNull()
    await som(SAGA, (tx) => tx.query('delete from public.packmallar where id = $1', [mall]))
  })

  it('följer med i en sparad lista, till nästa tur och i en kopierad tur, men bara mina egna', async () => {
    const mall = (await som(SAGA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Sagas lista') as id`, [tur]))).rows[0].id
    const m = await db.query<{ namn: string; sak_id: string | null }>('select namn, sak_id from public.packmallrader where mall_id = $1', [mall])
    expect(m.rows.find((x) => x.namn === 'Sovsäck')?.sak_id).toBe(sagasSack)
    expect(m.rows.find((x) => x.namn === 'Nallo med lätta pinnar')?.sak_id).toBe(sagasTalt)

    const nasta = await skapaTur(SAGA, 'Nästa')
    await som(SAGA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [mall, nasta]))
    const kopia = (await som(SAGA, (tx) => tx.query<{ id: string }>(`select public.kopiera_tur($1, 'Kopia') as id`, [tur]))).rows[0].id
    for (const t of [nasta, kopia]) {
      const k = await db.query<{ user_id: string; sak_id: string }>('select user_id, sak_id from public.packrad_sak where tur_id = $1', [t])
      expect(k.rows.every((x) => x.user_id === SAGA)).toBe(true)
      expect(k.rows.map((x) => x.sak_id)).toEqual(expect.arrayContaining([sagasTalt, sagasSack]))
    }
    // Rut kopierar turen och får inget av Sagas förråd med sig.
    const ruts = (await som(RUT, (tx) => tx.query<{ id: string }>(`select public.kopiera_tur($1, 'Ruts kopia') as id`, [tur]))).rows[0].id
    expect((await db.query('select 1 from public.packrad_sak where tur_id = $1 and (user_id <> $2 or sak_id = any ($3))', [ruts, RUT, [sagasTalt, sagasSack]])).rows).toEqual([])
    // En annans sak går inte att lägga i en egen lista.
    await forvantaFel(som(SAGA, (tx) => tx.query('update public.packmallrader set sak_id = $1 where mall_id = $2', [rutsTalt, mall])))
  })

  it('tas saken bort står raderna kvar, i turen och i listan', async () => {
    const mallrader = () => db.query<{ sak_id: string | null }>(`select sak_id from public.packmallrader where user_id = $1 and namn = 'Sovsäck'`, [SAGA])
    expect((await mallrader()).rows[0].sak_id).toBe(sagasSack)
    await som(SAGA, (tx) => tx.query('delete from public.forradssaker where id = $1', [sagasSack]))
    expect(await kopplingar(sackrad)).toEqual([])
    expect((await rad(sackrad)).namn).toBe('Sovsäck')
    expect((await mallrader()).rows).toEqual([{ sak_id: null }])
  })

  it('den som lämnar turen förlorar sina kopplingar dit', async () => {
    const sak = await nySak(LARS, 'Lars pannlampa', 80)
    const r = await nyRad(tur, 'Lars pannlampa', person[LARS])
    await koppla(LARS, r, tur, sak)
    await som(SAGA, (tx) => tx.query('delete from public.deltagare where id = $1', [person[LARS]]))
    expect(await kopplingar(r)).toEqual([])
    expect((await db.query('select 1 from public.forradssaker where id = $1', [sak])).rows).toHaveLength(1)
    // Och kan inte göra en ny, med samma fel vare sig raden finns eller inte.
    for (const id of [r, crypto.randomUUID()]) await expect(koppla(LARS, id, tur, sak)).rejects.toThrow(/row-level security/)
  })

  it('ett konto som raderas tar med sig sina kopplingar', async () => {
    const r = await nyRad(tur, 'Ruts tält', person[RUT])
    await koppla(RUT, r, tur, rutsTalt)
    await db.query('delete from auth.users where id = $1', [RUT])
    expect(await kopplingar(r)).toEqual([])
    expect((await rad(r)).namn).toBe('Ruts tält')
  })
})

describe('nya kopior följer förrådet, men inte det man har ändrat själv', () => {
  const EVA = '00000000-0000-0000-0000-0000000002d1'
  const IDA = '00000000-0000-0000-0000-0000000002d2'
  let tur: string
  let jag: string
  let mall: string

  type Rad = { namn: string; vikt_g: number | null; storlek: string | null }
  const sak = (vem: string, namn: string, vikt: number | null, storlek: string | null = null) =>
    som(vem, (tx) => tx.query<{ id: string }>(`insert into public.forradssaker (namn, kategori, vikt_g, storlek) values ($1, 'sova', $2, $3) returning id`, [namn, vikt, storlek])).then((r) => r.rows[0].id)
  /** En rad jag bär, som den läggs till ur förrådet: raden först och kopplingen sedan. */
  const rad = async (namn: string, vikt: number | null, storlek: string | null, sakId: string) => {
    const id = (await som(EVA, (tx) => tx.query<{ id: string }>('insert into public.packrader (tur_id, namn, vikt_g, storlek, bars_av) values ($1, $2, $3, $4, $5) returning id', [tur, namn, vikt, storlek, jag]))).rows[0].id
    await som(EVA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3)', [id, tur, sakId]))
    return id
  }
  const rader = async (t: string) =>
    Object.fromEntries((await db.query<Rad>('select namn, vikt_g, storlek from public.packrader where tur_id = $1', [t])).rows.map((r) => [r.namn, r]))
  const modell = async (t: string) => (await db.query('select namn, vikt_g from public.packstatus where tur_id = $1 and namn is not null', [t])).rows
  const kopiera = (vem = EVA, t = tur) => som(vem, (tx) => tx.query<{ id: string }>(`select public.kopiera_tur($1, 'Kopia') as id`, [t])).then((r) => r.rows[0].id)
  const andraSak = (id: string, set: string) => som(EVA, (tx) => tx.query(`update public.forradssaker set ${set} where id = $1`, [id]))
  const saker: Record<string, string> = {}
  const id: Record<string, string> = {}

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${EVA}', 'eva@exempel.se'), ('${IDA}', 'ida@exempel.se');`)
    tur = await skapaTur(EVA, 'Abisko')
    const kod = await kodFor(tur)
    await som(IDA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    jag = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, EVA])).rows[0].id
    for (const [namn, vikt, storlek] of [['Orörd', 2000, 'M'], ['Egen vikt', 2000, 'M'], ['Utan vikt', null, null], ['Tömd', 700, null], ['Borttagen', 500, null], ['Döpt om', 300, null]] as const) {
      saker[namn] = await sak(EVA, namn, vikt, storlek)
      id[namn] = await rad(namn, vikt, storlek, saker[namn])
    }
    saker['Min säck'] = await sak(EVA, 'Min säck', 900)
    const alla = (await som(EVA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, alla) values ($1, 'Sovsäck', true) returning id`, [tur]))).rows[0].id
    await som(EVA, (tx) => tx.query(`insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g) values ($1, $2, $3, 'Min säck', 900)`, [alla, jag, tur]))
    await som(EVA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3)', [alla, tur, saker['Min säck']]))
    // Jag skriver egna värden i turen.
    await som(EVA, (tx) => tx.query(`update public.packrader set vikt_g = 1800, storlek = 'S' where id = $1`, [id['Egen vikt']]))
    await som(EVA, (tx) => tx.query('update public.packrader set vikt_g = 42 where id = $1', [id['Utan vikt']]))
    await som(EVA, (tx) => tx.query('update public.packrader set vikt_g = null where id = $1', [id['Tömd']]))
    mall = (await som(EVA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Evas lista') as id`, [tur]))).rows[0].id
    // Sedan ändras förrådet.
    await andraSak(saker['Orörd'], `vikt_g = 1500, storlek = 'L'`)
    await andraSak(saker['Egen vikt'], `vikt_g = 1500, storlek = 'L'`)
    await andraSak(saker['Döpt om'], `namn = 'Nytt namn'`)
    await andraSak(saker['Min säck'], 'vikt_g = 850')
    await som(EVA, (tx) => tx.query('delete from public.forradssaker where id = $1', [saker['Borttagen']]))
  })

  const vantat = {
    Orörd: { namn: 'Orörd', vikt_g: 1500, storlek: 'L' },
    'Egen vikt': { namn: 'Egen vikt', vikt_g: 1800, storlek: 'S' },
    'Utan vikt': { namn: 'Utan vikt', vikt_g: 42, storlek: null },
    Tömd: { namn: 'Tömd', vikt_g: 700, storlek: null },
    Borttagen: { namn: 'Borttagen', vikt_g: 500, storlek: null },
    'Nytt namn': { namn: 'Nytt namn', vikt_g: 300, storlek: null },
    Sovsäck: { namn: 'Sovsäck', vikt_g: null, storlek: null },
  }

  it('i en kopierad tur och en tur från en sparad lista, och källorna ändras inte', async () => {
    const foreTur = await rader(tur)
    const foreMall = (await db.query('select * from public.packmallrader where mall_id = $1 order by id', [mall])).rows
    const fran = await skapaTur(EVA, 'Från listan')
    await som(EVA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [mall, fran]))
    for (const t of [await kopiera(), fran]) {
      expect(await rader(t)).toEqual(vantat)
      expect(await modell(t)).toEqual([{ namn: 'Min säck', vikt_g: 850 }])
    }
    expect(await rader(tur)).toEqual(foreTur)
    expect(await modell(tur)).toEqual([{ namn: 'Min säck', vikt_g: 900 }])
    expect((await db.query('select * from public.packmallrader where mall_id = $1 order by id', [mall])).rows).toEqual(foreMall)
  })

  it('sparar vad som ändrades, bara för mig, och en ny kopia av kopian ändrar inget mer', async () => {
    const kopia = await kopiera()
    const andrat = (vem: string) => som(vem, (tx) => tx.query<{ uppdaterad: { fore: Rad; efter: Rad } }>('select uppdaterad from public.packrad_sak where tur_id = $1 and uppdaterad is not null', [kopia])).then((r) => r.rows.map((x) => x.uppdaterad))
    const mina = await andrat(EVA)
    expect(mina.map((x) => x.efter.namn).sort()).toEqual(['Min säck', 'Nytt namn', 'Orörd', 'Tömd'])
    expect(mina.find((x) => x.efter.namn === 'Orörd')).toMatchObject({ fore: { namn: 'Orörd', vikt_g: 2000, storlek: 'M' }, efter: { namn: 'Orörd', vikt_g: 1500, storlek: 'L' } })
    const kod = await kodFor(kopia)
    await som(IDA, (tx) => tx.query('select public.ga_med($1)', [kod]))
    expect(await andrat(IDA)).toEqual([])
    const igen = await kopiera(EVA, kopia)
    expect(await rader(igen)).toEqual(vantat)
    expect((await db.query('select 1 from public.packrad_sak where tur_id = $1 and uppdaterad is not null', [igen])).rows).toEqual([])
  })

  it('en egen vikt gäller också i kopian av kopian, och en orörd fortsätter att följa förrådet', async () => {
    const kopia = await kopiera()
    await andraSak(saker['Orörd'], 'vikt_g = 1400')
    await andraSak(saker['Egen vikt'], 'vikt_g = 1300')
    const r = await rader(await kopiera(EVA, kopia))
    expect([r['Orörd'].vikt_g, r['Egen vikt'].vikt_g]).toEqual([1400, 1800])
    await andraSak(saker['Orörd'], 'vikt_g = 1500')
    await andraSak(saker['Egen vikt'], 'vikt_g = 1500')
  })

  it('efter ett ja till Uppdatera dina turer räknas raden som orörd igen', async () => {
    const s = await sak(EVA, 'Pump', 100)
    const r = await rad('Pump', 100, null, s)
    await som(EVA, (tx) => tx.query('update public.packrader set vikt_g = 120 where id = $1', [r]))
    await andraSak(s, 'vikt_g = 90')
    await som(EVA, (tx) => tx.query('select public.uppdatera_turer_fran_sak($1, $2)', [s, [tur]]))
    expect((await rader(tur)).Pump.vikt_g).toBe(90)
    await andraSak(s, 'vikt_g = 80')
    expect((await rader(await kopiera())).Pump.vikt_g).toBe(80)
    await som(EVA, (tx) => tx.query('delete from public.packrader where id = $1', [r]))
  })

  it('sparas radens namn och vikt i förrådet också står kopplingen kvar, och raden följer förrådet', async () => {
    const s = await sak(EVA, 'Lina', 100)
    const r = await rad('Lina', 100, null, s)
    await andraSak(s, `namn = 'Lång lina', vikt_g = 110`)
    await som(EVA, (tx) => tx.query(`update public.packrader set namn = 'Lång lina', vikt_g = 110 where id = $1`, [r]))
    expect((await db.query('select sak_id from public.packrad_sak where packrad_id = $1', [r])).rows).toEqual([{ sak_id: s }])
    await som(EVA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3) on conflict (packrad_id, user_id) do update set packrad_id = excluded.packrad_id, tur_id = excluded.tur_id, sak_id = excluded.sak_id', [r, tur, s]))
    await andraSak(s, 'vikt_g = 95')
    expect((await rader(await kopiera()))['Lång lina'].vikt_g).toBe(95)
    await som(EVA, (tx) => tx.query('delete from public.packrader where id = $1', [r]))
  })

  it('en vikt man ändrar i den sparade listan gäller', async () => {
    await som(EVA, (tx) => tx.query(`update public.packmallrader set vikt_g = 1650 where mall_id = $1 and namn = 'Orörd'`, [mall]))
    const t = await skapaTur(EVA, 'Från listan igen')
    await som(EVA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [mall, t]))
    expect((await rader(t))['Orörd'].vikt_g).toBe(1650)
  })

  it('byter raden sak minns den den nya sakens uppgifter', async () => {
    const [a, b] = [await sak(EVA, 'Kudde', 100), await sak(EVA, 'Kudde', 200)]
    const r = await rad('Kudde', 100, null, a)
    await som(EVA, (tx) => tx.query('update public.packrad_sak set sak_id = $1 where packrad_id = $2', [b, r]))
    expect((await db.query<{ kopierad: unknown }>('select kopierad from public.packrad_sak where packrad_id = $1', [r])).rows[0].kopierad).toMatchObject({ vikt_g: 200, storlek: null, antal: 1 })
    await som(EVA, (tx) => tx.query('delete from public.packrader where id = $1', [r]))
  })

  describe('antalet, sorten och var saken bärs', () => {
    const uppgifter = async (t: string, namn: string) =>
      (await db.query('select antal, typ, kategori, underkategori from public.packrader where tur_id = $1 and namn = $2', [t, namn])).rows[0]
    const nyttLage = { antal: 4, typ: 'kropp', kategori: 'klader', underkategori: 'strumpor' }
    let orord: string
    let egen: string

    beforeAll(async () => {
      orord = await sak(EVA, 'Strumpor', 60)
      egen = await sak(EVA, 'Mössa', 40)
      for (const s of [orord, egen]) await andraSak(s, `antal = 2, typ = 'ryggsack', kategori = 'klader', underkategori = null`)
      const lage = `antal = 2, typ = 'ryggsack', kategori = 'klader', underkategori = null`
      for (const [namn, vikt, s] of [['Strumpor', 60, orord], ['Mössa', 40, egen]] as const) {
        const r = await rad(namn, vikt, null, s)
        await som(EVA, (tx) => tx.query(`update public.packrader set ${lage} where id = $1`, [r]))
      }
      // I turen har Eva valt ett annat antal, en annan plats och en annan sort för mössan.
      await som(EVA, (tx) => tx.query(`update public.packrader set antal = 1, typ = 'forbrukas', underkategori = 'keps' where tur_id = $1 and namn = 'Mössa'`, [tur]))
      for (const s of [orord, egen]) await andraSak(s, `antal = 4, typ = 'kropp', underkategori = 'strumpor'`)
    })
    afterAll(async () => {
      await som(EVA, (tx) => tx.query(`delete from public.packrader where tur_id = $1 and namn in ('Strumpor', 'Mössa')`, [tur]))
    })

    const valtSjalv = { antal: 1, typ: 'forbrukas', kategori: 'klader', underkategori: 'keps' }

    it('följer med till en kopierad tur, men inte det man har valt själv', async () => {
      const kopia = await kopiera()
      expect(await uppgifter(kopia, 'Strumpor')).toEqual(nyttLage)
      expect(await uppgifter(kopia, 'Mössa')).toEqual(valtSjalv)
      const r = await db.query<{ u: { fore: object; efter: object } }>(
        `select k.uppdaterad as u from public.packrad_sak k join public.packrader p on p.id = k.packrad_id where p.tur_id = $1 and p.namn = 'Strumpor'`, [kopia])
      expect(r.rows[0].u).toMatchObject({ fore: { antal: 2, typ: 'ryggsack', underkategori: null }, efter: nyttLage })
    })

    it('följer med när man säger ja till Uppdatera dina turer, och raden följer sedan förrådet igen', async () => {
      for (const s of [orord, egen]) await som(EVA, (tx) => tx.query('select public.uppdatera_turer_fran_sak($1, $2)', [s, [tur]]))
      expect(await uppgifter(tur, 'Strumpor')).toEqual(nyttLage)
      expect(await uppgifter(tur, 'Mössa')).toEqual(valtSjalv)
      await andraSak(orord, 'antal = 5')
      await som(EVA, (tx) => tx.query('select public.uppdatera_turer_fran_sak($1, $2)', [orord, [tur]]))
      expect(await uppgifter(tur, 'Strumpor')).toEqual({ ...nyttLage, antal: 5 })
    })

    it('följer med i en tur från en sparad lista, men inte det man har valt själv', async () => {
      const lista = (await som(EVA, (tx) => tx.query<{ id: string }>(`select public.spara_packmall($1, 'Med strumpor') as id`, [tur]))).rows[0].id
      await andraSak(orord, 'antal = 6')
      const t = await skapaTur(EVA, 'Från listan med strumpor')
      await som(EVA, (tx) => tx.query('select public.anvand_packmall($1, $2)', [lista, t]))
      expect(await uppgifter(t, 'Strumpor')).toEqual({ ...nyttLage, antal: 6 })
      expect(await uppgifter(t, 'Mössa')).toEqual(valtSjalv)
    })

    it('en läsare ändrar inte antalet eller sorten på gruppens rader', async () => {
      const s = await sak(IDA, 'Idas kåsa', 50)
      const ida = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, IDA])).rows[0].id
      const r = (await som(IDA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, kategori, vikt_g, bars_av) values ($1, 'Idas kåsa', 'sova', 50, $2) returning id`, [tur, ida]))).rows[0].id
      await som(IDA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3)', [r, tur, s]))
      await som(IDA, (tx) => tx.query(`update public.forradssaker set antal = 3, typ = 'kropp', kategori = 'kok' where id = $1`, [s]))
      const fore = await uppgifter(tur, 'Idas kåsa')
      await som(EVA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [ida]))
      expect((await som(IDA, (tx) => tx.query<{ n: number }>('select public.folj_forradet($1) as n', [[r]]))).rows[0].n).toBe(0)
      expect((await som(IDA, (tx) => tx.query<{ n: number }>('select public.uppdatera_turer_fran_sak($1, $2) as n', [s, [tur]]))).rows[0].n).toBe(0)
      expect(await uppgifter(tur, 'Idas kåsa')).toEqual(fore)
      await som(EVA, (tx) => tx.query(`update public.deltagare set roll = 'editor' where id = $1`, [ida]))
      await som(EVA, (tx) => tx.query('delete from public.packrader where id = $1', [r]))
    })

    it('gruppens rad ändras aldrig när alla har var sin', async () => {
      const fore = await uppgifter(tur, 'Sovsäck')
      await andraSak(saker['Min säck'], `antal = 3, typ = 'kropp'`)
      await som(EVA, (tx) => tx.query('select public.uppdatera_turer_fran_sak($1, $2)', [saker['Min säck'], [tur]]))
      expect(await uppgifter(tur, 'Sovsäck')).toEqual(fore)
      expect(await uppgifter(await kopiera(), 'Sovsäck')).toEqual(fore)
      await andraSak(saker['Min säck'], `antal = 1, typ = 'ryggsack'`)
    })
  })

  it('den som är med kopierar utan mina saker, och ändrar aldrig mina rader', async () => {
    const idas = await kopiera(IDA)
    expect((await db.query('select 1 from public.packrad_sak where tur_id = $1', [idas])).rows).toEqual([])
    const fore = await rader(tur)
    expect((await som(IDA, (tx) => tx.query<{ n: number }>('select public.folj_forradet($1) as n', [Object.values(id)]))).rows[0].n).toBe(0)
    expect(await rader(tur)).toEqual(fore)
    await forvantaFel(somAnon((tx) => tx.query('select public.folj_forradet($1)', [Object.values(id)])))
  })

  it('en läsare ändrar bara sin egen modell, inte gruppens rader', async () => {
    const s = await sak(IDA, 'Idas tält', 1000)
    const ida = (await db.query<{ id: string }>('select id from public.deltagare where tur_id = $1 and user_id = $2', [tur, IDA])).rows[0].id
    const r = (await som(IDA, (tx) => tx.query<{ id: string }>(`insert into public.packrader (tur_id, namn, vikt_g, bars_av) values ($1, 'Idas tält', 1000, $2) returning id`, [tur, ida]))).rows[0].id
    await som(IDA, (tx) => tx.query('insert into public.packrad_sak (packrad_id, tur_id, sak_id) values ($1, $2, $3)', [r, tur, s]))
    await som(IDA, (tx) => tx.query('update public.forradssaker set vikt_g = 900 where id = $1', [s]))
    await som(EVA, (tx) => tx.query(`update public.deltagare set roll = 'viewer' where id = $1`, [ida]))
    expect((await som(IDA, (tx) => tx.query<{ n: number }>('select public.folj_forradet($1) as n', [[r]]))).rows[0].n).toBe(0)
    expect((await rader(tur))['Idas tält'].vikt_g).toBe(1000)
  })
})

describe('antalet och sorten för kopplingar som redan finns', () => {
  const filer = fs.readdirSync(path.join(import.meta.dirname, 'migrations'))
  const fil = filer.find((f) => f.endsWith('_forrad_foljer_med.sql'))!

  let gammal: Awaited<ReturnType<typeof nyDatabas>>
  beforeAll(async () => {
    gammal = await nyDatabas((f) => f < fil)
  })

  it('kopplingen får förrådets uppgifter av i dag, och inga rader ändras', async () => {
    const T = '00000000-0000-0000-0000-0000000000da'
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Tur', '${A}');
      insert into public.forradssaker (user_id, namn, kategori, vikt_g, antal) values ('${A}', 'Strumpor', 'klader', 60, 4);
      insert into public.packrader (tur_id, namn, kategori, vikt_g, antal) values ('${T}', 'Strumpor', 'klader', 60, 2);
      insert into public.packrad_sak (packrad_id, tur_id, user_id, sak_id)
        select r.id, r.tur_id, '${A}', s.id from public.packrader r, public.forradssaker s;`)
    const rader = () => gammal.query('select * from public.packrader').then((x) => x.rows)
    const fore = await rader()
    await gammal.exec(fs.readFileSync(path.join(import.meta.dirname, 'migrations', fil), 'utf8'))
    expect(await rader()).toEqual(fore)
    expect((await gammal.query<{ kopierad: object }>('select kopierad from public.packrad_sak')).rows[0].kopierad).toEqual({
      vikt_g: 60, storlek: null, antal: 4, typ: 'ryggsack', kategori: 'klader', underkategori: null,
    })
  })
})

describe('kopplingen för rader som redan finns', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => f.endsWith('_packrad_sak.sql'))!

  it('sätts bara när det kan vara en enda av mina saker, och ändrar inga rader', async () => {
    const gammal = await nyDatabas((f) => f < fil)
    const T = '00000000-0000-0000-0000-0000000000d9'
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se'), ('${B}', 'bertil@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Tur', '${A}');
      insert into public.deltagare (tur_id, namn) values ('${T}', 'Utan konto');
      insert into public.forradssaker (user_id, namn, kategori, vikt_g, storlek) values
        ('${A}', 'Tält', 'talt', 1400, null), ('${A}', 'Jacka', 'klader', 300, 'M'), ('${A}', 'Jacka', 'klader', 320, 'L'),
        ('${A}', 'Kåsa', 'kok', 50, null), ('${A}', 'Kåsa', 'kok', 60, null), ('${A}', 'Min säck', 'sova', 900, null),
        ('${B}', 'Karta', 'sakerhet', 80, null);
      insert into public.forradssaker (user_id, namn, kategori, produkt_id) select '${A}', 'Pump', 'sova', id from public.produkter limit 1;
      insert into public.forradssaker (user_id, namn, kategori) values ('${A}', 'Lakan', 'sova'), ('${A}', 'Lakan', 'sova');
      insert into public.packrader (tur_id, namn, vikt_g, storlek, bars_av)
        select '${T}', x.namn, 1, x.storlek, d.id from public.deltagare d,
          (values ('Tält', null), ('Jacka', 'L'), ('Kåsa', null), ('Karta', null), ('Eget', null), ('Pump', null)) x (namn, storlek)
        where d.tur_id = '${T}' and d.user_id = '${A}';
      insert into public.packrader (tur_id, namn) values ('${T}', 'Min säck');
      insert into public.packrader (tur_id, namn, bars_av) select '${T}', 'Tält', id from public.deltagare where tur_id = '${T}' and user_id is null;
      insert into public.packrader (tur_id, namn, alla) values ('${T}', 'Sovsäck', true);
      insert into public.packrader (tur_id, namn, alla) values ('${T}', 'Lakan', true);
      insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn)
        select r.id, d.id, '${T}', case r.namn when 'Lakan' then 'Lakan' else 'Min säck' end
          from public.packrader r, public.deltagare d where r.alla and d.tur_id = '${T}' and d.user_id = '${A}';
    `)
    // Kolumnerna som fanns före migreringen. Senare migreringar lägger till fler.
    const status = async () => (await gammal.query('select packrad_id, deltagare_id, tur_id, packad, namn, vikt_g, produkt_id from public.packstatus order by packrad_id')).rows
    const fore = (await gammal.query('select * from public.packrader order by id')).rows
    const statusFore = await status()
    expect(statusFore).toHaveLength(2)
    await korMigreringar(gammal, (f) => f >= fil)
    expect((await gammal.query('select * from public.packrader order by id')).rows).toEqual(fore)
    expect(await status()).toEqual(statusFore)
    const k = await gammal.query(`
      select r.namn as rad, s.namn as sak, s.vikt_g, k.user_id from public.packrad_sak k
      join public.packrader r on r.id = k.packrad_id join public.forradssaker s on s.id = k.sak_id order by r.namn`)
    expect(k.rows).toEqual([
      { rad: 'Jacka', sak: 'Jacka', vikt_g: 320, user_id: A },
      { rad: 'Sovsäck', sak: 'Min säck', vikt_g: 900, user_id: A },
      { rad: 'Tält', sak: 'Tält', vikt_g: 1400, user_id: A },
    ])
    // Kopplingen minns förrådets vikt i dag. Skiljer sig radens vikt räknas den som ens egen.
    const minns = await gammal.query(`select s.namn, k.kopierad, k.uppdaterad from public.packrad_sak k join public.forradssaker s on s.id = k.sak_id order by s.namn`)
    expect(minns.rows).toMatchObject([
      { namn: 'Jacka', kopierad: { vikt_g: 320, storlek: 'L' }, uppdaterad: null },
      { namn: 'Min säck', kopierad: { vikt_g: 900, storlek: null }, uppdaterad: null },
      { namn: 'Tält', kopierad: { vikt_g: 1400, storlek: null }, uppdaterad: null },
    ])
  }, 60_000)
})

describe('huvudbonaderna som redan finns när de delas i fyra underkategorier', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => /^\d+_huvudbonader\.sql$/.test(f))!

  it('flyttas efter katalogens typ eller namnet, och annars stannar de bland mössorna', async () => {
    const gammal = await nyDatabas((f) => f < fil)
    const T = '00000000-0000-0000-0000-0000000000da'
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Tur', '${A}');
      insert into public.forradssaker (user_id, namn, kategori, underkategori, produkt_id)
        select distinct on (egenskaper ->> 'typ') '${A}', 'Ur katalogen ' || (egenskaper ->> 'typ'), 'klader', 'huvudbonad', id
          from public.produkter where underkategori = 'huvudbonad' order by egenskaper ->> 'typ', id;
    `)
    const namn = ['Gammal keps', 'Solhatt', 'Mössa och keps', 'Halsvärmare', 'Tunt pannband', 'Buff', 'Något annat']
    for (const n of namn) {
      await gammal.query(`insert into public.forradssaker (user_id, namn, kategori, underkategori) values ('${A}', $1, 'klader', 'huvudbonad')`, [n])
      await gammal.query(`insert into public.packrader (tur_id, namn, kategori, underkategori) values ('${T}', $1, 'klader', 'huvudbonad')`, [n])
    }
    await gammal.exec(`insert into public.forradssaker (user_id, namn, kategori, underkategori) values ('${A}', 'Ullstrumpor', 'klader', 'strumpor')`)
    await korMigreringar(gammal, (f) => f >= fil)
    const lista = async (tabell: string) =>
      Object.fromEntries((await gammal.query<{ namn: string; underkategori: string }>(`select namn, underkategori from public.${tabell}`)).rows.map((r) => [r.namn, r.underkategori]))
    const egna = {
      'Gammal keps': 'keps', Solhatt: 'keps', 'Mössa och keps': 'huvudbonad', Halsvärmare: 'buff', 'Tunt pannband': 'pannband', Buff: 'buff', 'Något annat': 'huvudbonad',
    }
    expect(await lista('packrader')).toEqual(egna)
    expect(await lista('forradssaker')).toEqual({
      ...egna,
      Ullstrumpor: 'strumpor',
      'Ur katalogen mossa': 'huvudbonad', 'Ur katalogen keps': 'keps', 'Ur katalogen hatt': 'keps', 'Ur katalogen buff': 'buff', 'Ur katalogen pannband': 'pannband',
    })
    // Katalogen följer med i seeden efter: ingen keps, buff eller inget pannband ligger kvar bland mössorna.
    const kvar = await gammal.query(`select 1 from public.produkter where underkategori = 'huvudbonad' and egenskaper ->> 'typ' not in ('mossa', 'annat')`)
    expect(kvar.rows).toHaveLength(0)
  }, 60_000)
})

describe('underkläderna som redan finns när de delas i kalsonger, trosor och bh', () => {
  const fil = fs.readdirSync(path.join(import.meta.dirname, 'migrations')).find((f) => /^\d+_underklader_tre\.sql$/.test(f))!

  it('flyttas efter katalogens plagg eller namnet, och annars stannar de', async () => {
    const gammal = await nyDatabas((f) => f < fil)
    const T = '00000000-0000-0000-0000-0000000000db'
    const M = '00000000-0000-0000-0000-0000000000dc'
    await gammal.exec(`
      insert into auth.users (id, email) values ('${A}', 'anna@exempel.se');
      insert into public.turer (id, namn, skapad_av) values ('${T}', 'Tur', '${A}');
      insert into public.packmallar (id, user_id, namn) values ('${M}', '${A}', 'Min lista');
      insert into public.forradssaker (user_id, namn, kategori, underkategori, produkt_id)
        select distinct on (egenskaper ->> 'plagg') '${A}', 'Ur katalogen ' || (egenskaper ->> 'plagg'), 'klader', 'underklader', id
          from public.produkter where underkategori = 'underklader' order by egenskaper ->> 'plagg', id;
    `)
    const egna = {
      Underkläder: 'underklader', 'Bra kalsonger': 'underklader', Långkalsonger: 'understall', 'Trosor i ull': 'trosor', 'Sport-bh': 'bh', 'BH i merino': 'bh', 'Soft Bra': 'bh',
      Ullinne: 'understall', 'Bra boxer': 'underklader', 'Något annat': 'underklader',
    }
    for (const n of Object.keys(egna)) {
      await gammal.query(`insert into public.forradssaker (user_id, namn, kategori, underkategori) values ('${A}', $1, 'klader', 'underklader')`, [n])
      await gammal.query(`insert into public.packrader (tur_id, namn, kategori, underkategori) values ('${T}', $1, 'klader', 'underklader')`, [n])
      await gammal.query(`insert into public.packmallrader (mall_id, user_id, namn, kategori, underkategori) values ('${M}', '${A}', $1, 'klader', 'underklader')`, [n])
    }
    await gammal.exec(`insert into public.forradssaker (user_id, namn, kategori, underkategori) values ('${A}', 'Sport-bh i fel hög', 'klader', 'strumpor')`)
    const fore = (await gammal.query<{ n: number }>('select count(*)::int as n from public.produkter')).rows[0].n
    await korMigreringar(gammal, (f) => f >= fil)
    const lista = async (tabell: string) =>
      Object.fromEntries((await gammal.query<{ namn: string; underkategori: string }>(`select namn, underkategori from public.${tabell}`)).rows.map((r) => [r.namn, r.underkategori]))
    expect(await lista('packrader')).toEqual(egna)
    expect(await lista('packmallrader')).toEqual(egna)
    expect(await lista('forradssaker')).toEqual({
      ...egna,
      'Sport-bh i fel hög': 'strumpor',
      'Ur katalogen kalsonger': 'underklader', 'Ur katalogen trosor': 'trosor', 'Ur katalogen bh': 'bh', 'Ur katalogen linne': 'understall',
    })
    // Katalogen följer med i seeden efter, utan att någon produkt försvinner eller blir dubbel.
    const antal = await gammal.query(`select underkategori, egenskaper ->> 'plagg' as plagg from public.produkter where egenskaper ->> 'plagg' in ('trosor', 'bh', 'linne') group by 1, 2 order by 1`)
    expect(antal.rows).toEqual([{ underkategori: 'bh', plagg: 'bh' }, { underkategori: 'trosor', plagg: 'trosor' }, { underkategori: 'understall', plagg: 'linne' }])
    expect((await gammal.query<{ n: number }>('select count(*)::int as n from public.produkter')).rows[0].n).toBeGreaterThanOrEqual(fore)
  }, 60_000)
})

describe('fellistan', () => {
  const rapportera = (vem: string, f: Partial<Record<'typ' | 'kod' | 'plats' | 'sida' | 'version', string | null>> = {}) => {
    const r = { typ: 'databas', kod: '42501', plats: 'POST kok', sida: '/tur/:id/packning', version: 'abc1234', ...f }
    return som(vem, (tx) => tx.query('select public.rapportera_fel($1, $2, $3, $4, $5)', [r.typ, r.kod, r.plats, r.sida, r.version]))
  }
  const rader = async () => (await db.query<{ id: number; kod: string; antal: number; mejlat: number }>('select id, kod, antal, mejlat from public.appfel order by id')).rows

  it('räknar samma fel på en rad och sparar aldrig vem det gällde', async () => {
    await rapportera(A)
    await rapportera(B)
    expect(await rader()).toMatchObject([{ kod: '42501', antal: 2, mejlat: 0 }])
    const kolumner = await db.query<{ n: string }>(`select column_name as n from information_schema.columns where table_schema = 'public' and table_name = 'appfel' order by 1`)
    expect(kolumner.rows.map((r) => r.n)).toEqual(['antal', 'dag', 'forst', 'id', 'kod', 'mejlat', 'plats', 'senast', 'sida', 'typ', 'version'])
  })

  it('sparar inte värden med fel form, och svarar som vanligt', async () => {
    await rapportera(A, { kod: 'Maja är allergisk' })
    await rapportera(A, { sida: '/tur/3f2b8c1e' })
    await rapportera(A, { typ: 'annat' })
    await rapportera(A, { plats: null })
    expect(await rader()).toHaveLength(1)
  })

  it('ingen når tabellen eller mejlfunktionerna från appen', async () => {
    await forvantaFel(som(A, (tx) => tx.query('select * from public.appfel')))
    await forvantaFel(som(A, (tx) => tx.query('delete from public.appfel')))
    await forvantaFel(som(A, (tx) => tx.query(`insert into public.appfel (typ, kod, plats, sida, version) values ('sida', 'x', 'x', '/', 'x')`)))
    await forvantaFel(som(A, (tx) => tx.query('select * from public.fellista()')))
    await forvantaFel(somAnon((tx) => tx.query(`select public.rapportera_fel('sida', 'x', 'x', '/', 'x')`)))
    for (const f of ['public.fellista()', 'public.fellista_mejlad(bigint, integer)']) {
      const r = await db.query<{ ok: boolean }>("select has_function_privilege('service_role', $1, 'execute') as ok", [f])
      expect(r.rows[0].ok, f).toBe(true)
    }
  })

  it('jobbet ropar bara när något är nytt, och nya fel samma dag kommer med nästa gång', async () => {
    expect((await db.query(`select schedule, command from cron.job where jobname = 'fellista'`)).rows).toEqual([{ schedule: '30 5 * * *', command: 'select public.kor_fellista()' }])
    await db.exec(`insert into vault.decrypted_secrets values ('skicka_mejl_url', 'https://x/skicka-mejl'), ('cron_hemlighet', 'hemlig') on conflict (name) do nothing`)
    const anrop = async () => {
      await db.exec('delete from net.anrop')
      await db.query('select public.kor_fellista()')
      return (await db.query<{ body: unknown }>('select body from net.anrop')).rows.map((r) => r.body)
    }
    expect(await anrop()).toEqual([{ fellista: true }])
    const [rad] = await rader()
    // Ett fel till hinner komma medan mejlet skickas.
    await rapportera(A)
    await db.query('select public.fellista_mejlad($1, $2)', [rad.id, 2])
    expect((await db.query<{ nya: number }>('select nya from public.fellista()')).rows).toEqual([{ nya: 1 }])
    await db.query('select public.fellista_mejlad($1, $2)', [rad.id, 3])
    expect(await anrop()).toEqual([])
  })

  it('tar högst 200 olika fel per dag och raderar efter 30 dagar', async () => {
    await db.exec(`insert into public.appfel (typ, kod, plats, sida, version) select 'skript', 'fel' || n, 'x', '/', 'x' from generate_series(1, 199) n`)
    await rapportera(A, { kod: 'ny' })
    expect(await rader()).toHaveLength(200)
    await rapportera(A)
    expect((await rader())[0].antal).toBe(4)
    await db.exec(`update public.appfel set dag = current_date - 31 where kod like 'fel%'; update public.appfel set dag = current_date - 30 where kod = '42501'`)
    await db.query('select public.kor_fellista()')
    expect((await rader()).map((r) => r.kod)).toEqual(['42501'])
  })
})
