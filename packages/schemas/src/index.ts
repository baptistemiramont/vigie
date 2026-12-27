import { z } from "zod";

// Zod essaie sinon de compiler ses schémas par `eval`, que la CSP de la PWA refuse.
z.config({ jitless: true });

/** L'état d'une App, d'un Conteneur ou d'un Site ; une App arrêtée exprès n'est pas en panne. */
export const schemaEtat = z.enum(["marche", "demarre", "panne", "arret"]);
export type TEtat = z.infer<typeof schemaEtat>;

export const schemaGeste = z.enum(["relancer", "demarrer", "arreter"]);
export type TGeste = z.infer<typeof schemaGeste>;

export const schemaConteneur = z.object({ nom: z.string(), etat: schemaEtat, detail: z.string() });
export type TConteneur = z.infer<typeof schemaConteneur>;

export const schemaApp = z.object({
	/** Le nom du projet Compose, qui désigne l'App dans les routes. */
	id: z.string(),
	nom: z.string(),
	etat: schemaEtat,
	conteneurs: z.array(schemaConteneur),
	/** Vigie elle-même : arrêtée depuis la PWA, elle ne pourrait plus se rallumer. */
	protegee: z.boolean(),
	/** Le dernier Geste joué, tant qu'il est en cours ou s'il a échoué. */
	geste: z.object({ type: schemaGeste, echec: z.string().nullable() }).nullable()
});
export type TApp = z.infer<typeof schemaApp>;

/** Un Geste se joue encore, sur une App qui n'est donc ni en panne ni arrêtée. */
export const estEnCours = (geste: TApp["geste"]): boolean => geste?.echec === null;

export const schemaSite = z.object({ nom: z.string(), url: z.url(), etat: schemaEtat, detail: z.string() });
export type TSite = z.infer<typeof schemaSite>;

const schemaJauge = z.object({ total: z.number(), utilise: z.number(), pourcent: z.number() });
export type TJauge = z.infer<typeof schemaJauge>;

/** Le disque alerte sur le téléphone et passe devant à l'accueil, au même seuil. */
export const disqueSeRemplit = ({ pourcent }: TJauge): boolean => pourcent > 90;

export const schemaVps = z.object({
	disque: schemaJauge,
	memoire: schemaJauge,
	/** La charge moyenne sur une minute, rapportée au nombre de cœurs, en pourcentage. */
	charge: z.number(),
	allumeDepuisSecondes: z.number()
});
export type TVps = z.infer<typeof schemaVps>;

export const schemaReleve = z.object({
	date: z.iso.datetime(),
	/** Faux quand Docker ne répond plus à l'agent : les Apps sont alors inconnues. */
	dockerRepond: z.boolean(),
	apps: z.array(schemaApp),
	sites: z.array(schemaSite),
	vps: schemaVps
});
export type TReleve = z.infer<typeof schemaReleve>;

/** L'abonnement d'un appareil aux push, tel que le navigateur le donne. */
export const schemaAbonnement = z.object({
	endpoint: z.url({ protocol: /^https$/ }),
	keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) })
});
export type TAbonnement = z.infer<typeof schemaAbonnement>;

export const schemaClePush = z.object({ cle: z.string() });

export const schemaNotification = z.object({ titre: z.string(), corps: z.string() });
export type TNotification = z.infer<typeof schemaNotification>;

export const schemaErreur = z.object({ message: z.string() });
