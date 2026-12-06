import { Pencil } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Skelett } from '@/components/app/Laddar'
import { Namnbricka } from '@/components/app/Namnbricka'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { useApp } from '@/hooks/useApp'
import { supabase } from '@/lib/supabase'
import { arProfilbildHamtad, useProfilbilder } from '@/moduler/konto/hookar/useProfilbilder'
import { Profilbildsval } from '@/moduler/konto/komponenter/Profilbildsval'

/** Överst i Inställningar: bild, namn och e-post, och knappen som öppnar Ändra namn och bild. */
export function Profilkort() {
  const { anvandarId, epost, namn, profilHamtad, bildUppdaterad } = useApp()
  const [andrar, setAndrar] = useState(false)
  const bild = useProfilbilder(bildUppdaterad ? [anvandarId] : [], bildUppdaterad)[anvandarId]
  const bildLaddar = !profilHamtad || (!!bildUppdaterad && !bild && !arProfilbildHamtad(anvandarId))

  return (
    <section aria-label="Din profil" className="flex flex-wrap items-center gap-4 rounded-yta border border-border bg-card p-4 sm:p-5">
      <Namnbricka namn={namn || epost || '?'} bild={bild} laddar={bildLaddar} className="size-16 text-lg" />
      <div className="min-w-0 flex-1">
        {profilHamtad ? (
          <p className="truncate font-heading text-xl font-semibold">{namn || 'Inget namn än'}</p>
        ) : (
          <Skelett className="my-1 h-6 w-36" />
        )}
        <p className="text-sm break-all text-muted-foreground">{epost}</p>
      </div>
      {/* Går att öppna först när profilen är hämtad, så att fältet börjar med det sparade namnet. */}
      <Button variant="outline" onClick={() => setAndrar(true)} disabled={!profilHamtad} className="w-full sm:w-auto">
        <Pencil className="size-4" aria-hidden />
        Ändra namn och bild
      </Button>
      {andrar && <AndraNamnOchBild onStang={() => setAndrar(false)} />}
    </section>
  )
}

/** Panelen för namn och bild. Bilden sparas direkt när man väljer den, namnet med Spara namn. */
function AndraNamnOchBild({ onStang }: { onStang: () => void }) {
  const { anvandarId, epost, namn: sparatNamn, profilHamtad, setNamn: setNamnIRamen, bildUppdaterad, setBildUppdaterad } = useApp()
  const id = useId()
  const formId = useId()
  const [namn, setNamn] = useState(sparatNamn)
  const [status, setStatus] = useState<'redo' | 'sparar' | 'sparat' | 'fel'>('redo')

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !anvandarId || !namn.trim()) return
    setStatus('sparar')
    const { error } = await supabase.from('profiler').update({ namn: namn.trim() }).eq('id', anvandarId)
    if (error) return setStatus('fel')
    setNamnIRamen(namn.trim())
    setStatus('sparat')
  }

  return (
    <Panel
      etikett="Ändra namn och bild"
      rubrik={<h2 className="text-2xl">Namn och bild</h2>}
      onStang={onStang}
      fot={
        <Button type="submit" form={formId} disabled={!profilHamtad || status === 'sparar' || !namn.trim()}>
          {status === 'sparar' ? 'Sparar …' : 'Spara namn'}
        </Button>
      }
    >
      <div className="space-y-5">
        <Profilbildsval anvandarId={anvandarId} namn={namn || epost || '?'} bildUppdaterad={bildUppdaterad} onAndrad={setBildUppdaterad} laddar={!profilHamtad} />
        <form id={formId} onSubmit={spara} className="space-y-2 border-t border-border pt-4">
          <label htmlFor={id} className="block text-sm font-medium">
            Ditt namn
          </label>
          <Input
            id={id}
            data-autofokus
            value={namn}
            onChange={(e) => {
              setNamn(e.target.value)
              setStatus('redo')
            }}
            disabled={!profilHamtad}
            maxLength={40}
            autoComplete="name"
            aria-describedby={`${id}-hjalp`}
          />
          <p id={`${id}-hjalp`} className="text-sm text-muted-foreground">
            Namnet visas för andra deltagare i dina turer.
          </p>
          <p role="status" className="text-sm">
            {status === 'sparat' && <span className="font-medium text-primary">Namnet har sparats.</span>}
            {status === 'fel' && <span className="text-destructive">Namnet gick inte att spara. Kontrollera uppkopplingen och försök igen.</span>}
          </p>
        </form>
      </div>
    </Panel>
  )
}
