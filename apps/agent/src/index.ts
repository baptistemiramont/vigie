import { serve } from "@hono/node-server";

import sites from "../../../sites.json" with { type: "json" };
import { creerApp } from "./app";
import { lireConfig } from "./config";
import { creerDocker } from "./docker";
import { creerGestes } from "./gestes";
import { creerMagasin } from "./magasin";
import { creerNotifier } from "./push";
import { creerReleveur } from "./releve";
import { surveiller } from "./surveillance";

const config = lireConfig(process.env);
const docker = creerDocker(config.dockerUrl);
const gestes = creerGestes(docker);
const magasin = creerMagasin(config.dossier);
const notifier = creerNotifier(config.push, magasin);
const releveur = creerReleveur({ docker, gestes, sites, dossier: config.dossier });
const app = creerApp({
	empreinteCle: config.empreinteCle,
	origine: config.origine,
	clePush: config.push.clePublique,
	gestes,
	releveur,
	magasin,
	notifier
});

const cesser = surveiller(releveur, magasin, notifier);
const serveur = serve({ fetch: app.fetch, port: config.port }, ({ port }) => console.log(`Vigie écoute sur ${port}`));

const quitter = (): void => {
	cesser();
	serveur.close();
	void gestes.finir().then(() => process.exit(0));
};

process.on("SIGTERM", quitter);
process.on("SIGINT", quitter);
