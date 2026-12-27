import { type TEtat } from "@vigie/schemas";

export const LIBELLES: Record<TEtat, string> = {
	marche: "En marche",
	demarre: "Démarre",
	panne: "En panne",
	arret: "Arrêtée"
};
export const LIBELLES_SITE: Record<TEtat, string> = { ...LIBELLES, arret: "Arrêté" };

export const Etat = ({ etat, libelle = LIBELLES[etat] }: { etat: TEtat; libelle?: string }) => (
	<span className={`etat ${etat}`}>{libelle}</span>
);
