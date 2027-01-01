// Nycklarna nedan används av raderna i databasen och av flera moduler, så de ligger här i stället för i en modul.

/** Enheterna för mängder i ingredienser och receptrader. Samma som i databasen (se handla i modulen mat). */
export const ENHETER = ['g', 'kg', 'dl', 'ml', 'st', 'msk', 'tsk', 'krm'] as const
export type Enhet = (typeof ENHETER)[number]

/** EU:s 14 allergener, i den ordning de visas. Samma som domänen public.allergenlista (se kost i modulen mat). */
export const ALLERGENER = [
  { nyckel: 'gluten', etikett: 'Gluten' },
  { nyckel: 'kraftdjur', etikett: 'Kräftdjur' },
  { nyckel: 'agg', etikett: 'Ägg' },
  { nyckel: 'fisk', etikett: 'Fisk' },
  { nyckel: 'jordnotter', etikett: 'Jordnötter' },
  { nyckel: 'soja', etikett: 'Soja' },
  { nyckel: 'mjolk', etikett: 'Mjölk' },
  { nyckel: 'notter', etikett: 'Nötter' },
  { nyckel: 'selleri', etikett: 'Selleri' },
  { nyckel: 'senap', etikett: 'Senap' },
  { nyckel: 'sesam', etikett: 'Sesam' },
  { nyckel: 'svaveldioxid', etikett: 'Svaveldioxid' },
  { nyckel: 'lupin', etikett: 'Lupin' },
  { nyckel: 'blotdjur', etikett: 'Blötdjur' },
] as const
export type Allergen = (typeof ALLERGENER)[number]['nyckel']

/**
 * Vanliga allergier som inte finns bland EU:s 14, så tillverkaren behöver inte märka ut dem. Samma som domänen
 * public.fler_allergener_lista. Baljväxter är ärter, linser och bönor. Soja, jordnötter och lupin står för sig.
 */
export const FLER_ALLERGENER = [
  { nyckel: 'baljvaxter', etikett: 'Baljväxter' },
  { nyckel: 'bovete', etikett: 'Bovete' },
  { nyckel: 'pinjenotter', etikett: 'Pinjenötter' },
] as const
export type FlerAllergen = (typeof FLER_ALLERGENER)[number]['nyckel']

/** Det en person kan välja att den inte tål: allergenerna, laktos och de tre till (kostbehov.utan). */
export type TalInte = Allergen | FlerAllergen | 'laktos'

/** Rollerna i en tur (se roller i modulen turer). */
export type Roll = 'owner' | 'editor' | 'viewer'

/** Visa i första hand under Om dig: vilka modeller av kläder som är förvalda. Tomt räknas som båda. */
export type Modellval = 'herr' | 'dam' | 'bada'

/** Var en sak bärs, för vikten (se vikt i modulen packning). */
export type Typ = 'ryggsack' | 'kropp' | 'forbrukas'

/** Var uppgifterna om en produkt kommer från: tillverkarens sida, eller butikens när tillverkaren saknar vikt. */
export type KallaTyp = 'tillverkare' | 'butik'

/** En sak i Mitt förråd, som raden ser ut i forradssaker. */
export interface Forradssak {
  id: string
  /** Produkten i katalogen som saken valdes från, om den inte är inskriven för hand. */
  produkt_id: string | null
  namn: string
  kategori: string
  /** Frivillig. Hör alltid till kategorin. */
  underkategori: string | null
  antal: number
  vikt_g: number | null
  /** Vikten man har vägt själv i Fyll i vikter. Är den samma som vikt_g är vikten säker (viktstatus). */
  vagd_g?: number | null
  typ: Typ
  notering: string | null
  /** När saken lades till, när listan hämtas med det. Används för sorteringen Senast tillagd. */
  skapad?: string
  /** Produkten saken kommer från, när listan hämtas med den. Saknas för saker man har skrivit in själv. */
  produkter?: ForradsProdukt | null
  /** Ens egen storlek på ett klädesplagg, när listan hämtas med den. */
  storlek?: string | null
  /** Egenskaperna man har fyllt i på en egen produkt, med samma nycklar som i katalogen. Tomt för saker ur katalogen. */
  egenskaper?: Record<string, unknown> | null
}

/** Det som förrådet visar om produkten en sak kommer från. */
export interface ForradsProdukt {
  id: string
  marke: string
  modell: string
  /** Katalogens vikt. Jämförs med sakens egen vikt. */
  packvikt_g: number | null
  /** Dagen en grundare stickprovskontrollerade genomgången produkten ingick i. */
  kontrollerad: string | null
  /** Dagen vikten jämfördes med tillverkarens sida. */
  granskad: string | null
  kalla_typ: KallaTyp
  version: string | null
  underkategori: string
  minvikt_g: number | null
  /** Tillverkarens sida. */
  kalla: string
  egenskaper: Record<string, unknown>
}

/** En produkt i katalogen, med det som sökningen visar. */
export interface Produkt {
  id: string
  marke: string
  modell: string
  version: string | null
  kategori: string
  underkategori: string
  /** Tom när varken tillverkaren eller butiken anger vikten. */
  packvikt_g: number | null
  /** Dagen en grundare stickprovskontrollerade genomgången produkten ingick i. */
  kontrollerad: string | null
  /** Dagen vikten jämfördes med tillverkarens sida. */
  granskad: string | null
  kalla_typ: KallaTyp
  /** Egenskaperna för underkategorin. Hämtas när sökningen behöver dem, till exempel storleken vikten gäller. */
  egenskaper?: Record<string, unknown>
}

/** En produkt i Utrustningskatalogen, med det som visas när kortet fälls ut. */
export interface Katalogprodukt extends Produkt {
  minvikt_g: number | null
  pris_sek_ca: number | null
  /** Tillverkarens sida, eller butikens när kalla_typ är butik. */
  kalla: string
  egenskaper: Record<string, unknown>
}

export interface Tur {
  id: string
  namn: string
  destination: string | null
  startpunkt: string | null
  avresa: string | null
  hemkomst: string | null
  /** Antal vandringsdagar. null tills någon har angett det. */
  dagar: number | null
  reservdagar: number
}

/** Var man sover efter dagens etapp. ingen: ingen övernattning, till exempel sista dagen när man åker hem. */
export type Boende = 'stuga' | 'talt' | 'annat' | 'ingen'

/** En dag i turen, som den står i etapper. */
export interface Etapp {
  id: string
  tur_id: string
  dag: number
  fran: string | null
  till: string | null
  /** Kilometer med en decimal. Supabase skickar numeric som text eller tal, så det tolkas med kmFran. */
  km: number | string | null
  /** Var man sover efter dagens etapp. */
  natt: string | null
  boende: Boende | null
  bokad: boolean
  notering: string | null
  /** Dagens etapp på kartan som [longitud, latitud], i ordning. Sista punkten är där man sover. */
  linje: [number, number][] | null
  /** Leden dagen är planerad efter, till exempel Padjelantaleden. Linjen räknas då fram ur kartlagret när den visas. */
  led: string | null
}

/** En deltagare så som vikterna räknas, i packlistan och i maten. */
export interface Deltagare {
  id: string
  typ: 'person' | 'hund'
  /** Andel av maten (0–1). null = dela resten lika mellan personerna. */
  matandel: number | null
  /** Bara hundar: egen mat per dag i gram. */
  hundmatPerDagG?: number | null
}

export interface DeltagareRad {
  id: string
  namn: string
  typ: 'person' | 'hund'
  roll: Roll
  user_id: string | null
  /** Hens egen gräns för startvikten i kilo. Tomt när ingen är satt, och i en äldre kopia på telefonen. */
  max_barvikt_kg?: number | null
}

/** En rad i turens packlista, som den står i packrader. */
export interface PackradRad {
  id: string
  tur_id: string
  namn: string
  /** Förrådets kategorinyckel, till exempel sova. */
  kategori: string
  underkategori: string | null
  /** Produkten i katalogen raden kom från. */
  produkt_id: string | null
  antal: number
  vikt_g: number | null
  typ: Typ
  /** Deltagaren som bär raden. Tomt när alla = true. */
  bars_av: string | null
  /** Varje person har en egen, till exempel sovsäck. */
  alla: boolean
  /** En person bär raden åt gruppen. */
  gemensam: boolean
  /** Svaret att alla rader av samma sort behövs, så att appen inte frågar igen. */
  dubblett_ok: boolean
  med: boolean
  notering: string | null
  sortering: number
  /** Ens storlek på ett klädesplagg, kopierad från förrådet. Tom på en rad alla har var sin av. */
  storlek?: string | null
  /** Produktens version, när listan hämtas med den. */
  produkter?: Versionsprodukt | null
}

/** Det som skiljer två storlekar av samma modell åt, ur katalogen. */
export type Versionsprodukt = Pick<ForradsProdukt, 'version' | 'underkategori' | 'egenskaper'>

/** En deltagares bock på en packrad och, på rader som alla ska ha, hens egen modell. */
export interface PackstatusRad {
  packrad_id: string
  deltagare_id: string
  tur_id: string
  packad: boolean
  namn: string | null
  vikt_g: number | null
  produkt_id: string | null
  /** Personen behöver inte saken, på en rad alla har var sin av. */
  behovs_inte?: boolean
  /** Den egna modellens version, när listan hämtas med den. */
  produkter?: Versionsprodukt | null
}

/** Måltiderna i matplanen, som de står i maltider.maltid. */
export type Maltid = 'frukost' | 'lunch' | 'middag' | 'mellanmal'

/** Vilken måltid en påse i matkatalogen är gjord för. */
export type Katalogmaltid = 'frukost' | 'lunch_middag' | 'dessert' | 'mellanmal'

/** En påse i matkatalogen. Näringen gäller hela påsen. Tomma kostval och allergener betyder okänt. */
export interface Matprodukt {
  id: string
  marke: string
  namn: string
  /** Andra namn på påsen, till exempel det svenska. Bara för sökningen. Det första visas under namnet. */
  andra_namn: string[]
  /** Det svenska namnet, som matsedeln, dagvyn och utskriften visar. null när det saknas: då visas namn. */
  svenskt_namn: string | null
  maltid: Katalogmaltid
  torkning: 'frystorkad' | 'lufttorkad' | null
  vikt_torr_g: number
  portioner: number
  kcal: number
  protein_g: number | null
  fett_g: number | null
  kolhydrater_g: number | null
  vatten_ml: number | null
  tillagning_vatten: 'varmt' | 'kallt' | 'varmt_eller_kallt' | 'inget' | null
  tillagning_min: number | null
  vegetarisk: boolean | null
  vegansk: boolean | null
  glutenfri: boolean | null
  laktosfri: boolean | null
  allergener: Allergen[] | null
  /** Kan innehålla spår av. */
  spar: Allergen[] | null
  /** Baljväxter, bovete och pinjenötter bland ingredienserna. null: ingredienserna är inte lästa. */
  fler_allergener: FlerAllergen[] | null
  pris_sek_ca: number | null
  /** Butikens produktsida när priset kommer från en butik. */
  pris_kalla: string | null
  kalla: string
  kontrollerad: string | null
}

/** Kategorierna i varukatalogen. Nycklarna står också i migreringen varukatalog. */
/** Sorten för snabbvalen i Snacks och basvaror. Samma som checken på varukatalog.sort. */
export type Varusort = 'choklad' | 'godis' | 'chips' | 'notter' | 'torkad_frukt' | 'bars' | 'dryck'

export type Varukategori = 'brod' | 'frukost' | 'ost_mejeri' | 'korv_chark' | 'snabbmat' | 'tuber_smaksattning' | 'mellanmal' | 'drycker'

/** En märkesvara i varukatalogen, med näring per 100 g. Tomma kostval och allergener betyder okänt. */
export interface Varukatalogvara {
  id: string
  marke: string
  namn: string
  kategori: Varukategori
  forpackning_g: number
  portion_g: number | null
  kcal_per_100g: number
  protein_per_100g: number | null
  fett_per_100g: number | null
  kolhydrater_per_100g: number | null
  fiber_per_100g: number | null
  socker_per_100g: number | null
  salt_per_100g: number | null
  vatten_ml: number | null
  tillagning: string | null
  vegetarisk: boolean | null
  vegansk: boolean | null
  glutenfri: boolean | null
  laktosfri: boolean | null
  allergener: Allergen[] | null
  /** Kan innehålla spår av. */
  spar: Allergen[] | null
  /** Baljväxter, bovete och pinjenötter bland ingredienserna. null: ingredienserna är inte lästa. */
  fler_allergener: FlerAllergen[] | null
  haller_utan_kyl: boolean | null
  ean: string | null
  pris_sek_ca: number | null
  pris_kalla: string | null
  kalla: string
  /** Sorten för snabbvalen i Snacks och basvaror, eller null. */
  sort: Varusort | null
}

/** En påse man har hemma, i ens eget skafferi. bast_fore är ÅÅÅÅ-MM-DD. */
export interface Skafferirad {
  id: string
  matprodukt_id: string
  antal: number
  bast_fore: string | null
}

/**
 * En egen rätt man har lagat och har hemma, i ens eget skafferi, till exempel 5 portioner torkad korvstroganoff.
 * Kan vara kopplad till ett eget recept eller till ett av MinVandrings recept, aldrig båda.
 */
export interface Skafferiratt {
  id: string
  namn: string
  portioner: number
  bast_fore: string | null
  recept_id: string | null
  receptkatalog_id: string | null
}

/** Receptet en rätt hemma kommer från: ett eget recept eller ett av MinVandrings recept. */
export type Receptkoppling = { recept_id: string } | { receptkatalog_id: string }

/** En ingrediens i ett eget recept. Gram per portion, kcal och protein per 100 g. */
export interface Receptrad {
  id: string
  recept_id: string
  vara: string
  /** Mängd och enhet som receptet skrevs med, till exempel 2 dl. Tomt för det som bara ska med, som salt. */
  mangd: number | null
  enhet: Enhet | null
  /** Vikten som energin räknas med. Räknas ut för g och kg, frivillig för andra enheter. */
  gram_per_portion: number | null
  kcal_per_100g: number | null
  protein_per_100g: number | null
  sortering: number
  /** Varan i varukatalogen som raden valdes från. */
  varukatalog_id?: string | null
}

/** Ett eget recept på kontot. Kopieras till turens rätter när det läggs i en tur. */
export interface Recept {
  id: string
  namn: string
  rader: Receptrad[]
}

/** En rätt i turen: en egen rätt med ingredienser, eller en påse ur katalogen (matprodukt_id). */
export interface Ratt {
  id: string
  namn: string
  matprodukt_id: string | null
  /** Bara för påsar. Egna rätter har ansvarig och klart på varorna. */
  ansvarig: string | null
  klart: boolean
}

/** En vara i turen. Ingår i egna rätter och står i inköpslistan. */
export interface Vara {
  id: string
  namn: string
  kcal_per_100g: number | null
  protein_per_100g: number | null
  /** Mängd utöver recepten, till exempel kaffe. */
  extra_g: number
  varifran: 'kopa' | 'hemifran' | null
  ansvarig: string | null
  klart: boolean
  /** Butiksavdelningen. Tom: appen gissar utifrån namnet (avdelningFor i handla.ts). */
  avdelning?: string | null
  /** Varan i varukatalogen som den valdes från. Då är allergenerna och kostvalen kända. */
  varukatalog_id?: string | null
}

export interface Ingrediens {
  id: string
  ratt_id: string
  vara_id: string
  /** Mängd och enhet som rätten skrevs med. Tomt för det som bara ska med, som salt. */
  mangd: number | null
  enhet: Enhet | null
  /** Vikten som energin räknas med. Räknas ut för g och kg, frivillig för andra enheter. */
  gram_per_portion: number | null
}

/** En bock i inköpslistan: deltagaren har köpt varan eller påsen (en rätt ur matkatalogen). */
export interface InkopKlart {
  deltagare_id: string
  vara_id: string | null
  ratt_id: string | null
  /** Mängden som bockades av, som den stod i listan. null för bockar från före 25 november 2026. */
  mangd?: string | null
  /** Personen som tar med varan eller påsen hemifrån. Bocken räknas då som klar. */
  hemifran?: string | null
}

/** En vara som har lagts till i inköpslistan för hand, till exempel batterier eller tändstickor. */
export interface Inkopsvara {
  id: string
  namn: string
  /** Mängden som fritext, till exempel "4 st". */
  mangd: string | null
  /** Butiksavdelningen, en nyckel i AVDELNINGAR. */
  avdelning: string
  /** Personen som köper, eller null när ingen köper än. */
  kopare: string | null
  klar: boolean
  /** Personen som tar med varan hemifrån. */
  hemifran: string | null
}

/** En rätt i en måltid en viss dag. En måltid kan ha flera rätter. */
export interface Maltidsrad {
  id: string
  /** Dagens nyckel i appen: 3 för Dag 3 och -1 för Reservdag 1 (dagnyckel i mat.ts). I databasen är det dag och reservdag. */
  dag: number
  maltid: Maltid
  ratt_id: string
  sortering: number
  /** Deltagaren som bär raden. Tomt när ingen gör det. */
  bars_av?: string | null
  /** Alla delar: var och en som äter raden bär sin egen del. Då är bars_av tom. */
  alla_delar?: boolean
}

/**
 * En sak i Hela turen: mat som ska med men inte hör till en måltid, som snacks, fika och basvaror. I databasen en rad i
 * maltider med maltid 'turen' och ingen dag.
 */
export interface Turmatrad {
  id: string
  ratt_id: string
  sortering: number
  /** Deltagaren som bär raden. Tomt när ingen gör det. */
  bars_av?: string | null
  /** Alla delar: var och en som äter raden bär sin egen del. Då är bars_av tom. */
  alla_delar?: boolean
  /** Mängden gäller hela gruppen ("10 st choklad"), inte en portion per ätare ("2 st per person"). */
  delas: boolean
  /** Mängden gäller per person för hela turen ("1 påse nötter"), inte per vandringsdag. Aldrig samtidigt som delas. */
  per_tur?: boolean
}

/** En som äter en rad i matplanen, som raden ser ut i maltid_atare. Inga rader för en måltid betyder att alla äter. */
export interface Matatare {
  maltid_id: string
  deltagare_id: string
}

/** En deltagares kostbehov, som raden ser ut i kostbehov. */
export interface Kostbehov {
  deltagare_id: string
  vegetarisk: boolean
  vegansk: boolean
  /** Det personen inte tål, med laktos. Glutenfri och laktosfri finns kvar i tabellen men används inte. */
  utan: TalInte[]
  /** Något eget personen inte tål, högst 80 tecken. Visas för deltagarna, men appen kan inte varna för det. */
  annat: string | null
  /** När personen samtyckte till att uppgifterna sparas och visas för deltagarna i turen. */
  samtycke_tid: string
  /** Kostbehoven kommer från personens profil, eftersom turen inte har någon egen rad (kostbehov_i_tur). */
  fran_profil?: boolean
}

/** Om livsmedlet är torrt, rått eller tillagat. Vandrare packar torr vikt, så det ska synas i förslagen. */
export type Tillstand = 'torr' | 'ra' | 'tillagad'

/** Ett livsmedel som det ligger i tabellen livsmedel. Värdena gäller 100 g, och null betyder att värdet saknas. */
export interface Livsmedel {
  nummer: number
  namn: string
  grupp: string | null
  tillstand: Tillstand | null
  kcal_per_100g: number | null
  protein_per_100g: number | null
  fett_per_100g: number | null
  kolhydrater_per_100g: number | null
  fiber_per_100g: number | null
  sockerarter_per_100g: number | null
  salt_per_100g: number | null
  vatten_per_100g: number | null
  /** Datumet för livsmedlets version hos Livsmedelsverket (ÅÅÅÅ-MM-DD). */
  version: string | null
  /** EU:s 14 allergener för enkla råvaror. null: okänt. Tom: ingen av dem. */
  allergener: Allergen[] | null
  /** Baljväxter, bovete och pinjenötter. null: okänt. */
  fler_allergener: FlerAllergen[] | null
}

/** Ett recept i MinVandrings receptkatalog. Fylls bara via migreringar från supabase/katalog/recept/. */
export interface Receptkatalogrecept {
  id: string
  namn: string
  maltid: 'frukost' | 'lunch' | 'middag' | 'mellanmal' | 'dryck'
  /** Hur många portioner ingredienserna räcker till. */
  portioner: number
  kok_kravs: boolean
  torkning_hemma: boolean
  beskrivning: string
  /** fran_kallan: källans mängder. egna: källan saknade mängder, så vi satte dem. */
  mangder: 'fran_kallan' | 'egna'
  inspirerat_av: string
  inspirerat_av_url: string
  /** otestat tills någon av grundarna har lagat rätten. */
  status: 'otestat' | 'testat'
  /** Om receptet har en bild i public/recept/ (<id>-kort-600.webp och så vidare). Annars visas platshållaren. */
  bild: boolean
}

/** En ingrediens i ett recept i katalogen, för hela receptet (alla portioner). */
export interface Receptkatalogingrediens {
  recept_id: string
  ordning: number
  ingrediens: string
  mangd: number | null
  enhet: Enhet | null
  /** hemma: i påsen hemma. separat: packas för sig. pa_plats: vatten, som inte köps eller bärs. */
  packas: 'hemma' | 'separat' | 'pa_plats'
  kommentar: string | null
  /** Vikten i gram för hela mängden, när enheten inte är g eller kg. Behövs för att räkna kcal. */
  gram: number | null
  /** Livsmedlet eller märkesvaran som ger allergener och näring. Utan koppling är ingrediensen okänd. */
  livsmedel_nummer: number | null
  varukatalog_id: string | null
}

/** Ett steg i ett recept i katalogen, hemma eller på turen. tid_min är minuter, till exempel 5 eller 5–10. */
export interface Receptkatalogsteg {
  recept_id: string
  steg_nr: number
  var: 'hemma' | 'turen'
  steg: string
  tid_min: string | null
}

/** Sorterna av notiser. Samma lista som checken på notiser.typ, och ett test kontrollerar att de stämmer överens (se notiser i modulen vanner). */
export const NOTISTYPER = ['gick_med', 'vanforfragan', 'van_godkand', 'van_via_lank', 'tillagd_i_tur', 'paminnelse', 'auto_paminnelse', 'omrostning'] as const
export type Notistyp = (typeof NOTISTYPER)[number]

/** En notis i klockan, som raden i notiser. */
export interface Notis {
  id: string
  typ: Notistyp
  text: string
  lank: string | null
  tur_id: string | null
  /** Förfrågan som en notis av sorten vanforfragan gäller. */
  vanforfragan_id: string | null
  last: string | null
  skapad: string
}

/** Notiserna i klockan: null medan de hämtas, 'fel' när de inte gick att hämta. */
export type Notislage = Notis[] | null | 'fel'

/** Notiserna som ramen ger sidorna (useApp), från useNotiser i modulen vanner. */
export interface Notiser {
  notiser: Notislage
  olasta: number
  /** Markerar alla som lästa, när klockan öppnas. */
  markeraLasta: () => Promise<void>
  /** Hämtar notiserna igen, till exempel när en förfrågan har besvarats och notisen om den är borta. */
  laddaOm: () => Promise<void>
}
