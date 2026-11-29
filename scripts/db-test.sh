#!/usr/bin/env bash
# Lance les tests de base de données sur un PostgreSQL local jetable.
# Usage : npm run test:db
# - En CI, DATABASE_URL pointe vers un service PostgreSQL fourni.
# - En local, un cluster temporaire est créé si initdb est disponible.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLEANUP=""

if [[ -z "${DATABASE_URL:-}" ]]; then
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
  [[ -n "$PGBIN" ]] && export PATH="$PGBIN:$PATH"
  command -v initdb >/dev/null || { echo "initdb introuvable : définir DATABASE_URL"; exit 1; }
  TMP="$(mktemp -d)"
  PORT="${PGPORT_TEST:-54329}"
  RUNAS=()
  if [[ "$(id -u)" == "0" ]]; then
    id postgres >/dev/null 2>&1 || useradd -m postgres
    chown -R postgres "$TMP"
    RUNAS=(sudo -u postgres)
    command -v sudo >/dev/null || RUNAS=(runuser -u postgres --)
  fi
  "${RUNAS[@]}" "$(command -v initdb)" -D "$TMP/data" -U postgres -A trust >/dev/null
  "${RUNAS[@]}" "$(command -v pg_ctl)" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
  CLEANUP="$TMP"
  PGCTL="$(command -v pg_ctl)"
  trap '"${RUNAS[@]}" "$PGCTL" -D "$CLEANUP/data" -m immediate stop >/dev/null 2>&1; rm -rf "$CLEANUP"' EXIT
  export DATABASE_URL="postgresql://postgres@localhost:$PORT/postgres?host=$TMP"
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/tests/setup/supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

node --test "$ROOT"/supabase/tests/*.test.mjs
