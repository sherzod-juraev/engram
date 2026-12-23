# The image of the frontend. The first stage builds the files with Node.js, and the second stage
# serves them with nginx, so Node.js and the packages stay out of the image that runs.

FROM node:24-slim AS builder
WORKDIR /app
# The packages are installed before the code is copied, so a change of the code does not install
# them again.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The pages call the API under /api of their own address, and nginx forwards these requests. Vite
# writes the value into the files during the build.
RUN VITE_API_URL=/api npm run build

# This image of nginx does not run as root.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
