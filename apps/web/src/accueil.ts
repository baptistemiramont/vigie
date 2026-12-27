import { disqueSeRemplit, estEnCours, type TApp, type TReleve } from "@vigie/schemas";

const gesteEchoue = ({ geste }: TApp): boolean => geste !== null && !estEnCours(geste);

/** Le titre de l'accueil : ce qui va le plus mal, ou que tout va bien. */
export const resumer = ({ dockerRepond, apps, sites, vps }: TReleve): string => {
	if (!dockerRepond) return "Docker ne répond plus";

	const pannes = [...apps, ...sites].filter(({ etat }) => etat === "panne").length;

	if (pannes > 0) return pannes === 1 ? "1 panne en cours" : `${pannes} pannes en cours`;
	if (apps.some(gesteEchoue)) return "Un geste a échoué";
	if (disqueSeRemplit(vps.disque)) return "Le disque se remplit";
	// Une app qui redémarre en boucle passe par là entre deux chutes : rien ne dit encore qu'elle va bien.
	return apps.some(({ etat }) => etat === "demarre") ? "Démarrage en cours" : "Tout va bien";
};

/** Ce qui passe devant la Trame : des Apps par leur id, des Sites par leur adresse, et le disque. */
export type TDevant = { apps: ReadonlySet<string>; sites: ReadonlySet<string>; disque: boolean };

/**
 * Décide de ce qui passe devant, d'après le Relevé et ce qui l'était au précédent : une App en panne y reste tant
 * qu'elle redémarre, sans quoi sa carte sauterait à chaque relance, et sans fin quand elle retombe en boucle.
 */
export const passerDevant = ({ dockerRepond, apps, sites, vps }: TReleve, avant?: TDevant): TDevant => {
	const etaitDevant = (id: string): boolean => avant?.apps.has(id) ?? false;
	const estDevant = (app: TApp): boolean =>
		app.etat === "panne" || gesteEchoue(app) || (app.etat === "demarre" && etaitDevant(app.id));

	return {
		// Docker muet, les Apps manquent au Relevé : elles retrouveront leur place à son retour.
		apps: dockerRepond || !avant ? new Set(apps.filter(estDevant).map(({ id }) => id)) : avant.apps,
		sites: new Set(sites.filter(({ etat }) => etat === "panne").map(({ url }) => url)),
		disque: disqueSeRemplit(vps.disque)
	};
};
