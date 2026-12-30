# Zahlen
Stand 30.12.2026. Preise: **29,99 € im Jahr, 3,99 € im Monat, 14 Tage gratis.**

## Was von einem Jahresabo bleibt (vor Einkommensteuer)
| Weg | Rechnung | Bleibt |
|---|---|---|
| Browser über Stripe | 29,99 − 1,5 % − 0,25 € − 0,7 % | **29,08 €** |
| Browser, falls du Umsatzsteuer zahlst | 29,99 / 1,19 − 0,91 € | 24,29 € |
| iPhone über Apple | 29,99 / 1,19 × 85 % | **21,42 €** |

Monatsabo: Browser 3,65 €, iPhone 2,85 €.
**Deshalb startet der Verkauf im Browser:** Er bringt mehr pro Abo, braucht keine Prüfung durch Apple und keine 99 € im Jahr.

Annahmen: Kleinunternehmer nach [§ 19 UStG](https://www.gesetze-im-internet.de/ustg_1980/__19.html), europäische Standardkarte ([Stripe-Preise](https://stripe.com/de/pricing), [Billing](https://stripe.com/de/billing/pricing)), Apple Small Business Program mit 15 %.

## Kosten und nötige Abos
Echte Sicherung bei Supabase: [25 $ im Monat](https://supabase.com/pricing), rund 23 € (Schätzung mit 0,93 € je Dollar), 279 € im Jahr. Domain rund 12 € im Jahr.

| Ziel | Jahresabos im Browser | nur über Apple |
|---|---|---|
| Datenbank gedeckt | 10 | 14 |
| Datenbank, Domain, Apple-Konto gedeckt | 14 | 19 |
| dazu 100 € im Monat | 55 | 75 |

Nachgerechnet auf zweitem Weg: 14 × 29,08 € = 407 €, Kosten 279 + 12 + 99 = 390 €.
KI kommt dazu: höchstens 0,80 $ je zahlender Küche im Monat (im schlimmsten Fall rund 9 € im Jahr), für alle Gratis-Küchen zusammen höchstens 3 $ im Monat. Beides ist auf dem Server begrenzt.
**Ehrlich:** Wie viele Leute kaufen, weiß niemand. Kein Geld für Werbung, bevor Leute in Woche 4 noch kochen. Job behalten.

## Wo du die Zahlen siehst
In der App unter **Profile → Betreiber**: Besuche, Klicks auf Kaufen, Käufe und Erstattungen der letzten 30 Tage. Es sind reine Tagessummen ohne Personenbezug.

Bleiben Leute dabei? In Supabase im SQL Editor einfügen oder Claude fragen:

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
