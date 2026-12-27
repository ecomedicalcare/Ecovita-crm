# pacs-d3b · el servicio «puente»: Node 22 con ffmpeg para pasar los clips del ecógrafo a MP4.
FROM node:22-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /puente
COPY puente.mjs logica.mjs nube.mjs ./
CMD ["node", "puente.mjs"]
