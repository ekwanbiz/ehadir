#!/usr/bin/env bash
# Jalankan ujian pgTAP pada Postgres tempatan: DB segar → stub auth → migrasi → setiap ujian.
set -euo pipefail; shopt -s nullglob
cd "$(dirname "$0")/.."
export PGPASSWORD=${PGPASSWORD:-x}
PSQL="psql -h localhost -U claude -v ON_ERROR_STOP=1 -q -X"
DB=ehadir_test
$PSQL -d postgres -c "drop database if exists $DB" -c "create database $DB"
$PSQL -d $DB -c "create extension pgtap; create schema extensions; create extension pgcrypto with schema extensions;"
$PSQL -d $DB -f supabase/tests/_stub_auth.sql
for f in supabase/migrations/*.sql; do $PSQL -d $DB -f "$f"; done
$PSQL -d $DB -f supabase/tests/_helpers.sql
fail=0
for t in ${@:-supabase/tests/*.test.sql}; do
  out=$($PSQL -d $DB -t -A -f "$t" 2>&1) || { echo "ERROR in $t"; echo "$out" | tail -5; fail=1; continue; }
  nok=$(echo "$out" | grep -c '^not ok' || true); tot=$(echo "$out" | grep -cE '^(ok|not ok)' || true)
  echo "$t: $((tot-nok))/$tot"
  [ "$nok" = 0 ] || { echo "$out" | grep -A3 '^not ok'; fail=1; }
  echo "$out" | grep -q 'Looks like' && { echo "$out" | grep 'Looks like'; fail=1; } || true
done
exit $fail
