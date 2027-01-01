import { Plus } from 'lucide-react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Sidflikar } from '@/components/app/Sidflikar'
import { Band, BANDLUFT, Bandrubrik } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { Panel } from '@/components/ui/panel'
import { useApp } from '@/hooks/useApp'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useSidtitel } from '@/hooks/useSidtitel'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'
import { taBortLardom, taBortLardomar, taBortSak, useLardomar } from '@/moduler/komihag/hookar/useLardomar'
import { LardomFormular } from '@/moduler/komihag/komponenter/LardomFormular'
import { Lardomsdel, type Delrad } from '@/moduler/komihag/komponenter/Lardomsdel'
import { Turminneskort } from '@/moduler/komihag/komponenter/Turminneskort'
import { sammanstall, type Lardomstext, type Turssak } from '@/moduler/komihag/logik/svar'

/** Kom ihåg till nästa tur: det man har lärt sig, ordnat efter när man behöver det, och hur turerna gick. Bara du ser det. */
export function KomIhag() {
  useSidtitel('Kom ihåg till nästa tur')
  const { anvandarId } = useApp()
  const { lage, laddaOm } = useLardomar()
  // Inte ?ny=1, som öppnar Ny tur på alla sidor.
  const ny = useDetaljParam('lardom')
  const s = lage.lage === 'klar' ? sammanstall(lage.lardomar) : null

  /** Kör borttagningen och hämtar om, också när bara en del gick, så att sidan visar det som finns kvar. */
  const ochLaddaOm = (taBort: () => Promise<boolean>) => async () => {
    const ok = await taBort()
    await laddaOm()
    return ok
  }
  const sakrader = (saker: readonly Turssak[], ord: string): Delrad[] =>
    saker.map((x) => ({
      nyckel: x.namn,
      text: x.namn,
      under: x.turer.length > 0 ? uppraknade([...new Set(x.turer)]) : null,
      bricka: x.antal > 1 ? `${ord} ${x.antal} gånger` : undefined,
      taBort: ochLaddaOm(() => taBortSak(x)),
    }))
  const textrader = (texter: readonly Lardomstext[]): Delrad[] =>
    texter.map(({ text, lardom }) => ({ nyckel: lardom.id, text, under: lardom.tur_namn, taBort: ochLaddaOm(() => taBortLardom(lardom.id)) }))

  return (
    <div data-hel-bredd>
      <div className={cn('relative isolate overflow-hidden pb-10 sm:pt-5 lg:pt-1 lg:pb-14', BANDLUFT)}>
        <Hojdkurvor variant="band" sken={false} linje="stroke-primary opacity-20" className="-z-10" />
        <div className="mx-auto max-w-[75rem]">
          <Sidflikar sida="turer" />
          <div className="space-y-5 pt-6 lg:pt-10">
            <h1 className="max-w-[12ch] text-[2.75rem] leading-none tracking-[-0.03em] lg:text-[4rem]">Kom ihåg till nästa tur</h1>
            <p className="max-w-[46ch] text-lg text-muted-foreground">
              {s && s.antal > 0 && (
                <>
                  Du har <b className="text-foreground">{s.antal === 1 ? '1 lärdom' : `${s.antal} lärdomar`}</b>
                  {s.turer.length > 0 && (
                    <>
                      {' '}
                      och har skrivit om <b className="text-foreground">{s.turer.length === 1 ? '1 tur' : `${s.turer.length} turer`}</b>
                    </>
                  )}
                  .{' '}
                </>
              )}
              Det du har lärt dig visas när du packar och planerar maten. Bara du ser det.
            </p>
            <Button onClick={() => ny.oppna('1')}>
              <Plus className="size-4" aria-hidden />
              Skriv en lärdom
            </Button>
          </div>
        </div>
      </div>

      {!s && (
        <Band tonad>
          {lage.lage === 'fel' ? (
            <Laddfel vad="lärdomarna" onForsokIgen={laddaOm} />
          ) : (
            <Laddar text="Hämtar lärdomarna" className="grid gap-8 md:grid-cols-2">
              <Skelett className="h-48 rounded-ruta" />
              <Skelett className="h-48 rounded-ruta" />
            </Laddar>
          )}
        </Band>
      )}

      {s && (
        <>
          <Band tonad rubrikId="nar-du-packar">
            <div className="space-y-8">
              <Bandrubrik id="nar-du-packar">När du packar</Bandrubrik>
              <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">
                <Lardomsdel ikon="mitt-forrad" rubrik="Lämna hemma" rader={sakrader(s.lamnaHemma, 'Oanvänd')} tomt="Här hamnar det du inte använde på en tur." />
                <Lardomsdel ikon="kompass" rubrik="Ta med" rader={sakrader(s.taMed, 'Saknad')} tomt="Här hamnar det du saknade på en tur." />
                {s.packning.length > 0 && <Lardomsdel ikon="jacka" rubrik="Packning och kläder" rader={textrader(s.packning)} tomt={null} />}
              </div>
            </div>
          </Band>
          <Band rubrikId="ovrigt-att-minnas">
            <h2 id="ovrigt-att-minnas" className="sr-only">
              Mat, gas och annat
            </h2>
            <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">
              <Lardomsdel ikon="kok" rubrik="Mat och gas" rader={textrader(s.mat)} tomt="Räckte maten och gasen? Svaren från dina turer hamnar här." />
              <Lardomsdel ikon="etapp" rubrik="Bra att veta" rader={textrader(s.veta)} tomt="Till exempel: boka stugan tidigare." />
            </div>
          </Band>
          {s.turer.length > 0 && (
            <Band tonad rubrikId="sa-gick-turerna">
              <div className="space-y-8">
                <Bandrubrik id="sa-gick-turerna">Så gick turerna</Bandrubrik>
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {s.turer.map((t) => (
                    <Turminneskort key={t.nyckel} tur={t} onTaBortSvar={ochLaddaOm(() => taBortLardomar(t.svar.map((l) => l.id)))} />
                  ))}
                </ul>
              </div>
            </Band>
          )}
        </>
      )}

      {ny.id && (
        <Panel mitten liten etikett="Skriv en lärdom" rubrik={<h2 className="text-2xl">Skriv en lärdom</h2>} onStang={ny.stang}>
          <div className="py-2">
            <LardomFormular
              anvandarId={anvandarId}
              turId={null}
              onSparad={async () => {
                await laddaOm()
                ny.stang()
              }}
            />
          </div>
        </Panel>
      )}
    </div>
  )
}
