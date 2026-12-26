import { type TReleve, type TSite } from "@vigie/schemas";

import { decrireApps } from "./apps";
import { type TDocker } from "./docker";
import { type TGestes } from "./gestes";
import { lireVps } from "./vps";

/** Un Site à vérifier, et l'App sans laquelle il ne peut pas répondre, s'il en a une. */
export type TAdresse = { nom: string; url: string; app?: string };

/** La PWA relit toutes les quelques secondes : les Sites, eux, ne se vérifient pas à ce rythme. */
const DUREE_SITES_MS = 30_000;

type TOptions = {
	docker: TDocker;
	gestes: TGestes;
	sites: TAdresse[];
	/** Un dossier du disque à mesurer. */
	dossier: string;
	chercher?: typeof fetch;
};

/** Un Site qui ne répond pas parce que son App a été arrêtée exprès n'est pas en panne. */
const arreter = (site: TSite): TSite =>
	site.etat === "panne" ? { ...site, etat: "arret", detail: "Son app est arrêtée" } : site;

export type TReleveur = { lire: () => Promise<TReleve> };

export const creerReleveur = ({ docker, gestes, sites, dossier, chercher = fetch }: TOptions): TReleveur => {
	let vus: { date: number; sites: Promise<TSite[]> } | null = null;

	const verifier = async ({ nom, url }: TAdresse): Promise<TSite> => {
		try {
			const reponse = await chercher(url, { signal: AbortSignal.timeout(10_000) });

			await reponse.body?.cancel();
			return { nom, url, etat: reponse.ok ? "marche" : "panne", detail: `Réponse ${reponse.status}` };
		} catch {
			return { nom, url, etat: "panne", detail: "Aucune réponse" };
		}
	};

	const lireSites = (): Promise<TSite[]> => {
		if (!vus || Date.now() - vus.date > DUREE_SITES_MS) {
			vus = { date: Date.now(), sites: Promise.all(sites.map(verifier)) };
		}
		return vus.sites;
	};

	const lireConteneurs = () =>
		docker.lister().catch((erreur: unknown) => {
			console.error("Docker ne répond pas :", erreur instanceof Error ? erreur.message : erreur);
			return null;
		});

	return {
		lire: async () => {
			const [conteneurs, etatsSites, vps] = await Promise.all([lireConteneurs(), lireSites(), lireVps(dossier)]);

			const apps = decrireApps(conteneurs ?? [], gestes.de);
			const appsArretees = new Set(apps.filter(({ etat }) => etat === "arret").map(({ id }) => id));
			const urlsArretees = new Set(
				sites.filter(({ app }) => app !== undefined && appsArretees.has(app)).map(({ url }) => url)
			);

			return {
				date: new Date().toISOString(),
				dockerRepond: conteneurs !== null,
				apps,
				sites: etatsSites.map((site) => (urlsArretees.has(site.url) ? arreter(site) : site)),
				vps
			};
		}
	};
};
