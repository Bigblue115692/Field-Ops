# Production web server: builds the React SPA and serves it with Nginx, which
# also terminates TLS and proxies /api/ and /admin/ to Gunicorn.
# Build context is the repository root (see docker-compose.prod.yml);
# Dockerfile.dockerignore limits it to frontend/ and nginx/.

FROM node:22-alpine AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM nginx:stable-alpine
# openssl creates the temporary self-signed certificate used until the
# Let's Encrypt certificate exists.
RUN apk add --no-cache openssl \
    && rm -f /etc/nginx/conf.d/default.conf \
    && mkdir -p /etc/nginx/tls /var/www/certbot
# Rendered to /etc/nginx/conf.d/default.conf at start (PUBLIC_HOSTNAME).
COPY nginx/default.conf /etc/nginx/templates/default.conf.template
COPY nginx/tls-link.sh /usr/local/bin/tls-link.sh
COPY nginx/40-field-ops-tls.sh /docker-entrypoint.d/40-field-ops-tls.sh
RUN chmod +x /usr/local/bin/tls-link.sh /docker-entrypoint.d/40-field-ops-tls.sh
COPY --from=frontend /build/dist /usr/share/nginx/html
