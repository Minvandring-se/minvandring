// Det som gäller för stugorna på kartan i 3D: vem som har dem, bäddar, butik, bastu, hund och betalning. Skrivet för hand
// från stugans egen sida eller Naturkartan, kontrollerat 2027-01-01. Öppettiderna står i stugtider.ts. En stuga som inte
// står här får det som kartdatan vet. Skriv aldrig en gissning: saknar källan en uppgift står den inte här.
import { stugtid } from '@/moduler/turer/logik/stugtider'
import { platsrader, sakerHemsida, type Kartplats } from '@/moduler/turer/logik/kartlager'
import { MANADER } from '@/lib/datum'

export interface Stugfakta {
  /** Så börjar stugans korta namn på kartan. */
  stuga: string
  text: string
  lank: { namn: string; adress: string }
  /** Hur man kommer dit, när det inte går att vandra. Då föreslås ingen väg. */
  hit?: string
}

const STF = 'https://www.svenskaturistforeningen.se/'
const stf = (slut: string) => ({ namn: 'STF', adress: `${STF}${slut}` })
const blt = (slut: string) => ({ namn: 'Badjelánnda Laponia Turism', adress: `https://padjelanta.com/stugor/${slut}/` })
const ut = (slut: string) => ({ namn: 'ut.no', adress: `https://ut.no/hytte/${slut}` })
const natur = (slut: string) => ({ namn: 'Naturkartan', adress: `https://www.naturkartan.se/sv/${slut}` })
const ADOLFSTROM = 'Handelsboden i byn har 50 bäddar i tio stugor, bastu och kafé. Boka i förväg.'
const stfEng = (slut: string) => ({ namn: 'STF', adress: `https://www.swedishtouristassociation.com/${slut}` })
const dalarna = (slut: string) => ({ namn: 'Länsstyrelsen Dalarna', adress: `https://www.lansstyrelsen.se/dalarna/besoksmal/stugor-i-dalafjallen/${slut}.html` })
const FULUFJALLET = { namn: 'Fulufjällets nationalpark', adress: 'https://www.sverigesnationalparker.se/en/parks/fulufjallet-national-park/visit-the-park/staying-in-the-park/' }
const KODLAS = 'Man bokar och betalar i förväg och får koden till nyckeln i mejlet. Hund får följa med.'
const ALLTID = 'Den är alltid öppen och kostar 200 kr per natt.'
const OLAST = 'Den är olåst och går inte att boka, och en natt kostar 200 kr per person. Hund får följa med.'
const LAST = 'Den är låst, och nyckeln bokar och betalar man i förväg.'
const BLT = 'med butik. En stuga är öppen hela året. Den går inte att boka i förväg.'

export const STUGFAKTA: readonly Stugfakta[] = [
  // Padjelanta
  { stuga: 'Pieskehaure', text: 'STF:s stuga med 26 bäddar, bastu och en liten butik. Hund får följa med till vissa rum. Kort eller kontanter, inte Swish. Ingen mobiltäckning. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-pieskehaure-fjallstuga/') },
  { stuga: 'Vaimok', text: 'STF:s stuga med 26 bäddar. Hund får följa med till vissa rum. Bara kontanter, inte kort eller Swish. Ingen mobiltäckning. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-vaimok-fjallstuga/') },
  { stuga: 'Sårjåsjaure', text: 'Liten obemannad STF-stuga med 8 bäddar. Den är alltid öppen. Det finns gasol att laga mat på, men ofta ingen ved.', lank: stf('boende/stf-sarjasjaure-fjallstuga/') },
  { stuga: 'Stáddajåhkå', text: `18 bäddar, ${BLT}`, lank: blt('staddajahka') },
  { stuga: 'Duottar', text: `32 bäddar, ${BLT}`, lank: blt('duottar') },
  { stuga: 'Darreluoppal', text: `36 bäddar, ${BLT}`, lank: blt('darreluoppal') },
  { stuga: 'Stáloluokta', text: `42 bäddar och bastu, ${BLT}`, lank: blt('staloluokta') },
  { stuga: 'Árasluokta', text: `32 bäddar, ${BLT}`, lank: blt('arasluokta') },
  { stuga: 'Låddejåhkå', text: `34 bäddar, ${BLT}`, lank: blt('laddejahka') },
  { stuga: 'Kisuris', text: `34 bäddar, ${BLT}`, lank: blt('gisuris') },
  { stuga: 'Njunjes', text: 'STF:s stuga med två rum med tio bäddar i varje. Hund får bo i ett av rummen. Kort går oftast bra, men ta med kontanter. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-njunjes-fjallstuga/') },
  { stuga: 'Tarrekaise', text: 'STF:s stuga med 26 bäddar. Hund får bo i ett av rummen. Kort går oftast bra, men ta med kontanter. Ingen mobiltäckning. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-tarrekaise-fjallstuga/') },
  { stuga: 'Såmmarlappa', text: 'STF:s stuga med 18 bäddar och en liten butik. Hund får bo i ett av rummen. Kort eller kontanter. Ingen mobiltäckning. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-sammarlappa-fjallstuga/') },
  { stuga: 'Kutjaure', text: 'STF:s stuga med 20 bäddar. Bara kontanter, inte kort eller Swish. Hund får bo i ett av rummen, men inte följa med i Padjelanta nationalpark på sommaren. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-kutjaure-fjallstuga/') },
  { stuga: 'Akka', text: 'STF:s stuga med 30 bäddar. Kort, Swish eller kontanter. Hund får bo i ett av rummen, men inte följa med i Stora Sjöfallets nationalpark på sommaren. Ett säkerhetsrum med 2 bäddar är öppet när stugan är stängd.', lank: stf('boende/stf-akka-fjallstuga/') },
  { stuga: 'Vaisaluokta', text: 'STF:s stuga med 20 bäddar. Båten från Ritsem stannar nära stugan på sommaren. Hund får följa med till vissa rum. Kort går bra. Stugan är obemannad på vintern, men ett säkerhetsrum är öppet.', lank: stf('boende/stf-vaisaluokta-fjallstuga/') },
  {
    stuga: 'Ritsem',
    text: 'STF:s stuga vid vägen med 26 till 50 bäddar och butik. Hund får följa med till vissa rum. Bussen från Gällivare går hit.',
    lank: stf('boende/stf-ritsem/'),
    hit: 'Hit åker man båt över sjön Akkajaure. Båten går på sommaren från Änonjálmme och Vaisaluokta.',
  },
  { stuga: 'Pårte', text: 'STF:s stuga vid Kungsleden med 26 bäddar. Hund får följa med till vissa rum. Kort går oftast bra, men ta med kontanter. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-parte-fjallstuga/') },
  { stuga: 'Kvikkjokk', text: 'STF:s fjällstation med restaurang, butik, bastu och kök att laga mat i. Hund får följa med till vissa rum. Bussen från Jokkmokk går hit på vardagar.', lank: stf('boende/stf-kvikkjokk-fjallstation/') },
  { stuga: 'Tsielejåkk', text: 'En rastplats med kamin, torrdass och nödtelefon, öppen hela året. Källan nämner inga bäddar, så räkna inte med att kunna sova här.', lank: { namn: 'Naturkartan', adress: 'https://naturkartan.se/en/norrbottenslan/tsielekjakkstugan' } },
  { stuga: 'Sorjus', text: 'Obemannad norsk stuga med 16 bäddar. Den är låst, så ni behöver DNT:s nyckel. Hund får bara bo i den gamla stugan. Öppen hela året.', lank: ut('10965/sorjushytta') },
  { stuga: 'Muorkihytta', text: 'Obemannad norsk stuga med 8 bäddar. Den är låst, så ni behöver DNT:s nyckel. Hund får följa med. Öppen hela året.', lank: ut('10121') },
  { stuga: 'Mavas', text: 'Privat stuga som måste bokas i förväg. Fråga dem hur ni kommer över sjön Mávasjávrre, för båten dit har slutat gå.', lank: ut('10122') },
  // Abisko till Nikkaluokta och fjällen runt om
  { stuga: 'Abiskojaure', text: 'STF:s stuga med butik och bastu. Hund får följa med till vissa rum. Ingen mobiltäckning. Ett säkerhetsrum är öppet hela året.', lank: stf('boende/stf-abiskojaure-fjallstuga/') },
  { stuga: 'Alesjaure', text: 'STF:s stuga med 78 bäddar, butik och bastu. Hund får följa med till vissa rum. Kort eller kontanter. Ingen mobiltäckning.', lank: stf('boende/stf-alesjaure-fjallstuga/') },
  { stuga: 'Tjäktja', text: 'STF:s stuga med 33 bäddar. Hund får bo i ett av rummen. Kort eller kontanter. Ingen mobiltäckning.', lank: stf('boende/stf-tjaktja-fjallstuga/') },
  { stuga: 'Sälka', text: 'STF:s stuga med 54 bäddar, butik och bastu. Hund får följa med till vissa rum. Kort eller kontanter. Ingen mobiltäckning.', lank: stf('boende/stf-salka-fjallstuga/') },
  { stuga: 'Singi', text: 'STF:s stuga med 46 bäddar. Hund får bo i ett av rummen. Kort eller kontanter. Ingen mobiltäckning.', lank: stf('boende/stf-singi-fjallstuga/') },
  { stuga: 'Kaitumjaure', text: 'STF:s stuga med 30 bäddar, en liten butik och bastu. Hund får följa med till vissa rum. Ingen mobiltäckning. Det finns ett säkerhetsrum.', lank: stf('boende/stf-kaitumjaure-fjallstuga/') },
  { stuga: 'Teusajaure', text: 'STF:s stuga med 30 bäddar, en liten butik och vedeldad bastu. Hund får bo i ett av rummen. Kort eller kontanter. Ingen mobiltäckning.', lank: stf('boende/stf-teusajaure-fjallstuga/') },
  { stuga: 'Kebnekaise', text: 'STF:s fjällstation med 100 bäddar, restaurang, butik och bastu. Hund får följa med till vissa rum. Inga kontanter.', lank: stf('boende/stf-kebnekaise-fjallstation/') },
  { stuga: 'Tarfala', text: 'STF:s stuga med 24 bäddar och bastu. Hund får följa med till vissa rum. Kort eller kontanter. Det finns ett säkerhetsrum. Mobilen har täckning bara på några ställen.', lank: stf('boende/stf-tarfala-fjallstuga/') },
  { stuga: 'Vistas', text: 'STF:s stuga med 30 bäddar och bastu. Hund får bo i ett av rummen. Bara kontanter, inte kort eller Swish. Ingen mobiltäckning. Det finns ett säkerhetsrum.', lank: stf('boende/stf-vistas-fjallstuga/') },
  { stuga: 'Nallo', text: 'STF:s stuga med 20 bäddar. Hund får bo i säkerhetsrummet. Bara kontanter, inte kort eller Swish. Ingen mobiltäckning.', lank: stf('boende/stf-nallo-fjallstuga/') },
  { stuga: 'Unna Allakas', text: 'STF:s stuga med 18 bäddar och bastu, men ingen butik. Hund får följa med till vissa rum. Kort eller kontanter, inte Swish. Ingen mobiltäckning. Ett rum är öppet när stugan är stängd.', lank: stf('boende/stf-unna-allakas-fjallstuga/') },
  { stuga: 'Kårsavagge', text: 'STF:s stuga med 15 bäddar. Hund får bo i säkerhetsrummet. Kort eller kontanter. Telia och Telenor har täckning.', lank: stf('boende/stf-karsavagge-fjallstuga/') },
  { stuga: 'Låktatjåkk', text: 'Fjällstation på 1 228 meters höjd med mat, bar och rum. Inga kontanter.', lank: { namn: 'Låktatjåkko', adress: 'https://laktatjakko.se/en/' } },
  { stuga: 'Hukejaure', text: 'STF:s stuga med 20 bäddar. Hund får bo i ett av rummen. Kort eller kontanter, inte Swish. Ingen mobiltäckning. Det finns ett säkerhetsrum med 2 bäddar.', lank: stf('boende/stf-hukejaure-fjallstuga/') },
  // Kungsleden från Vakkotavare till Kvikkjokk
  { stuga: 'Vakkotavare', text: 'STF:s stuga vid vägen med 16 bäddar. Hund får bo i ett rum med fyra bäddar. Kort, kontanter eller Swish. Mobilen har täckning med Telia. Bussen mellan Ritsem, Saltoluokta och Gällivare stannar här.', lank: stf('boende/stf-vakkotavare-fjallstuga/') },
  { stuga: 'Saltoluokta', text: 'STF:s fjällstation med restaurang, butik och bastu. Hund får följa med till vissa rum. På sommaren går båten över sjön Langas varje dag till bussen vid Kebnats.', lank: stf('boende/stf-saltoluokta-fjallstation/') },
  { stuga: 'Sitojaure', text: 'STF:s stuga med 22 bäddar. Hund får följa med till vissa rum. Kort, kontanter eller Swish. Mobilen har täckning med Telia. Över sjön åker man motorbåt, för det finns inga roddbåtar. Ett säkerhetsrum har fyra bäddar.', lank: stf('boende/stf-sitojaure-fjallstuga/') },
  { stuga: 'Aktse', text: 'STF:s stuga med 34 bäddar, butik och bastu. Hund får följa med till vissa rum. Kort eller kontanter, och båten över sjön betalas kontant. På sommaren går den varje dag från båtplatsen en kilometer söder om stugan.', lank: stf('boende/stf-aktse-fjallstuga/') },
  // Kungsleden mellan Ammarnäs och Hemavan
  { stuga: 'Aigert', text: 'STF:s stuga med 26 bäddar, butik och vedeldad bastu. Hund får följa med. Kort eller Swish, men ta gärna med lite kontanter. Mobilen har täckning med Telia. Ett rum är öppet hela året.', lank: stf('boende/stf-aigert-fjallstuga/') },
  { stuga: 'Serve', text: 'STF:s stuga med 30 bäddar. Hund får följa med. Kort går bra, men ta gärna med lite kontanter. Ingen mobiltäckning. Ett rum är öppet hela året.', lank: stf('boende/stf-serve-fjallstuga/') },
  { stuga: 'Tärnasjö', text: 'STF:s stuga med 26 bäddar, butik och bastu. Hund får följa med. Kort går bra, men ta gärna med lite kontanter. Dålig mobiltäckning. Det finns ett säkerhetsrum.', lank: stf('boende/stf-tarnasjo-fjallstuga/') },
  { stuga: 'Syter', text: 'STF:s stuga med 28 bäddar. Hund får följa med. Kort eller kontanter. Mobilen har täckning med Telia. Ett rum är öppet hela året.', lank: stf('boende/stf-syter-fjallstuga/') },
  { stuga: 'Viterskalet', text: 'STF:s stuga med 32 bäddar och en stor butik. Hund får bo i den lilla stugan och i ett av rummen i den stora. Kort eller kontanter. Ingen mobiltäckning. Det finns ett säkerhetsrum.', lank: stf('boende/stf-viterskalet-fjallstuga/') },
  { stuga: 'Hemavan', text: 'STF:s fjällstation med butik och bastu. Hund får följa med till vissa rum.', lank: { namn: 'STF', adress: 'https://www.swedishtouristassociation.com/facilities/stf-hemavan-mountain-station/' } },
  // Jämtlandstriangeln
  { stuga: 'Storulvån', text: 'STF:s fjällstation där vägen slutar, med restaurang, butik, bastu och kök att laga mat i. Hund får följa med till vissa rum.', lank: stf('boende/stf-storulvan-fjallstation/') },
  { stuga: 'Sylarna', text: 'STF:s fjällstation med ungefär 100 bäddar, restaurang, butik, bastu och kök att laga mat i. Hund får bo i annexet, och det rummet måste bokas under högsäsong. Bara kort.', lank: stf('boende/stf-sylarna-fjallstation/') },
  { stuga: 'Blåhammaren', text: 'STF:s fjällstation med matsal, butik, bastu och kök att laga mat i. Bara kort.', lank: stf('boende/stf-blahammaren-fjallstation/') },
  { stuga: 'Helags', text: 'STF:s fjällstation med restaurang, butik, bastu och kök att laga mat i. Hund får bo i huset Nordan. STF rekommenderar att man bokar i förväg.', lank: stf('boende/stf-helags-fjallstation/') },
  { stuga: 'Fältjägaren', text: 'STF:s stuga med 20 bäddar. Hund får följa med till vissa rum. Kort eller Swish, och ta med lite kontanter. Det finns ett säkerhetsrum.', lank: stf('boende/stf-faltjagaren-fjallstuga/') },
  { stuga: 'Stensdal', text: 'STF:s stuga med 34 bäddar, butik och bastu. Hund får bo i mittenstugan, där det också finns ett säkerhetsrum.', lank: stf('boende/stf-stensdalen-fjallstuga/') },
  { stuga: 'Vålåstug', text: 'STF:s stuga med 44 bäddar och en stor butik, men ingen bastu. Hund får följa med till vissa rum. Kort eller kontanter.', lank: stf('boende/stf-valastugan-fjallstuga/') },
  { stuga: 'Nedalshytta', text: 'Norsk stuga som Trondhjems Turistforening har. På sommaren och i påsken är den bemannad och serverar mat, annars sköter man sig själv. Det finns ett hundrum.', lank: ut('10679/nedalshytta') },
  { stuga: 'Storerikvollen', text: 'Norsk stuga som Trondhjems Turistforening har, med 65 bäddar. På sommaren och i påsken är den bemannad, med middag och frukost. Annars behöver ni DNT:s nyckel. Det finns ett hundrum.', lank: ut('10683/storerikvollen') },
  // Kungsleden mellan Kvikkjokk och Ammarnäs, och Vindelvaggileden. Kontrollerat 2027-01-02.
  { stuga: 'Vuonatjviken', text: 'Stugby med 49 bäddar och bastu. Härifrån går båten över Riebnes, som man måste åka. Hör av dig till stugbyn i förväg om båten.', lank: { namn: 'Fjelds of Sweden', adress: 'https://fjeldsofsweden.com/facility/Vuonatjviken' } },
  { stuga: 'Pieljekaise', text: 'Länsstyrelsens stuga. Ett rum med bord, kamin och kök är alltid öppet. Rummet med fyra bäddar är låst, och nyckeln hyr man i affären i Jäkkvik eller i Adolfström. Vatten finns i en källa bredvid.', lank: natur('norrbottenslan/raststuga-pieljekajse') },
  { stuga: 'Adolfströms stugby', text: ADOLFSTROM, lank: { namn: 'Adolfström', adress: 'https://en.adolfstrom.com/boka-stuga-i-adolfstrom-handelsbod' } },
  { stuga: 'Stugorna i Adolfström', text: ADOLFSTROM, lank: { namn: 'Adolfström', adress: 'https://en.adolfstrom.com/boka-stuga-i-adolfstrom-handelsbod' } },
  { stuga: 'Rävfallsstugan', text: 'Länsstyrelsens stuga med 12 bäddar och vedeldad bastu. Den är låst, och nyckeln bokar och betalar man i förväg. Köket har två bäddar och är alltid öppet. Hund får följa med.', lank: natur('vasterbotten/ravfallsstugan-vindelfjallen') },
  { stuga: 'Vitnjul östra', text: `Länsstyrelsens stuga med 6 bäddar. ${LAST} Farstun har två britsar och kamin och är alltid öppen. Hund får följa med.`, lank: natur('vasterbottens-lan/ostra-vitnjulstugan') },
  { stuga: 'Vitnjul västra', text: 'Länsstyrelsens stuga med 6 bäddar och vedspis. Rummet med fyra av dem är olåst och går inte att boka. Hund får följa med.', lank: natur('vasterbotten/vastra-vitnjulstugan') },
  { stuga: 'Mankefors', text: `Länsstyrelsens stuga med 6 bäddar. ${LAST} Farstun har två britsar och kamin och är alltid öppen. Hund får följa med.`, lank: natur('vasterbotten/mankeforsstugan') },
  { stuga: 'Dalavardo', text: `Länsstyrelsens stuga med 4 bäddar. ${LAST} Övervåningen har madrasser på golvet och är alltid öppen. Hund får följa med.`, lank: natur('vasterbotten/dalavardostugan') },
  { stuga: 'Skidbäcksstugan', text: 'Länsstyrelsens stuga med två rum och vedspis. Den är olåst och går inte att boka. Hund får följa med.', lank: natur('vasterbottens-lan/skidbacksstugan') },
  // Långfjället, Rogen och Dalafjällen. Kontrollerat 2027-01-02.
  { stuga: 'Grövelsjön', text: 'STF:s fjällstation med 100 bäddar i 65 rum och en butik. Restaurangen och bastun är stängda för renovering och öppnar igen före jul 2027. Hund får bo i vissa rum.', lank: stfEng('grovelsjon') },
  { stuga: 'Storrödtjärn', text: 'STF:s stuga med 20 bäddar i två rum, varav det ena är säkerhetsrum. Hund får bo där under säsongen. Kort eller kontanter.', lank: stfEng('storrodtjarn') },
  { stuga: 'Rogenstugan', text: 'STF:s stuga med 18 bäddar, butik och bastu vid sjön. Säkerhetsrummet med två av bäddarna är alltid öppet. Hund får bo i ett av rummen. Kort, kontanter eller Swish.', lank: stfEng('rogen') },
  { stuga: 'Fjällstuga Skedbro', text: 'STF:s stuga med 20 bäddar. Hund får bo i säkerhetsrummet. Ingen täckning inne i stugan. Kort eller kontanter.', lank: stfEng('skedbro') },
  { stuga: 'Hävlingestugorna', text: 'Länsstyrelsens stugor. Övernattningsstugan med 8 bäddar är öppen hela året och går inte att boka. De andra bokar man, och nyckeln finns hos stugvärden, som är på plats i februari till april och i juni till september. Hund får följa med.', lank: dalarna('havlingestugorna') },
  { stuga: 'Spångkojan', text: `Länsstyrelsens stuga med två rum, ett med tre och ett med fyra bäddar. ${KODLAS}`, lank: dalarna('spangkojan') },
  { stuga: 'Guttudalskojan', text: `Länsstyrelsens stuga med 4 bäddar. ${KODLAS} Den hyrs inte ut i maj.`, lank: dalarna('guttudalskojan') },
  { stuga: 'Harundsjö', text: `Länsstyrelsens stuga med 4 bäddar vid Harundsjön. ${KODLAS}`, lank: dalarna('harundsjostugan') },
  { stuga: 'Rösjöstugorna', text: 'Sex stugor med 38 bäddar, som bokas hos STF. Man kan boka en bädd eller en hel stuga.', lank: FULUFJALLET },
  { stuga: 'Harrsjöstugan', text: 'En stuga med 4 bäddar och vedkamin, som bokas hos STF.', lank: FULUFJALLET },
  { stuga: 'Lilla Tangsjöstugan', text: 'Länsstyrelsens stuga med 4 bäddar i ett rum. Den bokas i förväg, och veden sågar och klyver man själv. Hund får följa med.', lank: FULUFJALLET },
  { stuga: 'Tangsjöstugan', text: `En enkel stuga med 8 bäddar och vedkamin. ${ALLTID}`, lank: FULUFJALLET },
  { stuga: 'Bergådalsstugan', text: `En enkel stuga med 5 bäddar och vedkamin. ${ALLTID}`, lank: FULUFJALLET },
  { stuga: 'Björnholmsstugan', text: `En enkel stuga med 8 bäddar och vedkamin. ${ALLTID}`, lank: FULUFJALLET },

  // Sonfjället och Hotagen. Kontrollerat 2027-01-02.
  { stuga: 'Sododalsstugan', text: 'En raststuga i nationalparken, olåst hela året. Man får bara sova här i en nödsituation.', lank: { namn: 'Sonfjällets nationalpark', adress: 'https://www.sverigesnationalparker.se/en/parks/sonfjallet-national-park/visit-the-park/services-in-the-park/' } },
  { stuga: 'Almdalens Fjällgård', text: 'Fjällgård i väglöst land, 9 km från närmaste väg, med restaurang, gästkök och bastu. Hund får bo i vissa rum.', lank: stfEng('almdalensfjallgard') },

  // Treriksröset. Kontrollerat 2027-01-02.
  { stuga: 'Pältsa', text: 'STF:s stugor med 26 bäddar och bastu. Den gamla stugan har säkerhetsrum med nödtelefon, och där får hund bo. Kort eller kontanter.', lank: stfEng('paltsa') },

  // Vålådalen. Kontrollerat 2027-01-02.
  { stuga: 'STF Fjällstuga Lunndörren', text: 'STF:s stuga med 26 bäddar, en liten butik och vedeldad bastu vid tjärnen. Den mindre stugan är nödrum och har plats för hund. Kort, kontanter eller Swish.', lank: stfEng('lunndorren') },
  { stuga: 'Anarisstugan', text: 'STF:s stuga med tio bäddar i två rum. Rummet med fyra bäddar är säkerhetsrum med nödtelefon, och där får hund bo. Kort eller kontanter.', lank: stfEng('anaris') },

  // Borgafjällen och Lapplandsleden. Kontrollerat 2027-01-02.
  { stuga: 'Slipsikstugan', text: `Länsstyrelsens stuga med plats för 4 till 6 personer. ${OLAST}`, lank: natur('vasterbotten/slipsikstugan') },
  { stuga: 'Tjåkkelestugan', text: `Länsstyrelsens stuga med 6 bäddar, och en mindre stuga med två. ${OLAST}`, lank: natur('vasterbotten/stuga-sodra-tjakkele') },
  { stuga: 'Åtnikstugan', text: `Länsstyrelsens stuga med 4 bäddar. På övervåningen kan ungefär tio till sova på golvet, utan värme. ${OLAST}`, lank: natur('vasterbotten/atnikstugan-atnikken') },
  { stuga: 'Arevattnet', text: `Länsstyrelsens stuga med plats för 4 till 6 personer. ${OLAST}`, lank: natur('vasterbotten/stuga-arevattnet') },
  { stuga: 'Ljusliden', text: `Länsstyrelsens stuga med 15 bäddar i fyra rum. ${OLAST}`, lank: natur('vasterbotten/stuga-norra-ljusliden') },
  { stuga: 'Dainanässtugan', text: `Länsstyrelsens stuga med plats för 4 till 6 personer. ${OLAST}`, lank: natur('vasterbotten/dainanasstugan-dainan') },
  { stuga: 'Lakansjökojan', text: 'Länsstyrelsens koja med två rum och sovplats för tio. Den är olåst och gratis och går inte att boka. Hund får följa med.', lank: natur('vasterbotten/lakansjostugan-i-dainan') },
  { stuga: 'Skiblekojan', text: `Länsstyrelsens stuga med 4 bäddar. ${OLAST}`, lank: natur('vasterbotten/skible-stuga') },
]

const dag = (iso: string) => `${Number(iso.slice(8))} ${MANADER[Number(iso.slice(5, 7)) - 1]}`

/** När stugan är öppen, till exempel "Öppen 1 juli till 26 september 2027.". Året i första hand, annars det senaste vi har. */
export function oppettider(namn: string, ar: string | null): string | null {
  const alla = stugtid(namn)?.oppet
  if (!alla) return null
  const valt = alla.some(([fran]) => fran.slice(0, 4) === ar) ? ar! : alla[alla.length - 1][0].slice(0, 4)
  return `Öppen ${alla.filter(([fran]) => fran.startsWith(valt)).map(([fran, till]) => `${dag(fran)} till ${dag(till)}`).join(' och ')} ${valt}.`
}

/** Hur man kommer till en stuga som man inte kan vandra till, eller null. */
export const utanVandring = (namn: string): string | null => STUGFAKTA.find((s) => namn.toLowerCase().startsWith(s.stuga.toLowerCase()))?.hit ?? null

/** Det som gäller för en stuga: vår egen text, annars det som står i kartdatan. null när vi inte vet något. */
export function stugfakta(namn: string, ikartan: Kartplats | null): { text: string | null; lank: Stugfakta['lank'] | null } | null {
  const egen = STUGFAKTA.find((s) => namn.toLowerCase().startsWith(s.stuga.toLowerCase()))
  if (egen) return egen
  if (!ikartan) return null
  const rader = platsrader(ikartan)
  const hemsida = sakerHemsida(ikartan.fakta.hemsida)
  return rader.length || hemsida ? { text: rader.length ? `${rader.join('. ')}.` : null, lank: hemsida ? { namn: new URL(hemsida).hostname.replace(/^www\./, ''), adress: hemsida } : null } : null
}
