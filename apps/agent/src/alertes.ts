import { disqueSeRemplit, type TEtat, type TJauge, type TNotification } from "@vigie/schemas";
import { z } from "zod";

/** Ce qui se surveille : une App, un Site, le disque ou Docker, avec ce qui s'annonce de lui. */
export type TSujet = {
	cle: string;
	/** « stable » laisse les choses en l'état : rien ne commence, rien ne finit. */
	etat: TEtat | "stable";
	panne: TNotification;
	retour: TNotification;
};

/** Ce qui ne va pas en ce moment, par sujet : depuis quand, et si une Alerte l'a annoncé. */
export const schemaSuivi = z.record(z.string(), z.object({ depuis: z.number(), annoncee: z.boolean() }));
export type TSuivi = z.infer<typeof schemaSuivi>;

/**
 * Une coupure plus courte est un déploiement ou une relance. Un démarrage a plus de temps, mais pas sans fin : une
 * App qui retombe toutes les trente secondes se montre presque toujours au démarrage.
 */
const DELAIS_ALERTE_MS = { panne: 2 * 60_000, demarre: 10 * 60_000 };

/** Sous le seuil d'alerte, sans quoi un disque qui oscille autour de lui alerterait à chaque relevé. */
const REARMEMENT_DISQUE = 85;

export const sujetDisque = (disque: TJauge): TSujet => ({
	cle: "disque",
	etat: disqueSeRemplit(disque) ? "panne" : disque.pourcent > REARMEMENT_DISQUE ? "stable" : "marche",
	panne: { titre: "Le disque du VPS se remplit", corps: `Il est plein à ${Math.round(disque.pourcent)} %.` },
	retour: { titre: "Le disque du VPS respire", corps: `Il est redescendu à ${Math.round(disque.pourcent)} %.` }
});

/**
 * Compare un relevé à ce qui n'allait pas. Une panne s'annonce une fois, quand elle dure ; son retour aussi. Une App
 * arrêtée exprès l'oublie en silence.
 */
export const suivre = (
	suivi: TSuivi,
	sujets: TSujet[],
	maintenant: number
): { suivi: TSuivi; notifications: TNotification[] } => {
	const notifications: TNotification[] = [];
	const presents = new Set(sujets.map(({ cle }) => cle));
	const suite: TSuivi = Object.fromEntries(
		Object.entries(suivi).filter(([cle, { annoncee }]) => annoncee || presents.has(cle))
	);

	for (const { cle, etat, panne, retour } of sujets) {
		const enCours = suite[cle];

		if (etat === "panne" || etat === "demarre") {
			const depuis = enCours?.depuis ?? maintenant;
			const aAnnoncer = !enCours?.annoncee && maintenant - depuis >= DELAIS_ALERTE_MS[etat];

			if (aAnnoncer) notifications.push(panne);
			suite[cle] = { depuis, annoncee: aAnnoncer || (enCours?.annoncee ?? false) };
		} else if (etat !== "stable") {
			if (etat === "marche" && enCours?.annoncee) notifications.push(retour);
			delete suite[cle];
		}
	}

	return { suivi: suite, notifications };
};
