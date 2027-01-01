import { useMemo } from 'react'
import { ArrowUpDown } from 'lucide-react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Select } from '@/components/ui/select'
import { slutstallen, startstallen, varvetFran, type Ledplan, type Ledstalle, type Stracka } from '@/moduler/turer/logik/ledplan'

/** Var på leden man börjar och slutar, i Ny tur och i Planera efter leden. */
export function Strackval({ plan, stracka: { start, slut }, onAndra }: { plan: Ledplan; stracka: Stracka; onAndra: (ny: Stracka) => void }) {
  const stallen = useMemo(() => startstallen(plan), [plan])
  // En runda går man ett varv, åt det håll slutet ligger.
  const riktning = slut.pos >= start.pos ? 1 : -1
  const slutval = useMemo(() => slutstallen(plan, start, riktning), [plan, start, riktning])
  return (
    <div className="flex items-end gap-2">
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
        <Stallval
          etikett="Börja i"
          stallen={stallen}
          vald={stallen.find((s) => s.id === start.id) ?? stallen.find((s) => s.namn === start.namn && s.sort === start.sort) ?? start}
          onValj={(s) => onAndra(plan.varv ? varvetFran(plan, s, riktning) : { start: s, slut })}
        />
        <Stallval etikett="Sluta i" stallen={slutval} runt={plan.varv ? slutval.at(-1) : undefined} vald={slut} onValj={(s) => onAndra({ start, slut: s })} />
      </div>
      <IkonKnapp etikett="Byt håll" className="self-center sm:self-end" onClick={() => onAndra({ start: slut, slut: start })}>
        <ArrowUpDown className="size-5" aria-hidden />
      </IkonKnapp>
    </div>
  )
}

function Stallval({ etikett, stallen, vald, runt, onValj }: { etikett: string; stallen: readonly Ledstalle[]; runt?: Ledstalle; vald: Ledstalle; onValj: (s: Ledstalle) => void }) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block text-sm font-medium">{etikett}</span>
      <Select value={vald.id} onChange={(e) => onValj(stallen.find((s) => s.id === e.target.value) ?? vald)}>
        {stallen.map((s) => (
          <option key={s.id} value={s.id}>
            {s === runt ? `${s.ort} (hela rundan)` : s.ort}
          </option>
        ))}
      </Select>
    </label>
  )
}
