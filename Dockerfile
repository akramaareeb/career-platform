# Career Platform — single free Render web service (API + built client).
# Stage 1: build the React client.
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: production server only.
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev && npm cache clean --force
COPY server/src ./server/src
COPY --from=client-build /app/client/dist ./client/dist
USER node
# Render injects PORT; server reads process.env.PORT (default 5000).
EXPOSE 5000
CMD ["node", "server/src/server.js"]
