#!/usr/bin/env bash
# Installe le site nginx de l'agent et obtient son certificat au premier passage. Joué en root sur le VPS par le
# déploiement ; les suivants ne rechargent nginx que si site.nginx a changé, et certbot renouvelle le certificat.
set -euo pipefail

DOMAINE=vigie-api.baptistemiramont.fr
SITE="/etc/nginx/sites-available/$DOMAINE"
ACTIF="/etc/nginx/sites-enabled/$DOMAINE"
ICI="$(cd "$(dirname "$0")" && pwd)"

# Pose le site donné et recharge nginx. Un site que nginx refuse est retiré avant d'échouer : laissé en place, il
# casserait le prochain rechargement de tous les autres sites de l'hôte.
poser_site() {
    local precedent=""
    if [ -e "$SITE" ]; then
        precedent="$(mktemp)"
        cp "$SITE" "$precedent"
    fi
    install -m 644 "$1" "$SITE"
    ln -sfn "$SITE" "$ACTIF"
    if ! nginx -t; then
        if [ -n "$precedent" ]; then
            install -m 644 "$precedent" "$SITE"
        else
            rm -f "$ACTIF" "$SITE"
        fi
        echo "nginx a refusé le site de $DOMAINE, le précédent est revenu" >&2
        exit 1
    fi
    systemctl reload nginx
}

if [ ! -e "/etc/letsencrypt/live/$DOMAINE/fullchain.pem" ]; then
    # Le site complet ne se charge pas sans son certificat : un site en HTTP seul répond d'abord au défi ACME.
    amorce="$(mktemp)"
    cat > "$amorce" << FIN
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAINE;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
        try_files \$uri =404;
    }
}
FIN
    poser_site "$amorce"
    # Le compte Let's Encrypt des autres sites de l'hôte sert aussi ici.
    certbot certonly --webroot -w /var/www/html -d "$DOMAINE" --non-interactive --agree-tos \
        --deploy-hook "systemctl reload nginx"
fi

if ! cmp -s "$ICI/site.nginx" "$SITE"; then
    poser_site "$ICI/site.nginx"
fi
