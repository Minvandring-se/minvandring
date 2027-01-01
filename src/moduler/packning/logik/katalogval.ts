// Det man väljer ur katalogen i Lägg till utrustning: antal och storlek per produkt, och saken det blir. Rena funktioner.
import { medAntal as begransat } from '@/moduler/packning/logik/valdaSaker'
import { sakFranProdukt, type Modell } from '@/moduler/utrustning'
import type { Forradssak, Produkt } from '@/lib/typer'

export interface Valdprodukt {
  /** Id:t saken får i förrådet. Det bestäms när man väljer, så att ett nytt försök aldrig lägger dit saken två gånger. */
  sakId: string
  produkt: Produkt
  antal: number
  /** Ens storlek på ett klädesplagg. Frivillig. */
  storlek: string | null
}

/** Det valda per produktens id, i den ordning man valde. */
export type Valdaprodukter = ReadonlyMap<string, Valdprodukt>

const slumpId = () => crypto.randomUUID()

/** Valen med ett nytt antal för en produkt. 0 tar bort den. Storleken och sakens id står kvar när antalet ändras. */
export function medProdukt(valda: Valdaprodukter, produkt: Produkt, antal: number, nyttId: () => string = slumpId): Valdaprodukter {
  const ny = new Map(valda)
  const tillatet = begransat(new Map(), produkt.id, antal).get(produkt.id)
  if (tillatet === undefined) ny.delete(produkt.id)
  else ny.set(produkt.id, { ...(valda.get(produkt.id) ?? { sakId: nyttId(), produkt, storlek: null }), antal: tillatet })
  return ny
}

/** Valen med en storlek på ett valt klädesplagg. */
export function medStorlek(valda: Valdaprodukter, produktId: string, storlek: string | null): Valdaprodukter {
  const vald = valda.get(produktId)
  return vald ? new Map(valda).set(produktId, { ...vald, storlek }) : valda
}

/** De valda produkterna som saker med antalet man valde, med samma uppgifter som när de läggs i förrådet från katalogen. */
export function sakerFranKatalogen(valda: Valdaprodukter): Forradssak[] {
  return [...valda.values()].map(({ sakId, produkt, antal, storlek }) => ({ ...sakFranProdukt(produkt), id: sakId, antal, storlek }))
}

/** Modellerna utan de varianter man redan har, eftersom de står i förrådet ovanför. En modell utan varianter kvar försvinner. */
export function utanEgna(modeller: readonly Modell[], egna: ReadonlySet<string>): Modell[] {
  return modeller.flatMap((m) => {
    const varianter = m.varianter.filter((v) => !egna.has(v.id))
    return varianter.length > 0 ? [{ ...m, varianter }] : []
  })
}
