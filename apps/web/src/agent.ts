import { schemaClePush, schemaErreur, schemaReleve, type TGeste, type TReleve } from "@vigie/schemas";
import { type z } from "zod";

const CLE_STOCKEE = "vigie:cle";

export const lireCle = (): string | null => localStorage.getItem(CLE_STOCKEE);
export const garderCle = (cle: string): void => localStorage.setItem(CLE_STOCKEE, cle);
export const oublierCle = (): void => localStorage.removeItem(CLE_STOCKEE);

/** L'agent a répondu, et refuse : son message est écrit pour être lu. */
export class ErreurAgent extends Error {
	constructor(
		readonly statut: number,
		message: string
	) {
		super(message);
	}
}

/** L'agent ne répond pas : le VPS est tombé, ou l'appareil n'a plus de réseau. */
export class ErreurInjoignable extends Error {}

const appeler = async (chemin: string, { cle = lireCle(), corps }: { cle?: string | null; corps?: unknown } = {}) => {
	let reponse: Response;

	try {
		reponse = await fetch(import.meta.env.VITE_AGENT_URL + chemin, {
			method: corps === undefined ? "GET" : "POST",
			headers: { Authorization: `Bearer ${cle ?? ""}`, "Content-Type": "application/json" },
			body: corps === undefined ? undefined : JSON.stringify(corps),
			signal: AbortSignal.timeout(20_000)
		});
	} catch {
		// nginx qui répond pour un agent arrêté n'a pas l'en-tête CORS : le navigateur ne distingue pas les deux cas.
		throw new ErreurInjoignable(
			navigator.onLine
				? "L'agent ne répond pas : le VPS est tombé, ou l'agent est arrêté."
				: "Pas de réseau sur cet appareil."
		);
	}

	if (reponse.ok) return reponse;

	const erreur = schemaErreur.safeParse(await reponse.json().catch(() => null));

	throw new ErreurAgent(reponse.status, erreur.data?.message ?? `L'agent a répondu ${reponse.status}.`);
};

const lire = async <T extends z.ZodType>(schema: T, chemin: string, cle?: string): Promise<z.infer<T>> =>
	schema.parse(await (await appeler(chemin, cle === undefined ? {} : { cle })).json());

/** Le relevé du VPS ; avec une clé donnée, il dit aussi si elle est la bonne. */
export const lireReleve = (cle?: string): Promise<TReleve> => lire(schemaReleve, "/releve", cle);

export const jouerGeste = async (id: string, geste: TGeste): Promise<void> => {
	await appeler(`/apps/${encodeURIComponent(id)}/${geste}`, { corps: {} });
};

export const lireClePush = async (): Promise<string> => (await lire(schemaClePush, "/push/cle")).cle;
export const abonner = async (abonnement: PushSubscriptionJSON): Promise<void> => {
	await appeler("/push/abonnements", { corps: abonnement });
};
export const desabonner = async (endpoint: string): Promise<void> => {
	await appeler("/push/desabonnement", { corps: { endpoint } });
};
export const essayerPush = async (): Promise<void> => {
	await appeler("/push/essai", { corps: {} });
};
