FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@9.15.9
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# The server bundle needs only Node built-ins.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 LAHILO_DB=/data/lahilo.db
RUN mkdir /data && chown node:node /data
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
USER node
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1
CMD ["node", "dist-server/index.js"]
