FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
# dev dependencies are installed on purpose: nodemon is needed in the container
RUN npm ci
COPY . .
EXPOSE 8080 9229
CMD ["node", "src/server.js", "--host", "0.0.0.0", "--port", "8080", "--photos-dir", "/data/photos"]
