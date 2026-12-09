FROM node:24-alpine AS web-build

WORKDIR /app

COPY Web/package.json Web/package-lock.json ./
RUN npm ci

COPY Web/ ./

ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build


FROM nginx:stable-alpine AS runtime

RUN rm /etc/nginx/conf.d/default.conf

COPY Nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=web-build /app/dist /usr/share/nginx/html

EXPOSE 80 443
