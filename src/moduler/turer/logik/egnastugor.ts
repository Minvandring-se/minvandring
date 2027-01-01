// Stugor vi har lagt till själva, för att de saknas på kartan eller står där utan namn. De ligger för sig och inte i
// utdraget ur OpenStreetMap, så att npm run kartlager inte tar bort dem. Lägena kommer från Naturvårdsverkets öppna data
// (CC0) och från de sidor där den som sköter stugan visar var den ligger. Bara stugor där både läget och att man får sova
// där är bekräftat är med. Ligger flera stugor på samma ställe är de en punkt. Kontrollerat 2027-01-01.
import { avstandKm, type Punkt } from '@/moduler/turer/logik/karta'
import { rutnyckel, type Filplats, type Lagerfil } from '@/moduler/turer/logik/kartlager'
import { ortnamn, RASTSTUGA } from '@/moduler/turer/logik/ledplan'
import type { Platspost } from '@/moduler/turer/logik/platsnamn'

export const EGNA_STUGOR: readonly Filplats[] = [
  ['stuga', 1901331, 6785080, 'Nikkaluokta', { avgift: 'ja', hemsida: 'https://nikkaluokta.com/boende' }],
  ['stuga', 1746918, 6772250, 'STF Ritsem', { agare: 'Svenska Turistföreningen', baddar: '26–50', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-ritsem/' }],
  ['stuga', 1583654, 6665614, 'Lomtjärn', { baddar: '4', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/norrbottens-lan/raststuga-lomtjarn' }],
  ['stuga', 1602552, 6656559, 'Guijaure', { baddar: '4', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/norrbottens-lan/raststuga-guijaure' }],
  ['stuga', 1724316, 6649117, 'Vuonatjvikens stugby', { avgift: 'ja', hemsida: 'https://vuonatjviken.com/stugby.html' }],
  ['stuga', 1696577, 6638741, 'Kyrkans fjällgård Jäkkvik', { avgift: 'ja', hemsida: 'https://kyrkansfjallgardjakkvik.com/vandrarhem-och-camping/' }],
  ['stuga', 1655431, 6628545, 'Bäverholmens värdshus', { avgift: 'ja', hemsida: 'https://www.baverholmswardshus.se/stugor/' }],
  ['stuga', 1665636, 6627862, 'Stugorna i Adolfström', { avgift: 'ja', hemsida: 'https://adolfstrom.com/stugor-adolfstrom' }],
  ['obemannad', 1555262, 6627338, 'Vindelkroken', { baddar: '4', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-vindelkroken-vindelfjallen' }],
  ['stuga', 1712057, 6597568, 'Delliknäs, ladugårdsbyggnaden', { hemsida: 'https://www.naturkartan.se/sv/norrbottens-lan/laisdalen-fur-lagardsbyggnad-delliknas' }],
  ['obemannad', 1712550, 6597330, 'Delliknäs, östra besökshuset', { hemsida: 'https://www.naturkartan.se/sv/norrbottens-lan/laisdalen-fur-ostra-besokshuset-delliknas' }],
  ['obemannad', 1687391, 6590921, 'Giertsbäckskojan', { baddar: '6–8', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/giertsbackskojan-vindelfjallen' }],
  ['obemannad', 1549398, 6586721, 'Forsavanstugan', { baddar: '2', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-forsavan' }],
  ['obemannad', 1681749, 6585507, 'Råvojaurekojan', { baddar: '6', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/ravojaurekojan-vindelfjallen' }],
  ['obemannad', 1611650, 6580581, 'Aivakstugan', { baddar: '4', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-aivak-vindelfjallen' }],
  ['obemannad', 1587465, 6577943, 'Vatjosjöstugan', { baddar: '5', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-vatjomjaure-vindelfjallen' }],
  ['obemannad', 1637409, 6568533, 'Vapskojan', { baddar: '6–8', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/vapskojan-vindelfjallen' }],
  ['obemannad', 1645031, 6568221, 'Björnkojan', { baddar: '6–8', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/bjornkojan-vindelfjallen' }],
  ['stuga', 2375093, 6556537, 'Stugorna vid Kumpula, Sandskär', { avgift: 'ja', hemsida: 'https://www.sverigesnationalparker.se/upptack-nationalparkerna/haparanda-skargards-nationalpark/besok-parken/overnatta-i-parken' }],
  ['stuga', 1974694, 6555746, 'Stugan vid Lamburträsket', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/norrbottens-lan/lamburtrask-overnattningsstuga-med-nyckelbox' }],
  ['stuga', 1498342, 6554114, 'Stugorna vid Abelvattnet', { avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-abelvattnet' }],
  ['obemannad', 1623177, 6553632, 'Märsabäckskojan', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/marsabackskojan-vindelfjallen' }],
  ['obemannad', 1631073, 6553041, 'Magasjöstugan', { baddar: '4', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/magasjostugan-vindelfjallen' }],
  ['obemannad', 1639463, 6550690, 'Stor-Aisekojan', { baddar: '6–8', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stor-aisekojan-vindelfjallen' }],
  ['obemannad', 1703554, 6535390, 'Blaikenkojan', { baddar: '4–6', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/kojan-i-blaiken-blaikstugan' }],
  ['obemannad', 1600080, 6511279, 'Matskanstugan', { baddar: '8', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stuga-matskan-marsfjallet' }],
  ['obemannad', 1613515, 6502788, 'Nattsjöstugan', { baddar: '4–6', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/nattsjostugan-marsfjallet' }],
  ['hydda', 1567534, 6501225, 'Kåtan vid Oxbäcken', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/kata-oxbacken-njakafjall' }],
  ['obemannad', 1574997, 6497429, 'Kojan vid Kojsjön', { baddar: '2', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/kojsjon-koja-njakafjall' }],
  ['obemannad', 1573962, 6495539, 'Stugan vid Fisklössjön', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/fisklossjon-stuga-njakafjall' }],
  ['obemannad', 1509898, 6479824, 'Grubbsjöstugan', { baddar: '4–6', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/grubbsjostugan-rodingsjo' }],
  ['stuga', 2157386, 6447996, 'Spanarstugan', { baddar: '8', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/spanarstugan-bjuroklubb' }],
  ['stuga', 2160710, 6443806, 'Grundskatanstugan', { baddar: '6–7', avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/grundskatanstugan-bjoroklubb' }],
  ['obemannad', 1688364, 6403790, 'Stenbitkojan', { baddar: '4', avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasterbottens-lan/stenbitkojan-stenbithojden' }],
  ['obemannad', 1784040, 6389455, 'Folke Ricklunds stuga', { baddar: '2', hemsida: 'https://www.naturkartan.se/sv/vasternorrlands-lan/stuga-stockholmsgata' }],
  ['hydda', 1681447, 6385911, 'Kåtan söder om Lill-Kärmsjön', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/karmsjobacken.html' }],
  ['obemannad', 1893860, 6349750, 'Stugan på Skallberget', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/skallberget.html' }],
  ['obemannad', 1771781, 6344654, 'Fäbodstugan i Åttjärnsbodarna', { baddar: '2–3', hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/attjarnsbodarna.html' }],
  ['obemannad', 1712827, 6344257, 'Mobodarna', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/oringsjo.html' }],
  ['stuga', 1296640, 6314897, 'STF Vålådalen Fjällstation', { agare: 'Svenska Turistföreningen', baddar: '225', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-valadalen-fjallstation/' }],
  ['obemannad', 1850895, 6311197, 'Tärnättvattnen', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasternorrlands-lan/overnattningsstuga-vid-tarnattvattnen' }],
  ['obemannad', 1853702, 6311039, 'Tärnättholmen', { avgift: 'nej', hemsida: 'https://www.naturkartan.se/sv/vasternorrlands-lan/overnattningsstuga-paa-tarnattholmarna' }],
  ['stuga', 1365233, 6293743, 'STF Arådalen Fjällstuga', { agare: 'Svenska Turistföreningen', baddar: '14', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-aradalen-fjallstuga/' }],
  ['obemannad', 1744839, 6291890, 'Stugan vid Västeråsen', { baddar: '4', hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/algberget-bjornberget.html' }],
  ['obemannad', 1704846, 6282209, 'Bagarstugan i Rigåsen', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/rigasen.html' }],
  ['obemannad', 1815500, 6281550, 'Fjärdbotten', { avgift: 'nej', hemsida: 'https://www.hogakusten.com/sv/hogakustenleden/boende' }],
  ['obemannad', 1593273, 6268857, 'Stugan vid Nybyggesjön', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/jamtgaveln.html' }],
  ['obemannad', 1584318, 6267633, 'Raskbodarna', { hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/jamtgaveln.html' }],
  ['obemannad', 1532995, 6260866, 'Stugan vid Rången', { baddar: '2', hemsida: 'https://www.naturkartan.se/sv/jamtlands-lan/stugan-vid-rangen-helvetesbrannan-2000690-helvetesbrannan-2000915' }],
  ['obemannad', 1526280, 6260023, 'Stugan vid Djuptjärn', { baddar: '2–4', hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/helvetesbrannan.html' }],
  ['obemannad', 1533754, 6259778, 'Stugan vid Kniptjärn', { baddar: '4', hemsida: 'https://www.naturkartan.se/sv/jamtlands-lan/stugan-vid-kniptjarn' }],
  ['obemannad', 1534477, 6258277, 'Stugan vid Mejerstjärn', { baddar: '2–4', hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/helvetesbrannan.html' }],
  ['obemannad', 1538965, 6256996, 'Stugan vid Flistersjön', { baddar: '2–4', hemsida: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/naturreservat/helvetesbrannan.html' }],
  ['stuga', 1249597, 6221723, 'STF Storrödtjärn Fjällstuga', { agare: 'Svenska Turistföreningen', baddar: '20', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-storrodtjarn-fjallstuga/' }],
  ['stuga', 1241598, 6216808, 'Särsjöstugorna', { avgift: 'ja', hemsida: 'https://www.lansstyrelsen.se/dalarna/besoksmal/stugor-i-dalafjallen/sarsjostugorna.html' }],
  ['stuga', 1318197, 6192450, 'Morvallen', { baddar: '4–6', avgift: 'ja', hemsida: 'https://www.lansstyrelsen.se/dalarna/besoksmal/stugor-i-dalafjallen/morvallen.html' }],
  ['stuga', 1221877, 6177512, 'Holmsjökojan', { baddar: '5', avgift: 'ja', hemsida: 'https://www.lansstyrelsen.se/dalarna/besoksmal/stugor-i-dalafjallen/holmsjokojan.html' }],
  ['obemannad', 1615046, 6123540, 'Skogskojan i Annefors', { hemsida: 'https://www.naturkartan.se/en/gavleborgs-lan/skogskoja-finnskogsleden-annefors' }],
  ['stuga', 1733448, 6116765, 'Stugorna på Storjungfrun', { avgift: 'ja', hemsida: 'https://www.lansstyrelsen.se/gavleborg/besoksmal/naturreservat/storjungfrun.html' }],
  ['obemannad', 1342400, 6112100, 'Smågankojan', { avgift: 'ja', hemsida: 'https://vasaloppet.se/om-oss/vasaloppsarenan/' }],
  ['stuga', 1714559, 6104632, 'Järn-Britas koja', { avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/gavleborgs-lan/jarn-britas-koja' }],
  ['stuga', 1771707, 6050118, 'Ledskärsstugan', { baddar: '4', avgift: 'ja', hemsida: 'https://www.upplandsstiftelsen.se/hitta-ut/bo/ledskarstugan/' }],
  ['obemannad', 1720636, 6042430, 'Övernattningsstugan i Bredforsen', { avgift: 'nej', hemsida: 'https://www.lansstyrelsen.se/gavleborg/besoksmal/naturreservat/bredforsen.html?sort=none&sv.12.382c024b1800285d5863a885.route=/&sv.target=12.382c024b1800285d5863a885' }],
  ['obemannad', 1722399, 6042202, 'Gässöns raststuga', { baddar: '2', avgift: 'nej', hemsida: 'https://www.upplandsstiftelsen.se/hitta-ut/bo/gassons-raststuga/' }],
  ['obemannad', 1511988, 6039461, 'Dragsjöns kolarkoja', { baddar: '2', hemsida: 'https://www.borlange.se/uppleva-och-gora/idrott-motion-och-friluftsliv/friluftsliv-och-rekreationsomraden/overnattningsstugor' }],
  ['stuga', 1670514, 6019846, 'STF Torröstugan', { agare: 'Svenska Turistföreningen', baddar: '6', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-torrostugan-farnebofjarden/' }],
  ['stuga', 1669807, 6019759, 'STF Stad-Arvids stuga', { agare: 'Svenska Turistföreningen', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-stad-arvids-stuga-farnebofjarden/' }],
  ['obemannad', 1574360, 5983330, 'Älg-Eriks stuga', { hemsida: 'https://www.bruksleden.se/mer/alg-eriks-stuga' }],
  ['obemannad', 1599170, 5982470, 'Stenbjörnskojan', { baddar: '8', hemsida: 'https://www.bruksleden.se/vandra/stora-acktjarn-stenbjornskojan-bruksleden-etapp-10' }],
  ['stuga', 1495685, 5937417, 'Gårdsjötorps stugor', { avgift: 'ja', hemsida: 'https://orebro.se/kultur--fritid/natur--parker/natur---kulturreservat/gardsjotorp.html' }],
  ['stuga', 1713590, 5918108, 'Stugorna vid Skottvångs gruva', { avgift: 'ja', hemsida: 'https://www.sormlandsleden.se/logi/' }],
  ['stuga', 1919220, 5839000, 'Stugorna på Gotska Sandön', { avgift: 'ja', hemsida: 'https://www.sverigesnationalparker.se/upptack-nationalparkerna/gotska-sandon/besok-parken/overnatta-i-parken' }],
  ['stuga', 1680864, 5800741, 'Torrö lotsstuga', { avgift: 'ja', hemsida: 'https://www.ostgotaleden.se/karta/torro-f-d-lotshus' }],
  ['stuga', 1397163, 5731652, 'Svänö vandrarhem', { baddar: '24', avgift: 'ja', hemsida: 'https://storemossevandrarhem.se/vandarhem-boende/svano-vandrarhem/' }],
  ['stuga', 1387878, 5726221, 'Lövö vandrarhem', { baddar: '16', avgift: 'ja', hemsida: 'https://storemossevandrarhem.se/vandarhem-boende/lovo-vandrarhem/' }],
  ['stuga', 1294892, 5712479, 'Ätrans stugby', { avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/hallands-lan/atrans-fritidsanlaggning' }],
  ['stuga', 1318226, 5676748, 'Gyltigestugan', { avgift: 'ja', hemsida: 'https://www.friluftsframjandet.se/regioner/syd/lokalavdelningar/halmstad/gyltigestugan/' }],
  ['stuga', 1527705, 5630922, 'Karlsnäsgården', { avgift: 'ja', hemsida: 'https://www.naturkartan.se/sv/blekinge-lan/karlsnasgarden' }],
  ['stuga', 1325321, 5603105, 'Killahuset', { avgift: 'ja', hemsida: 'https://www.sverigesnationalparker.se/upptack-nationalparkerna/soderasens-nationalpark/besok-parken/overnatta-i-parken' }],
  ['stuga', 1369116, 5555986, 'Raftarps stuga', { baddar: '8', avgift: 'ja', hemsida: 'https://www.destinationsnogeholm.se/raftarp/' }],
]

/** Så nära ligger en stuga utan namn på kartan när det är samma stuga som vår. */
const SAMMA_STUGA_KM = 0.15
/** Närmare än så här är det samma stuga, också när kartan har den på andra sidan gården. */
const SAMMA_KM = 0.8
/** Så nära ligger platser med samma namn när det är samma plats. */
const SAMMA_PLATS_KM = 3

const punkt = ([, lng, lat]: Filplats): Punkt => [lng / 1e5, lat / 1e5]

const perRuta = new Map<string, Filplats[]>()
for (const s of EGNA_STUGOR) {
  const ruta = rutnyckel(punkt(s))
  perRuta.set(ruta, [...(perRuta.get(ruta) ?? []), s])
}

/** Platserna i en ruta med våra stugor. En stuga utan namn på samma ställe byts mot vår, så att den inte syns två gånger. */
export function medEgnaStugor(ruta: string, platser: readonly Filplats[]): Filplats[] {
  const egna = perRuta.get(ruta) ?? []
  const bort = new Set(
    egna.flatMap((s) => {
      const nara = platser
        .filter(([sort, , , namn]) => (sort === 'stuga' || sort === 'obemannad' || sort === 'hydda') && !namn)
        .map((p) => ({ p, km: avstandKm(punkt(p), punkt(s)) }))
        .sort((a, b) => a.km - b.km)[0]
      return nara && nara.km <= SAMMA_STUGA_KM ? [nara.p] : []
    }),
  )
  return [...platser.filter((p) => !bort.has(p)), ...egna]
}

/** Stugor som kartdatan kallar något annat än det de heter: det korta namnet och det långa, och fakta när kartdatans är gamla. */
const BATTRE_NAMN: Record<string, [kort: string, langt: string, fakta?: Filplats[4]]> = {
  'Kebnekaise Restaurant': ['Kebnekaise', 'Kebnekaise Fjällstation'],
  Vistasstuga: ['Vistas', 'Vistas Fjällstuga'],
  Abiskojåkka: ['Abisko Turiststation', ''],
  'Abiskojåkka Fjällstuga': ['Abisko Turiststation', 'STF Abisko Turiststation', { agare: 'Svenska Turistföreningen', baddar: '377', avgift: 'ja', hemsida: 'https://www.svenskaturistforeningen.se/boende/stf-abisko-turiststation/' }],
  'Kaskavagge shelter': ['Kaskavagge', 'Kaskavagge vindskydd'],
}

/** Platserna i en ruta med våra stugor och de rätta namnen. */
export function rutaMedEgnaStugor(ruta: string, fil: Lagerfil): Lagerfil {
  const fel = fil.platser.some((p) => p[3] && Object.hasOwn(BATTRE_NAMN, p[3]))
  if (!perRuta.has(ruta) && !fel) return fil
  return { ...fil, platser: medEgnaStugor(ruta, fil.platser).map((p): Filplats => (p[3] && Object.hasOwn(BATTRE_NAMN, p[3]) ? [p[0], p[1], p[2], BATTRE_NAMN[p[3]][1], BATTRE_NAMN[p[3]][2] ?? p[4]] : p)) }
}

/** Platserna man får förslag på i Från och Till, med våra stugor. */
export function forslagMedEgnaStugor(platser: readonly Platspost[]): Platspost[] {
  const egna = EGNA_STUGOR.flatMap((s): Platspost[] => {
    const namn = s[3] ?? ''
    const [lng, lat] = punkt(s)
    const ort = ortnamn(namn)
    const finns = platser.some((p) => p[0].toLowerCase() === ort.toLowerCase() && avstandKm([p[3], p[4]], [lng, lat]) < SAMMA_PLATS_KM)
    return finns || RASTSTUGA.test(namn) ? [] : [[ort, namn === ort ? '' : namn, 'stuga', lng, lat]]
  })
  return [...platser.map((p): Platspost => (Object.hasOwn(BATTRE_NAMN, p[0]) ? [BATTRE_NAMN[p[0]][0], BATTRE_NAMN[p[0]][1], p[2], p[3], p[4]] : p)), ...egna]
}

/** Stugorna i platslistan och våra egna, också när det redan finns en ort med samma namn, som Ritsem. */
export function allaStugor(platser: readonly Platspost[]): Platspost[] {
  const stugor = platser.filter((p) => p[2] === 'stuga')
  const egna = EGNA_STUGOR.flatMap((s): Platspost[] => {
    const namn = s[3] ?? ''
    const [lng, lat] = punkt(s)
    const finns = stugor.some((p) => avstandKm([p[3], p[4]], [lng, lat]) < SAMMA_KM)
    return finns || RASTSTUGA.test(namn) ? [] : [[ortnamn(namn), namn, 'stuga', lng, lat]]
  })
  return [...stugor, ...egna]
}
