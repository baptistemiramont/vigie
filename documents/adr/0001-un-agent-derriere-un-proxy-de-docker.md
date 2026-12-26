---
status: accepted
---

# Un agent sur le VPS, qui ne parle à Docker qu'à travers un proxy

La PWA est servie par GitHub Pages, pour s'ouvrir même quand le VPS est tombé, et parle à un agent exposé sur le
VPS. Qui tient la socket de Docker est root sur la machine : l'agent ne la reçoit pas. Un nginx, sur un réseau que
seul l'agent partage, ne laisse passer que la liste des conteneurs, leur démarrage et leur arrêt. Un agent compromis
peut donc arrêter des apps, mais ni lire leurs secrets, ni prendre le VPS.

## Options écartées

- **GitHub Actions comme relais** : rien d'exposé, mais chaque lecture attend le démarrage d'un workflow, et les
  journaux d'un dépôt public sont publics.
- **Un proxy de socket tout fait** : ouvrir la lecture des conteneurs y ouvre aussi leur détail, dont leurs
  variables d'environnement.

## Conséquences

- Un nouveau besoin de l'agent (des journaux, une relance avec reconstruction) demande d'ouvrir une route dans
  `deploy/proxy.nginx`, et d'en peser le prix ici.
- Une relance redémarre les conteneurs existants : elle ne relit ni le compose ni le `.env`.
