#!/bin/sh
set -eu
for file in /docker-entrypoint-initdb.d/migrations/*.sql; do
  echo "Applying migration $file"
  mysql --protocol=socket -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < "$file"
done
for file in /docker-entrypoint-initdb.d/seeds/*.sql; do
  echo "Applying seed $file"
  mysql --protocol=socket -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < "$file"
done
