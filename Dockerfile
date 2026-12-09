# BetterSaid in one container: build the app, then serve dist/ and the API with server/prod.ts.
# The Anthropic key comes from the environment (ANTHROPIC_API_KEY), never from the image.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
COPY server ./server
COPY shared ./shared
COPY meetbot-api.ts ./
COPY google-meets-bot/src ./google-meets-bot/src
USER node
EXPOSE 3000
CMD ["node", "server/prod.ts"]
