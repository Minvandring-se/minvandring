-- Om dig: frivilliga uppgifter på profilen. Bara ägaren når profilen ("egen profil"). Tomt betyder inte angett.
alter table public.profiler
  -- Kommunkoden från SCB (fyra siffror). Listan står i src/moduler/konto/logik/kommunlista.ts.
  add column hemkommun text constraint profiler_hemkommun check (hemkommun ~ '^[0-9]{4}$'),
  add column vandringsniva text constraint profiler_vandringsniva check (vandringsniva in ('nyborjare', 'van', 'mycket_van')),
  -- Vilka modeller av kläder som visas först i katalogen och Mitt förråd. Tomt räknas som båda.
  add column modellval text constraint profiler_modellval check (modellval in ('herr', 'dam', 'bada'));
