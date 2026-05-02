FROM node:20-alpine

WORKDIR /app

# RUN apt update && apt install bash -y

COPY . .
RUN npm install

EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]