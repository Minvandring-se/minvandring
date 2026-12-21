import { Copy } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Datumfalt } from '@/components/ui/datumfalt'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { glomTurlistan } from '@/moduler/turer/komponenter/turlistaMinne'
import { kopiansNamn, tolkaKopia } from '@/moduler/turer/logik/kopiera'
import { MAX_TURNAMN } from '@/moduler/turer/logik/nytur'
import { supabase } from '@/lib/supabase'
import type { Tur } from '@/lib/typer'

/**
 * Kopiera turen: en ny tur med samma etapper, packning, mat och Att göra, där man själv är ensam ägare. Var och en i
 * turen, även en läsare, kan kopiera. Databasen kopierar allt i en transaktion (public.kopiera_tur).
 */
export function KopieraTur({ tur }: { tur: Tur }) {
  const [oppen, setOppen] = useState(false)
  return (
    <>
      <Button variant="ghost" onClick={() => setOppen(true)}>
        <Copy className="size-4" aria-hidden />
        Kopiera turen
      </Button>
      {oppen && <KopieraPanel tur={tur} onStang={() => setOppen(false)} />}
    </>
  )
}

function KopieraPanel({ tur, onStang }: { tur: Tur; onStang: () => void }) {
  const id = useId()
  const navigate = useNavigate()
  const [namn, setNamn] = useState(() => kopiansNamn(tur.namn))
  const [avresa, setAvresa] = useState('')
  const [namnfel, setNamnfel] = useState<string | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  const [kopierar, setKopierar] = useState(false)

  async function kopiera(e: FormEvent) {
    e.preventDefault()
    const tolkad = tolkaKopia(namn, avresa)
    if (!tolkad.ok) return setNamnfel(tolkad.fel)
    if (!supabase) return
    setKopierar(true)
    setFel(null)
    const { data, error } = await supabase.rpc('kopiera_tur', { kalla: tur.id, nytt_namn: tolkad.namn, ny_avresa: tolkad.avresa })
    if (error || typeof data !== 'string') {
      setKopierar(false)
      setFel('Det gick inte att kopiera turen. Kontrollera uppkopplingen och försök igen.')
      return
    }
    glomTurlistan()
    navigate(`/tur/${data}`)
  }

  const harDatum = Boolean(tur.avresa && tur.hemkomst)
  return (
    <Panel
      etikett="Kopiera turen"
      rubrik={<h2 className="text-2xl">Kopiera turen</h2>}
      mitten
      onStang={onStang}
      fot={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" form={`${id}-formular`} disabled={kopierar} className="w-full sm:w-auto">
            {kopierar ? 'Kopierar …' : 'Kopiera'}
          </Button>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={kopiera} noValidate className="space-y-5">
        <p className="text-muted-foreground">
          En ny tur med samma etapper, packlista, mat och Att göra. Du blir ägare och lägger till gruppen själv. Bokningar, bockar, anteckningar och kostbehov följer inte med.
        </p>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-namn`} className="block font-medium">
            Namn
          </label>
          <Input
            id={`${id}-namn`}
            value={namn}
            maxLength={MAX_TURNAMN}
            autoFocus
            aria-invalid={namnfel !== null}
            aria-describedby={namnfel ? `${id}-namnfel` : undefined}
            onChange={(e) => {
              setNamn(e.target.value)
              setNamnfel(null)
            }}
          />
          {namnfel && (
            <p id={`${id}-namnfel`} className="text-sm text-destructive">
              {namnfel}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-avresa`} className="block font-medium">
            Avresa
          </label>
          <Datumfalt id={`${id}-avresa`} value={avresa} onChange={(e) => setAvresa(e.target.value)} aria-describedby={`${id}-avresahjalp`} />
          <p id={`${id}-avresahjalp`} className="text-sm text-muted-foreground">
            {harDatum ? 'Hemkomsten flyttas lika många dagar. Lämna tomt om ni inte har bestämt datum.' : 'Lämna tomt om ni inte har bestämt datum.'}
          </p>
        </div>
      </form>
    </Panel>
  )
}
