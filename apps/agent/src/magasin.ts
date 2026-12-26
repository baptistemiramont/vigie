import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { schemaAbonnement, type TAbonnement } from "@vigie/schemas";
import { z } from "zod";

import { schemaSuivi, type TSuivi } from "./alertes";

const schemaContenu = z.object({
	abonnements: z.array(schemaAbonnement),
	suivi: schemaSuivi
});
type TContenu = z.infer<typeof schemaContenu>;

export type TMagasin = {
	abonnements: () => TAbonnement[];
	abonner: (abonnement: TAbonnement) => void;
	desabonner: (endpoint: string) => void;
	suivi: () => TSuivi;
	garderSuivi: (suivi: TSuivi) => void;
};

/** Ce que l'agent retient d'un redémarrage à l'autre : les appareils abonnés et les pannes en cours. */
export const creerMagasin = (dossier: string): TMagasin => {
	const fichier = join(dossier, "vigie.json");

	const lire = (): TContenu => {
		try {
			return schemaContenu.parse(JSON.parse(readFileSync(fichier, "utf8")));
		} catch (erreur) {
			if ((erreur as NodeJS.ErrnoException).code !== "ENOENT") {
				console.error("Données illisibles, l'agent repart de zéro :", erreur);
			}
			return { abonnements: [], suivi: {} };
		}
	};

	mkdirSync(dossier, { recursive: true });
	let contenu = lire();

	const garder = (suite: Partial<TContenu>): void => {
		contenu = { ...contenu, ...suite };
		// Écrit à côté puis renommé : une coupure ne laisse pas un fichier à moitié écrit.
		writeFileSync(`${fichier}.neuf`, JSON.stringify(contenu), { mode: 0o600 });
		renameSync(`${fichier}.neuf`, fichier);
	};
	const sans = (endpoint: string): TAbonnement[] =>
		contenu.abonnements.filter((abonnement) => abonnement.endpoint !== endpoint);

	return {
		abonnements: () => contenu.abonnements,
		abonner: (abonnement) => garder({ abonnements: [...sans(abonnement.endpoint), abonnement] }),
		desabonner: (endpoint) => garder({ abonnements: sans(endpoint) }),
		suivi: () => contenu.suivi,
		garderSuivi: (suivi) => garder({ suivi })
	};
};
