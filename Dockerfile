# =============================================================================
# emo-imperio-landing — Dockerfile
# Stack:  Node 20 Express — static landing page + email subscribe API
# Port:   3006 (internal; Traefik routes HTTPS -> container:3006)
# =============================================================================

FROM node:20.18.0-alpine3.20

# Non-root user, created before npm ci so node_modules is owned by appuser.
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app
RUN chown appuser:appgroup /app

COPY --chown=appuser:appgroup package.json package-lock.json ./
USER appuser

RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=appuser:appgroup server/ ./server/
COPY --chown=appuser:appgroup public/ ./public/

EXPOSE 3006

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://localhost:' + (process.env.PORT || 3006) + '/api/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "server/index.js"]
