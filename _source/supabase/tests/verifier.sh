#!/bin/sh
# Vérifie schema.sql + sessions.sql sur un PostgreSQL local jetable (imitation minimale de Supabase).
# Usage : sh _source/supabase/tests/verifier.sh   (nécessite PostgreSQL 15+ installé)
set -e
ICI=$(cd "$(dirname "$0")" && pwd)
BIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
TMP=$(mktemp -d)
trap 'su postgres -c "$BIN/pg_ctl -D $TMP/data stop -m fast" >/dev/null 2>&1; rm -rf "$TMP"' EXIT
chown postgres "$TMP" 2>/dev/null || true
su postgres -c "$BIN/initdb -D $TMP/data -A trust -U postgres >/dev/null && $BIN/pg_ctl -D $TMP/data -o '-k $TMP -p 5545 -c listen_addresses=' -l $TMP/log start >/dev/null"
P="psql -h $TMP -p 5545 -U postgres -q -X -d postgres"
$P -f "$ICI/mock.sql"
$P -v ON_ERROR_STOP=1 -f "$ICI/../schema.sql" 2>&1 | grep -v NOTICE || true
$P -v ON_ERROR_STOP=1 -f "$ICI/../admin.sql" 2>&1 | grep -v NOTICE || true
$P -v ON_ERROR_STOP=1 -f "$ICI/../retractation.sql" 2>&1 | grep -v NOTICE || true
$P -v ON_ERROR_STOP=1 -f "$ICI/../espace-membre.sql" 2>&1 | grep -v NOTICE || true
$P -v ON_ERROR_STOP=1 -f "$ICI/../pieces.sql" 2>&1 | grep -v NOTICE || true
$P -v ON_ERROR_STOP=1 -f "$ICI/../paiements.sql" 2>&1 | grep -v NOTICE || true
# Pas de « grant … on all tables » ici : comme dans Supabase, chaque fichier doit donner lui-même ses droits (oubli repéré le 12/12/2026 sur pieces).
$P -v ON_ERROR_STOP=1 -f "$ICI/../sessions.sql"
$P -f "$ICI/test.sql"
