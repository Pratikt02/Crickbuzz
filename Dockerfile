FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm install --omit=dev && npm run build
CMD ["node","src/server.js"]
