# Production image: build the Vite bundle, then serve it with nginx.
# VITE_* values are compiled into the bundle, so build one image per environment:
#   docker build --build-arg VITE_API_URL=https://api.example.com --build-arg VITE_KEYCLOAK_URL=https://auth.example.com .

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_KEYCLOAK_URL=http://localhost:8081
ARG VITE_KEYCLOAK_REALM=agri-platform
ARG VITE_KEYCLOAK_CLIENT_ID=farmora-web
ARG VITE_API_URL=http://localhost:8082
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
