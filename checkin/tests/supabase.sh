#!/usr/bin/env bash
# Starts an empty Postgres and PostgREST on this computer, runs supabase.test.js, and clears up. Needs Postgres 16 installed (psql, initdb).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; T="$(mktemp -d)"; chmod 755 "$T"; BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; PORT=55432
export WDT_PG="postgres://postgres@127.0.0.1:$PORT/postgres" DENO_DIR="$T/deno"
as() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$1"; else bash -c "$1"; fi; }
if [ -z "${POSTGREST:-}" ]; then
  curl -sSfL -o "$T/p.tar.xz" https://github.com/PostgREST/postgrest/releases/download/v14.1/postgrest-v14.1-linux-static-x86-64.tar.xz
  echo "bdab6ab3389ca0d6c1f3b8363491674dbca71875c3f30261d92d8fecdde35277  $T/p.tar.xz" | sha256sum -c --quiet && tar -xJf "$T/p.tar.xz" -C "$T"; export POSTGREST="$T/postgrest"
fi
if [ -z "${DENO:-}" ]; then (cd "$T" && npm init -y >/dev/null && npm i --silent deno@2.9.10); export DENO="$T/node_modules/.bin/deno"; fi
mkdir "$T/pg"; [ "$(id -u)" = 0 ] && chown postgres "$T/pg"
trap 'as "$BIN/pg_ctl -D $T/pg -m immediate stop >/dev/null" || true; rm -rf "$T"' EXIT
as "$BIN/initdb -D $T/pg -A trust -U postgres >/dev/null && $BIN/pg_ctl -D $T/pg -o '-p $PORT -k $T/pg -c listen_addresses=127.0.0.1 -c max_connections=60' -l $T/pg/log -w start >/dev/null"
psql "$WDT_PG" -q <<'SQL'
-- the same roles as in a Supabase project
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator; alter role authenticator set statement_timeout = '8s';
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role; grant usage on schema public to anon, authenticated, service_role;
SQL
node "$HERE/supabase.test.js"
