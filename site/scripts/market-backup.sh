#!/bin/sh
# Use PGSERVICE, .pgpass and an encrypted private directory outside the repository.
set -eu
umask 077
: "${PGSERVICE:?Select the isolated DB service first}"
: "${BACKUP_DIR:?Select a protected backup directory}"
file=$(mktemp "$BACKUP_DIR/aga-pre-market-XXXXXXXX")
pg_dump --format=custom --no-owner --file="$file"
pg_restore --list "$file" >/dev/null
printf '%s\n' "$file"
