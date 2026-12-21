import { Sektion } from '@/components/ui/sektion'
import { KommerSnartEtikett } from '@/components/ui/kommerSnart'
import { KOMMANDE } from '@/moduler/turer/logik/turdelar'

/**
 * Det som kommer i turen, samlat längst ner på översikten: namn och en mening per del, utan exempel och utan något
 * att trycka på. Turens egna delar står ovanför.
 */
export function DetHarKommer({ className }: { className?: string }) {
  return (
    <Sektion rubrik="Det här kommer" etikett={<KommerSnartEtikett />} className={className}>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {KOMMANDE.map((k) => (
          <li key={k.namn} className="space-y-0.5">
            <p className="font-medium">{k.namn}</p>
            <p className="text-sm text-muted-foreground">{k.text}</p>
          </li>
        ))}
      </ul>
    </Sektion>
  )
}
