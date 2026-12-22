-- Pajak Core 550 Regular i katalogen är gåsdunsvarianten, som Pajak kallar Core 550 Goose Down.
-- Namnet byts före nästa seed, så att raden och sakerna i förrådet som pekar på den förblir gåsdun.
-- Seeden lägger sedan in anddunsvarianten som en ny rad med namnet Core 550.
update public.produkter
set modell = 'Core 550 Goose Down'
where lower(marke) = 'pajak' and lower(modell) = 'core 550' and lower(coalesce(version, '')) = 'regular';
