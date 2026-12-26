import { type TEtat } from "@vigie/schemas";
import { describe, expect, it } from "vitest";

import { suivre, sujetDisque, type TSuivi, type TSujet } from "./alertes";

const MINUTE = 60_000;

const app = (etat: TEtat): TSujet => ({
	cle: "app:formulix-api",
	etat,
	panne: { titre: "formulix-api est en panne", corps: "formulix_db ne répond plus" },
	retour: { titre: "formulix-api est de retour", corps: "Tout répond" }
});

/** Joue une suite de relevés, chacun à sa minute, et rend les titres des alertes parties à chacun. */
const jouer = (...releves: Array<[minute: number, ...sujets: TSujet[]]>): string[][] => {
	let suivi: TSuivi = {};

	return releves.map(([minute, ...sujets]) => {
		const suite = suivre(suivi, sujets, minute * MINUTE);

		suivi = suite.suivi;
		return suite.notifications.map(({ titre }) => titre);
	});
};

describe("la règle d'alerte", () => {
	it("prévient une seule fois, quand la panne dure depuis deux minutes", () => {
		expect(jouer([0, app("panne")], [1, app("panne")], [2, app("panne")], [3, app("panne")])).toEqual([
			[],
			[],
			["formulix-api est en panne"],
			[]
		]);
	});

	it("se tait sur une coupure plus courte, comme un déploiement", () => {
		expect(jouer([0, app("panne")], [1, app("marche")], [2, app("panne")], [3, app("panne")])).toEqual([
			[],
			[],
			[],
			[]
		]);
	});

	it("prévient du retour, seulement après une panne annoncée", () => {
		expect(jouer([0, app("panne")], [2, app("panne")], [5, app("marche")], [6, app("marche")])).toEqual([
			[],
			["formulix-api est en panne"],
			["formulix-api est de retour"],
			[]
		]);
	});

	it("se tait sur une app arrêtée exprès, même après une panne", () => {
		expect(jouer([0, app("arret")], [9, app("arret")])).toEqual([[], []]);
		expect(jouer([0, app("panne")], [2, app("panne")], [3, app("arret")], [4, app("marche")])).toEqual([
			[],
			["formulix-api est en panne"],
			[],
			[]
		]);
	});

	it("voit une app qui redémarre en boucle, vue tantôt en panne et tantôt au démarrage", () => {
		expect(jouer([0, app("panne")], [1, app("demarre")], [2, app("panne")])).toEqual([
			[],
			[],
			["formulix-api est en panne"]
		]);
	});

	it("prévient d'une app qui n'en finit pas de démarrer, au bout de dix minutes", () => {
		expect(jouer([0, app("demarre")], [9, app("demarre")], [10, app("demarre")], [11, app("marche")])).toEqual([
			[],
			[],
			["formulix-api est en panne"],
			["formulix-api est de retour"]
		]);
	});

	it("garde une panne annoncée quand l'app disparaît d'un relevé", () => {
		expect(jouer([0, app("panne")], [2, app("panne")], [3], [4, app("marche")])).toEqual([
			[],
			["formulix-api est en panne"],
			[],
			["formulix-api est de retour"]
		]);
	});
});

describe("le disque", () => {
	it("alerte au-dessus de 90 %, et ne se réarme qu'une fois redescendu à 85 %", () => {
		const etats = [90, 91, 88, 85].map((pourcent) => sujetDisque({ total: 100, utilise: pourcent, pourcent }).etat);

		// « stable » ne commence ni ne finit une alerte.
		expect(etats).toEqual(["stable", "panne", "stable", "marche"]);
	});
});
