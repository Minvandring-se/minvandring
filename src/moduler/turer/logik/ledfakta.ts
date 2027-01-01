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

/** En kort text om en del av leden, som går att läsa åt båda hållen. Skriven av oss efter källan, aldrig kopierad. */
export interface Stracktext {
  fran: Lage
  till: Lage
  text: string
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
  /** Var man läser mer om leden. Länken visas i etappvyn. */
  lasMer?: { namn: string; adress: string }
  /** En mening om hela leden. Visas när turen går längs det mesta av den. */
  kort?: string
  /** Texter från stuga till stuga, i kartdatans ordning. Kontrollerade mot lasMer det datum som står i texterKollade. */
  texter?: Stracktext[]
  texterKollade?: string
}

export const BORJAN = 'början'
export const SLUT = 'slut'

const STF_BATAR = 'https://www.svenskaturistforeningen.se/guider-tips/fjallen/transport-fjallen/batar-fjallen/'
const STF_KVIKKJOKK_AMMARNAS = 'https://www.swedishtouristassociation.com/trails/kvikkjokk-ammarnas/'

const PADJELANTA_STF = 'https://www.svenskaturistforeningen.se/guider-tips/leder/padjelantaleden/'
const KUNGSLEDEN_STF = 'https://www.svenskaturistforeningen.se/guider-tips/leder/kungsleden/'

const d = (fran: string | Lage, till: string | Lage, text: string): Stracktext => ({
  fran: typeof fran === 'string' ? { vid: fran } : fran,
  till: typeof till === 'string' ? { vid: till } : till,
  text,
})
const VUONATJVIKEN: Lage = { vid: 'Kyrkans Fjällgård Jäkkvik', km: -22.7 }
const AMMARNAS: Lage = { vid: 'Aigert Fjällstuga', km: -8.5 }

/**
 * Stugor som inte går att boka i förväg: Badjelánnda Laponia Turisms stugor längs Padjelantaleden.  Kontrollerat 2026-12-29 mot STF (PADJELANTA_STF) och https://padjelanta.se. Namnen skrivs på
 * flera sätt, så alla stavningar vi har sett är med.
 */
const UTAN_BOKNING = /^(k|g)isuris\b|^låddejå(h|k)k(å|a)|^árasluokta|^arasluokta|^stáloluokta|^staloluokta|^duottar\b|^(d|t)arr(e|a)luoppal/i

/** Om platsen är en stuga som inte går att boka i förväg. */
export function utanBokning(plats: string | null | undefined): boolean {
  return !!plats && UTAN_BOKNING.test(plats.trim())
}

/** Där de flesta börjar en runda. Annars föreslås det första stället på kartan. */
export const BORJAR_I: Record<string, string> = { Jämtlandstriangeln: 'Storulvån' }

const VAIMOKLEDEN = { namn: 'Naturkartan', adress: 'https://www.naturkartan.se/sv/norrbottens-lan/vandringsled-bd73-fran-sulitelma-via-pieskehaure-till-tarraalvshyddan' }
const JAMTLAND = { namn: 'STF', adress: 'https://www.swedishtouristassociation.com/trails/trail-jamtland-triangle/' }

/**
 * Texter om sträckor som inte följer någon av lederna i LEDFAKTA hela vägen, mellan platsernas korta namn. Skrivna av
 * oss efter källan i lasMer, kontrollerade 2026-12-29 och 2026-12-30, Vaimok och Pieskehaure 2027-01-01.
 */
export const STUGTEXTER: readonly { fran: string; till: string; text: string; lasMer: { namn: string; adress: string } }[] = [
  {
    fran: 'Låddejåhkå',
    till: 'Kutjaure',
    text: 'Följer Padjelantaleden i ungefär 11 km och sedan Nordkalottleden över platån Skäjdda. Brant närmast Låddejåhkå, fyra hängbroar och några lätta vad.',
    lasMer: { namn: 'Naturkartan', adress: 'https://naturkartan.se/en/norrbottens-lan/vandringsled-bd57-mellan-kutjaure-och-laddejakkstugorna' },
  },
  {
    fran: 'Kutjaure',
    till: 'Vaisaluokta',
    text: 'Mest lättgånget över hedar och gräsmarker, med steniga bitar och spång vid sjöarna Gårssåjávrre och Guossjájávrre. Högst är ni på drygt 800 meter, där snön kan ligga kvar in på sommaren. På sommaren går det båt mellan Vaisaluokta och Ritsem.',
    lasMer: { namn: 'Naturkartan', adress: 'https://naturkartan.se/sv/norrbottenslan/vandringsled-bd55-mellan-vaisaluokta-och-kutjaurestugan' },
  },
  {
    fran: 'Storulvån',
    till: 'Sylarna',
    text: 'Björkskog och en hängbro över Lill-Ulvån närmast Storulvån, sedan kalfjäll. Lutningen är jämn, med Storulvån lägst. Rastskyddet Spåjme ligger ungefär halvvägs.',
    lasMer: JAMTLAND,
  },
  {
    fran: 'Sylarna',
    till: 'Blåhammaren',
    text: 'Den längsta sträckan. Leden går ner till ån Enan och är sedan kuperad, stenig på sina ställen och utsatt för vind. Rastskyddet Enkälen ligger ungefär halvvägs. Vid högt vatten kan man behöva vada en bäck 4 km från Blåhammaren.',
    lasMer: JAMTLAND,
  },
  {
    fran: 'Blåhammaren',
    till: 'Storulvån',
    text: 'Högst uppe vid Blåhammaren, med lätta fjällhedar och björkskog närmast Storulvån. En bäck måste vadas. Rastskyddet Ulvåtjärn ligger ungefär halvvägs.',
    lasMer: JAMTLAND,
  },
  {
    fran: 'Stáddajåhkå',
    till: 'Pieskehaure',
    text: 'En lång dag utan stugor på vägen, 8 till 12 timmar, så många delar den på två dagar med tält. Ån Hádditjåhkå ungefär halvvägs är ett långt vad som kan vara svårt. Stigen är otydlig på sina ställen och snön kan ligga kvar länge i dalen Gájlavágge.',
    lasMer: { namn: 'Naturkartan', adress: 'https://www.naturkartan.se/sv/norrbottens-lan/vandringsled-bd72-fran-staddajakkstugorna-via-varvek-till-mavas' },
  },
  {
    fran: 'Vaimok',
    till: 'Pieskehaure',
    text: 'Ungefär 6 till 8 timmar. Gräs och ris närmast Pieskehaure, sedan kargt med block och sten mot Vaimok. Det är brant ner till bron i dalen Vájmokvágge, och ni går över två vad som oftast är lätta.',
    lasMer: VAIMOKLEDEN,
  },
  ...['Njunjes', 'Såmmarlappa'].map((till) => ({
    fran: 'Vaimok',
    till,
    text: 'Block, sten och spång längs sjön Vájmok, sedan upptrampad stig genom dalen Gurávágge. Brant mellan fjället och björkskogen i Tarradalen, där en hängbro går över älven till Padjelantaleden.',
    lasMer: VAIMOKLEDEN,
  })),
]

/** Texten om sträckan mellan två platser, åt vilket håll man än går. */
export function stugtext(fran: string | null | undefined, till: string | null | undefined): (typeof STUGTEXTER)[number] | null {
  const heter = (a: string, b: string | null | undefined) => a.toLowerCase() === b?.trim().toLowerCase()
  return STUGTEXTER.find((t) => (heter(t.fran, fran) && heter(t.till, till)) || (heter(t.fran, till) && heter(t.till, fran))) ?? null
}

export const LEDFAKTA: Record<string, Ledfakta> = {
  Kungsleden: {
    borjan: 'Abisko',
    slut: 'Hemavan',
    jamfordMed: 'STF',
    jamford: '2026-12-28',
    lasMer: { namn: 'STF', adress: KUNGSLEDEN_STF },
    kort: 'Från Abisko i norr till Hemavan i söder, genom höga fjäll, dalar och stora skogar.',
    texterKollade: '2026-12-29',
    texter: [
      d(BORJAN, 'Abiskojaure Fjällstuga', 'Lätt vandring i björkskog längs Abiskojåkka, med Lapporten i ryggen eller framför er.'),
      d('Abiskojaure Fjällstuga', 'Alesjaure Fjällstuga', 'Backen Kieron är brant, sedan är det öppet fjäll och sjöar. På sommaren går det ofta en båt över Alesjaure som kortar dagen med ungefär 6 km.'),
      d('Alesjaure Fjällstuga', 'Tjäktja Fjällstuga', 'Genom deltat vid Alesjaure och sedan flack fjällterräng. Närmast Tjäktja är det stenigt och brant.'),
      d('Tjäktja Fjällstuga', 'Sälka Fjällstuga', 'Över Tjäktjapasset, Kungsledens högsta punkt på 1 150 meter. Stenigt vid passet, och utsikt över hela Tjäktjavagge.'),
      d('Sälka Fjällstuga', 'Singi Fjällstuga', 'Lätt vandring i en bred dal med höga fjäll på båda sidor. Stenigast är det nära Singi, och rastskyddet Kuoperjåkka ligger på vägen.'),
      d('Singi Fjällstuga', 'Kaitumjaure Fjällstuga', 'Lätt vandring över hedar längs Tjäktjajåkka. Leden går över älven på en bro 3 km norr om Kaitumjaure.'),
      d('Kaitumjaure Fjällstuga', 'Teusajaure Fjällstuga', 'En kort sträcka över ett kalt fjäll. Det är stenigt vid Kaitumjåkka och brant ner mot Teusajaure.'),
      d('Teusajaure Fjällstuga', 'Vakkotavare Fjällstuga', 'Båt över Teusajaure, sedan lång stigning åt båda hållen och hedar högst upp. Vid Vakkotavare går leden brant i serpentiner.'),
      d('Saltoluokta Fjällstation', 'Sitojaure Fjällstuga', 'Det brantaste ligger inom 3 km från Saltoluokta. Resten är lätt vandring över öppen hed.'),
      d('Sitojaure Fjällstuga', 'Aktse Fjällstuga', 'Båt vid Sitojaure och sedan över fjället, med utsikt mot Rapadalen och Skierffe. Brant genom gammal skog vid Aktse, och ont om vatten på vägen.'),
      d('Aktse Fjällstuga', 'Pårte Fjällstuga', 'Båt eller rodd över Laitaure. Sedan mest skog, med en kort och brant backe över fjället.'),
      d('Pårte Fjällstuga', 'Kvikkjokk Fjällstation', 'Mest genom stor skog, med sjön Stuor Tata på vägen. Stenigt i den del som ligger närmast Pårte.'),
      d('Kvikkjokk Fjällstation', 'Tsielejåkkastuga', 'Båt mellan Kvikkjokk och Mallenjarka, ungefär 3 km. Resten är skogsvandring.'),
      d('Tsielejåkkastuga', VUONATJVIKEN, 'Här finns inga stugor att sova i på vår karta, så räkna med tält. Ni passerar branten Goabddábakte, Piteälven och polcirkeln.'),
      d(VUONATJVIKEN, 'Kyrkans Fjällgård Jäkkvik', 'Båt över Riebnes och rodd över Kapellströmmarna. Däremellan går leden brant över ett fjäll.'),
      d('Kyrkans Fjällgård Jäkkvik', 'Adolfström Camping', 'Genom Pieljekaise nationalpark. Leden går upp till ungefär 800 meter.'),
      d('Adolfström Camping', 'Rävfallsstugan', 'En lång sträcka, som STF delar på två dagar. Båt till Bäverholmen kan korta den med ungefär 8 km.'),
      d('Rävfallsstugan', AMMARNAS, 'Lång sträcka som till stor del går högt på en fjällrygg. Kolla vädret innan ni går.'),
      d(AMMARNAS, 'Aigert Fjällstuga', 'Kort sträcka med utsikt över deltat vid Ammarnäs. Hela höjdskillnaden ligger mellan bron över Vindelälven och stugan.'),
      d('Aigert Fjällstuga', 'Serve Fjällstuga', 'Högt över kalfjället vid Juovvatjåhkka. Brant närmast Serve.'),
      d('Serve Fjällstuga', 'Tärnasjö Fjällstuga', 'Björkskog i båda ändar och fjäll med myrar emellan. Högst är ni ungefär halvvägs, på cirka 900 meter.'),
      d('Tärnasjö Fjällstuga', 'Syter Fjällstuga', 'Över sjön Tärnasjön på sju broar mellan öarna. Vid Syter går leden brant genom skogen.'),
      d('Syter Fjällstuga', 'Viterskalet Fjällstuga', 'Genom dalen Syterskalet och över Sjul-Olsaxeln. Brantast är det nära Syterstugan.'),
      d('Viterskalet Fjällstuga', SLUT, 'Lätt vandring genom dalen Viterskalet. Vid Hemavan går leden brant genom skidområdet.'),
    ],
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
    lasMer: { namn: 'STF', adress: PADJELANTA_STF },
    kort: 'Skog och myrar i Tarradalen, kalfjäll och stora sjöar i Padjelanta och Akkamassivet i norr.',
    texterKollade: '2026-12-29',
    texter: [
      d(BORJAN, 'Akka Fjällstuga', 'En kort bit mellan båten i Änonjálmme och Akkastugan. Båten till och från Ritsem går bara på sommaren.'),
      d('Akka Fjällstuga', 'Kisuris Fjällstuga', 'Akkamassivet reser sig bredvid er nästan hela vägen. Här möts Padjelanta, Sarek och Stora Sjöfallet.'),
      d('Kisuris Fjällstuga', 'Låddejåhkå Fjällstuga', 'Ledens längsta sträcka mellan två stugor, med tre hängbroar och utsikt över Vásstenjávrre. Brantast är det närmast Låddejåhkå.'),
      d('Låddejåhkå Fjällstuga', 'Árasluokta Fjällstuga', 'Bro över ravinen vid Låddejåhkå och sedan öppna hedar. Mest lättgånget, med någon backe och en bit på spång.'),
      d('Árasluokta Fjällstuga', 'Stáloluokta Fjällstuga', 'Lättgånget över blomrika hedar, med utsikt mot Sulitelma.'),
      d('Stáloluokta Fjällstuga', 'Duottar Fjällstuga', 'Ängar och utsikt över Virihávrre i ena änden, kalt och stenigt med småsjöar i den andra.'),
      d('Duottar Fjällstuga', 'Darreluoppal Fjällstuga', 'Kort men stenigt. Här ligger ledens högsta punkt, på ungefär 960 meter, och snön kan ligga kvar in på sommaren.'),
      d('Darreluoppal Fjällstuga', 'Såmmarlappa fjällstuga', 'Mellan kalfjället och björkskogen i Tarradalen, ibland på spång över myrar. En hängbro går över Slihtajåhkå.'),
      d('Såmmarlappa fjällstuga', 'Tarrekaise Fjällstuga', 'Genom Tarradalen, stenigt på sina ställen. Tarrekaise ligger vid sjön Tarraure.'),
      d('Tarrekaise Fjällstuga', 'Njunjes Fjällstuga', 'En kort sträcka i Tarradalen, stenig på sina ställen. Njunjes ligger på en klippa ovanför älven.'),
      d('Njunjes Fjällstuga', SLUT, 'Genom skog och över blöta partier. Närmast Kvikkjokk åker man båt över Tarraätno, ungefär 3 km, och den går bara på sommaren.'),
    ],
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
