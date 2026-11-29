import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { DATUM_MAX, DATUM_MIN } from '@/lib/datum'

/**
 * Ett datumfält (ÅÅÅÅ-MM-DD) som alltid har min och max, så att Chrome hoppar till månaden efter fyra siffror i året.
 * Ett eget min eller max, till exempel hemkomst efter avresa, går före gränserna i DATUM_MIN och DATUM_MAX.
 */
export function Datumfalt({ min, max, ...props }: Omit<ComponentProps<typeof Input>, 'type'>) {
  return <Input type="date" min={min || DATUM_MIN} max={max || DATUM_MAX} {...props} />
}
