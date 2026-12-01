#!/usr/bin/env bash
# Instala AprendeAProgramar en una máquina Ubuntu de Oracle Cloud (Always Free) con HTTPS.
#
#   bash instalar.sh                 → usa un dominio gratuito <ip>.sslip.io
#   bash instalar.sh midominio.es    → usa tu dominio (su registro A debe apuntar a esta máquina)
#
# Se puede volver a ejecutar sin problema: actualiza el código y reinicia.
set -euo pipefail

REPO="https://github.com/marcosramooss/AprendeAProgramar.git"
DIR="/opt/aprendeaprogramar"

if [ "$(id -u)" -ne 0 ]; then
  exec sudo -E bash "$0" "$@"
fi

echo "==> Instalando Docker y Git"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates curl git docker.io docker-compose-v2 iptables-persistent
systemctl enable --now docker

echo "==> Abriendo los puertos 80 y 443 en el cortafuegos de la máquina"
# Las imágenes de Ubuntu de Oracle traen reglas iptables que lo bloquean todo salvo SSH.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
    || iptables -I INPUT 5 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
done
netfilter-persistent save

echo "==> Descargando la aplicación en $DIR"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q origin main && git -C "$DIR" reset -q --hard origin/main
else
  git clone -q --depth 1 "$REPO" "$DIR"
fi

DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then
  IP="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
  DOMAIN="${IP//./-}.sslip.io"
fi
echo "DOMAIN=$DOMAIN" > "$DIR/deploy/oracle/.env"

# Límites según la memoria de la máquina (1 GB en las VM.Standard.E2.1.Micro).
MEM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [ "$MEM_MB" -lt 3000 ]; then
  {
    echo "APP_EXEC_CONCURRENCY=1"
    echo "APP_EXEC_MEMORY_MB=96"
    echo "APP_MEM_LIMIT=$((MEM_MB * 8 / 10))m"
  } >> "$DIR/deploy/oracle/.env"
  # Sin memoria de intercambio la compilación de la imagen puede fallar en 1 GB.
  if ! swapon --show | grep -q .; then
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
fi

echo "==> Construyendo y arrancando (la primera vez tarda unos minutos)"
cd "$DIR/deploy/oracle"
docker compose up -d --build
docker image prune -f > /dev/null

echo "==> Actualización automática cada noche"
cat > /etc/cron.d/aprendeaprogramar <<CRON
0 4 * * * root $DIR/deploy/oracle/actualizar.sh >> /var/log/aprendeaprogramar-actualizar.log 2>&1
CRON
chmod +x "$DIR/deploy/oracle/actualizar.sh"

echo
echo "Listo. En uno o dos minutos estará en:  https://$DOMAIN"
echo "Si no carga, revisa que la lista de seguridad de la VCN permite los puertos 80 y 443 (ver README)."
