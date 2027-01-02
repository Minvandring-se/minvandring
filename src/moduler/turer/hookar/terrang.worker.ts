// Räknar ut terrängkartans rutor i bakgrunden, så att kartan inte hackar medan man bläddrar och zoomar.
import { raknaTerrang, type Terranguppdrag } from '@/moduler/turer/hookar/raknaTerrang'

const arbetare = self as unknown as { onmessage: (e: MessageEvent<Terranguppdrag>) => void; postMessage: (svar: unknown, flytta?: Transferable[]) => void }

arbetare.onmessage = ({ data }) => {
  raknaTerrang(data).then(
    (bild) => arbetare.postMessage({ bild }, [bild.data.buffer]),
    (fel: unknown) => arbetare.postMessage({ fel: fel instanceof Error ? fel.message : 'Kartrutan gick inte att räkna ut' }),
  )
}
