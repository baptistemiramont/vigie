import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { lireCle, oublierCle } from "./agent";
import { Connexion } from "./Connexion";
import { Tableau } from "./Tableau";

export const Vigie = () => {
	const [connecte, setConnecte] = useState(() => lireCle() !== null);
	const requetes = useQueryClient();

	const quitter = (): void => {
		oublierCle();
		requetes.clear();
		setConnecte(false);
	};

	return connecte ? <Tableau quitter={quitter} /> : <Connexion entrer={() => setConnecte(true)} />;
};
