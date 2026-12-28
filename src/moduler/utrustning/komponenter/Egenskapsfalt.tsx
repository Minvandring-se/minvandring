import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { textlankStil } from '@/components/ui/knappStil'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { egenskapsfalt, type Egenskapstexter } from '@/moduler/utrustning/logik/egenProdukt'
import { valnamn, type Egenskap } from '@/moduler/utrustning/logik/produktegenskaper'

/**
 * Egenskaperna man kan fylla i på en egen produkt, till exempel mAh för en powerbank. Vilka de är beror på sorten. De
 * viktigaste visas direkt och resten fälls ut. Allt är frivilligt.
 */
export function Egenskapsfalt({
  id,
  underkategori,
  texter,
  fel,
  onAndra,
}: {
  id: string
  underkategori: string
  texter: Egenskapstexter
  fel: Readonly<Record<string, string>>
  onAndra: (nyckel: string, text: string) => void
}) {
  const { viktiga, ovriga } = egenskapsfalt(underkategori)
  // Är något redan ifyllt bland de övriga är de öppna från början, så att man ser det när man ändrar.
  const [fler, setFler] = useState(() => ovriga.some((e) => texter[e.nyckel]))
  if (viktiga.length === 0) return null
  const visaFler = fler || ovriga.some((e) => fel[e.nyckel])
  const synliga = visaFler ? [...viktiga, ...ovriga] : viktiga

  return (
    <fieldset aria-describedby={`${id}-egenskapshjalp`} className="space-y-3 border-t border-border pt-4">
      <legend className="sr-only">Egenskaper</legend>
      <div>
        <h3 className="text-lg">Egenskaper</h3>
        <p id={`${id}-egenskapshjalp`} className="text-sm text-muted-foreground">
          Fyll i det du vet. Allt är frivilligt.
        </p>
      </div>
      <div className="grid grid-cols-2 items-end gap-3">
        {synliga.map((e) => (
          <Falt key={e.nyckel} id={`${id}-${e.nyckel}`} egenskap={e} text={texter[e.nyckel] ?? ''} fel={fel[e.nyckel]} onAndra={(t) => onAndra(e.nyckel, t)} />
        ))}
      </div>
      {ovriga.length > 0 && !visaFler && (
        <button type="button" onClick={() => setFler(true)} className={cn(textlankStil, 'inline-flex items-center gap-1 text-sm')}>
          Visa {ovriga.length} till
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </fieldset>
  )
}

function Falt({ id, egenskap: e, text, fel, onAndra }: { id: string; egenskap: Egenskap; text: string; fel?: string; onAndra: (text: string) => void }) {
  const enhet = 'enhet' in e ? e.enhet : undefined
  const tillagg = { id, 'aria-invalid': fel ? true : undefined, 'aria-describedby': fel ? `${id}-fel` : undefined }
  return (
    <div className={cn('min-w-0 space-y-1', (e.sort === 'text' || fel) && 'col-span-2')}>
      <label htmlFor={id} className="block text-sm font-medium break-words">
        {e.etikett}
        {enhet && <span className="sr-only"> i {enhet}</span>}
      </label>
      {e.sort === 'val' || e.sort === 'janej' ? (
        <Select {...tillagg} value={text} onChange={(h) => onAndra(h.target.value)}>
          <option value="">Vet inte</option>
          {(e.sort === 'val' ? e.val : ['ja', 'nej']).map((v) => (
            <option key={v} value={v}>
              {valnamn(v)}
            </option>
          ))}
        </Select>
      ) : (
        <div className="relative">
          <Input
            {...tillagg}
            autoComplete="off"
            // Temperaturer kan vara minusgrader, och minustecknet saknas på telefonens siffertangenter.
            inputMode={e.sort === 'text' || e.min < 0 ? undefined : e.sort === 'heltal' ? 'numeric' : 'decimal'}
            maxLength={e.sort === 'text' ? 120 : 12}
            value={text}
            className={cn(enhet && 'pr-16')}
            onChange={(h) => onAndra(h.target.value)}
          />
          {enhet && (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
              {enhet}
            </span>
          )}
        </div>
      )}
      {fel && (
        <p id={`${id}-fel`} className="text-sm text-destructive">
          {fel}
        </p>
      )}
    </div>
  )
}
