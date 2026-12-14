FROM node:24.22.3-alpine3.23
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node server.mjs media-service.mjs config.mjs test-access.mjs ./
COPY --chown=node:node public ./public
USER node
EXPOSE 3000
CMD ["node", "--env-file-if-exists=.env", "server.mjs"]
