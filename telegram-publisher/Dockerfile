FROM node:24-slim
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
RUN mkdir /data && chown node:node /data
USER node
ENV PUBLISHER_DB=/data/publisher.sqlite PUBLISHER_CATALOG_SCAN=1
VOLUME ["/data"]
CMD ["node", "src/service.mjs"]
