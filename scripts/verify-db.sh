#!/usr/bin/env bash
#
# Apply the Supabase migrations to a throwaway local Postgres and run the
# invariant suite against them.
#
# The point is to prove the policies and triggers actually refuse what they
# claim to before any of it reaches a real project. Requires PostgreSQL binaries
# on the machine; it does not touch your Supabase project.
#
#   ./scripts/verify-db.sh            # start a temp server, verify, tear down
#   PGURL=postgres://… ./scripts/verify-db.sh   # verify against an existing database
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -n "${PGURL:-}" ]]; then
  URL="$PGURL"
  echo "Verifying against the supplied database."
else
  PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)}"
  [[ -x "$PGBIN/initdb" ]] || { echo "PostgreSQL binaries not found; set PGBIN or PGURL." >&2; exit 1; }

  DATA="$(mktemp -d)/pgdata"
  # Pick a free port so a verification run never collides with a local server.
  PORT="${PGPORT:-$(python3 -c 'import socket;s=socket.socket();s.bind(("",0));print(s.getsockname()[1]);s.close()')}"
  OWNER="${PGOWNER:-postgres}"
  mkdir -p "$DATA"

  # initdb refuses to run as root, so hand the data directory to an unprivileged user.
  if [[ "$(id -u)" -eq 0 ]]; then
    chmod o+x "$(dirname "$DATA")"
    chown "$OWNER" "$DATA"; chmod 700 "$DATA"
    RUN=(su "$OWNER" -s /bin/bash -c)
  else
    RUN=(bash -c)
  fi

  cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl -D $DATA stop -m immediate" >/dev/null 2>&1 || true; }
  trap cleanup EXIT

  echo "Starting a temporary PostgreSQL on port $PORT…"
  "${RUN[@]}" "$PGBIN/initdb -D $DATA -U postgres --auth=trust" >/dev/null
  "${RUN[@]}" "$PGBIN/pg_ctl -D $DATA -l $DATA/server.log -o '-p $PORT -k /tmp' start" >/dev/null
  URL="postgresql://postgres@localhost:$PORT/postgres?host=/tmp"

  echo "Applying the local Supabase stand-in…"
  psql "$URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/tests/local-shim.sql"
fi

echo "Applying migrations…"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "  $(basename "$f")"
  psql "$URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

echo ""
echo "Applying the seed…"
psql "$URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/seed.sql"
psql "$URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/seed-rd-delivery.sql"
psql "$URL" -t -c "select '  ' || count(*) || ' registries, '
  || (select count(*) from approval_record) || ' approval records ('
  || (select count(*) from approval_record where confirmed_by is null) || ' unconfirmed), '
  || (select count(*) from opportunity) || ' opportunities, '
  || (select count(*) from watch_diff where state = 'staged') || ' staged diffs'
  from registry;"

echo ""
echo "Running the invariant suite…"
psql "$URL" -q -f "$ROOT/supabase/tests/invariants.sql" 2>&1 \
  | sed 's/^NOTICE:  //' \
  | grep -E 'PASS|FAIL|ERROR|───|^All database' \
  | sed 's/^psql:[^ ]* //'
