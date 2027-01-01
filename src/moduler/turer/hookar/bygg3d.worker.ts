// Sätter ihop kartan till Visa i 3D i bakgrunden, så att sidan inte stannar medan rutorna packas upp.
import { byggKartan } from '@/moduler/turer/hookar/bygg3d'

const arbetare = self as unknown as { onmessage: (e: MessageEvent<Parameters<typeof byggKartan>[0]>) => void; postMessage: (svar: unknown, flytta?: Transferable[]) => void }

arbetare.onmessage = ({ data }) => {
  byggKartan(data).then(
    (kartan) => arbetare.postMessage({ kartan }, [kartan.omrade, kartan.omland].flatMap((l) => [l.hojder.buffer, l.ljus.buffer, l.foto])),
    (fel: unknown) => arbetare.postMessage({ fel: fel instanceof Error ? fel.message : 'Kartan gick inte att sätta ihop' }),
  )
}
