const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export const octets = (valeur: number): string => `${nombre.format(valeur / 1024 ** 3)} Go`;
export const pourcent = (valeur: number): string => `${Math.round(valeur)} %`;
export const heure = (date: string): string => new Date(date).toLocaleTimeString("fr-FR");

export const duree = (secondes: number): string => {
	const jours = Math.floor(secondes / 86_400);
	const heures = Math.floor(secondes / 3_600);

	if (jours > 0) return jours === 1 ? "1 jour" : `${jours} jours`;
	return heures > 0 ? `${heures} h` : `${Math.floor(secondes / 60)} min`;
};
