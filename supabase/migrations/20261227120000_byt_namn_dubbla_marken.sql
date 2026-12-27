-- 28 produkter i katalogen har märket också i modellnamnet, så att appen visar "Fjällräven Fjällräven Rib Hat".
-- Namnen byts före nästa seed, så att raderna och sakerna i förrådet som pekar på dem finns kvar. Utan bytet
-- skulle seeden lägga in produkterna en gång till med de nya namnen. Vikter och andra uppgifter ändras inte här.
update public.produkter p
set modell = n.nytt
from (
  values
    ('Kupilka', 'Kupilka 21', '21'),
    ('Kupilka', 'Kupilka 30', '30'),
    ('Kupilka', 'Kupilka 37', '37'),
    ('Kupilka', 'Kupilka 5', '5'),
    ('Kupilka', 'Kupilka Suova 20', 'Suova 20'),
    ('Kupilka', 'Kupilka Cutlery', 'Cutlery'),
    ('Kupilka', 'Kupilka Spork', 'Spork'),
    ('Haglöfs', 'Haglöfs LS Tee Men', 'LS Tee Men'),
    ('Haglöfs', 'Haglöfs Cap', 'Cap'),
    ('Fjällräven', 'Fjällräven Wool Sock', 'Wool Sock'),
    ('Fjällräven', 'Fjällräven Est 1960 Cap', 'Est 1960 Cap'),
    ('Fjällräven', 'Fjällräven Flat Brim Cap', 'Flat Brim Cap'),
    ('Fjällräven', 'Fjällräven Heavy Beanie', 'Heavy Beanie'),
    ('Fjällräven', 'Fjällräven Lite Cap', 'Lite Cap'),
    ('Fjällräven', 'Fjällräven Logo Cap', 'Logo Cap'),
    ('Fjällräven', 'Fjällräven Långtradarkeps', 'Långtradarkeps'),
    ('Fjällräven', 'Fjällräven Pom Hat', 'Pom Hat'),
    ('Fjällräven', 'Fjällräven Rib Hat', 'Rib Hat'),
    ('Fjällräven', 'Fjällräven Structure Hat', 'Structure Hat'),
    ('Fjällräven', 'Fjällräven Tab Hat', 'Tab Hat'),
    ('Bergans', 'Bergans Wool Headband', 'Wool Headband'),
    ('Houdini', 'Houdini Cap', 'Cap'),
    ('Mammut', 'Mammut Garantie Cap', 'Garantie Cap'),
    ('Mammut', 'Baseball Cap Mammut', 'Baseball Cap'),
    ('POC', 'POC Beanie', 'Beanie'),
    ('POC', 'POC Beanie Short', 'Beanie Short'),
    ('POC', 'POC Lite Cap', 'Lite Cap')
) as n (marke, gammalt, nytt)
where lower(p.marke) = lower(n.marke) and lower(p.modell) = lower(n.gammalt);
