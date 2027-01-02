import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSidtitel } from '@/hooks/useSidtitel'

const lank = 'inline-flex min-h-11 items-center gap-1 font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

function Extern({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={lank}>
      {children}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
}

/**
 * Källor: Livsmedelsverkets livsmedelsdatabas, som licensen CC BY 4.0 kräver att vi anger, OpenStreetMap för kartans
 * leder och platser (ODbL), Copernicus för höjderna och vikterna för de vanliga ingredienserna. Vyerna för livsmedel visar ingen källa, så den står här. Påsarna visar sin källa i vyn.
 */
export function Kallor() {
  useSidtitel('Källor')
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl">Källor</h1>
      </header>

      <section className="space-y-2">
        <h2 className="text-xl">Näringsvärden för livsmedel</h2>
        <p>Näringsvärden för livsmedel kommer från Livsmedelsverkets livsmedelsdatabas och används under licensen CC BY 4.0.</p>
        <ul className="space-y-0.5">
          <li>
            <Extern href="https://soknaringsinnehall.livsmedelsverket.se/">Livsmedelsverkets livsmedelsdatabas</Extern>
          </li>
          <li>
            <Extern href="https://creativecommons.org/licenses/by/4.0/deed.sv">Licensen CC BY 4.0</Extern>
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl">Leder och platser på kartan</h2>
        <p>
          Lederna, stugorna, sjöarna, vindskydden och de andra platserna på kartan kommer från OpenStreetMap, © OpenStreetMap-bidragsgivarna, och används under licensen
          ODbL. De lokala lederna är hämtade via Overture Maps. Vem som helst kan bidra till OpenStreetMap, så uppgifterna kan vara fel eller gamla.
        </p>
        <p>
          Några leder, stugor och parkeringar som saknades har vi lagt till ur Naturvårdsverkets öppna data, som får användas fritt (CC0). Andra stugor har vi placerat efter uppgifter från
          dem som sköter stugorna. Där finns en länk till deras sida på kartan.
        </p>
        <ul className="space-y-0.5">
          <li>
            <Extern href="https://geodata.naturvardsverket.se">Naturvårdsverkets öppna data</Extern>
          </li>
          <li>
            <Extern href="https://www.openstreetmap.org/copyright">OpenStreetMap och licensen ODbL</Extern>
          </li>
          <li>
            <Extern href="https://github.com/Minvandring-se/minvandring/blob/main/docs/kartlager.md">Så gör vi utdraget</Extern>
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl">Höjder och terrängkartan</h2>
        <p>
          Höjdkurvorna, höjdmetrarna och terrängkartan är uträknade ur Copernicus höjdmodell, som har ett värde ungefär var 30:e meter. Höjdmetrarna är
          ungefärliga. Texterna om ledernas delar har vi skrivit själva efter STF:s sidor om lederna.
        </p>
        <p lang="en" className="text-sm text-muted-foreground">
          Produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union
          and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of
          the Copernicus WorldDEM-30.
        </p>
        <p>Bilden av marken i Visa i 3D är satt ihop av satellitbilder från Sentinel-2. Vi har gjort dem ljusare, och visar dem för det mesta i appens egna färger.</p>
        <p lang="en" className="text-sm text-muted-foreground">
          Contains modified Copernicus Sentinel data 2018–2026.
        </p>
        <p>Landskapet längre bort i Visa i 3D kommer från ESA WorldCover (CC BY 4.0). Vi har anpassat färgerna och tagit bort vårsnön. Topparna, vattendragen, broarna och båtarna kommer från OpenStreetMap via Overture Maps.</p>
        <p lang="en" className="text-sm text-muted-foreground">
          © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
        </p>
        <p>Höjderna för vägar som ni ritar själva eller läser in från en GPX-fil kommer utanför fjällen och de stora lederna från de öppna höjdrutorna Terrain Tiles.</p>
        <p lang="en" className="text-sm text-muted-foreground">
          Terrain Tiles by Mapzen: terrain data for Norway © Kartverket, EU-DEM produced using Copernicus data and information funded by the European Union, SRTM
          and GMTED2010 courtesy of the U.S. Geological Survey, and ETOPO1 courtesy of the U.S. National Oceanic and Atmospheric Administration.
        </p>
        <ul className="space-y-0.5">
          <li>
            <Extern href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles och källorna</Extern>
          </li>
          <li>
            <Extern href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">Copernicus höjdmodell</Extern>
          </li>
          <li>
            <Extern href="https://www.svenskaturistforeningen.se/guider-tips/leder/padjelantaleden/">STF om Padjelantaleden</Extern>
          </li>
          <li>
            <Extern href="https://www.svenskaturistforeningen.se/guider-tips/leder/kungsleden/">STF om Kungsleden</Extern>
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl">Vikt per styck och deciliter</h2>
        <p>
          När du väljer en vanlig ingrediens, som Ägg eller Vetemjöl, räknas vikten från mängden. Vikterna kommer i första hand från Livsmedelsverkets mätningar av
          volymvikter. De som saknas där är uppskattade, till exempel ett ägg eller en lök, och står med ca framför. Du kan alltid ändra vikten själv.
        </p>
        <ul className="space-y-2">
          <li>
            <Extern href="https://www.livsmedelsverket.se/globalassets/publikationsdatabas/pm/2024/pm-2024-volymvikter-viktforandringsfaktorer-och-avfall.pdf">
              Livsmedelsverket: Volymvikter, viktförändringsfaktorer och avfall (PM 2024)
            </Extern>
          </li>
        </ul>
      </section>
    </article>
  )
}
