FROM node:24-slim
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
RUN mkdir /data && chown node:node /data
USER node
ENV PUBLISHER_DB=/data/publisher.sqlite
VOLUME ["/data"]
CMD ["node", "src/service.mjs"]
