import { setTimeout as attendre } from "node:timers/promises";

import { estEnCours, type TApp, type TGeste } from "@vigie/schemas";

import { dependancesDe, etatDuConteneur, nomDuService, parProjet } from "./apps";
import { type TConteneurDocker, type TDocker } from "./docker";

const PAUSE_MS = 2_000;
/** Deux minutes au plus pour qu'une base réponde avant l'app qui en dépend. */
const ESSAIS = 60;
/** Un échec reste affiché le temps d'être lu, pas jusqu'au prochain Geste. */
const DUREE_ECHEC_MS = 10 * 60_000;

export type TGestes = {
	/** Le Geste en cours sur une App, ou son échec récent. */
	de: (id: string) => TApp["geste"];
	/** Lance un Geste sans l'attendre ; rend faux si un autre est en cours sur cette App. */
	lancer: (id: string, geste: TGeste) => boolean;
	/** Attend la fin des Gestes en cours : l'agent ne s'arrête pas entre un arrêt et son redémarrage. */
	finir: () => Promise<void>;
};

/** Les dépendances d'abord : c'est l'ordre du démarrage, et l'inverse de celui de l'arrêt. */
const ordonner = (conteneurs: TConteneurDocker[]): TConteneurDocker[] => {
	const ordre = new Set<TConteneurDocker>();
	const poser = (conteneur: TConteneurDocker): void => {
		if (ordre.has(conteneur)) return;
		for (const { service } of dependancesDe(conteneur)) {
			conteneurs.filter((autre) => nomDuService(autre) === service).forEach(poser);
		}
		ordre.add(conteneur);
	};

	conteneurs.forEach(poser);
	return [...ordre];
};

export const creerGestes = (docker: TDocker, pause: (ms: number) => Promise<unknown> = attendre): TGestes => {
	const gestes = new Map<string, { type: TGeste; echec: string | null; finiA: number }>();
	const enCours = new Set<Promise<void>>();

	const lireApp = async (id: string): Promise<TConteneurDocker[]> => parProjet(await docker.lister()).get(id) ?? [];

	const arreter = async (id: string): Promise<void> => {
		for (const conteneur of ordonner(await lireApp(id)).reverse()) {
			if (etatDuConteneur(conteneur) !== "arret") await docker.agir(conteneur.Id, "stop");
		}
	};

	const attendreSains = async (id: string, services: string[]): Promise<void> => {
		for (let essai = 0; essai < ESSAIS; essai += 1) {
			const attendus = (await lireApp(id)).filter((conteneur) => services.includes(nomDuService(conteneur)));

			if (attendus.every((conteneur) => etatDuConteneur(conteneur) === "marche")) return;
			await pause(PAUSE_MS);
		}
		throw new Error(`${services.join(" et ")} ne répond pas après son démarrage`);
	};

	const demarrer = async (id: string): Promise<void> => {
		for (const conteneur of ordonner(await lireApp(id))) {
			const services = dependancesDe(conteneur)
				.filter(({ sain }) => sain)
				.map(({ service }) => service);

			if (services.length > 0) await attendreSains(id, services);
			if (etatDuConteneur(conteneur) === "arret" || conteneur.State === "created") {
				await docker.agir(conteneur.Id, "start");
			}
		}
	};

	const jouer = async (id: string, geste: TGeste): Promise<void> => {
		if (geste === "demarrer") return demarrer(id);
		if (geste === "arreter") return arreter(id);
		// Un arrêt qui échoue ne laisse pas arrêté ce qui l'est déjà.
		try {
			await arreter(id);
		} finally {
			await demarrer(id);
		}
	};

	return {
		de: (id) => {
			const geste = gestes.get(id);

			if (!geste || (geste.echec !== null && Date.now() - geste.finiA > DUREE_ECHEC_MS)) return null;
			return { type: geste.type, echec: geste.echec };
		},
		lancer: (id, geste) => {
			if (estEnCours(gestes.get(id) ?? null)) return false;
			gestes.set(id, { type: geste, echec: null, finiA: 0 });

			const travail = jouer(id, geste)
				.then(() => void gestes.delete(id))
				.catch((erreur: unknown) => {
					const echec = erreur instanceof Error ? erreur.message : String(erreur);

					console.error(`Échec du geste « ${geste} » sur ${id} : ${echec}`);
					gestes.set(id, { type: geste, echec, finiA: Date.now() });
				})
				.finally(() => enCours.delete(travail));

			enCours.add(travail);
			console.log(`Geste « ${geste} » lancé sur ${id}`);
			return true;
		},
		finir: async () => void (await Promise.all(enCours))
	};
};
