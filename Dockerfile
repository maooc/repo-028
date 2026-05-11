FROM postgres:15-bookworm

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends git curl ca-certificates gnupg \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --include=dev

COPY prisma ./prisma/
RUN npx prisma generate

COPY . .

RUN chmod +x docker-entrypoint.sh \
    && npm run build \
    && git init \
    && git config user.email "docker@example.com" \
    && git config user.name "Docker Baseline" \
    && git add . \
    && git commit -m "Initial project state"

EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
