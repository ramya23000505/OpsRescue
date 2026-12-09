FROM mysql:8.0

COPY --chmod=755 docker/mysql-init/01-opsrescue-init.sh /docker-entrypoint-initdb.d/01-opsrescue-init.sh
COPY database/migrations /docker-entrypoint-initdb.d/migrations
COPY database/seeds /docker-entrypoint-initdb.d/seeds
