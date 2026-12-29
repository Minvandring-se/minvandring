import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { SidRubrik } from '@/components/app/SidRubrik'
import { TomtLage } from '@/components/app/TomtLage'
import { EgenRattFormular } from '@/moduler/mat/komponenter/EgenRattFormular'
import { Matflikar } from '@/moduler/mat/komponenter/Matflikar'
import { MinvandringsRecept } from '@/moduler/mat/komponenter/MinvandringsRecept'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Sektion } from '@/components/ui/sektion'
import { sparaRecept, taBortRecept, useRecept } from '@/moduler/mat/hookar/useRecept'
import { useSidtitel } from '@/hooks/useSidtitel'
import { formateraVikt } from '@/lib/viktformat'
import { formateraKcal, naringForRader } from '@/moduler/mat/logik/mat'
import { receptTillRader } from '@/moduler/mat/logik/recept'
import type { Recept as ReceptTyp } from '@/lib/typer'
import { cn } from '@/lib/utils'

type Vy = { typ: 'ny' } | { typ: 'andra'; recept: ReceptTyp } | null

/** Varorna i ens recept, en gång var, som förslag i formuläret med kcal och protein. */
function varorIRecepten(recept: readonly ReceptTyp[]) {
  const varor = new Map<string, { namn: string; kcal_per_100g: number | null; protein_per_100g: number | null; varukatalog_id: string | null }>()
  for (const r of recept)
    for (const x of r.rader)
      if (!varor.has(x.vara.toLowerCase())) varor.set(x.vara.toLowerCase(), { namn: x.vara, kcal_per_100g: x.kcal_per_100g, protein_per_100g: x.protein_per_100g, varukatalog_id: x.varukatalog_id ?? null })
  return [...varor.values()].sort((a, b) => a.namn.localeCompare(b.namn, 'sv'))
}

/**
 * Recept: Ens egna recept överst, och MinVandrings recept under. De egna är rätter med ingredienser som sparas på kontot och kan läggas
 * in i vilken tur som helst från Lägg till i en måltid. Bara man själv ser sina egna recept. När ett recept läggs i en tur kopieras det, så att en ändring här inte ändrar turen.
 */
export function Recept() {
  useSidtitel('Recept')
  const { recept, laddaOm } = useRecept()
  const [vy, setVy] = useState<Vy>(null)

  return (
    <div className="space-y-6">
      <Matflikar />
      <SidRubrik rubrik="Recept" text="Dina egna recept och MinVandrings recept, som du kan lägga in i vilken tur som helst. Dina egna recept ser bara du." />

      <Sektion
        rubrik="Dina recept"
        atgard={
          Array.isArray(recept) &&
          recept.length > 0 && (
            <Button onClick={() => setVy({ typ: 'ny' })}>
              <Plus className="size-4 text-hjortron-ikon" aria-hidden />
              Nytt recept
            </Button>
          )
        }
      >
        {recept === null ? (
          <Laddar text="Hämtar dina recept" className="space-y-3">
            <Skelett className="h-16 rounded-lg" />
            <Skelett className="h-16 rounded-lg" />
          </Laddar>
        ) : recept === 'fel' ? (
          <Laddfel vad="dina recept" onForsokIgen={laddaOm} />
        ) : recept.length === 0 ? (
          <TomtLage
            kompakt
            rubrik="Du har inga recept än"
            text="Skapa ett recept här. Du kan också spara en egen rätt från en tur: tryck på Lägg till i en måltid, sedan på pennan vid en av turens egna rätter och på Spara som recept."
            knapp={
              <Button onClick={() => setVy({ typ: 'ny' })}>
                <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                Nytt recept
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recept.map((r) => {
              const portion = naringForRader(receptTillRader(r))
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setVy({ typ: 'andra', recept: r })}
                    className={cn(
                      'flex min-h-16 w-full items-center gap-3 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:bg-muted',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{r.namn}</span>
                      <span className="block text-sm text-muted-foreground tabular-nums">
                        {formateraKcal(portion.kcal)} och {formateraVikt(portion.gram)} per portion, {r.rader.length === 1 ? '1 ingrediens' : `${r.rader.length} ingredienser`}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Sektion>

      <Sektion rubrik="MinVandrings recept">
        <MinvandringsRecept />
      </Sektion>

      {vy && Array.isArray(recept) && (
          <EgenRattFormular
            key={vy.typ === 'ny' ? 'ny' : vy.recept.id}
            ram={(falt, knappar, vakt) => (
              // En ruta mitt på skärmen, så att fälten inte blir för breda.
              <Panel
                {...vakt}
                mitten
                etikett={vy.typ === 'ny' ? 'Nytt recept' : `Ändra ${vy.recept.namn}`}
                onStang={() => setVy(null)}
                rubrik={<h2 className="text-2xl">{vy.typ === 'ny' ? 'Nytt recept' : 'Ändra receptet'}</h2>}
                fot={knappar}
              >
                {falt}
              </Panel>
            )}
            typ="recept"
            ny={vy.typ === 'ny'}
            forsta={vy.typ === 'andra' ? { namn: vy.recept.namn, rader: receptTillRader(vy.recept) } : undefined}
            varor={varorIRecepten(recept)}
            onAvbryt={() => setVy(null)}
            onTaBort={
              vy.typ === 'andra'
                ? async () => {
                    const ok = await taBortRecept(vy.recept.id)
                    if (ok) {
                      setVy(null)
                      await laddaOm()
                    }
                    return ok
                  }
                : undefined
            }
            onSpara={async (namn, rader) => {
              const id = await sparaRecept(vy.typ === 'andra' ? vy.recept.id : null, namn, rader)
              if (!id) return false
              setVy(null)
              await laddaOm()
              return true
            }}
          />
      )}
    </div>
  )
}
