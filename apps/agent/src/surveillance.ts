import { type TReleve } from "@vigie/schemas";

import { suivre, sujetDisque, type TSujet } from "./alertes";
import { type TMagasin } from "./magasin";
import { type TNotifier } from "./push";
import { type TReleveur } from "./releve";

const INTERVALLE_MS = 30_000;

const sujetsDe = ({ dockerRepond, apps, sites, vps }: TReleve): TSujet[] => [
	{
		cle: "docker",
		etat: dockerRepond ? "marche" : "panne",
		panne: { titre: "Docker ne répond plus", corps: "L'état des apps est inconnu." },
		retour: { titre: "Docker répond de nouveau", corps: "L'état des apps est de nouveau connu." }
	},
	...apps.map(({ id, nom, etat, conteneurs }): TSujet => ({
		cle: `app:${id}`,
		etat,
		panne: {
			titre: `${nom} est en panne`,
			corps: conteneurs
				.filter((conteneur) => conteneur.etat !== "marche")
				.map((conteneur) => `${conteneur.nom} : ${conteneur.detail}`)
				.join("\n")
		},
		retour: { titre: `${nom} est de retour`, corps: "Tous ses conteneurs tournent." }
	})),
	...sites.map(({ nom, url, etat, detail }): TSujet => ({
		cle: `site:${url}`,
		etat,
		panne: { titre: `Le site ${nom} ne répond plus`, corps: detail },
		retour: { titre: `Le site ${nom} répond de nouveau`, corps: detail }
	})),
	sujetDisque(vps.disque)
];

/** Relève l'état du VPS sans fin et envoie les alertes ; rend de quoi l'arrêter. */
export const surveiller = (releveur: TReleveur, magasin: TMagasin, notifier: TNotifier): (() => void) => {
	const passer = async (): Promise<void> => {
		const { suivi, notifications } = suivre(magasin.suivi(), sujetsDe(await releveur.lire()), Date.now());
		const bilans = await Promise.all(notifications.map(notifier));
		const perdues = bilans.some(({ echecs }) => echecs > 0) && bilans.every(({ envoyees }) => envoyees === 0);

		// Rien n'est parti : le suivi reste tel quel, et le passage suivant réessaie.
		if (!perdues) magasin.garderSuivi(suivi);
	};

	let minuteur: NodeJS.Timeout;
	const boucler = (): void => {
		minuteur = setTimeout(() => {
			passer()
				.catch((erreur: unknown) => console.error("Relevé manqué :", erreur))
				.finally(boucler);
		}, INTERVALLE_MS);
	};

	boucler();
	return () => clearTimeout(minuteur);
};
