# Recht: was gilt und wie es gelöst ist
KI-Prüfung vom 30.12.2026, **keine anwaltliche Prüfung**. Annahme: Einzelperson, weniger als 10 Beschäftigte, unter 2 Mio. € Umsatz.

| Thema | Gilt? | Warum und Lösung | Quelle |
|---|---|---|---|
| Impressum | ja | geschäftlicher Dienst. `/impressum`, von jeder Seite erreichbar | [§ 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html) |
| Cookie-Banner | nein | nur technisch Nötiges auf dem Gerät: Anmeldung, Auswahl, Offline-Kopie. Zähler speichert nichts | [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) |
| Datenschutzerklärung | ja | `/datenschutz` | [Art. 13 DSGVO](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu) |
| Gesundheitsdaten | ja | ausdrückliche Zustimmung je Person, Widerruf löscht. Bis zur Öffnung nur auf dem Gerät | Art. 9 DSGVO |
| Auftragsverarbeitung, Verzeichnis, Schutz | ja | `DATENSCHUTZ-INTERN.md`. Vertrag mit Supabase schließt nur der Betreiber | Art. 28, 30, 32 DSGVO |
| Folgenabschätzung | vor Wachstum neu prüfen | Schwellenprüfung in `DATENSCHUTZ-INTERN.md` | Art. 35 DSGVO |
| Pflichten vor dem Kauf | ja | Preis, Laufzeit, Verlängerung, Kündigung, Widerruf direkt über dem Bestellknopf | [§ 312d BGB](https://www.gesetze-im-internet.de/bgb/__312d.html), [§ 312j BGB](https://www.gesetze-im-internet.de/bgb/__312j.html) |
| Bestellknopf | ja | „Zahlungspflichtig bestellen“ als letzter Schritt bei uns | § 312j Abs. 3 BGB |
| Kündigungsknopf | ja | „Verträge hier kündigen“ → „Jetzt kündigen“, ohne Anmeldung, mit Bestätigung | [§ 312k BGB](https://www.gesetze-im-internet.de/bgb/__312k.html) |
| Widerrufsknopf | ja, seit 19.06.2026 | „Vertrag widerrufen“ → „Widerruf bestätigen“ | [§ 356a BGB](https://www.gesetze-im-internet.de/bgb/__356a.html), [IHK](https://www.ihk.de/osnabrueck/recht-und-fair-play/recht/internetrecht/widerrufsbutton-ab-juni-2026-6975440) |
| Verlängerung | ja | nach dem ersten Zeitraum höchstens ein Monat Frist, Rest wird erstattet | [§ 309 Nr. 9 BGB](https://www.gesetze-im-internet.de/bgb/__309.html) |
| Digitale Produkte | ja | Beschreibung, Aktualisierungen, Rechte bei Mängeln bleiben | [§§ 327 ff. BGB](https://www.gesetze-im-internet.de/bgb/__327.html) |
| Preise | ja | Endpreise, überall gleich | [§ 3 PAngV](https://www.gesetze-im-internet.de/pangv_2022/__3.html) |
| Umsatzsteuer | klärt der Betreiber | Kleinunternehmer weisen keine aus | [§ 19 UStG](https://www.gesetze-im-internet.de/ustg_1980/__19.html) |
| Werbung | ja | keine erfundenen Bewertungen, eigene Posts als Werbung erkennbar, keine Werbemails | [§§ 5, 5a, 7 UWG](https://www.gesetze-im-internet.de/uwg_2004/) |
| Produkthaftung für Software | ja, seit 09.12.2026 | nicht ausschließbar. Allergiefilter sperrt im Zweifel, Hinweise auf die Packung, Tests bei jeder Änderung | [IHK Köln](https://www.ihk.de/koeln/hauptnavigation/recht-steuern/neues-produkthaftungsrecht-ab-dezember-2026-7219976) |
| Barrierefreiheit (BFSG) | nein für Kleinstunternehmen mit Dienstleistung | trotzdem nach WCAG 2.2 AA gebaut und getestet | [§ 3 Abs. 3 BFSG](https://www.gesetze-im-internet.de/bfsg/__3.html) |
| KI-Verordnung | ja, seit 02.08.2026 | KI-Rezepte sind als „von der KI“ markiert, die App fragt vorher | [Art. 50, Überblick](https://www.fgs.de/news-and-insights/blog/detail/eu-ai-act-was-ab-dem-2-august-2026-gilt-und-was-verschoben-wurde) |
| Fremde Rezepte | ja | Einlesen bleibt privat, Schritte in eigenen Worten, Quelle gespeichert, keine Fotos. Der Server verhindert Teilen | [UrhG § 2](https://www.gesetze-im-internet.de/urhg/__2.html), [BGH zu Rezeptfotos](https://www.wbs.legal/urheberrecht/bgh-zur-haftung-eines-betreibers-von-rezeptsammlungen-fuer-widerrechtlich-genutzte-fotos-8726/) |
| Medizinprodukt | nein, solange keine Behandlung versprochen wird | keine Diagnose, keine Diät bei Krankheit. So lassen | Zweckbestimmung in `nutzung.md` |

## Die größten Restrisiken
1. **Allergie:** Filter oder Packung liegt falsch, jemand wird krank. Gemildert durch Sperren im Zweifel, bleibt aber. Haftpflicht für Apps anfragen.
2. **Kein Anwalt hat die Texte gesehen.** Vor den ersten zahlenden Kunden einmal prüfen lassen.
3. **Datenverlust:** Bis Supabase Pro gibt es nur die eigene Tageskopie in derselben Datenbank.
4. **Abhängigkeit** von Stripe, Supabase und Cloudflare: Fällt einer aus, geht der Kauf oder die Anmeldung nicht. Kochbuch und Rezeptseiten laufen weiter.
5. **Zu wenige Käufer:** Der Umsatz ist völlig offen.
