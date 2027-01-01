import { useLocation } from 'react-router'
import { Flikrad } from '@/components/ui/flikrad'
import { aktivUndersida, SIDOR, UNDERSIDOR, type Sida } from '@/lib/meny'

/**
 * Flikraden överst på en sidas delar, till exempel Mina saker, Sparade listor och Katalog i Mitt förråd. Delarna står bara
 * här (UNDERSIDOR), inte i menyn, så att de inte syns två gånger på dator.
 */
export function Sidflikar({ sida }: { sida: Sida }) {
  const { pathname } = useLocation()
  return <Flikrad topp etikett={SIDOR[sida].namn} aktiv={aktivUndersida(pathname)} flikar={(UNDERSIDOR[sida] ?? []).map((u) => ({ nyckel: u.till, namn: u.namn, till: u.till }))} />
}
