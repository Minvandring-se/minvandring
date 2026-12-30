import { describe, expect, it } from 'vitest'
import { antalDagar, boenderad, arPlanerad, dagarMedNyDag, dagenEfter, etappandring, etappdagar, etappfalt, etapprubrik, etappsumma, kmFran, kmText, nattText, nyDag, tolkaEtapp, type Etappfalt } from './etapper'
import type { Etapp } from '@/lib/typer'

function etapp(dag: number, ovrigt: Partial<Etapp> = {}): Etapp {
  return { id: `e${dag}`, tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...ovrigt }
}

const tomt: Etappfalt = { fran: '', till: '', km: '', natt: '', boende: '', bokad: false, notering: '' }

describe('tolkaEtapp', () => {
  it('trimmar, gör tomma fält tomma och läser kilometer med komma', () => {
    const r = tolkaEtapp({ ...tomt, fran: ' Abisko ', till: 'Abiskojaure', km: '12,54', boende: 'stuga', bokad: true })
    expect(r).toEqual({ ok: true, varden: { fran: 'Abisko', till: 'Abiskojaure', km: 12.5, natt: null, boende: 'stuga', bokad: true, notering: null } })
  })

  it('ett tält kan inte vara bokat, och ett tomt formulär är tillåtet', () => {
    const r = tolkaEtapp({ ...tomt, boende: 'talt', bokad: true })
    expect(r.ok && r.varden.bokad).toBe(false)
    expect(tolkaEtapp(tomt)).toEqual({ ok: true, varden: { fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null } })
  })

  it('stoppar fel sträcka och för långa texter', () => {
    expect(tolkaEtapp({ ...tomt, km: 'tolv' }).ok).toBe(false)
    expect(tolkaEtapp({ ...tomt, km: '0' }).ok).toBe(false)
    expect(tolkaEtapp({ ...tomt, km: '0,01' }).ok).toBe(false)
    for (const km of ['1e1', '0x10', '1 2', '-3']) expect(tolkaEtapp({ ...tomt, km }).ok).toBe(false)
    expect(tolkaEtapp({ ...tomt, km: '100' }).ok).toBe(false)
    expect(tolkaEtapp({ ...tomt, km: '99,9' }).ok).toBe(true)
    expect(tolkaEtapp({ ...tomt, natt: 'x'.repeat(81) }).ok).toBe(false)
    expect(tolkaEtapp({ ...tomt, notering: 'x'.repeat(301) }).ok).toBe(false)
  })
})

describe('etappandring', () => {
  const varden = (falt: Partial<Etappfalt>, e: Etapp | null) => {
    const r = tolkaEtapp({ ...etappfalt(e, null), ...falt })
    if (!r.ok) throw new Error(r.fel)
    return r.varden
  }

  it('sparar bara det som är ändrat, så att två kan ändra olika saker på samma dag', () => {
    const start = etapp(1, { fran: 'Abisko', till: 'Abiskojaure', km: '15.0' })
    const bokar = etappandring(varden({ natt: 'Abiskojaure', boende: 'stuga', bokad: true, notering: 'Kod vid dörren' }, start), start)
    const mater = etappandring(varden({ km: '14,5' }, start), start)
    expect(mater).toEqual({ km: 14.5 })
    expect({ ...start, ...bokar, ...mater }).toMatchObject({ fran: 'Abisko', km: 14.5, natt: 'Abiskojaure', boende: 'stuga', bokad: true, notering: 'Kod vid dörren' })
  })

  it('är tom när inget är ändrat, och sparar det man tömmer', () => {
    const e = etapp(1, { fran: 'Abisko', km: '15.0', boende: 'stuga', bokad: true })
    expect(etappandring(varden({}, e), e)).toEqual({})
    expect(etappandring(varden({ fran: '', km: '' }, e), e)).toEqual({ fran: null, km: null })
  })

  it('sparar boende och bokad ihop, så att ett tält aldrig blir bokat', () => {
    const e = etapp(1, { boende: 'stuga', bokad: true })
    expect(etappandring(varden({ boende: 'talt' }, e), e)).toEqual({ boende: 'talt', bokad: false })
    expect(etappandring(varden({ bokad: false }, e), e)).toEqual({ boende: 'stuga', bokad: false })
  })

  it('sparar allt som är ifyllt på en ny dag', () => {
    expect(etappandring(varden({ fran: 'Abisko', km: '12' }, null), null)).toEqual({ fran: 'Abisko', km: 12 })
  })
})

describe('etappfalt', () => {
  it('fyller från med gårdagens mål när dagen är tom', () => {
    expect(etappfalt(null, etapp(1, { till: 'Alesjaure' })).fran).toBe('Alesjaure')
    expect(etappfalt(etapp(2, { fran: 'Eget', km: '20.5' }), etapp(1, { till: 'Alesjaure' }))).toMatchObject({ fran: 'Eget', km: '20,5' })
  })

  it('föreslår turens startpunkt på en dag som inte är planerad, men ändrar aldrig en etapp som finns', () => {
    expect(etappfalt(null, null, ' Abisko ').fran).toBe('Abisko')
    expect(etappfalt(null, null, null).fran).toBe('')
    expect(etappfalt(etapp(1, { fran: null, till: 'Alesjaure' }), null, 'Abisko').fran).toBe('')
    expect(etappfalt(etapp(1, { fran: 'Nikkaluokta' }), null, 'Abisko').fran).toBe('Nikkaluokta')
  })
})

describe('etappdagar och etappsumma', () => {
  const etapper = [
    etapp(2, { fran: 'B', till: 'C', km: '20.5', natt: 'Sälka', boende: 'stuga' }),
    etapp(1, { fran: 'A', till: 'B', km: 15, boende: 'stuga', bokad: true }),
    etapp(3, { boende: 'talt' }),
    etapp(6, { km: 30 }),
  ]

  it('ger turens dagar i ordning och lägger etapper efter sista dagen för sig', () => {
    const d = etappdagar(4, etapper)
    expect(d.map((x) => [x.dag, x.etapp?.id ?? null, x.efterTuren])).toEqual([
      [1, 'e1', false],
      [2, 'e2', false],
      [3, 'e3', false],
      [4, null, false],
      [6, 'e6', true],
    ])
    expect(etappdagar(null, [])).toEqual([])
  })

  it('räknar kilometer, längsta dagen, planerade dagar och obokade stugor, men inte dagar efter turen', () => {
    expect(etappsumma(etappdagar(4, etapper))).toEqual({ km: 35.5, langsta: { dag: 2, km: 20.5 }, planerade: 3, utanKm: 2, obokade: [2] })
  })
})

describe('texter', () => {
  it('rubrik, natt och kilometer', () => {
    expect(etapprubrik(etapp(1, { fran: 'Abisko', till: 'Abiskojaure' }))).toBe('Abisko till Abiskojaure')
    expect(etapprubrik(etapp(1, { till: 'Sälka' }))).toBe('Till Sälka')
    expect(etapprubrik(etapp(1))).toBeNull()
    expect(nattText(etapp(1, { natt: 'Sälka fjällstuga', boende: 'stuga' }))).toBe('Natt: Sälka fjällstuga')
    expect(nattText(etapp(1, { boende: 'annat' }))).toBe('Natt: annat boende')
    expect(nattText(etapp(1, { boende: 'talt' }))).toBe('Natt: tält')
    expect(nattText(etapp(1, { boende: 'talt', natt: 'Sälka fjällstuga' }))).toBe('Natt: Sälka fjällstuga (tält)')
    expect(nattText(etapp(1, { boende: 'ingen' }))).toBe('Ingen övernattning')
    expect(nattText(etapp(1, { boende: 'ingen', natt: 'Hemma' }))).toBe('Ingen övernattning')
    expect(kmText(12.5)).toBe('12,5 km')
    expect(kmFran('20.5')).toBe(20.5)
    expect(kmFran(null)).toBeNull()
    expect(arPlanerad(etapp(1))).toBe(false)
    expect(arPlanerad(etapp(1, { natt: 'Hemma' }))).toBe(true)
  })
})

describe('Ingen övernattning', () => {
  it('kan inte vara bokad och räknas aldrig som en obokad natt', () => {
    const falt: Etappfalt = { ...etappfalt(null, null), till: 'Hemma', natt: 'Kvar från förut', boende: 'ingen', bokad: true }
    const tolkat = tolkaEtapp(falt)
    expect(tolkat.ok && tolkat.varden).toMatchObject({ boende: 'ingen', bokad: false, natt: null })
    const summa = etappsumma(etappdagar(2, [etapp(1, { boende: 'stuga', bokad: false }), etapp(2, { boende: 'ingen' })]))
    expect(summa.obokade).toEqual([1])
  })
})

describe('boenderad', () => {
  const e = (boende: 'stuga' | 'talt' | 'annat' | 'ingen' | null, bokad = false, natt: string | null = null) => ({ boende, bokad, natt, till: 'Någonstans' })
  it('säger hur man bor och om det är bokat', () => {
    expect(boenderad(e('stuga', true), false)).toBe('Stuga, bokad')
    expect(boenderad(e('stuga'), false)).toBe('Stuga, inte bokad')
    expect(boenderad({ ...e('stuga'), natt: 'Stáloluokta Fjällstuga', till: 'Stáloluokta' }, false)).toBe('Stuga, går inte att boka')
    expect(boenderad(e('talt'), false)).toBe('Tält')
    expect(boenderad(e('annat', false, 'Hos Anna'), false)).toBe('Hos Anna, inte bokad')
  })
  it('säger till när boendet inte är valt, men inte sista dagen eller utan övernattning', () => {
    expect(boenderad(e(null), false)).toBe('Boende inte valt')
    expect(boenderad(e(null), true)).toBeNull()
    expect(boenderad(e('ingen'), false)).toBeNull()
    expect(boenderad(null, false)).toBeNull()
  })
})

describe('turens dagar följer etapperna', () => {
  it('räknar dagarna ur etapperna när antalet inte är bestämt', () => {
    expect(antalDagar(null, [])).toBe(1)
    expect(antalDagar(null, [etapp(1), etapp(4)])).toBe(4)
    expect(antalDagar(3, [etapp(1), etapp(4)])).toBe(3)
  })

  it('gör turen längre för en ny dag, men inte för en dag som redan låg utanför', () => {
    expect(dagarMedNyDag(null, [], 1)).toBe(1)
    expect(dagarMedNyDag(3, [etapp(1)], 2)).toBe(3)
    expect(dagarMedNyDag(3, [etapp(1)], 4)).toBe(4)
    expect(dagarMedNyDag(3, [etapp(1), etapp(4)], 4)).toBe(3)
  })

  it('ger dagen efter, och en ny dag sist i turen', () => {
    const dagar = etappdagar(2, [etapp(1)])
    expect(dagenEfter(dagar, 1)?.dag).toBe(2)
    expect(nyDag(dagar)).toEqual({ dag: 3, etapp: null, efterTuren: false })
    expect(nyDag(etappdagar(2, [etapp(3)]))).toBeNull()
    expect(nyDag(etappdagar(30, []))).toBeNull()
  })
})
