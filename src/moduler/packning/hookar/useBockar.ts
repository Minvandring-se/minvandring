import { useState } from 'react'
import { skapaBockko, type Bock, type Bockar } from '@/moduler/packning/logik/bockar'

/** Bockarna man nyss tryckt på, och namnen på dem som inte gick att spara. */
export function useBockar(): { bockar: Bockar; bocka: (bock: Bock) => void; fel: string[]; stangFel: () => void } {
  const [bockar, setBockar] = useState<Bockar>(new Map())
  const [fel, setFel] = useState<ReadonlyMap<string, string>>(new Map())
  const [skicka] = useState(() => skapaBockko(setBockar, (b) => setFel((f) => new Map(f).set(b.nyckel, b.namn))))

  function bocka(bock: Bock) {
    // Ett nytt försök med saken tar bort felet om den.
    setFel((f) => (f.has(bock.nyckel) ? new Map([...f].filter(([n]) => n !== bock.nyckel)) : f))
    skicka(bock)
  }

  return { bockar, bocka, fel: [...fel.values()], stangFel: () => setFel(new Map()) }
}
