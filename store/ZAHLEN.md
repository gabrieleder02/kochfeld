# Zahlen, die zählen
In Supabase unter SQL Editor einfügen oder Claude fragen. Es sind nur Summen, keine einzelnen Personen.

```sql
with k as (
  select h.id, h.created_at::date start, (select count(*) from staples s where s.household_id = h.id) >= 10 vorrat,
    (select count(*) from cooked c where c.household_id = h.id) gekocht,
    exists (select 1 from cooked c where c.household_id = h.id and c.cooked_at >= h.created_at + interval '21 days' and c.cooked_at < h.created_at + interval '28 days') woche4
  from households h where h.plan <> 'betreiber')
select date_trunc('week', start)::date woche, count(*) kuechen, count(*) filter (where vorrat) mit_vorrat,
  count(*) filter (where gekocht >= 1) einmal_gekocht, count(*) filter (where gekocht >= 3) dreimal_gekocht,
  case when max(start) <= now() - interval '35 days' then round(100.0 * count(*) filter (where woche4) / count(*)) end prozent_in_woche_4
from k group by 1 order by 1 desc;
```

| Zahl | Gut | Sonst |
|---|---|---|
| Mit Vorrat | über 60 % | Einstieg kürzen |
| Einmal gekocht | über 30 % | Vorschläge verbessern |
| In Woche 4 dabei | über 15 % | nicht werben, sondern verbessern |

Die Grenzen sind eigene Faustwerte, keine Branchenzahlen.
