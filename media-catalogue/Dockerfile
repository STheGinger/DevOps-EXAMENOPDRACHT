FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY backend/database.docker.ts ./database.ts
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["./node_modules/.bin/tsx", "server.ts"]
