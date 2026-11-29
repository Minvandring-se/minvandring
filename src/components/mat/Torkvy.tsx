import { ExternalLink, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Ikon } from '@/components/ikoner/Ikon'
import { Torktext } from '@/components/mat/Torktext'
import { Bricka } from '@/components/ui/bricka'
import { DetaljVy } from '@/components/ui/detaljvy'
import { SkrivUt } from '@/components/ui/skrivUt'
import { delaSats, forstaVersal, GUIDEKATEGORIER, guideForRecept, komIgangAdress, RECEPTKATEGORIER, satsrubrik, torktid, type Kalla, type Torkguide, type Torkrecept } from '@/lib/torkasjalv'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Ett recept eller en råvara i Torka själv, i den stora detaljvyn: kategorin, rubriken och brickorna, säkerhetsrutan
 * med länk till Kom igång, texten och källorna. Äpple och banan visas som receptet med råvaruguiden som fördjupning.
 * Ingen huvudknapp, bara Skriv ut, som skriver ut innehållet med recept, råd och källor.
 */
export function Torkvy({ post, onByt, onStang }: { post: { typ: 'recept'; post: Torkrecept } | { typ: 'guide'; post: Torkguide }; onByt: (slug: string) => void; onStang: () => void }) {
  const recept = post.typ === 'recept' ? post.post : null
  const guide = post.typ === 'guide' ? post.post : recept && guideForRecept(recept.id)
  const kallor = [...(recept?.kallor ?? []), ...(guide?.kallor ?? [])].filter((k, i, alla) => alla.findIndex((x) => x.url === k.url) === i)
  // Satsen, det man behöver, står i en egen ruta överst. Resten av receptet kommer efter säkerhetsrutan.
  const delar = recept ? delaSats(recept.avsnitt) : null
  const kategori = recept ? RECEPTKATEGORIER.find((k) => k.nyckel === recept.kategori)!.namn : GUIDEKATEGORIER.find((k) => k.nyckel === guide!.kategori)!.namn

  return (
    <DetaljVy
      stor
      id={post.post.slug}
      rubrik={post.post.titel}
      onByt={onByt}
      onStang={onStang}
      ikon={<Ikon namn={recept ? 'grot' : 'mellanmal'} storlek={96} />}
      brickor={
        <>
          <Bricka>{kategori}</Bricka>
          {recept && <Receptbrickor recept={recept} />}
        </>
      }
      fot={
        <div className="flex flex-wrap items-center gap-2">
          <SkrivUt />
        </div>
      }
    >
      {delar?.sats && <Sats rubrik={satsrubrik(delar.sats.rubrik)} text={delar.sats.text} />}
      <Sakerhet />

      {recept && (
        <div className="space-y-5">
          {delar!.ovriga.map((a) => (
            <section key={a.rubrik} className="space-y-1.5">
              <h3 className="text-xl">{a.rubrik}</h3>
              <p>
                <Torktext text={forstaVersal(a.text)} />
              </p>
            </section>
          ))}
        </div>
      )}

      {guide && <Guide guide={guide} fordjupning={!!recept} />}

      <Kallor kallor={kallor} />
    </DetaljVy>
  )
}

function Receptbrickor({ recept }: { recept: Torkrecept }) {
  return (
    <>
      <Bricka>{recept.svarighet}</Bricka>
      <Bricka>{forstaVersal(recept.anvandning)}</Bricka>
      {recept.brickor.map((b) => (
        <Bricka key={b}>{forstaVersal(b)}</Bricka>
      ))}
      {recept.borjaHar && <Bricka ton="hjortron">Bra att börja med</Bricka>}
    </>
  )
}

/** Satsen i en egen ljus ruta, som säkerhetsrutan, så att man ser direkt vad som behövs. */
function Sats({ rubrik, text }: { rubrik: string; text: string }) {
  return (
    <section aria-label="Det här behöver du" className="space-y-1.5 rounded-lg border border-border bg-primary-soft p-4">
      <h3 className="font-sans text-base font-semibold">{rubrik}</h3>
      <p className="text-sm">
        <Torktext text={forstaVersal(text)} />
      </p>
    </section>
  )
}

/** Rutan med länken till säkerhetsguiden, i varje recept och råvara. */
function Sakerhet() {
  return (
    <aside aria-label="Säkerhet" className="flex gap-3 rounded-lg border border-border bg-primary-soft p-4">
      <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <p className="text-sm">
        Kyl tillagad mat snabbt om den ska vänta, torka i temperaturreglerad mattork och kontrollera avsvalnade bitar. Läs{' '}
        <Link to={komIgangAdress('sakerhet')} className={cn('font-medium text-primary underline underline-offset-4', fokus)}>
          säkerhetsguiden i Kom igång
        </Link>{' '}
        innan du börjar.
      </p>
    </aside>
  )
}

/** Råvaruguidens delar. I ett recept är den en fördjupning med egen rubrik. */
function Guide({ guide, fordjupning }: { guide: Torkguide; fordjupning: boolean }) {
  const Rubrik = fordjupning ? 'h4' : 'h3'
  const delar = [
    { rubrik: 'Förbered', text: guide.forbered },
    { rubrik: 'Torka', text: `I mattork: ${torktid(guide)}.` },
    { rubrik: 'Så vet du att det är klart', text: guide.torrhet },
    { rubrik: 'På tur', text: guide.paTur },
    ...(guide.notis ? [{ rubrik: 'Bra att veta', text: guide.notis }] : []),
  ]
  return (
    <section aria-labelledby={fordjupning ? `guide-${guide.id}` : undefined} aria-label={fordjupning ? undefined : 'Så torkar du'} className={cn('space-y-5', fordjupning && 'rounded-lg border border-border p-4 sm:p-5')}>
      {fordjupning && (
        <h3 id={`guide-${guide.id}`} className="text-xl">
          Fördjupning: {guide.titel.toLocaleLowerCase('sv-SE')} som råvara
        </h3>
      )}
      {delar.map((d) => (
        <div key={d.rubrik} className="space-y-1.5">
          <Rubrik className={fordjupning ? 'font-sans text-base font-semibold' : 'text-xl'}>{d.rubrik}</Rubrik>
          <p>
            <Torktext text={d.text} />
          </p>
        </div>
      ))}
    </section>
  )
}

function Kallor({ kallor }: { kallor: Kalla[] }) {
  return (
    <section aria-labelledby="torka-kallor" className="space-y-2 border-t border-border pt-4">
      <h3 id="torka-kallor" className="text-xl">
        {kallor.length === 1 ? 'Källa' : 'Källor'}
      </h3>
      <ul className="space-y-1 text-sm">
        {kallor.map((k) => (
          <li key={k.url}>
            <a href={k.url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex min-h-11 items-center gap-1.5 py-1 text-primary underline underline-offset-4 break-all', fokus)}>
              <span>{k.namn}</span>
              <ExternalLink className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span className="sr-only">(öppnas i ny flik)</span>
            </a>
            {/* Adressen skrivs ut, eftersom länken inte går att trycka på i en utskrift. */}
            <span className="hidden text-muted-foreground print:block">{k.url}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
