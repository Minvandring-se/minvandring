import { useSyncExternalStore } from 'react'
import { borjaMed, ersatt, LAGRING, lasVal, laggTill, MAX_JAMFOR, taBort, type Jamforsak } from '@/moduler/jamfor/logik/jamfor'

/**
 * Valet att jämföra, gemensamt för alla sidor. Det sparas i sessionStorage, så att det följer med mellan sidorna men
 * försvinner när fliken stängs. Inget sparas i databasen.
 */
interface Lage {
  saker: Jamforsak[]
  /** En kort text när man har valt en annan sort. Ingenting försvinner då. */
  meddelande: string | null
  /** En fjärde sak som väntar på att appen får veta vilken av de tre den ska ersätta. */
  vantar: Jamforsak | null
  /** Sidan har Jämför-listen, och kan alltså visa jämförelsen. */
  lista: boolean
}

const TOMT: Lage = { saker: [], meddelande: null, vantar: null, lista: false }
let lage: Lage | null = null
const lyssnare = new Set<() => void>()

function hamta(): Lage {
  if (!lage) {
    let text: string | null = null
    try {
      text = sessionStorage.getItem(LAGRING)
    } catch {
      // Lagringen kan vara avstängd. Då börjar valet tomt och sparas inte.
    }
    lage = { ...TOMT, saker: lasVal(text) }
  }
  return lage
}

function satt(andring: Partial<Lage>) {
  const forut = hamta()
  lage = { ...forut, ...andring }
  if (lage.saker !== forut.saker) {
    try {
      sessionStorage.setItem(LAGRING, JSON.stringify(lage.saker))
    } catch {
      // Se ovan.
    }
  }
  for (const l of lyssnare) l()
}

function prenumerera(l: () => void) {
  lyssnare.add(l)
  return () => {
    lyssnare.delete(l)
  }
}

/** Tar bort meddelandet, när man har gått vidare till något annat. Samma funktion varje gång, så att den går att ha i en effekt. */
function rensaMeddelande() {
  if (hamta().meddelande !== null) satt({ meddelande: null })
}

/** Jämför-listen säger till när den finns på sidan och när den försvinner. */
function finnsLista(lista: boolean) {
  satt({ lista })
}

export function useJamfor() {
  const { saker, meddelande, vantar, lista } = useSyncExternalStore(prenumerera, hamta, () => TOMT)
  return {
    saker,
    meddelande,
    vantar,
    lista,
    finnsLista,
    /** Börjar jämföra med saken, när jämförelsen öppnas direkt från dess vy. */
    borja(sak: Jamforsak) {
      satt({ saker: borjaMed(hamta().saker, sak), meddelande: null, vantar: null })
    },
    /** Jämför precis de här sakerna, i stället för det som var valt. */
    jamforBara(saker: Jamforsak[]) {
      satt({ saker: saker.slice(0, MAX_JAMFOR), meddelande: null, vantar: null })
    },
    /** Lägger till saken, eller tar bort den om den redan är vald. */
    vaxla(sak: Jamforsak) {
      const nu = hamta().saker
      if (nu.some((s) => s.id === sak.id)) return satt({ saker: taBort(nu, sak.id), meddelande: null })
      const svar = laggTill(nu, sak)
      if (svar.typ === 'tillagd') satt({ saker: svar.val, meddelande: null })
      else if (svar.typ === 'annan_sort') satt({ meddelande: svar.text })
      else if (svar.typ === 'fullt') satt({ vantar: sak, meddelande: null })
    },
    taBort(id: string) {
      satt({ saker: taBort(hamta().saker, id), meddelande: null })
    },
    /** Tar bort alla val, så att listen försvinner. */
    rensa() {
      satt({ saker: [], meddelande: null, vantar: null })
    },
    /** Ersätter en vald sak med en ny, eller med den som väntar. */
    ersatt(gammal: string, ny?: Jamforsak) {
      const sak = ny ?? hamta().vantar
      if (!sak) return
      satt({ saker: ersatt(hamta().saker, gammal, sak), vantar: null, meddelande: null })
    },
    /** Lägger till en sak när en plats är ledig, till exempel från sökningen i jämförelsen. */
    lagg(sak: Jamforsak) {
      const svar = laggTill(hamta().saker, sak)
      if (svar.typ === 'tillagd') satt({ saker: svar.val, meddelande: null })
    },
    avbrytVantan() {
      satt({ vantar: null })
    },
    rensaMeddelande,
  }
}
