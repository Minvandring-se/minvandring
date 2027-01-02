import { useDetaljParam } from '@/hooks/useDetaljParam'
import { ledadress } from '@/moduler/turer/logik/strackor'

/** Länken som visar en led på kartan där man står, för Link med to och state. */
export function useLedlank() {
  const karta = useDetaljParam('karta')
  return (led: string, fran?: string | null, till?: string | null) => karta.lank(ledadress(led, fran, till))
}
