import { createHash } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { schemaReleve, type TApp } from "@vigie/schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { creerApp } from "./app";
import { type TConteneurDocker, type TDocker } from "./docker";
import { creerGestes } from "./gestes";
import { creerMagasin } from "./magasin";
import { creerReleveur } from "./releve";

const CLE = "une-cle-de-test-assez-longue";
const ORIGINE = "https://baptistemiramont.github.io";
const AVEC_CLE = { Authorization: `Bearer ${CLE}` };

type TFaux = { projet: string; service: string; etat?: string; dossier?: string; depend?: string };

/** Un conteneur tel que `GET /containers/json` le rend. */
const conteneur = ({ projet, service, etat = "running", dossier, depend = "" }: TFaux): TConteneurDocker => ({
	Id: `id-${service}`,
	State: etat,
	Status: etat === "running" ? "Up 4 days (healthy)" : "Exited (0) 3 weeks ago",
	Labels: {
		"com.docker.compose.project": projet,
		"com.docker.compose.service": service,
		"com.docker.compose.oneoff": "False",
		"com.docker.compose.project.working_dir": dossier ?? `/home/ubuntu/${projet}`,
		"com.docker.compose.depends_on": depend
	}
});

const BASE = conteneur({ projet: "formulix-api", service: "formulix_db" });
const API = conteneur({
	projet: "formulix-api",
	service: "formulix_api",
	depend: "formulix_db:service_healthy:false"
});

let conteneurs: TConteneurDocker[];
let appels: string[];

/** Docker, simulé : un conteneur arrêté passe à `exited`, un conteneur démarré est aussitôt sain. */
const docker: TDocker = {
	lister: () => Promise.resolve(conteneurs),
	agir: (id, verbe) => {
		appels.push(`${verbe} ${id}`);
		const suite =
			verbe === "stop"
				? { State: "exited", Status: "Exited (0) 1 second ago" }
				: { State: "running", Status: "Up 1 second (healthy)" };

		conteneurs = conteneurs.map((c) => (c.Id === id ? { ...c, ...suite } : c));
		return Promise.resolve();
	}
};

const monter = (double: TDocker = docker, reponseDuSite = 200) => {
	const gestes = creerGestes(double, () => Promise.resolve());
	const releveur = creerReleveur({
		docker: double,
		gestes,
		sites: [{ nom: "formulix", url: "https://formulix.exemple.fr/", app: "formulix-api" }],
		dossier: tmpdir(),
		chercher: () => Promise.resolve(new Response("", { status: reponseDuSite }))
	});

	return creerApp({
		empreinteCle: createHash("sha256").update(CLE).digest("hex"),
		origine: ORIGINE,
		clePush: "cle-publique",
		gestes,
		releveur,
		magasin: creerMagasin(mkdtempSync(join(tmpdir(), "vigie-"))),
		notifier: () => Promise.resolve({ envoyees: 1, echecs: 0 })
	});
};

const lireApps = async (app: ReturnType<typeof monter>): Promise<TApp[]> => {
	const reponse = await app.request("/releve", { headers: AVEC_CLE });

	expect(reponse.status).toBe(200);
	return schemaReleve.parse(await reponse.json()).apps;
};

const jouerGeste = (app: ReturnType<typeof monter>, id: string, geste: string) =>
	app.request(`/apps/${id}/${geste}`, { method: "POST", headers: AVEC_CLE });

beforeEach(() => {
	conteneurs = [API, BASE];
	appels = [];
});

describe("l'accès", () => {
	it.each([
		["GET", "/releve"],
		["POST", "/apps/formulix-api/arreter"],
		["GET", "/push/cle"],
		["POST", "/push/abonnements"]
	])("refuse %s %s sans la clé, ou avec une autre", async (method, chemin) => {
		const app = monter();

		expect((await app.request(chemin, { method })).status).toBe(401);
		expect((await app.request(chemin, { method, headers: { Authorization: "Bearer autre" } })).status).toBe(401);
		expect(appels).toEqual([]);
	});

	it("ne laisse que la PWA lire ses réponses depuis un navigateur", async () => {
		const depuis = async (origine: string) =>
			(await monter().request("/releve", { headers: { ...AVEC_CLE, Origin: origine } })).headers.get(
				"Access-Control-Allow-Origin"
			);

		expect(await depuis(ORIGINE)).toBe(ORIGINE);
		expect(await depuis("https://ailleurs.fr")).not.toBe("https://ailleurs.fr");
	});
});

describe("l'état des apps", () => {
	it("range les conteneurs sous leur projet Compose", async () => {
		const [formulix] = await lireApps(monter());

		expect(formulix).toMatchObject({ id: "formulix-api", nom: "formulix-api", etat: "marche", protegee: false });
		expect(formulix?.conteneurs.map(({ nom }) => nom)).toEqual(["formulix_api", "formulix_db"]);
	});

	it.each([
		["tout est arrêté", "exited", "Exited (0) 3 weeks ago", "arret"],
		["tout redémarre en boucle", "restarting", "Restarting (1) 5 seconds ago", "panne"],
		["le contrôle de santé échoue", "running", "Up 2 hours (unhealthy)", "panne"],
		["le contrôle de santé commence", "running", "Up 2 minutes (health: starting)", "demarre"],
		["il vient de démarrer sans contrôle de santé", "running", "Up 3 seconds", "demarre"],
		["il tourne sans contrôle de santé", "running", "Up 4 days", "marche"]
	])("quand %s", async (_cas, State, Status, attendu) => {
		conteneurs = [{ ...BASE, State, Status }];

		expect((await lireApps(monter()))[0]?.etat).toBe(attendu);
	});

	it("dit en panne une app dont une partie seulement est arrêtée", async () => {
		conteneurs = [API, { ...BASE, State: "exited", Status: "Exited (137) 1 hour ago" }];

		expect((await lireApps(monter()))[0]?.etat).toBe("panne");
	});

	it("nomme une app d'après son dossier, et écarte ce que Compose n'a pas lancé", async () => {
		const orphelin = conteneur({ projet: "formulix-api", service: "vieux", etat: "exited" });

		conteneurs = [
			conteneur({ projet: "26_1_2", service: "minecraft", dossier: "/home/ubuntu/minecraft/26_1_2" }),
			{ ...orphelin, Labels: { "com.docker.compose.project": "formulix-api" } }
		];

		expect((await lireApps(monter())).map(({ id, nom }) => [id, nom])).toEqual([["26_1_2", "minecraft"]]);
	});

	it("répond encore quand Docker ne répond plus", async () => {
		const app = monter({ ...docker, lister: () => Promise.reject(new Error("ECONNREFUSED")) });
		const reponse = await app.request("/releve", { headers: AVEC_CLE });

		expect(await reponse.json()).toMatchObject({ dockerRepond: false, apps: [] });
	});
});

describe("l'état des sites", () => {
	it("dit arrêté, et non en panne, le site d'une app arrêtée exprès", async () => {
		const lireSite = async () => {
			const reponse = await monter(docker, 502).request("/releve", { headers: AVEC_CLE });

			return schemaReleve.parse(await reponse.json()).sites[0]?.etat;
		};

		expect(await lireSite()).toBe("panne");
		conteneurs = conteneurs.map((c) => ({ ...c, State: "exited", Status: "Exited (0) 1 hour ago" }));
		expect(await lireSite()).toBe("arret");
	});
});

describe("les gestes", () => {
	it("relance la base avant l'API qui en dépend", async () => {
		const app = monter();

		expect((await jouerGeste(app, "formulix-api", "relancer")).status).toBe(202);
		await vi.waitFor(() =>
			expect(appels).toEqual([
				"stop id-formulix_api",
				"stop id-formulix_db",
				"start id-formulix_db",
				"start id-formulix_api"
			])
		);
		await vi.waitFor(async () => expect((await lireApps(app))[0]).toMatchObject({ etat: "marche", geste: null }));
	});

	it("arrête, puis démarre une app", async () => {
		const app = monter();

		await jouerGeste(app, "formulix-api", "arreter");
		await vi.waitFor(async () => expect((await lireApps(app))[0]).toMatchObject({ etat: "arret", geste: null }));
		await jouerGeste(app, "formulix-api", "demarrer");
		await vi.waitFor(async () => expect((await lireApps(app))[0]).toMatchObject({ etat: "marche", geste: null }));
	});

	it("refuse un second geste tant que le premier est en cours", async () => {
		const app = monter({ ...docker, agir: () => new Promise(() => {}) });

		await jouerGeste(app, "formulix-api", "relancer");

		expect((await jouerGeste(app, "formulix-api", "arreter")).status).toBe(409);
		expect((await lireApps(app))[0]).toMatchObject({ etat: "demarre", geste: { type: "relancer", echec: null } });
	});

	it("rallume l'app même si un arrêt échoue pendant une relance, et dit l'échec", async () => {
		const app = monter({
			...docker,
			agir: (id, verbe) =>
				verbe === "stop" && id === "id-formulix_db"
					? Promise.reject(new Error("Docker a répondu 500"))
					: docker.agir(id, verbe)
		});

		await jouerGeste(app, "formulix-api", "relancer");
		await vi.waitFor(async () =>
			expect((await lireApps(app))[0]?.geste).toEqual({ type: "relancer", echec: "Docker a répondu 500" })
		);
		expect(appels).toContain("start id-formulix_api");
	});

	it("refuse tout geste sur Vigie, sur une app inconnue, et tout geste inconnu", async () => {
		conteneurs = [...conteneurs, conteneur({ projet: "vigie", service: "agent" })];
		const app = monter();

		expect((await jouerGeste(app, "vigie", "arreter")).status).toBe(403);
		expect((await jouerGeste(app, "inconnue", "arreter")).status).toBe(404);
		expect((await jouerGeste(app, "formulix-api", "supprimer")).status).toBe(404);
		expect(appels).toEqual([]);
	});
});
