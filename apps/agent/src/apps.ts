import { estEnCours, type TApp, type TConteneur, type TEtat } from "@vigie/schemas";

import { type TConteneurDocker } from "./docker";

const PREFIXE = "com.docker.compose.";
const PROJET_DE_VIGIE = "vigie";

const etiquette = (conteneur: TConteneurDocker, nom: string): string => conteneur.Labels[PREFIXE + nom] ?? "";

export const nomDuService = (conteneur: TConteneurDocker): string => etiquette(conteneur, "service");

/** Les services dont un conteneur dépend, et s'il attend qu'ils soient sains : « db:service_healthy:false,… ». */
export const dependancesDe = (conteneur: TConteneurDocker): Array<{ service: string; sain: boolean }> =>
	etiquette(conteneur, "depends_on")
		.split(",")
		.filter(Boolean)
		.map((dependance) => {
			const [service = "", condition] = dependance.split(":");

			return { service, sain: condition === "service_healthy" };
		});

export const etatDuConteneur = ({ State, Status }: TConteneurDocker): TEtat => {
	if (State === "exited" || State === "paused") return "arret";
	if (State !== "running" || Status.includes("(unhealthy)")) return "panne";
	if (Status.includes("(healthy)")) return "marche";
	// Sans contrôle de santé, quelques secondes de marche ne disent rien : il peut retomber aussitôt.
	return Status.includes("(health: starting)") || Status.includes("second") ? "demarre" : "marche";
};

/** Une App à moitié arrêtée est en panne : arrêtée exprès, elle le serait tout entière. */
const etatDeLApp = (etats: TEtat[]): TEtat => {
	if (etats.every((etat) => etat === "arret")) return "arret";
	if (etats.some((etat) => etat === "panne" || etat === "arret")) return "panne";
	return etats.includes("demarre") ? "demarre" : "marche";
};

/** Le dossier de l'App sous celui de l'utilisateur : le projet de minecraft porte le nom de sa version. */
const nomDeLApp = (conteneur: TConteneurDocker, projet: string): string =>
	/^\/home\/[^/]+\/([^/]+)/.exec(etiquette(conteneur, "project.working_dir"))?.[1] ?? projet;

/**
 * Les conteneurs de chaque projet Compose. Seul un conteneur que Compose a lancé pour un service porte
 * `oneoff=False` : celui d'un `docker run` sur une image de Compose n'a que l'étiquette du projet.
 */
export const parProjet = (conteneurs: TConteneurDocker[]): Map<string, TConteneurDocker[]> => {
	const projets = new Map<string, TConteneurDocker[]>();

	for (const conteneur of conteneurs) {
		if (etiquette(conteneur, "oneoff") !== "False") continue;

		const projet = etiquette(conteneur, "project");

		projets.set(projet, [...(projets.get(projet) ?? []), conteneur]);
	}

	return projets;
};

export const estProtegee = (id: string): boolean => id === PROJET_DE_VIGIE;

export const decrireApps = (conteneurs: TConteneurDocker[], gesteDe: (id: string) => TApp["geste"]): TApp[] =>
	[...parProjet(conteneurs)]
		.map(([id, siens]): TApp => {
			const geste = gesteDe(id);
			const decrits = siens
				.map((conteneur): TConteneur => ({
					nom: nomDuService(conteneur),
					etat: etatDuConteneur(conteneur),
					detail: conteneur.Status
				}))
				.sort((a, b) => a.nom.localeCompare(b.nom));

			return {
				id,
				nom: siens[0] ? nomDeLApp(siens[0], id) : id,
				// Pendant un Geste, une App à moitié arrêtée n'est pas en panne.
				etat: estEnCours(geste) ? "demarre" : etatDeLApp(decrits.map(({ etat }) => etat)),
				conteneurs: decrits,
				protegee: estProtegee(id),
				geste
			};
		})
		.sort((a, b) => a.nom.localeCompare(b.nom));
