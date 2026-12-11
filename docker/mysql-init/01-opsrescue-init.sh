#!/bin/sh
set -eu
for file in /docker-entrypoint-initdb.d/migrations/*.sql; do
  echo "Applying migration $file"
  mysql --protocol=socket --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < "$file"
done
for file in /docker-entrypoint-initdb.d/seeds/*.sql; do
  echo "Applying seed $file"
  mysql --protocol=socket --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < "$file"
done
