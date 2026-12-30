import { Check } from 'lucide-react'
import { useId } from 'react'
import { Namnbricka } from '@/components/app/Namnbricka'
import { useProfilbilder } from '@/moduler/konto'
import { cn } from '@/lib/utils'
import type { Van } from '@/moduler/vanner/logik/vanner'

/** Vänner att bocka i, till exempel de som ska med i en tur. Varje rad är minst 44 px hög och hela raden går att trycka på. */
export function VanVal({ vanner, valda, onAndra, rubrik, brickor = false }: { vanner: readonly Van[]; valda: ReadonlySet<string>; onAndra: (valda: Set<string>) => void; rubrik: string; /** Vännerna som runda brickor efter varandra i stället för en lista. */ brickor?: boolean }) {
  const id = useId()
  const bilder = useProfilbilder(vanner.filter((v) => v.bild_uppdaterad).map((v) => v.user_id))

  function vaxla(userId: string) {
    const nya = new Set(valda)
    if (nya.has(userId)) nya.delete(userId)
    else nya.add(userId)
    onAndra(nya)
  }

  if (brickor)
    return (
      <fieldset>
        <legend className="mb-2 font-medium">{rubrik}</legend>
        <div className="flex flex-wrap gap-2">
          {vanner.map((v) => {
            const vald = valda.has(v.user_id)
            return (
              <label
                key={v.user_id}
                className={cn(
                  'inline-flex min-h-12 max-w-full cursor-pointer items-center gap-2.5 rounded-full border py-1.5 pr-4 pl-1.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                  vald ? 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover' : 'border-border bg-card hover:bg-muted',
                )}
              >
                <input type="checkbox" checked={vald} onChange={() => vaxla(v.user_id)} className="sr-only" />
                {vald ? (
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-primary" aria-hidden>
                    <Check className="size-5" />
                  </span>
                ) : (
                  <Namnbricka namn={v.namn} bild={bilder[v.user_id]} />
                )}
                <span className="min-w-0 truncate font-medium">{v.namn}</span>
              </label>
            )
          })}
        </div>
      </fieldset>
    )

  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-sm font-medium">{rubrik}</legend>
      <ul className="divide-y divide-border rounded-md border border-border bg-card">
        {vanner.map((v) => (
          <li key={v.user_id}>
            <label htmlFor={`${id}-${v.user_id}`} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
              <input
                id={`${id}-${v.user_id}`}
                type="checkbox"
                checked={valda.has(v.user_id)}
                onChange={() => vaxla(v.user_id)}
                className="size-5 shrink-0 accent-primary"
              />
              <Namnbricka namn={v.namn} bild={bilder[v.user_id]} />
              <span className="min-w-0 flex-1 font-medium break-words">{v.namn}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
