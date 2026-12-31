FROM nginx@sha256:d7651a0bea498cc758e97b83fd83bfd43971169f4a5ef8009ccda1cec48813e7

COPY hall.mjs desk.css desk.mjs run.mjs archive.html index.html dashboard.html login.html gate.js back.js app.js studio.css studio.js core.mjs style.css sw.js manifest.webmanifest icon.svg /usr/share/nginx/html/
COPY docs/ /usr/share/nginx/html/docs/
COPY topology/ /usr/share/nginx/html/topology/
COPY library/ /usr/share/nginx/html/library/
COPY lab/ /usr/share/nginx/html/lab/
COPY semester/events.json /usr/share/nginx/html/semester/events.json

COPY room/ /usr/share/nginx/html/room/
RUN sed -i '/application\/javascript/s/ js;/ js mjs;/' /etc/nginx/mime.types && grep -q ' mjs;' /etc/nginx/mime.types
EXPOSE 80
