#!/bin/bash
# Prüft das ganze Datenbankschema in einem frischen lokalen Postgres (kein Zugriff auf echte Daten). Braucht Postgres 16+.
set -euo pipefail
cd "$(dirname "$0")/.."
B=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1); T=$(mktemp -d); P=${PGPORT_TEST:-55433}
[ "$(id -u)" = 0 ] && { chown postgres "$T"; AS="runuser -u postgres --"; } || AS=""
trap '$AS "$B/pg_ctl" -D "$T/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$T"' EXIT
$AS "$B/initdb" -D "$T/d" -U postgres -A trust >/dev/null
$AS "$B/pg_ctl" -D "$T/d" -o "-p $P -k $T -c listen_addresses='' -c max_connections=120" -w -l "$T/log" start >/dev/null
export PGHOST=$T PGPORT=$P PGUSER=postgres PGOPTIONS='--client-min-messages=warning'
psql -qX -v ON_ERROR_STOP=1 -f tests/db-vorlage.sql
sed -E '/create extension if not exists pg_cron/d' supabase/schema.sql | psql -qX -v ON_ERROR_STOP=1 -1 -f - >/dev/null
node tests/db.mjs
