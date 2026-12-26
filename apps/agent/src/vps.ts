import { readFile, statfs } from "node:fs/promises";
import { availableParallelism, freemem, loadavg, totalmem, uptime } from "node:os";

import { type TJauge, type TVps } from "@vigie/schemas";

const jauge = (total: number, libre: number): TJauge => {
	const utilise = total - libre;

	return { total, utilise, pourcent: total === 0 ? 0 : (utilise / total) * 100 };
};

/** Le disque comme `df` le compte : les blocs réservés à root ne sont ni libres, ni dans le pourcentage. */
const lireDisque = async (dossier: string): Promise<TJauge> => {
	const { bsize, blocks, bfree, bavail } = await statfs(dossier);
	const utilise = (blocks - bfree) * bsize;

	return jauge(utilise + bavail * bsize, bavail * bsize);
};

/** La mémoire que les programmes peuvent encore prendre, caches compris ; `freemem` les compterait comme pris. */
const lireMemoire = async (): Promise<TJauge> => {
	const meminfo = await readFile("/proc/meminfo", "utf8").catch(() => "");
	const lire = (nom: string): number | null => {
		const ko = new RegExp(`^${nom}:\\s+(\\d+) kB`, "m").exec(meminfo)?.[1];

		return ko === undefined ? null : Number(ko) * 1024;
	};

	return jauge(lire("MemTotal") ?? totalmem(), lire("MemAvailable") ?? freemem());
};

/** Le VPS vu du conteneur : /proc est celui de l'hôte, et le volume des données vit sur son disque. */
export const lireVps = async (dossier: string): Promise<TVps> => ({
	disque: await lireDisque(dossier),
	memoire: await lireMemoire(),
	charge: ((loadavg()[0] ?? 0) / availableParallelism()) * 100,
	allumeDepuisSecondes: Math.round(uptime())
});
