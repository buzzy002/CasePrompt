# The front end image (OPS-032): the built files and a static server. Build it from frontend/:
#   docker build -t caseprompt-front frontend

# The Node version of .nvmrc.
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runs as a non-root user and listens on 8080.
FROM nginxinc/nginx-unprivileged:1.29-alpine
LABEL org.opencontainers.image.source=https://github.com/buzzy002/CasePrompt
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
