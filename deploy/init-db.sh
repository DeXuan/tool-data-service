#!/usr/bin/env bash
# 初始化 PostgreSQL 角色/数据库与环境文件（幂等；不输出任何凭据）
set -euo pipefail

DB_NAME="shihui_tools"
DB_USER="tool_data"
ENV_FILE="/etc/tool-data-service.env"

if [ ! -f "$ENV_FILE" ]; then
  DB_PASS="$(openssl rand -hex 24)"
  COOKIE_SECRET="$(openssl rand -hex 32)"

  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE ${DB_USER} LOGIN;"
  fi
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';"

  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
    sudo -u postgres createdb -O "${DB_USER}" "${DB_NAME}"
  fi

  umask 077
  cat > "$ENV_FILE" <<EOF
PORT=9101
NODE_ENV=production
COOKIE_SECRET=${COOKIE_SECRET}
COOKIE_SECURE=1
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=${DB_NAME}
PGUSER=${DB_USER}
PGPASSWORD=${DB_PASS}
PG_POOL_MAX=10
RATE_WINDOW_MS=60000
RATE_MAX=300
BODY_LIMIT=8mb
LOG_LEVEL=info
EOF
  chmod 600 "$ENV_FILE"
  echo "initialized"
else
  echo "env-exists"
fi
