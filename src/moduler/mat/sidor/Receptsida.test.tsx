import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Katalogrecept } from '@/moduler/mat/logik/receptkatalog'

// Sidan ritas som HTML utan webbläsare och utan databas, så att det som visas går att kontrollera.

const grot: Katalogrecept = {
  id: 'aprikosgrot',
  namn: 'Aprikosgröt med valnötter',
  maltid: 'frukost',
  portioner: 1,
  kok_kravs: true,
  torkning_hemma: false,
  beskrivning: 'Krämig gröt som sväller under lock.',
  mangder: 'fran_kallan',
  inspirerat_av: 'Trail Recipes',
  inspirerat_av_url: 'https://trail.recipes/',
  status: 'otestat',
  bild: false,
  ingredienser: [
    {
      ordning: 1,
      ingrediens: 'Snabbhavregryn',
      mangd: 6,
      enhet: 'msk',
      packas: 'hemma',
      kommentar: null,
      gram: null,
      livsmedel_nummer: 702,
      varukatalog_id: null,
      livsmedel: { namn: 'Havregryn fullkorn', grupp: 'Ris eller annat spannmål', allergener: ['gluten'], fler_allergener: [], kcal_per_100g: 370, protein_per_100g: 13 },
      varukatalog: null,
    },
    { ordning: 2, ingrediens: 'Ghee', mangd: 1, enhet: 'msk', packas: 'separat', kommentar: null, gram: null, livsmedel_nummer: null, varukatalog_id: null, livsmedel: null, varukatalog: null },
    { ordning: 3, ingrediens: 'Vatten', mangd: 2.5, enhet: 'dl', packas: 'pa_plats', kommentar: null, gram: null, livsmedel_nummer: null, varukatalog_id: null, livsmedel: null, varukatalog: null },
  ],
  steg: [
    { steg_nr: 2, var: 'turen', steg: 'Koka upp vattnet.', tid_min: '5–10' },
    { steg_nr: 1, var: 'hemma', steg: 'Blanda grynen i en påse.', tid_min: null },
  ],
}

vi.mock('@/moduler/mat/hookar/useReceptkatalog', () => ({
  useReceptkatalog: () => ({ recept: [grot], forsokIgen: () => {} }),
  useRedigerbaraTurer: () => [],
  hamtaTurlage: async () => null,
}))
vi.mock('@/moduler/mat/hookar/useRecept', () => ({ useRecept: () => ({ recept: [], laddaOm: async () => {} }), sparaRecept: async () => null }))

const { MinvandringsRecept } = await import('@/moduler/mat/komponenter/MinvandringsRecept')

const rita = (adress: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[adress]}>
      <Routes>
        <Route path="/matplanering/recept" element={<MinvandringsRecept />} />
      </Routes>
    </MemoryRouter>,
  )

describe('MinVandrings recept', () => {
  it('visar korten med måltid, kök och okända allergener, men inte om receptet är provlagat', () => {
    const html = rita('/matplanering/recept')
    expect(html).toContain('href="/matplanering/recept?recept=aprikosgrot"')
    for (const t of ['Frukost', 'Aprikosgröt med valnötter', 'Kök krävs', 'Allergener okända']) expect(html).toContain(t)
    expect(html).not.toContain('provlagat')
    expect(html).not.toContain('<dialog')
  })

  it('öppnar receptet i detaljvyn med ingredienser, steg hemma och på turen, källan och knapparna', () => {
    const html = rita('/matplanering/recept?recept=aprikosgrot')
    expect(html).toContain('<dialog')
    for (const t of [
      'Aprikosgröt med valnötter',
      'Portioner',
      'Krämig gröt som sväller under lock.',
      'Antal personer',
      'aria-label="En person färre" disabled=""',
      '6 msk',
      'Snabbhavregryn',
      'Packas för sig',
      'På plats',
      'Innehåller gluten.',
      'Allergenerna är okända för en ingrediens',
      'Hemma',
      'På turen',
      'Koka upp vattnet.',
      '5–10 min',
      'Lägg i en tur',
      'Spara som eget recept',
    ])
      expect(html).toContain(t)
    expect(html.indexOf('Blanda grynen')).toBeLessThan(html.indexOf('Koka upp vattnet'))
    // Kcal står bara i nyckeltalen, inte en gång till under ingredienserna. Skriv ut finns i foten.
    expect(html).not.toContain('kcal per portion.')
    expect(html).not.toContain('Kcal går inte att räkna än.')
    expect(html).toContain('Skriv ut')
    // Matdelen visar inga källor eller länkar bort. De står på sidan Källor.
    expect(html).not.toContain('Inspirerat av')
    expect(html).not.toContain('trail.recipes')
  })

  it('fäller ut valet av tur när man kommer från en tur', () => {
    const html = rita('/matplanering/recept?recept=aprikosgrot&tur=abc')
    expect(html).toContain('Välj tur')
    expect(html).toContain('Lägg i turen')
    expect(html).not.toContain('Lägg i en tur')
  })

  it('säger till när receptet inte finns', () => {
    const html = rita('/matplanering/recept?recept=finns-inte')
    expect(html).toContain('Receptet finns inte')
    expect(html).not.toContain('<dialog')
  })

})
