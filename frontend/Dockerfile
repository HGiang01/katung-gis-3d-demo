FROM node:26-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@12.29.0
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --store-dir /pnpm-store
COPY . .
RUN pnpm build

FROM nginx:1.30.9-alpine
COPY --from=build /app/dist /usr/share/nginx/html
