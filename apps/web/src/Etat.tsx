import { type TEtat } from "@vigie/schemas";

const LIBELLES: Record<TEtat, string> = {
	marche: "En marche",
	demarre: "Démarre",
	panne: "En panne",
	arret: "Arrêtée"
};

export const Etat = ({ etat, libelle = LIBELLES[etat] }: { etat: TEtat; libelle?: string }) => (
	<span className={`etat ${etat}`}>{libelle}</span>
);
