#!/usr/bin/env bash
# ==============================================================================
# INSTALADOR MAESTRO PARA ORACLE CLOUD ALWAYS FREE ($0/MES PERMANENTE)
# Compatible con Ubuntu 22.04 / 24.04 (ARM64 Ampere A1 4 OCPU + 24 GB RAM + 200 GB)
# 0% Dependencia de Google Cloud, 0% Firebase, 0% Cloudflare R2 (almacenamiento local)
# ==============================================================================
set -euo pipefail

echo "================================================================"
echo "🚀 Preparando servidor independiente BrokerFlow + BigBroker 2"
echo "   Destino: Oracle Cloud Always Free (Ubuntu ARM64/AMD64) — \$0/mes"
echo "================================================================"

# 1. Actualizar sistema e instalar dependencias base
sudo apt-get update -y
sudo apt-get install -y curl git nginx certbot python3-certbot-nginx build-essential

# 2. Instalar Node.js 20 LTS y PM2
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo npm install -g pm2

# 3. Abrir puertos 80 y 443 en el firewall interno de Oracle Cloud Ubuntu (iptables)
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
sudo apt-get install -y iptables-persistent || true
sudo netfilter-persistent save || true

# 4. Crear estructura aislada de las 4 instancias + BigBroker 2 (STORAGE_MODE=local)
BASE_DIR="$HOME/instances"
mkdir -p "$BASE_DIR/bigbroker-saas" "$BASE_DIR/brokerflow-1-rob" "$BASE_DIR/brokerflow-2-gei" "$BASE_DIR/brokerflow-ber-3" "$BASE_DIR/bigbroker-2"

# 5. Generar configuraciones Nginx con soporte WebSocket/SSE (sin buffering)
create_nginx_site() {
  local domain="$1"
  local port="$2"
  sudo tee "/etc/nginx/sites-available/${domain}" >/dev/null <<EOF
server {
    listen 80;
    server_name ${domain} www.${domain};
    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:${port};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }
}
EOF
  sudo ln -sf "/etc/nginx/sites-available/${domain}" "/etc/nginx/sites-enabled/${domain}"
}

create_nginx_site "bigbroker-saas.com" 3000
create_nginx_site "prosperidadinmobiliaria.com" 3001
create_nginx_site "terraviacr.org" 3002
create_nginx_site "bermanbienesraices.com" 3003

sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# 6. Configurar PM2 al arranque automático del servidor
pm2 startup systemd -u "$USER" --hp "$HOME" || true

echo ""
echo "✅ Servidor Oracle Cloud Always Free listo!"
echo "----------------------------------------------------------------"
echo "Siguientes pasos para migrar en 5 minutos:"
echo "1. En Oracle Cloud VCN -> Security List -> Ingress Rules, abre TCP 80 y 443 (0.0.0.0/0)."
echo "2. En tu PC local, actualiza 'defaultVmHost' en deploy-targets.json con la IP pública de Oracle Cloud."
echo "3. Agrega STORAGE_MODE=local en el .env de cada instancia si quieres 0% dependencia de R2."
echo "4. Ejecuta 'npm run deploy:all' desde tu PC para subir las 4 instancias."
echo "5. Restaura tus backups .json desde CRM -> Usuarios & Seguridad -> Restaurar (o copia los .json)."
echo "6. Cambia los registros DNS A en Hostinger a la IP de Oracle Cloud y ejecuta:"
echo "   sudo certbot --nginx -d bermanbienesraices.com -d www.bermanbienesraices.com -d prosperidadinmobiliaria.com -d www.prosperidadinmobiliaria.com -d terraviacr.org -d www.terraviacr.org"
echo "7. Una vez verificado todo en línea, apaga/elimina la VM de Google Cloud -> \$0.00/mes permanente!"
echo "================================================================"
