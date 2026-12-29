# Design: Tellerpaar
Gilt vor allen Design-Skills.

**Charakter:** handfest, ruhig, aufgeräumt – wie ein gewebtes Geschirrtuch aus Leinen.

**Erkennungsmerkmal (genau eins):** der Webstreifen. Jede Person hat ihre Fadenfarbe, die Breite zeigt ihren Anteil am Essen. In der App steht er nur da, wo es um Portionen geht. Einzige Ausnahme: Markenzeichen (App-Symbol, Store- und Teilen-Bilder).

## Nicht wie
| Projekt | Dessen Look | Tellerpaar stattdessen |
|---|---|---|
| Stichfest | Rot, Blau und Gold auf Creme, Spielkarten | kein Rot, kein Creme, kein Gold |
| Punkteholer | Rot auf Weiß und Grau, Schrift Schibsted | Grün auf Leinen |
| DayForm | dunkel, Neonfarben, Schrift Archivo | matte Stofffarben, kein Leuchten |

## Schriften
- Titel und Zahlen: Sofia Sans Condensed, 750 bis 800, eng gesetzt, nie in Großbuchstaben
- Text: Sofia Sans, 400 bis 650
- Liegen in `public/fonts` (Lizenz SIL OFL), keine Bibliothek

## Farben
| | Hell | Dunkel |
|---|---|---|
| Grund (Leinen) | `#EEF2EC` | `#10211C` |
| Fläche | `#FAFCF9` | `#182E27` |
| Text und Hauptknopf (Tannengrün) | `#16352C` | Text `#E6EEE7`, Knopf `#F2A154` |
| Nebentext | `#4F665C` | `#A9BDB2` |
| Linie | `#C6D1C7` | `#345047` |

Fäden, in fester Reihenfolge der Profile: Aprikose `#F2A154`, Taubenblau `#7FAFC4`, Salbei `#A3BE8C`, Flieder `#B9A6CF`. Text darauf immer `#16352C`.
Farbe trägt nie allein eine Bedeutung: Name oder Prozent steht dabei.

## Form
- Ecken 3 px, nur Teller und Personenmarken sind rund
- Linien statt Schatten und Karten. Listen sind Zeilen, keine Kacheln
- Vorrat ist eine Regalliste: links die Gruppe, rechts die Wörter. Kästchen nur für Auswahl und „Muss weg“
- Kochmodus: Schritt mindestens 33 px, aus einem Meter lesbar
- Schriftgrößen in rem, damit sie mit der Einstellung im Gerät wachsen (geprüft bis 160 %)
- Abstände: 4, 8, 12, 16, 24, 40
- Leinenstruktur nur hinter dem Hauptgericht

## Bilder
Die gezeichneten Teller bleiben: aus den echten Zutaten, von oben gesehen. Im Hauptgericht groß und rechts angeschnitten. Keine Fotos, kein 3D, keine Emojis als Symbole.

## Bewegung (höchstens 3, 150–300 ms, aus bei „Bewegung reduzieren“)
1. Webstreifen zieht auf die neue Breite, wenn jemand mitisst oder nicht
2. Markierung gleitet zum gewählten Reiter (Mahlzeit, Rezepte, Vorrat)
3. „Fertig gekocht“: Der Streifen webt sich einmal durch, mit kurzem Vibrieren, wo der Browser es kann. iPhone: braucht `@capacitor/haptics`, noch nicht eingebaut

Dazu nur das übliche Hochschieben der Fenster und der Ladekreis.

## Ton
Du und ihr, kurze Sätze, sagt was Sache ist. Beispiel: „Hackfleisch kommt weg, alles andere ist da.“

## Bilder neu erzeugen
`node tools/symbole.cjs` (App-Symbol, Startbild), `node tools/teilen-bilder.cjs`, `node tools/store-bilder.cjs`
