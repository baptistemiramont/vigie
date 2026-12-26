---
status: accepted
---

# Une clé longue, gardée par la PWA, plutôt qu'une session en cookie

L'accès tient à une clé aléatoire de 256 bits, collée une fois par appareil et gardée dans son `localStorage` ;
l'agent n'en connaît que l'empreinte. Le cookie de session d'ubi ne convient pas ici : la PWA et l'agent sont sur
deux domaines distincts, et Safari refuse les cookies tiers.

## Conséquences

- Du code étranger dans la page lirait la clé : la CSP d'`index.html` n'autorise que celui de Vigie. Les autres
  sites GitHub Pages du compte partagent cette origine et son stockage : n'y publier que du code de confiance.
- Il n'y a qu'une clé : un appareil perdu se révoque en la changeant pour tous (`pnpm cles`, puis un déploiement).
