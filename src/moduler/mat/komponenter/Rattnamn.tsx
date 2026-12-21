import { Fragment } from 'react'

/**
 * En rätts namn i rutnätet, dagvyn och mobilens rader. Det bryts bara mellan ord, aldrig mitt i ett. Ett ord som är
 * längre än raden kortas med "…". Klassen för antalet rader (line-clamp-2 eller truncate) ges av den som visar namnet.
 */
export function Rattnamn({ namn, className }: { namn: string; className?: string }) {
  const ord = namn.split(/\s+/).filter(Boolean)
  return (
    <span className={className}>
      {ord.map((o, i) => (
        <Fragment key={i}>
          <span className="inline-block max-w-full truncate align-top">{o}</span>
          {i < ord.length - 1 && ' '}
        </Fragment>
      ))}
    </span>
  )
}
