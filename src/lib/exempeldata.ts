// Exempelinnehåll för de planerade sidorna (Statistik och Dagbok) och Mitt förråds översikt. De visas med etiketten
// "Kommer snart", så att vi ser hur de kommer att se ut. Inget av det här ligger i databasen. Turens översikt visar
// inga exempel, bara Det här kommer (KOMMANDE i src/moduler/turer/logik/turdelar.ts). När en del byggs på riktigt tas
// dess exempel bort härifrån. När filen är tom kan den tas bort.

export const STATISTIK = {
  ar: ['2025', '2026', 'Alla år'],
  valtAr: '2026',
  nyckeltal: [
    { etikett: 'Turer', varde: '5' },
    { etikett: 'Kilometer', varde: '312' },
    { etikett: 'Nätter ute', varde: '19' },
    { etikett: 'Snitt startvikt', varde: '11,8 kg' },
  ],
  manader: ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'],
  kmPerManad: [0, 0, 12, 0, 29, 47, 89, 106, 29, 0, 0, 0],
  mestAnvand: [
    { namn: 'Tält för två', varde: '19 nätter' },
    { namn: 'Sovsäck, dun −5 °C', varde: '19 nätter' },
    { namn: 'Ryggsäck 58 liter', varde: '5 turer' },
  ],
  aldrigAnvand: [
    { namn: 'Extra fleecetröja', varde: '420 g' },
    { namn: 'Ett andra vattenfilter', varde: '90 g' },
  ],
}

/** Dagbok: en tidslinje för en tur. */
export const DAGBOK = {
  tur: 'Jämtlandstriangeln 2026',
  dagar: [
    { dag: 'Dag 1, fredag 3 juli', rubrik: 'Storulvån till Sylarna', text: 'Regn hela förmiddagen och sol vid stugan. Erik hittade de första hjortronen.', bilder: 4 },
    { dag: 'Dag 2, lördag 4 juli', rubrik: 'Sylarna till Blåhammaren', text: 'Blåsigt över fjället. Anna lagade linsgryta, den bästa middagen på hela turen.', bilder: 7 },
    { dag: 'Dag 3, söndag 5 juli', rubrik: 'Blåhammaren till Storulvån', text: 'Kort sista dag. Bad i bäcken innan bussen hem.', bilder: 2 },
  ],
}

/**
 * Mitt förråd, enligt skissen Forrad-dator. Det som kräver databasen eller packlistorna visas som exempel med Kommer snart.
 * Ingen av sakerna här är en riktig sak i någons förråd.
 */
export const FORRAD_EXEMPEL = {
  flikar: [
    { namn: 'Önskelista', antal: 2 },
    { namn: 'Utlånat', antal: 1 },
    { namn: 'Pensionerat', antal: 0 },
  ],
  onskelista: [
    { namn: 'Uppblåsbart liggunderlag', not: 'Saknas i förrådet' },
    { namn: 'Lättare ryggsäck, 60 liter', not: '−1,2 kg' },
  ],
}

/** Exempeltexten i Karta och höjdprofil på turens översikt, tills GPX-importen finns. */
