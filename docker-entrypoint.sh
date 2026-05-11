#!/bin/sh
set -e

export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:5432/lead_management?schema=public}"
export JWT_SECRET="${JWT_SECRET:-your-super-secret-jwt-key-change-in-production}"
export JWT_EXPIRES_IN="${JWT_EXPIRES_IN:-24h}"
export PORT="${PORT:-3000}"
export NODE_ENV="${NODE_ENV:-production}"

DB_HOST="$(echo "$DATABASE_URL" | sed -n 's/.*@\([^:/?]*\).*/\1/p')"
DB_PORT="$(echo "$DATABASE_URL" | sed -n 's/.*@[^:]*:\([0-9]*\).*/\1/p')"
DB_NAME="$(echo "$DATABASE_URL" | sed -n 's#.*/\([^?]*\).*#\1#p')"
DB_USER="$(echo "$DATABASE_URL" | sed -n 's#.*//\([^:]*\):.*#\1#p')"
DB_PASSWORD="$(echo "$DATABASE_URL" | sed -n 's#.*//[^:]*:\([^@]*\)@.*#\1#p')"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-lead_management}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-postgres}"

echo "Starting lead management service"
echo "Database: ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}"

if [ "$DB_HOST" = "127.0.0.1" ] || [ "$DB_HOST" = "localhost" ]; then
  PGDATA="${PGDATA:-/var/lib/postgresql/data}"
  
  if [ ! -d "$PGDATA/base" ]; then
    echo "Initializing PostgreSQL data directory..."
    mkdir -p "$PGDATA"
    chown -R postgres:postgres "$PGDATA"
    chmod 700 "$PGDATA"
    runuser -u postgres -- initdb -D "$PGDATA"
    echo "host all all 0.0.0.0/0 md5" >> "$PGDATA/pg_hba.conf"
    echo "listen_addresses='*'" >> "$PGDATA/postgresql.conf"
  fi
  
  echo "Starting PostgreSQL..."
  runuser -u postgres -- pg_ctl -D "$PGDATA" -o "-c listen_addresses='*'" -w start
  
  until pg_isready -h 127.0.0.1 -p 5432 -U postgres >/dev/null 2>&1; do
    sleep 1
  done
  
  echo "Setting PostgreSQL password..."
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 -c "ALTER USER postgres WITH PASSWORD '${DB_PASSWORD}';"
  
  if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1; then
    echo "Creating database ${DB_NAME}..."
    runuser -u postgres -- createdb "${DB_NAME}"
  fi
fi

until pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" >/dev/null 2>&1; do
  sleep 1
done

echo "Running Prisma migrations..."
npx prisma migrate deploy

USER_COUNT="$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM public.users;" 2>/dev/null | tr -d '[:space:]' || echo 0)"
if [ "${USER_COUNT:-0}" -lt 1 ]; then
  echo "Running database seed..."
  npx prisma db seed
else
  echo "Seed data already present; skipping seed"
fi

echo "Starting application..."
exec node dist/src/main.js