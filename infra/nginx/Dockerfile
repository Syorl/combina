FROM nginx:1.27-alpine

# openssl: gera o certificado autoassinado provisório (enquanto o Let's Encrypt ainda não emitiu o real).
RUN apk add --no-cache openssl

# O entrypoint oficial processa /etc/nginx/templates/*.template com envsubst (variável DOMINIO) e executa os
# scripts de /docker-entrypoint.d/ antes de subir o nginx (só quando o comando é `nginx`).
COPY templates/ /etc/nginx/templates/
COPY escolher-cert.sh /usr/local/bin/escolher-cert.sh
COPY 30-certificados.sh /docker-entrypoint.d/30-certificados.sh
RUN chmod +x /usr/local/bin/escolher-cert.sh /docker-entrypoint.d/30-certificados.sh && mkdir -p /etc/nginx/ssl /var/www/certbot

CMD ["nginx", "-g", "daemon off;"]
