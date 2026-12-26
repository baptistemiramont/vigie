import { createHash, timingSafeEqual } from "node:crypto";

import { schemaAbonnement, schemaGeste } from "@vigie/schemas";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";

import { estProtegee } from "./apps";
import { type TGestes } from "./gestes";
import { type TMagasin } from "./magasin";
import { type TNotifier } from "./push";
import { type TReleveur } from "./releve";

type TDependances = {
	empreinteCle: string;
	/** L'origine de la PWA, la seule dont un navigateur lit les réponses. */
	origine: string;
	clePush: string;
	gestes: TGestes;
	releveur: TReleveur;
	magasin: TMagasin;
	notifier: TNotifier;
};

export const creerApp = ({ empreinteCle, origine, clePush, gestes, releveur, magasin, notifier }: TDependances) => {
	const attendue = Buffer.from(empreinteCle, "hex");
	const estLaCle = (entete: string | undefined): boolean => {
		const cle = /^Bearer (.+)$/.exec(entete ?? "")?.[1];

		return cle !== undefined && timingSafeEqual(createHash("sha256").update(cle).digest(), attendue);
	};
	const app = new Hono();

	app.onError((erreur, c) => {
		if (erreur instanceof HTTPException) return c.json({ message: erreur.message }, erreur.status);
		console.error(erreur);
		return c.json({ message: "L'agent a rencontré une erreur." }, 500);
	});
	app.notFound((c) => c.json({ message: "Cette adresse n'existe pas." }, 404));

	// La seule route ouverte : le déploiement et le Guet y voient que l'agent répond, rien de plus.
	app.get("/sante", (c) => c.body(null, 204));

	// Avant la clé : le navigateur demande la permission (OPTIONS) sans l'envoyer.
	app.use(cors({ origin: origine, allowHeaders: ["Authorization", "Content-Type"], maxAge: 86_400 }));
	app.use(async (c, suite) => {
		if (!estLaCle(c.req.header("Authorization"))) {
			throw new HTTPException(401, { message: "Cette clé n'ouvre pas Vigie." });
		}
		c.header("Cache-Control", "no-store");
		await suite();
	});
	app.use(bodyLimit({ maxSize: 10_000 }));

	app.get("/releve", async (c) => c.json(await releveur.lire()));

	app.post("/apps/:id/:geste", async (c) => {
		const id = c.req.param("id");
		const geste = schemaGeste.safeParse(c.req.param("geste"));

		if (!geste.success) throw new HTTPException(404, { message: "Ce geste n'existe pas." });
		if (estProtegee(id)) throw new HTTPException(403, { message: "Vigie ne se pilote pas elle-même." });
		if (!(await releveur.lire()).apps.some((connue) => connue.id === id)) {
			throw new HTTPException(404, { message: "Cette app n'est pas sur le VPS." });
		}
		if (!gestes.lancer(id, geste.data)) {
			throw new HTTPException(409, { message: "Un geste est déjà en cours sur cette app." });
		}
		return c.body(null, 202);
	});

	app.get("/push/cle", (c) => c.json({ cle: clePush }));

	app.post("/push/abonnements", async (c) => {
		const abonnement = schemaAbonnement.safeParse(await c.req.json().catch(() => null));

		if (!abonnement.success) throw new HTTPException(422, { message: "Cet abonnement est illisible." });
		magasin.abonner(abonnement.data);
		return c.body(null, 204);
	});

	app.post("/push/desabonnement", async (c) => {
		const abonnement = schemaAbonnement.pick({ endpoint: true }).safeParse(await c.req.json().catch(() => null));

		if (!abonnement.success) throw new HTTPException(422, { message: "Cet abonnement est illisible." });
		magasin.desabonner(abonnement.data.endpoint);
		return c.body(null, 204);
	});

	app.post("/push/essai", async (c) => {
		const { envoyees } = await notifier({ titre: "Vigie veille", corps: "Les alertes arrivent bien ici." });

		if (envoyees === 0) throw new HTTPException(502, { message: "Aucun appareil n'a reçu la notification." });
		return c.body(null, 204);
	});

	return app;
};
