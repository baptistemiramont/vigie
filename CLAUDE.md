# Vigie

L'état des services du VPS et de quoi les relancer, dans une PWA. Le vocabulaire est dans `CONTEXT.md`, les
décisions dans `documents/adr/`, la mise en place et la production dans `documents/exploitation.md`.

## Stack

- Monorepo **pnpm** : `apps/web` (React, Vite, TanStack Query, PWA sur GitHub Pages), `apps/agent` (Hono sur
  Node 24, sur le VPS), `packages/schemas` (Zod, importé en TypeScript brut par les deux).
- **TypeScript 6**, ESLint et Prettier (tabs, largeur 120), Vitest côté agent.

## Commandes

```sh
pnpm lint:fix && pnpm format      # après édition
pnpm typecheck && pnpm test
pnpm test:proxy                   # le proxy contre le Docker du poste, avec un conteneur cobaye
pnpm build
pnpm cles --local                 # le .env de développement de l'agent, et sa clé d'accès
```

## Conventions

- **Tout en français** : identifiants, routes, messages, commentaires, documentation, commits. L'action
  `ssh-server` et ses secrets gardent les noms qu'ils ont dans les autres dépôts du VPS.
- **Types préfixés `T`**, sans `interface` ni `enum`.
- **Un schéma, deux côtés** : ce qui traverse l'agent a son schéma Zod dans `packages/schemas`.
- **L'agent ne touche à Docker que par le proxy** (ADR 0001) : une route de plus dans `deploy/proxy.nginx` a son
  refus ou son passage dans `proxy.docker.test.ts`.
- **Le dépôt est public** : ni secret, ni état des services dans le code ou les journaux d'Actions. Seul le Guet dit,
  par son échec, que l'agent ne répond plus.
- **Pas de tiret cadratin ni de point médian.**
- **Commits** : sujet seul, en français, sans préfixe de type, 4 à 10 mots, qui décrit l'état résultant.
