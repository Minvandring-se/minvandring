// Snabbare sätt att fylla förrådet: sorten som ett namn pekar på, och saker som man redan har i en turs
// packlista. Rena funktioner utan databas.
import { MAX_ANTAL, MAX_NAMN, type KategoriNyckel, type SakVarden, type UnderkategoriNyckel } from './forrad'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

export interface Kategorival {
  kategori: KategoriNyckel
  underkategori: UnderkategoriNyckel | null
}

/**
 * Ord som pekar ut en kategori, i ordning: det första ordet som finns i namnet vinner, så de mer precisa står först
 * ("sovsäck" före "säck", "dagsryggsäck" före "ryggsäck"). Orden jämförs med små bokstäver.
 */
const ORD: readonly [string, KategoriNyckel, UnderkategoriNyckel | null][] = [
  ['dagsryggsäck', 'packning', 'dagsryggsack'],
  ['packpåse', 'packning', 'packpasar'],
  ['drybag', 'packning', 'packpasar'],
  ['regnskydd', 'packning', 'regnskydd'],
  ['ryggsäck', 'packning', 'ryggsack'],
  ['klövjeväsk', 'hund', 'klovjevaska'],
  ['klövjesadel', 'hund', 'klovjevaska'],
  ['hundsele', 'hund', 'hundsele'],
  ['hundkoppel', 'hund', 'hundsele'],
  ['hundtäcke', 'hund', 'hundtacke'],
  ['hundjacka', 'hund', 'hundtacke'],
  ['tasskydd', 'hund', 'tassvard'],
  ['hundsko', 'hund', 'tassvard'],
  ['hundmat', 'hund', 'hundmat'],
  ['hundfoder', 'hund', 'hundmat'],
  ['hundskål', 'hund', 'hundskal'],
  ['hundfilt', 'hund', 'hundsang'],
  ['hundbädd', 'hund', 'hundsang'],
  ['hund', 'hund', null],
  ['tältpinn', 'talt', 'talttillbehor'],
  ['tarp', 'talt', 'tarp'],
  ['vindsäck', 'talt', 'vindsack'],
  ['hängmatta', 'talt', 'hangmatta'],
  ['tält', 'talt', 'talt'],
  ['sovsäck', 'sova', 'sovsack'],
  ['quilt', 'sova', 'quilt'],
  ['liggunderlag', 'sova', 'liggunderlag'],
  ['sittunderlag', 'sova', 'sittunderlag'],
  ['underlag', 'sova', 'liggunderlag'],
  ['kudde', 'sova', 'kudde'],
  ['lakan', 'sova', 'lakan'],
  ['brännare', 'kok', 'brannare'],
  ['gas', 'kok', 'bransle'],
  ['kastrull', 'kok', 'kastrull'],
  ['kokkärl', 'kok', 'kastrull'],
  ['stekpanna', 'kok', 'kastrull'],
  ['kåsa', 'kok', 'kasa'],
  ['mugg', 'kok', 'kasa'],
  ['spork', 'kok', 'bestick'],
  ['sked', 'kok', 'bestick'],
  ['bestick', 'kok', 'bestick'],
  ['kaffe', 'kok', 'kaffe'],
  ['disk', 'kok', 'disk'],
  ['kök', 'kok', null],
  ['vattenfilter', 'vatten', 'filter'],
  ['filter', 'vatten', 'filter'],
  ['flaska', 'vatten', 'flaska'],
  ['vattensäck', 'vatten', 'dricksystem'],
  ['underställ', 'klader', 'understall'],
  ['fleece', 'klader', 'mellanlager'],
  ['dunjacka', 'klader', 'isolering'],
  ['vindjacka', 'klader', 'vindklader'],
  ['regnjacka', 'klader', 'regnklader'],
  ['skaljack', 'klader', 'regnklader'],
  ['skalbyx', 'klader', 'regnklader'],
  ['regnbyxor', 'klader', 'regnklader'],
  ['byxor', 'klader', 'byxor'],
  ['shorts', 'klader', 'byxor'],
  ['t-shirt', 'klader', 'trojor'],
  ['tröja', 'klader', 'trojor'],
  ['långkalsonger', 'klader', 'understall'],
  ['kalsonger', 'klader', 'underklader'],
  ['trosor', 'klader', 'trosor'],
  ['sport-bh', 'klader', 'bh'],
  ['sportbh', 'klader', 'bh'],
  ['linne', 'klader', 'understall'],
  ['strumpor', 'klader', 'strumpor'],
  ['mössa', 'klader', 'huvudbonad'],
  ['keps', 'klader', 'keps'],
  ['hatt', 'klader', 'keps'],
  ['sydväst', 'klader', 'keps'],
  ['buff', 'klader', 'buff'],
  ['halsvärmare', 'klader', 'buff'],
  ['pannband', 'klader', 'pannband'],
  ['handskar', 'klader', 'handskar'],
  ['vantar', 'klader', 'handskar'],
  ['myggnät', 'klader', 'myggklader'],
  ['solglasögon', 'klader', 'solglasogon'],
  ['jacka', 'klader', null],
  ['kängor', 'skor', 'kangor'],
  ['lägerskor', 'skor', 'lagerskor'],
  ['snöskor', 'vinter', 'snoskor'],
  ['skor', 'skor', null],
  ['sandaler', 'skor', 'lagerskor'],
  ['damasker', 'skor', 'damasker'],
  ['pannlampa', 'prylar', 'pannlampa'],
  ['lampa', 'prylar', 'pannlampa'],
  ['powerbank', 'prylar', 'powerbank'],
  ['batteri', 'prylar', 'powerbank'],
  ['laddare', 'prylar', 'laddning'],
  ['kabel', 'prylar', 'laddning'],
  ['solpanel', 'prylar', 'solpanel'],
  ['nödsändare', 'prylar', 'kommunikation'],
  ['plb', 'prylar', 'kommunikation'],
  ['inreach', 'prylar', 'kommunikation'],
  ['satellit', 'prylar', 'kommunikation'],
  ['gps', 'prylar', 'kommunikation'],
  ['klocka', 'prylar', 'klocka'],
  ['hörlurar', 'prylar', 'ljud'],
  ['kamera', 'prylar', 'kamera'],
  ['karta', 'sakerhet', 'karta'],
  ['kompass', 'sakerhet', 'karta'],
  ['tändare', 'sakerhet', 'eld'],
  ['tändstickor', 'sakerhet', 'eld'],
  ['visselpipa', 'sakerhet', 'nodutrustning'],
  ['räddningsfilt', 'sakerhet', 'nodutrustning'],
  ['kniv', 'verktyg', 'kniv'],
  ['multiverktyg', 'verktyg', 'kniv'],
  ['stavar', 'verktyg', 'stavar'],
  ['silvertejp', 'verktyg', 'lagning'],
  ['lagning', 'verktyg', 'lagning'],
  ['yxa', 'verktyg', 'yxa'],
  ['såg', 'verktyg', 'yxa'],
  ['förband', 'medicin', 'forband'],
  ['plåster', 'medicin', 'forband'],
  ['skavsår', 'medicin', 'skavsar'],
  ['compeed', 'medicin', 'skavsar'],
  ['värktablett', 'medicin', 'mediciner'],
  ['tandborste', 'hygien', 'toalett'],
  ['tandkräm', 'hygien', 'toalett'],
  ['toapapper', 'hygien', 'toalett'],
  ['snöspade', 'vinter', 'snospade'],
  ['spade', 'hygien', 'toalett'],
  ['tvål', 'hygien', 'tvatt'],
  ['handsprit', 'hygien', 'tvatt'],
  ['handduk', 'hygien', 'tvatt'],
  ['solkräm', 'hygien', 'sol_mygg'],
  ['myggmedel', 'hygien', 'sol_mygg'],
  ['skidor', 'vinter', 'skidor'],
  ['pulka', 'vinter', 'pulka'],
  ['örngott', 'sova', 'kudde'],
  ['poncho', 'klader', 'regnklader'],
  ['skosnör', 'verktyg', 'lagning'],
  ['myggspre', 'hygien', 'sol_mygg'],
  ['hudkräm', 'hygien', null],
  ['hårborste', 'hygien', null],
  ['tampong', 'hygien', null],
  ['fiske', 'ovrigt', 'fiske'],
  ['bok', 'ovrigt', 'bocker'],
  ['kortlek', 'ovrigt', 'bocker'],
]

/** Kategorin som namnet pekar på, eller null när inget ord känns igen. */
export function gissaKategori(namn: string): Kategorival | null {
  const t = namn.toLowerCase()
  for (const [ord, kategori, underkategori] of ORD) if (t.includes(ord)) return { kategori, underkategori }
  return null
}

export interface Turkandidat {
  /** Packradens id. */
  id: string
  varden: SakVarden & { produkt_id: string | null }
  /** Samma produkt eller samma namn finns redan i förrådet. */
  finnsRedan: boolean
}

/**
 * Det man bär själv i en tur, som saker till förrådet: raderna man bär (också gemensamma) och raderna alla ska ha,
 * med ens egen modell när man har valt en. Det som inte ska med i turen tas inte med, och inte heller det som redan
 * finns i förrådet med samma produkt eller samma namn (det markeras i stället).
 */
export function franTur(
  rader: readonly PackradRad[],
  status: readonly PackstatusRad[],
  mittId: string,
  forrad: readonly { namn: string; produkt_id: string | null }[],
): Turkandidat[] {
  const produkter = new Set(forrad.flatMap((s) => (s.produkt_id ? [s.produkt_id] : [])))
  const namn = new Set(forrad.map((s) => s.namn.trim().toLowerCase()))
  const egen = new Map(status.filter((s) => s.deltagare_id === mittId && s.namn).map((s) => [s.packrad_id, s]))
  const behovsInte = new Set(status.filter((s) => s.deltagare_id === mittId && s.behovs_inte).map((s) => s.packrad_id))
  return rader
    .filter((r) => r.med && (r.alla ? !behovsInte.has(r.id) : r.bars_av === mittId))
    .sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn, 'sv'))
    .map((r) => {
      const modell = r.alla ? egen.get(r.id) : undefined
      const sakNamn = (modell?.namn ?? r.namn).trim().slice(0, MAX_NAMN)
      const produkt_id = modell ? modell.produkt_id : r.produkt_id
      const varden = {
        namn: sakNamn,
        kategori: r.kategori,
        underkategori: r.underkategori,
        produkt_id,
        typ: r.typ,
        antal: Math.min(Math.max(r.antal, 1), MAX_ANTAL),
        vikt_g: modell ? modell.vikt_g : r.vikt_g,
        notering: null,
      }
      return { id: r.id, varden, finnsRedan: (produkt_id !== null && produkter.has(produkt_id)) || namn.has(sakNamn.toLowerCase()) }
    })
}
