import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'

/** En butiksvara eller ett livsmedel. id är varans id eller livsmedelsnumret som text. */
export type Varudel = 'varor' | 'livsmedel'

const nyckel = (del: Varudel, id: string) => `${del}:${id}`

interface Lage {
  /** Nycklarna för favoriterna, till exempel "varor:<id>" och "livsmedel:1234". null tills de har hämtats. */
  favoriter: ReadonlySet<string> | null
  /** Vad som inte gick: att hämta favoriterna eller att spara en stjärna. */
  fel: 'hamta' | 'spara' | null
}

let lage: Lage = { favoriter: null, fel: null }
const lyssnare = new Set<() => void>()

function satt(nytt: Lage) {
  lage = nytt
  for (const l of lyssnare) l()
}

/** Hämtar ens favoriter. RLS gör att bara ens egna kommer tillbaka. */
async function ladda() {
  if (!supabase) return
  const { data, error } = await supabase.from('varufavoriter').select('varukatalog_id, livsmedel_nummer')
  if (error) return satt({ ...lage, fel: 'hamta' })
  const rader = (data as { varukatalog_id: string | null; livsmedel_nummer: number | null }[] | null) ?? []
  satt({ favoriter: new Set(rader.map((r) => (r.varukatalog_id ? nyckel('varor', r.varukatalog_id) : nyckel('livsmedel', String(r.livsmedel_nummer))))), fel: null })
}

/**
 * Stjärnorna på butiksvaror och livsmedel, gemensamma för korten, detaljvyn och jämförelsen. Hämtas när en sida som
 * visar dem öppnas. vaxla lägger till eller tar bort en stjärna och svarar falskt om det inte gick att spara.
 */
export function useVarufavoriter() {
  const nu = useSyncExternalStore(
    (l) => {
      lyssnare.add(l)
      return () => {
        lyssnare.delete(l)
      }
    },
    () => lage,
    () => lage,
  )
  useEffect(() => {
    void ladda()
  }, [])

  return {
    laddad: nu.favoriter !== null,
    fel: nu.fel,
    ar: (del: Varudel, id: string) => !!nu.favoriter?.has(nyckel(del, id)),
    /** Nycklarna för en del, för filtret Favoriter. */
    idn: (del: Varudel) => [...(nu.favoriter ?? [])].filter((k) => k.startsWith(`${del}:`)).map((k) => k.slice(del.length + 1)),
    async vaxla(del: Varudel, id: string): Promise<boolean> {
      if (!supabase || !lage.favoriter) return false
      const k = nyckel(del, id)
      const fanns = lage.favoriter.has(k)
      const forut = lage.favoriter
      // Stjärnan ändras direkt och går tillbaka om det inte gick att spara.
      const nytt = new Set(forut)
      if (fanns) nytt.delete(k)
      else nytt.add(k)
      satt({ favoriter: nytt, fel: null })
      const rad: { varukatalog_id: string | null; livsmedel_nummer: number | null } = del === 'varor' ? { varukatalog_id: id, livsmedel_nummer: null } : { varukatalog_id: null, livsmedel_nummer: Number(id) }
      const fraga = supabase.from('varufavoriter')
      const { error } = fanns
        ? del === 'varor'
          ? await fraga.delete().eq('varukatalog_id', id)
          : await fraga.delete().eq('livsmedel_nummer', Number(id))
        : await fraga.insert(rad)
      if (error) {
        satt({ favoriter: forut, fel: 'spara' })
        return false
      }
      return true
    },
  }
}
