// Det som kartan inte vet om de största lederna: vad ändarna heter, var man åker båt eller buss, ställen att sova på
// som saknas i OpenStreetMap och områden med egna regler för tältning. Skrivet för hand, med källa. Lägen anges från
// en stuga eller en ände på leden, så att de håller när kartdatan uppdateras. Ett läge som inte hittas hoppas över,
// och ledfakta.test.ts säger till.

/** Ett ställe på leden: km från en namngiven plats eller en ände. Plus är mot ledens slut i kartdatan. */
export interface Lage {
  vid: string
  km?: number
}

export interface Transport {
  fran: Lage
  till: Lage
  text: string
  lank: string
}

export interface Omrade {
  namn: string
  fran: Lage
  till: Lage
  text: string
  lank: string
  /** Man får bara tälta på anvisade platser. Då föreslås aldrig ett eget tältställe där. */
  baraAnvisat?: boolean
}

export interface Ledfakta {
  /** Namnen på ledens ändar, i kartdatans ordning (norr till söder, eller väster till öster). */
  borjan: string
  slut: string
  /** Leden visas från slutet, för att de flesta källor beskriver den så. */
  vand?: boolean
  /** Vad avstånden är jämförda med, och när. */
  jamfordMed: string
  /** Bara ledens hela längd är jämförd, inte varje etapp. */
  baraLangden?: true
  jamford: string
  platser?: { namn: string; pa: Lage }[]
  transporter?: Transport[]
  omraden?: Omrade[]
}

export const BORJAN = 'början'
export const SLUT = 'slut'

const STF_BATAR = 'https://www.svenskaturistforeningen.se/guider-tips/fjallen/transport-fjallen/batar-fjallen/'
const STF_KVIKKJOKK_AMMARNAS = 'https://www.swedishtouristassociation.com/trails/kvikkjokk-ammarnas/'

export const LEDFAKTA: Record<string, Ledfakta> = {
  Kungsleden: {
    borjan: 'Abisko',
    slut: 'Hemavan',
    jamfordMed: 'STF',
    jamford: '2026-12-28',
    platser: [
      { namn: 'Vuonatjvikens stugby', pa: { vid: 'Kyrkans Fjällgård Jäkkvik', km: -22.7 } },
      { namn: 'Kyrkans fjällgård Jäkkvik', pa: { vid: 'Kyrkans Fjällgård Jäkkvik' } },
      { namn: 'Adolfströms stugby', pa: { vid: 'Adolfström Camping' } },
      { namn: 'Ammarnäs Wärdshus', pa: { vid: 'Aigert Fjällstuga', km: -8.5 } },
    ],
    transporter: [
      { fran: { vid: 'Teusajaure Fjällstuga' }, till: { vid: 'Teusajaure Fjällstuga', km: 0.8 }, text: 'Båt över Teusajaure, ungefär 1 km.', lank: STF_BATAR },
      { fran: { vid: 'Vakkotavare Fjällstuga' }, till: { vid: 'Saltoluokta Fjällstation' }, text: 'Buss mellan Vakkotavare och Kebnats och båt mellan Kebnats och Saltoluokta.', lank: STF_BATAR },
      { fran: { vid: 'Sitojaure Fjällstuga', km: 0.3 }, till: { vid: 'Sitojaure Fjällstuga', km: 4.4 }, text: 'Båt mellan Sitojaure och Svijnne. Boka i förväg.', lank: STF_BATAR },
      { fran: { vid: 'Aktse Fjällstuga', km: 1 }, till: { vid: 'Aktse Fjällstuga', km: 3.4 }, text: 'Båt eller rodd över Laitaure.', lank: STF_BATAR },
      { fran: { vid: 'Kvikkjokk Fjällstation', km: 0.4 }, till: { vid: 'Mallenjarka Rastskydd' }, text: 'Båt mellan Kvikkjokk och Mallenjarka, ungefär 3 km.', lank: STF_BATAR },
      { fran: { vid: 'Kyrkans Fjällgård Jäkkvik', km: -22.7 }, till: { vid: 'Kyrkans Fjällgård Jäkkvik', km: -17.3 }, text: 'Båt över Riebnes, 5,4 km. Boka i förväg.', lank: STF_KVIKKJOKK_AMMARNAS },
      { fran: { vid: 'Kyrkans Fjällgård Jäkkvik', km: -5.3 }, till: { vid: 'Kyrkans Fjällgård Jäkkvik', km: -5 }, text: 'Rodd över Kapellströmmarna, ungefär 300 m. Det kan bli tre turer, för det ska alltid finnas en båt på varje sida.', lank: STF_KVIKKJOKK_AMMARNAS },
    ],
    omraden: [
      {
        namn: 'Abisko nationalpark',
        fran: { vid: BORJAN },
        till: { vid: 'Abiskojaure Fjällstuga', km: 0.5 },
        baraAnvisat: true,
        text: 'Ni får bara tälta på anvisade platser: vid fjällstationen, vid Nissonjohka och vid Abiskojaurestugorna.',
        lank: 'https://www.lansstyrelsen.se/norrbotten/besoksmal/nationalparker/abisko.html',
      },
      {
        namn: 'Pieljekaise nationalpark',
        fran: { vid: 'Pieljekaisestugan', km: -5 },
        till: { vid: 'Pieljekaisestugan', km: 5 },
        text: 'Nationalparken har egna regler.',
        lank: 'https://www.lansstyrelsen.se/norrbotten/besoksmal/nationalparker/pieljekaise.html',
      },
    ],
  },
  Padjelantaleden: {
    borjan: 'Änonjálmme',
    slut: 'Kvikkjokk',
    vand: true,
    jamfordMed: 'Länsstyrelsen Norrbotten',
    jamford: '2026-12-28',
    omraden: [
      {
        namn: 'Padjelanta nationalpark',
        fran: { vid: 'Kisuris Fjällstuga', km: 2 },
        till: { vid: 'Såmmarlappa Fjällstuga', km: -5 },
        text: 'Nationalparken har egna regler, till exempel för hund och fiske.',
        lank: 'https://www.naturvardsverket.se/lagar-och-regler/foreskrifter-och-allmanna-rad/2013/nfs-201310/',
      },
    ],
  },
  'Höga Kusten-leden': {
    borjan: 'Örnsköldsvik',
    slut: 'Hornöberget',
    vand: true,
    jamfordMed: 'Höga Kusten Turism',
    baraLangden: true,
    jamford: '2026-12-28',
    omraden: [
      {
        namn: 'Skuleskogens nationalpark',
        fran: { vid: 'Tärnättstugan', km: -5 },
        till: { vid: 'Tärnättstugan', km: 4 },
        baraAnvisat: true,
        text: 'Från 1 maj till 30 september får ni bara tälta på anvisade platser, högst tre nätter på samma ställe.',
        lank: 'https://www.lansstyrelsen.se/vasternorrland/besoksmal/skuleskogens-nationalpark.html',
      },
    ],
  },
  'Södra Kungsleden': {
    borjan: 'Storlien',
    slut: 'Sälen',
    jamfordMed: 'Visit Sweden',
    baraLangden: true,
    jamford: '2026-12-28',
    omraden: [
      {
        namn: 'Långfjällets naturreservat',
        fran: { vid: 'Hävlingestugorna', km: -7 },
        till: { vid: 'Hävlingestugorna', km: 5 },
        baraAnvisat: true,
        text: 'Kring Hävlingen, Storån och Töfsingdalen får ni bara tälta och elda på iordningställda platser, och inte nära uthyrningsstugorna.',
        lank: 'https://www.lansstyrelsen.se/dalarna/besoksmal/naturreservat/langfjallet.html',
      },
      {
        namn: 'Fulufjällets nationalpark',
        fran: { vid: 'Tangsjöstugan', km: -14 },
        till: { vid: 'Tangådalsstugan', km: 6 },
        text: 'Nationalparken är delad i zoner med egna regler för tältning.',
        lank: 'https://www.lansstyrelsen.se/dalarna/besok-och-upptack/nationalparker/fulufjallet.html',
      },
    ],
  },
}
