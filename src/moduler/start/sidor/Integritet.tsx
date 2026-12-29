import type { ReactNode } from 'react'
import { useSidtitel } from '@/hooks/useSidtitel'
import { KONTAKT_MEJL } from '@/lib/kontakt'

function Avsnitt({ rubrik, children }: { rubrik: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl">{rubrik}</h2>
      {children}
    </section>
  )
}

const lank = 'font-medium text-primary underline underline-offset-2 hover:text-primary-hover'

/** Kontaktadressen som länk. Saknas den (se src/lib/kontakt.ts) visas "..." utan länk. */
function Kontaktadress() {
  if (!KONTAKT_MEJL) return <>...</>
  return (
    <a href={`mailto:${KONTAKT_MEJL}`} className={lank}>
      {KONTAKT_MEJL}
    </a>
  )
}

/**
 * Integritetspolicy för betan. Ska bara beskriva det appen faktiskt gör med data i dag.
 * Uppdatera texten när nya funktioner börjar spara mer data eller nya tjänster kopplas in.
 */
export function Integritet() {
  useSidtitel('Integritetspolicy')
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl">Integritetspolicy</h1>
        <p className="text-muted-foreground">Så här hanterar MinVandring dina uppgifter under betan.</p>
      </header>

      <Avsnitt rubrik="Vem som ansvarar">
        <p>
          MinVandring drivs privat av Andreas och Oscar. Vi är personuppgiftsansvariga för de uppgifter du lämnar här. Du når oss på{' '}
          <Kontaktadress />
          {KONTAKT_MEJL && '.'}
        </p>
      </Avsnitt>

      <Avsnitt rubrik="Vad vi sparar">
        <ul className="list-disc space-y-1 pl-5">
          <li>Ditt namn och din mejladress.</li>
          <li>
            Din profilbild, om du har lagt in en. Den syns bara för dig, dem du delar en tur med och dina vänner, och du kan ta bort den
            när som helst under Inställningar.
          </li>
          <li>Ditt lösenord. Det sparas krypterat hos Supabase, så varken vi eller någon annan kan se det.</li>
          <li>
            Om du loggar in med Google: ditt namn, din mejladress, ett id för ditt Google-konto och en länk till din profilbild hos
            Google. Det är vad Google skickar till oss, och Supabase sparar det tillsammans med inloggningen. Namnet blir ditt namn
            här om du inte redan har ett, och du kan ändra det under Inställningar. Mejladressen kopplar ihop inloggningen med ett konto som har
            samma adress. Profilbilden hos Google använder vi inte. Vi får aldrig ditt lösenord till Google och kan inte se något
            annat i ditt Google-konto.
          </li>
          <li>
            Dina turer och det ni lägger in i dem: deltagare, etapper och rutt, packning, mat och inköp, uppgifter att göra och
            anteckningar.
          </li>
          <li>
            Det du sparar åt dig själv: Mitt förråd, dina kök, packlistor, recept, skafferi, favoriter, lärdomar, påminnelser och
            grupper av vänner. Det du själv lägger i Alltid med, till exempel mediciner, sparar vi också.
          </li>
          <li>Dina notiser och vilka mejl du vill ha.</li>
          <li>Namn på deltagare utan konto, som någon annan i turen har lagt till, till exempel en kompis eller en hund.</li>
          <li>
            Dina vänner och vänförfrågningar. Skickar du en förfrågan till en mejladress sparar vi adressen, även om den inte har något
            konto hos oss. Vi skickar inget mejl till adressen. Förfrågan och adressen tas bort 30 dagar efter att förfrågan
            skickades.
          </li>
          <li>
            Dina kostbehov och allergier, om du själv anger dem under Mat i en tur eller på din profil under Inställningar. Det är
            frivilligt, och bara du kan ange dina. De sparas för en tur i taget eller en gång på profilen, tillsammans med när du
            samtyckte.
          </li>
          <li>
            Om du själv fyller i dem under Om dig i Inställningar: din hemkommun, din vandringsnivå och om du vill se herr- eller
            dammodeller först. Allt är frivilligt och går att tömma när som helst.
          </li>
          <li>Ditt val av ljust eller mörkt läge, så att det gäller på alla dina enheter.</li>
          <li>
            Om något går fel i appen när du är inloggad: vilket slags fel det var, var i appen det hände, vilken version du hade och
            när. Vi sparar inte att det var du, vilken tur det gällde eller vad du hade skrivit.
          </li>
          <li>
            På din telefon eller dator: dina kommande turer med packlistan, deltagarnas namn och vikterna, så att du kan öppna
            packlistan utan nät, det du bockar av tills det är sparat hos oss och det du har börjat skriva i en anteckning
            eller lärdom. Namnen på det du har i Alltid med sparas inte där, bara antalet och den sammanlagda vikten.
          </li>
        </ul>
      </Avsnitt>

      <Avsnitt rubrik="Varför vi sparar det">
        <p>
          Vi sparar uppgifterna för att tjänsten ska fungera: så att du kan logga in och planera vandringar tillsammans med andra. Det
          är den rättsliga grunden, ett avtal mellan dig och oss när du skapar ett konto. Vi använder inte uppgifterna till reklam och
          säljer dem inte vidare.
        </p>
        <p>
          Uppgifterna om fel använder vi bara för att hitta och rätta dem. Det är vårt berättigade intresse att appen fungerar.
        </p>
        <p>
          Kostbehov och allergier är uppgifter om hälsa. Dem sparar vi bara med ditt samtycke, som du ger med en kryssruta när du
          sparar dem i en tur. Samtycket gäller den turen. Du återkallar det genom att ta bort dina kostbehov: tryck på Ta bort mina
          kostbehov. Då raderas uppgifterna direkt. De raderas också när du lämnar turen eller turen
          raderas.
        </p>
        <p>
          Kostbehov på profilen sparar vi med ett samtycke som du ger en gång, och de följer med in i turerna du är med i. Du kan
          dölja dem i en viss tur, och det du har fyllt i för en tur gäller före profilen. Lägger någon annan till dig i en
          tur visas de först när du själv har öppnat turen. Du återkallar samtycket genom att ta bort
          dem under Inställningar.
        </p>
        <p>
          Alltid med är saker du själv lägger till under Inställningar, till exempel mediciner och glasögon. De syns bara
          för dig, även i turer du delar med andra. De andra i turen ser bara den sammanlagda vikten, aldrig vad det är eller hur många saker det är. Har du bara en sak
          med vikt syns alltså dess vikt.
        </p>
        <p>
          Hemkommun och vandringsnivå använder vi bara i anonym statistik om var och hur folk vandrar, aldrig så att någon kan se att
          det är du. Valet av herr- eller dammodeller använder vi bara för att visa de modellerna först i katalogen och Mitt förråd.
        </p>
      </Avsnitt>

      <Avsnitt rubrik="Vem som ser dina uppgifter">
        <p>
          Bara de som är med i samma tur ser turen, deltagarna och deras namn. Den som har turens inbjudningslänk kan gå med i turen
          efter att ha loggat in, så dela länken bara med dem du vill ha med. Det gäller också kostbehov och allergier: de syns för
          alla i samma tur, så att ni kan välja mat som passar, men inte för någon annan. Ingen annan kan ange eller ändra dina.
          Kostbehoven på din profil syns bara för dem du delar en tur med, och inte i en tur där du har dolt dem.
        </p>
        <p>Det du fyller i under Om dig ser bara du, inte heller dina vänner eller de du delar en tur med.</p>
        <p>
          Dina vänner ser ditt namn, din profilbild och vilka turer ni har haft ihop, men inget annat. Den som skickar en förfrågan till
          en mejladress får aldrig veta om adressen har ett konto hos oss. Den som har din vänlänk kan bli din vän direkt, så dela den
          bara med dem du vill ha som vänner. Du kan göra en ny länk när som helst, och då slutar den gamla att fungera.
          Vänner kan lägga till dig i sina turer. Du syns då för alla i turen med namn och bild, som när du går med via en
          länk. Du kan alltid lämna en tur, och den som inte vill läggas till kan ta bort vänskapen.
        </p>
      </Avsnitt>

      <Avsnitt rubrik="Tjänster som hanterar uppgifterna åt oss">
        <ul className="list-disc space-y-1 pl-5">
          <li>Supabase sköter databasen och inloggningen. Uppgifterna ligger i deras datacenter i Stockholm.</li>
          <li>Resend skickar mejlen, till exempel när du skapar konto eller väljer nytt lösenord, mejl om notiser som du har valt under Inställningar och mejl till oss själva om fel i appen. Mejlen skickas från Irland.</li>
          <li>
            Google sköter inloggningen om du väljer Fortsätt med Google. Då får Google veta att du loggar in på MinVandring.
          </li>
          <li>Vercel driver webbplatsen. När du besöker den behandlar Vercel tekniska uppgifter som behövs för att visa sidan, till exempel din IP-adress.</li>
          <li>
            Kartan över etapperna hämtar kartbilder från Kartverket i Norge och Thunderforest i Storbritannien. De får din IP-adress
            och vilket område du tittar på, men inte vem du är eller vilken tur det gäller. Linjerna ni ritar sparas bara hos oss.
            Lederna, stugorna och platserna på kartan kommer från OpenStreetMap men hämtas från oss, så OpenStreetMap får inget veta om dig.
          </li>
          <li>
            Vädret på Etapper hämtas från MET Norway i Norge via vår server. MET får platsen där ni sover, men inte vem du är,
            din IP-adress eller vilken tur det gäller.
          </li>
          <li>
            När du söker en ort på kartan, eller börjar rita en dag utan linjer, frågar appen platssöket Photon hos Komoot
            i Tyskland, som bygger på OpenStreetMap. Photon får det du skriver i sökfältet, även medan du skriver, eller
            orten du har skrivit i turen, och din IP-adress, men inte vem du är eller vilken tur det gäller.
          </li>
        </ul>
      </Avsnitt>

      <Avsnitt rubrik="Hur länge vi sparar uppgifterna">
        <p>
          Vi sparar dina uppgifter så länge du har ett konto.{' '}
          {KONTAKT_MEJL ? (
            <>
              Mejla oss på <Kontaktadress /> om du vill att vi raderar ditt konto.
            </>
          ) : (
            'Hör av dig till oss om du vill att vi raderar ditt konto.'
          )}{' '}
          Då raderar vi kontot och allt som bara är ditt, till exempel Mitt förråd, dina recept och dina kostbehov.
        </p>
        <p>
          Turer där ingen annan har ett konto raderas också. Är någon annan med konto med i turen finns den kvar för gruppen, men du
          och dina anteckningar tas bort ur den. Var du ensam ägare blir en av de andra ägare. Det du har lagt in i gruppens
          packlista och matplan finns kvar, men inte att det var du.
        </p>
        <p>
          Den som äger en tur kan också själv radera den, och då försvinner allt i turen för alla. Uppgifterna om fel i appen raderas
          efter 30 dagar.
        </p>
      </Avsnitt>

      <Avsnitt rubrik="Kakor">
        <p>
          Vi använder inga kakor för spårning eller statistik. I din webbläsare sparar vi det som behövs för att du ska vara
          inloggad, dina val för hur appen ser ut, de kommande turerna som går att öppna utan nät och dina påbörjade anteckningar.
          Inloggningen, turerna och det påbörjade försvinner när du loggar ut. En tur försvinner också när den är slut eller när du inte längre är med i den.
        </p>
      </Avsnitt>

      <Avsnitt rubrik="Dina rättigheter">
        <ul className="list-disc space-y-1 pl-5">
          <li>Du har rätt att få ut de uppgifter vi har om dig.</li>
          <li>Du har rätt att få fel rättade.</li>
          <li>Du har rätt att få dina uppgifter raderade.</li>
          <li>Tycker du att vi hanterar dina uppgifter fel kan du klaga hos Integritetsskyddsmyndigheten (IMY).</li>
        </ul>
      </Avsnitt>

      <Avsnitt rubrik="Källor">
        <p>
          Näringsvärdena i förslagen när du skriver ingredienser kommer från{' '}
          <a href="https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen" className={lank}>
            Livsmedelsverkets livsmedelsdatabas
          </a>{' '}
          och används enligt licensen{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.sv" className={lank}>
            CC BY 4.0
          </a>
          . Vi har avrundat värdena, och om livsmedlet är torrt, rått eller tillagat bedömer vi utifrån namnet. Värdena är kopierade till
          MinVandring, så appen hämtar ingenting från Livsmedelsverket när du använder den, och inga uppgifter om dig skickas dit.
          Du kan ändra värdena när du har valt ett förslag.
        </p>
      </Avsnitt>
    </article>
  )
}
