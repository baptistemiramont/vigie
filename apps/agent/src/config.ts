import { z } from "zod";

const schemaEnvironnement = z.object({
	PORT: z.coerce.number().default(3300),
	/** Le SHA-256 de la clé d'accès, jamais la clé : `pnpm cles` les génère. */
	CLE_EMPREINTE: z.string().regex(/^[0-9a-f]{64}$/, "un SHA-256 en hexadécimal est attendu"),
	ORIGINE_PWA: z.url().default("https://baptistemiramont.github.io"),
	DOCKER_URL: z.url().default("http://127.0.0.1:2375"),
	DOSSIER_DONNEES: z.string().default("donnees"),
	VAPID_CLE_PUBLIQUE: z.string().min(1),
	VAPID_CLE_PRIVEE: z.string().min(1),
	VAPID_SUJET: z.string().default("https://github.com/baptistemiramont/vigie")
});

export const lireConfig = (environnement: NodeJS.ProcessEnv) => {
	const lu = schemaEnvironnement.safeParse(environnement);

	if (!lu.success) throw new Error(`Configuration incomplète :\n${z.prettifyError(lu.error)}`);

	const { data } = lu;

	return {
		port: data.PORT,
		empreinteCle: data.CLE_EMPREINTE,
		origine: data.ORIGINE_PWA,
		dockerUrl: data.DOCKER_URL,
		dossier: data.DOSSIER_DONNEES,
		push: { clePublique: data.VAPID_CLE_PUBLIQUE, clePrivee: data.VAPID_CLE_PRIVEE, sujet: data.VAPID_SUJET }
	};
};
export type TConfig = ReturnType<typeof lireConfig>;
