import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { creerDocker } from "./docker";

/**
 * Le proxy de production (deploy/proxy.nginx) devant le vrai Docker du poste ou du runner, avec un conteneur
 * cobaye. Ce qui passe ici est tout ce qu'un agent compromis pourrait demander.
 */
const CONFIGURATION = fileURLToPath(new URL("../../../deploy/proxy.nginx", import.meta.url));
const COMPOSE = readFileSync(new URL("../../../compose.yml", import.meta.url), "utf8");
/** L'image de la production, lue où elle est choisie. */
const IMAGE = /image: (nginx:\S+)/.exec(COMPOSE)?.[1] ?? "";
const SUFFIXE = process.pid;
const COBAYE = `vigie-cobaye-${SUFFIXE}`;
const PROXY = `vigie-proxy-${SUFFIXE}`;

const docker = (...args: string[]): string => execFileSync("docker", args, { encoding: "utf8" }).trim();
const etatDuCobaye = (): string => docker("inspect", "--format", "{{.State.Status}}", COBAYE);

let url: string;
let cobaye: string;

beforeAll(async () => {
	cobaye = docker("run", "--detach", "--name", COBAYE, IMAGE);
	docker(
		...["run", "--detach", "--name", PROXY, "--publish", "127.0.0.1::2375"],
		...["--read-only", "--tmpfs", "/tmp", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true"],
		...["--volume", `${CONFIGURATION}:/etc/nginx/proxy.nginx:ro`],
		...["--volume", "/var/run/docker.sock:/var/run/docker.sock"],
		...["--entrypoint", "nginx", IMAGE, "-c", "/etc/nginx/proxy.nginx", "-g", "daemon off;"]
	);
	url = `http://${docker("port", PROXY, "2375/tcp")}`;

	for (let essai = 0; essai < 50; essai += 1) {
		if (await fetch(url).catch(() => null)) return;
		await new Promise((suite) => setTimeout(suite, 200));
	}
	throw new Error(`Le proxy ne répond pas : ${docker("logs", PROXY)}`);
}, 120_000);

afterAll(() => {
	docker("rm", "--force", COBAYE, PROXY);
}, 60_000);

describe("le proxy de Docker", () => {
	it("laisse l'agent lister, arrêter et démarrer", async () => {
		const client = creerDocker(url);

		expect((await client.lister()).map(({ Id }) => Id)).toContain(cobaye);

		await client.agir(cobaye, "stop");
		expect(etatDuCobaye()).toBe("exited");
		// Arrêté, il reste dans la liste : c'est ce qui permet de le rallumer.
		expect((await client.lister()).map(({ Id }) => Id)).toContain(cobaye);

		await client.agir(cobaye, "start");
		expect(etatDuCobaye()).toBe("running");
	}, 60_000);

	it.each([
		["GET", "/containers/ID/json", "lire le détail d'un conteneur, et ses secrets"],
		["GET", "/containers/ID/logs?stdout=1", "lire ses journaux"],
		["GET", "/containers/ID/archive?path=/etc", "lire ses fichiers"],
		["POST", "/containers/ID/exec", "y jouer une commande"],
		["POST", "/containers/ID/kill", "le tuer"],
		["DELETE", "/containers/ID", "le supprimer"],
		["GET", "/containers/ID/stop", "l'arrêter par une simple lecture"],
		["POST", "/containers/create", "en créer un"],
		["POST", "/containers/json", "écrire sur la liste"],
		["GET", "/images/json", "lire les images"],
		["GET", "/info", "lire l'état de l'hôte"],
		["POST", "/containers/prune", "supprimer les conteneurs arrêtés"],
		["GET", "/v1.44/containers/ID/json", "passer par une version de l'API"]
	])("refuse %s %s : %s", async (method, chemin) => {
		const reponse = await fetch(url + chemin.replace("ID", cobaye), { method });

		expect(reponse.status).toBe(403);
		expect(etatDuCobaye()).toBe("running");
	});
});
