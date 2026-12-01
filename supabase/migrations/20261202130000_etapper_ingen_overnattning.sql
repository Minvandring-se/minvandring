-- Boendet "Ingen övernattning" i etapperna, till exempel sista dagen när man åker hem (granskningen punkt 9). Förut
-- valde man Annat och skrev Hemma, och då räknades natten som obokad. Ingen övernattning kan aldrig vara bokad, så den
-- ger ingen påminnelse. Bokad gäller som förut bara stugor och annat boende.
alter table public.etapper drop constraint etapper_boende_check;
alter table public.etapper add constraint etapper_boende_check check (boende in ('stuga', 'talt', 'annat', 'ingen'));
