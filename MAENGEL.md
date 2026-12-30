# Mängel
KI-Prüfung, Stand 30.12.2026. Schwere: kritisch, hoch, mittel, niedrig. Alles hier ist behoben, sonst steht es unter „Offen“.
Jeder Fund ab der unabhängigen Prüfung hat einen Test (`tests/`, `tools/logic.test.mjs`).

## Offen (kann nur der Besitzer lösen)
| Was | Folge | Schwere | Lösung |
|---|---|---|---|
| Repo ist öffentlich | Jeder kann den Code lesen | mittel | `START.md` 1 |
| Kein Vertrag mit Supabase | Keine Gesundheitsdaten auf dem Server erlaubt, App bleibt zu | hoch, technisch gesperrt | `START.md` 3 |
| Körperdaten des Besitzers liegen schon auf dem Server (1 Profil) | nur eigene Daten, nichts gelöscht | niedrig | bleibt, bis er es in der App löscht |
| Kein Stripe-Konto, kein gültiger KI-Schlüssel | Kauf geht nicht | hoch, technisch gesperrt | `START.md` 5 bis 7 |

## Behoben
| Fundstelle | Folge | Schwere | Lösung |
|---|---|---|---|
| `store.js`, `logic.js` | Allergie des Partners fiel still weg | kritisch | Angaben werden vereint, fehlende laut gemeldet |
| `foods.js` | Unbekannte Zutaten galten als erlaubt | kritisch | Unbekanntes ist gesperrt |
| `foods.js` | Sammelnamen (Knödel, Schnitzel, auch TK) galten als sicher | hoch | gelten als unklar und sind gesperrt |
| `foods.js` | Reis-, Mais-, Hülsenfrucht-, Kartoffelallergie sperrte nur das Wort selbst | hoch | ganze Gruppen und Stärke sperren |
| `foods.js` | „Milch- und Tomatenallergie“ prüfte nur eine Hälfte | hoch | jeder Teil zählt einzeln |
| `logic.js` | Bewertung oder leeres Formular löschte die Warnung „nicht geprüft“ | hoch | nur ausdrückliche Bestätigung räumt sie weg |
| `store.js` | Hochladen löschte die Allergie des Partners vom Handy | hoch | bleibt, bis der Server sie kennt |
| `kochfeld-kasse` | Ausfall mitten im Kauf: Abo läuft, Plus fehlt | hoch | Käufer wird vorher gemerkt, Abo wiedergefunden |
| `kochfeld-kasse` | Neukauf nach altem Abo konnte ohne Plus bleiben | hoch | beendetes Abo verdrängt nie den neuen Käufer |
| `kochfeld-kasse` | Geplatzte Zahlung: offene Rechnung wäre nach Kündigung noch eingezogen worden | hoch | Rechnung wird zuerst storniert |
| `kochfeld-kasse` | Alter Widerruf hätte einen neuen Vertrag beendet | hoch | Zeitpunkt wird verglichen |
| `kochfeld-kasse`, `schema.sql` | Konto löschen ließ unbekanntes Abo weiterlaufen | hoch | Server prüft bei Stripe, sonst bleibt das Konto |
| `kochfeld-kasse` | Testabo hätte nach dem Wechsel auf den echten Schlüssel alles blockiert | hoch | wird beim echten Schlüssel vergessen |
| `kochfeld-kasse` | Stripe-Störung: Bestellung hing fest oder Vertragstext fehlte | mittel | nachsehen, Vertrag nachreichen |
| `abo.js` | Netz weg beim Bestellen: App behauptete „nichts abgebucht“ | mittel | sagt, dass es unklar ist, zweiter Tipp ist gefahrlos |
| `kochfeld-kasse` | Doppelter Tipp auf Kündigen zeigte Fehler | mittel | zweiter Aufruf geht durch |
| `kochfeld-kasse` | Lastschrift hätte Widerruf tagelang blockiert | mittel | nur Karte und PayPal |
| `foods.js` | „rote und gelbe Paprika“ sperrte Rote Linsen | mittel | Farbwörter werden nicht getrennt |
| `schema.sql` | Kostenzähler der KI war von außen aufrufbar | hoch | nur noch der Server |
| `schema.sql` | Fremde hätten vor den Verträgen Konten anlegen können | hoch | Schalter auf dem Server |
| `schema.sql` | Eingelesene fremde Rezepte ließen sich teilen | hoch | Server lehnt ab |
| `app.js` | Beim Auftauen fehlte der Hinweis aufs Auftauwasser, Knopf hieß „Liegt draußen“ | mittel | Hinweis mit BfR-Quelle, Knopf „Taut auf“ |
| `app.css` | Lange Namen liefen aus dem Bild | niedrig | Umbruch |
| Vorschau- und Store-Bilder | Nutzen nicht erkennbar | mittel | „Einmal kochen, zwei Ziele“ mit echter App |
| `package-lock.json` | 2 Pakete mit kleinen Lücken (nur Bauwerkzeug) | niedrig | aktualisiert |

## Prüfrunden
1. Prüf-Agent ohne Vorwissen: 20 Funde, 1 kritisch. 2. bis 4. Durchsicht: weitere Funde, auch hohe.
5. Runde (Änderungen doppelt gelesen): 2 mittlere. 6. Runde (Ausfälle im Kauf): 1 mittlerer. **Zwei Runden in Folge ohne kritischen oder hohen Fund.**
