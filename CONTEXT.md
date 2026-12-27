# Vigie : Contexte domaine

La surveillance des services du VPS de Baptiste, et de quoi les relancer depuis son téléphone.

## Language

**App** :
Un ensemble de Conteneurs qui vivent et se relancent ensemble, un projet Compose du VPS.
_Avoid_: service, projet, stack

**Conteneur** :
Un des programmes dont une App est faite, comme son API ou sa base.
_Avoid_: service

**Site** :
Une adresse publique du VPS, vérifiée comme un visiteur la verrait, sans rien à relancer.
_Avoid_: front, page

**Relevé** :
L'état des Apps, des Sites et du VPS à un instant donné.
_Avoid_: statut, snapshot

**Geste** :
Ce que la PWA peut faire à une App : la relancer, la démarrer ou l'arrêter.
_Avoid_: action, commande

**Panne** :
L'état d'une App ou d'un Site qui devrait répondre et ne répond pas.
_Avoid_: erreur, incident

**Trame** :
Un carré sans nom par App et par Site, qui montre d'un coup d'œil l'état de l'ensemble.
_Avoid_: grille, mosaïque

**Arrêtée** :
L'état d'une App dont tous les Conteneurs ont été arrêtés exprès, ce qui n'est pas une Panne.
_Avoid_: éteinte, down

**Alerte** :
La notification qui annonce sur le téléphone une Panne qui dure, ou son retour.
_Avoid_: alarme

**Agent** :
La part de Vigie qui tourne sur le VPS, fait les Relevés, joue les Gestes et envoie les Alertes.
_Avoid_: API, serveur

**Guet** :
La vérification, faite de l'extérieur du VPS, que l'Agent répond encore.
_Avoid_: ping, uptime

## Relationships

- Une **App** a un ou plusieurs **Conteneurs**, et une **App** à moitié arrêtée est en **Panne**
- Un **Site** qui dépend d'une **App** arrêtée est arrêté avec elle, pas en **Panne**
- Une **Panne**, un **Geste** qui échoue ou un disque presque plein passent devant la **Trame** ; une **App** **Arrêtée**, non
- Une **App** passée devant y reste jusqu'à ce qu'elle remarche ou soit **Arrêtée**
- Un **Geste** porte sur une **App** entière, jamais sur un seul **Conteneur**, et un seul à la fois par **App**
- Une **Panne** donne au plus une **Alerte**, et une autre à son retour
- Vigie est elle-même une **App**, affichée mais sans **Geste** : arrêtée, elle ne pourrait plus se rallumer

## Example dialogue

> **Dev :** « minecraft est éteint depuis trois semaines, pourquoi aucune **Alerte** ? »
> **Baptiste :** « Il est **Arrêté**, pas en **Panne** : c'est moi qui l'ai arrêté. »
> **Dev :** « Et si seule la base de formulix s'arrête ? »
> **Baptiste :** « Là, l'**App** est en **Panne** : je ne l'aurais pas arrêtée à moitié. »
