import { type TApp, type TEtat, type TReleve, type TSite } from "@vigie/schemas";
import { describe, expect, it } from "vitest";

import { passerDevant, resumer, type TDevant } from "./accueil";

const app = (id: string, etat: TEtat, geste: TApp["geste"] = null): TApp => ({
	id,
	nom: id,
	etat,
	conteneurs: [],
	protegee: false,
	geste
});

const site = (nom: string, etat: TEtat): TSite => ({ nom, url: `https://${nom}.fr/`, etat, detail: "" });

type TCas = { apps?: TApp[]; sites?: TSite[]; disque?: number; dockerRepond?: boolean };

const releve = ({ apps = [], sites = [], disque = 40, dockerRepond = true }: TCas): TReleve => ({
	date: "2026-12-27T14:32:10.000Z",
	dockerRepond,
	apps,
	sites,
	vps: {
		disque: { total: 100, utilise: disque, pourcent: disque },
		memoire: { total: 100, utilise: 50, pourcent: 50 },
		charge: 10,
		allumeDepuisSecondes: 3_600
	}
});

/** Joue une suite de relevés et rend les apps qui passent devant à chacun. */
const jouer = (...suite: TCas[]): string[][] => {
	let devant: TDevant | undefined;

	return suite.map((cas) => {
		devant = passerDevant(releve(cas), devant);
		return [...devant.apps];
	});
};

const ubi = (etat: TEtat, geste?: TApp["geste"]): TCas => ({ apps: [app("ubi", etat, geste)] });

describe("ce qui passe devant", () => {
	it("met devant ce qui est en panne, et rien d'autre", () => {
		const devant = passerDevant(
			releve({
				apps: [
					app("formulix-api", "marche"),
					app("minecraft", "arret"),
					app("rustdesk", "demarre"),
					app("ubi", "panne")
				],
				sites: [site("portfolio", "marche"), site("music-metrics", "arret"), site("ubi", "panne")]
			})
		);

		expect([...devant.apps]).toEqual(["ubi"]);
		expect([...devant.sites]).toEqual(["https://ubi.fr/"]);
		expect(devant.disque).toBe(false);
	});

	it("met devant le disque au-delà de 90 %", () => {
		expect(passerDevant(releve({ disque: 90 })).disque).toBe(false);
		expect(passerDevant(releve({ disque: 91 })).disque).toBe(true);
	});

	it("garde devant une app relancée jusqu'à ce qu'elle remarche", () => {
		expect(jouer(ubi("panne"), ubi("demarre"), ubi("demarre"), ubi("marche"))).toEqual([
			["ubi"],
			["ubi"],
			["ubi"],
			[]
		]);
	});

	it("la garde devant quand Docker se tait un moment", () => {
		expect(jouer(ubi("panne"), { dockerRepond: false }, ubi("demarre")).at(-1)).toEqual(["ubi"]);
	});

	it("laisse à sa place une app qui allait bien et qu'on relance", () => {
		expect(jouer(ubi("marche"), ubi("demarre"), ubi("marche"))).toEqual([[], [], []]);
	});

	it("rend sa place à une app en panne qu'on arrête", () => {
		expect(jouer(ubi("panne"), ubi("demarre"), ubi("arret"))).toEqual([["ubi"], ["ubi"], []]);
	});

	it("met devant une app dont la relance a échoué, même arrêtée", () => {
		expect(jouer(ubi("arret", { type: "relancer", echec: "Docker a refusé" }))).toEqual([["ubi"]]);
	});
});

describe("le titre", () => {
	it("ne dit pas que tout va bien quand le disque dépasse 90 %", () => {
		expect(resumer(releve({ ...ubi("marche"), disque: 90 }))).toBe("Tout va bien");
		expect(resumer(releve({ ...ubi("marche"), disque: 91 }))).toBe("Le disque se remplit");
	});

	it("ne dit pas que tout va bien quand un geste vient d'échouer", () => {
		expect(resumer(releve(ubi("arret", { type: "relancer", echec: "Docker a refusé" })))).toBe("Un geste a échoué");
	});

	it("annonce une panne avant le reste", () => {
		expect(resumer(releve({ ...ubi("panne"), disque: 95 }))).toBe("1 panne en cours");
	});
});
