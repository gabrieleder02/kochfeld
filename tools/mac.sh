#!/bin/bash
# Macht Kochfeld auf dem Mac startklar und öffnet Xcode. Beliebig oft wiederholbar, holt jedes Mal den neuesten Stand.
set -euo pipefail
halt() { printf '\n❌ %s\n' "$1"; exit 1; }
main() {
  [ "$(uname)" = Darwin ] || halt 'Das hier läuft nur auf einem Mac.'
  [ -d /Applications/Xcode.app ] || halt 'Xcode fehlt. Lade es im Mac App Store und starte den Befehl danach noch einmal.'
  local v; v=$(/usr/bin/defaults read /Applications/Xcode.app/Contents/Info CFBundleShortVersionString)
  [ "${v%%.*}" -ge 26 ] || halt "Dein Xcode ($v) ist zu alt. Apple verlangt mindestens Version 26. Bitte macOS und Xcode aktualisieren."
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
  if ! /usr/bin/xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
    echo 'Xcode einrichten: Bitte dein Mac-Passwort eingeben (es bleibt beim Tippen unsichtbar).'
    sudo DEVELOPER_DIR="$DEVELOPER_DIR" xcodebuild -license accept && sudo DEVELOPER_DIR="$DEVELOPER_DIR" xcodebuild -runFirstLaunch
  fi

  local z="$HOME/Kochfeld" n="$HOME/.kochfeld-node"
  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
    if [ ! -x "$n/bin/node" ]; then
      echo '→ Lade Node (Werkzeug zum Bauen)'
      local a=x64 f; [ "$(uname -m)" = arm64 ] && a=arm64
      f=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | grep "darwin-$a.tar.gz")
      mkdir -p "$n"; cd "$n"
      curl -fSLO "https://nodejs.org/dist/latest-v22.x/${f##* }"
      echo "$f" | shasum -a 256 -c - || halt 'Node wurde beschädigt geladen. Bitte noch einmal starten.'
      tar xzf "${f##* }" --strip-components 1; rm "${f##* }"
    fi
    export PATH="$n/bin:$PATH"
  fi

  echo '→ Hole den neuesten Stand'
  if [ -d "$z/.git" ]; then git -C "$z" pull -q --ff-only --autostash; else git clone -q https://github.com/gabrieleder02/kochfeld.git "$z"; fi
  cd "$z"
  npm ci --no-fund --no-audit --loglevel=error
  npx cap sync ios
  rm -rf ios/App/App/public/{rezepte,teilen} # nur für die Webseite nötig
  # Apple nimmt jede Baunummer nur einmal
  sed -i '' -E "s/CURRENT_PROJECT_VERSION = [0-9.]+;/CURRENT_PROJECT_VERSION = $(date +%Y%m%d%H%M);/" ios/App/App.xcodeproj/project.pbxproj
  open ios/App/App.xcodeproj
  printf '\n✅ Fertig. Xcode öffnet sich gleich mit Kochfeld. Beim ersten Mal lädt es ein paar Minuten Pakete.\n'
}
main
