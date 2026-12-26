import { z } from "zod";

const schemaConteneurDocker = z.object({
	Id: z.string(),
	State: z.string(),
	/** Un texte pour l'humain, le seul endroit où la liste dit la santé : « Up 4 days (healthy) ». */
	Status: z.string(),
	Labels: z.record(z.string(), z.string())
});
export type TConteneurDocker = z.infer<typeof schemaConteneurDocker>;

export type TDocker = {
	lister: () => Promise<TConteneurDocker[]>;
	agir: (id: string, verbe: "start" | "stop") => Promise<void>;
};

/** Docker, à travers le proxy qui ne laisse passer que ces appels (deploy/proxy.nginx). */
export const creerDocker = (url: string): TDocker => ({
	lister: async () => {
		const reponse = await fetch(`${url}/containers/json?all=true`, { signal: AbortSignal.timeout(10_000) });

		if (!reponse.ok) throw new Error(`Docker a répondu ${reponse.status}`);
		return z.array(schemaConteneurDocker).parse(await reponse.json());
	},
	agir: async (id, verbe) => {
		// Docker ne répond à un arrêt qu'une fois le conteneur arrêté : minecraft sauve d'abord ses mondes.
		const reponse = await fetch(`${url}/containers/${id}/${verbe}`, {
			method: "POST",
			signal: AbortSignal.timeout(180_000)
		});

		// 304 : le conteneur est déjà dans l'état demandé.
		if (!reponse.ok && reponse.status !== 304) throw new Error(`Docker a répondu ${reponse.status}`);
	}
});
