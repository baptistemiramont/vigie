# Vigie

L'état des services de mon VPS, et de quoi les relancer, depuis mon téléphone.

- **Voir** : chaque app et ses conteneurs, les sites publics, le disque, la mémoire et la charge du VPS.
- **Agir** : relancer, démarrer ou arrêter une app, après confirmation.
- **Être prévenu** : une notification quand une app est en panne depuis deux minutes, quand elle revient, et quand
  le disque dépasse 90 %. Si l'agent ou tout le VPS tombe, c'est GitHub qui prévient, par mail.

## Comment ça marche

La PWA est servie par GitHub Pages : elle s'ouvre même quand le VPS est tombé. Elle parle à un agent sur le VPS,
avec une clé collée une fois par appareil. L'agent ne touche à Docker qu'à travers un proxy qui ne laisse passer que
la liste des conteneurs, leur démarrage et leur arrêt ([ADR 0001](documents/adr/0001-un-agent-derriere-un-proxy-de-docker.md)).

## Développer

Node 24, pnpm et Docker.

```sh
pnpm install
pnpm cles --local    # écrit apps/agent/.env et affiche la clé d'accès locale
docker run --rm --publish 127.0.0.1:2375:2375 --volume ./deploy/proxy.nginx:/etc/nginx/proxy.nginx:ro \
  --volume /var/run/docker.sock:/var/run/docker.sock --tmpfs /tmp --entrypoint nginx \
  nginx:1.30-alpine-slim -c /etc/nginx/proxy.nginx -g "daemon off;"
pnpm dev
```

La mise en production est décrite dans [documents/exploitation.md](documents/exploitation.md).
