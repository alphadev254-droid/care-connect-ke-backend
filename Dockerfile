FROM node:22-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

COPY package.json package-lock.json ./

RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node . .

RUN mkdir -p /app/uploads /app/logs \
    && chown -R node:node /app

USER node

EXPOSE 5000

CMD ["node", "src/server.js"]
