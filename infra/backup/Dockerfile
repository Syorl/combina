FROM postgres:16-alpine

COPY backup.sh restaurar.sh entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/restaurar.sh /usr/local/bin/entrypoint.sh \
    && mkdir -p /backups

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
