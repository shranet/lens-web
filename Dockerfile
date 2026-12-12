# Panel image: yiğilgan SPA ni Caddy beradi, /api va /mcp ni backend ga ({$API_UPSTREAM}, standart backend:8080).
FROM node:24.22.1-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Paketlar — umumiy BuildKit keşidan (id=npm); keş image ga tuşmaydi. Install skriptlari öçiq, build ga faqat esbuild binari kerak.
RUN --mount=type=cache,id=npm,target=/root/.npm npm ci --ignore-scripts --prefer-offline --no-audit --no-fund && npm rebuild esbuild
COPY . .
RUN npm run build

FROM caddy:2.10.2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
# Repo fayllari 660 bilan keladi va bu builder da COPY --chmod işlamaydi — imtiyozsiz user öqiy olsin (dist kiçkina).
RUN chmod 644 /etc/caddy/Caddyfile && chmod -R a+rX /srv
ENV API_UPSTREAM=backend:8080 \
    XDG_DATA_HOME=/tmp/caddy-data \
    XDG_CONFIG_HOME=/tmp/caddy-config
# Imtiyozsiz user; :8080 ga capability kerak emas.
USER 65534:65534
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
