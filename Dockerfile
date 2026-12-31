FROM nginx@sha256:54f2a904c251d5a34adf545a72d32515a15e08418dae0266e23be2e18c66fefa

COPY hall.mjs desk.css desk.mjs run.mjs archive.html index.html dashboard.html login.html gate.js back.js app.js studio.css studio.js core.mjs style.css sw.js manifest.webmanifest icon.svg /usr/share/nginx/html/
COPY docs/ /usr/share/nginx/html/docs/
COPY topology/ /usr/share/nginx/html/topology/
COPY library/ /usr/share/nginx/html/library/
COPY lab/ /usr/share/nginx/html/lab/
COPY semester/events.json /usr/share/nginx/html/semester/events.json

COPY room/ /usr/share/nginx/html/room/
RUN sed -i '/application\/javascript/s/ js;/ js mjs;/' /etc/nginx/mime.types && grep -q ' mjs;' /etc/nginx/mime.types
EXPOSE 80
