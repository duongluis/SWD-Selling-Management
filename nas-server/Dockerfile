FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install --omit=dev
COPY server.js firebase.js ./
COPY scripts ./scripts
EXPOSE 3099
CMD ["node", "server.js"]
