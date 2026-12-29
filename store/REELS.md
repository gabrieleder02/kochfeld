# Reels und TikTok: Grundgerüst

**Kernsatz:** Ein Essen, zwei Ziele. Aus dem, was da ist.
**Für wen:** Paare und WGs, die zusammen essen, aber Verschiedenes wollen.

**Aufteilung:** Wan 2.2 macht Stimmung (Küche, Dampf, Kühlschrank). Die App zeigst du nur mit echten Aufnahmen aus `store/clips/`, denn KI-Video verfälscht Text und Knöpfe. Einmal pro Woche ein selbst gefilmtes, wirklich gekochtes Essen. Das wirkt am glaubwürdigsten.

## Aufbau, immer gleich (12 bis 18 Sekunden)
| Zeit | Bild | Text im Bild |
|---|---|---|
| 0 bis 2 s | Wan: das Problem | Aufhänger, höchstens 7 Wörter |
| 2 bis 5 s | Wan: Zutaten oder Kochen | eine Zeile |
| 5 bis 12 s | Clip aus der App | was gerade passiert |
| 12 bis 16 s | Wan oder selbst gefilmt: Essen auf dem Tisch | „Gratis. Link im Profil.“ |

## Sechs Folgen zum Start
| Nr. | Aufhänger | App-Clip | Schluss |
|---|---|---|---|
| 1 | Er baut auf. Sie will abnehmen. Ein Topf. | `2-ein-essen-zwei-ziele` | Jeder kriegt seine Portion |
| 2 | Hackfleisch muss heute weg. Und jetzt? | `3-muss-heute-weg` | 30 Minuten, nichts weggeworfen |
| 3 | „Was essen wir heute?“ zum 1000. Mal | `1-vorrat-wird-gericht` | Kühlschrank rein, Gericht raus |
| 4 | Kochen ohne ständig hochzuscrollen | `4-kochmodus` | Ein Schritt, ein Timer |
| 5 | Kühlschrank voll, trotzdem nichts zu essen | `1-vorrat-wird-gericht` | 286 Gerichte aus dem, was da ist |
| 6 | Warum kocht ihr eigentlich zweimal? | `2-ein-essen-zwei-ziele` | Ein Essen, zwei Ziele |

**Rhythmus:** 3 pro Woche, 4 Wochen lang. Dieselbe Datei für TikTok, Reels und Shorts. Danach die zwei Aufhänger mit der längsten Wiedergabezeit in fünf Varianten drehen, den Rest lassen.

## Wan 2.2 einstellen
| | Modell 5B (kleine Grafikkarte) | Modell 14B (bessere Qualität) |
|---|---|---|
| Größe hochkant | 704 × 1280 | 720 × 1280, zum Testen 480 × 832 |
| Bilder | 121 bei 24 pro Sekunde | 81 bei 16 pro Sekunde |
| Länge | rund 5 s | rund 5 s |

- Am besten ComfyUI mit der fertigen Wan-2.2-Vorlage. Erst ein Standbild machen, dann „Bild zu Video“. So sieht jede Folge gleich aus.
- Pro Clip eine Bewegung und eine Kamerafahrt, mehr zerfällt.
- Hände und Gesichter möglichst weglassen. Keine Schrift erzeugen lassen, Text kommt im Schnittprogramm dazu.
- Clips auf 1080 × 1920 hochrechnen und in CapCut schneiden.

**Diesen Look an jeden Prompt hängen:**
> warm evening kitchen light, linen tea towel with thin dark green stripes on a wooden table, white plate, muted green background, shallow depth of field, realistic, 35mm, vertical 9:16

**Prompts zum Kopieren**
1. Kühlschrank: `Point of view from inside a fridge, the door opens, cold light meets a warm kitchen, vegetables and a pack of minced meat on the shelf, slow push out`
2. Zwei Teller: `Two white plates side by side on a wooden table, one large and one smaller portion of spaghetti bolognese, steam rising, slow overhead camera descent`
3. Pfanne: `Close-up of minced meat and red peppers sizzling in a black pan, steam and tiny oil bubbles, slow camera push in`
4. Schneiden: `Close-up of chopped carrots and onions sliding from a wooden board into a hot pot, steam bursts up, static camera`
5. Tisch: `Two steaming plates of pasta on a table set for two, candle flicker, slow sideways dolly from left to right`
6. Zu viel Auswahl: `An overfull fridge shelf with jars and vegetables, one tomato slowly rolls forward and stops at the edge, static camera`

**Negativ-Prompt:** `text, letters, watermark, logo, extra fingers, deformed hands, morphing food, plastic look, oversaturated`

## Regeln, damit es keinen Ärger gibt
- **KI kennzeichnen:** Bei TikTok unter „Weitere Optionen“ den Schalter „KI-generierter Inhalt“ an, bei Instagram das KI-Label in der App. Zusätzlich klein im Bild „Bilder teils KI-erzeugt“. Realistische KI-Bilder müssen bei TikTok gekennzeichnet sein, in der EU gelten seit August 2026 eigene Transparenzpflichten.
- **Werbung offenlegen:** Es ist deine eigene App. Im Profil „App von mir“ und den Schalter für eigene Marke setzen.
- **Nichts versprechen:** kein „10 kg weg“, kein Vorher-Nachher, keine erfundenen Nutzer oder Bewertungen.
- **KI-Essen nie als Ergebnis eines Rezepts ausgeben.**
- **Musik:** nur aus der Bibliothek für gewerbliche Nutzung.
- **Impressum:** Link im Profil auf die Impressumsseite.

## Woran du siehst, ob es klappt
Pro Video notieren: Anteil, der nach 3 Sekunden noch schaut, und Klicks aufs Profil. Pro Woche: neue Küchen aus `ZAHLEN.md`. Viele Aufrufe ohne neue Küchen heißt: Schluss und Link ändern, nicht mehr posten.
