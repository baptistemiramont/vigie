import { type TNotification } from "@vigie/schemas";
import webpush, { WebPushError } from "web-push";

import { type TConfig } from "./config";
import { type TMagasin } from "./magasin";

export type TBilan = { envoyees: number; echecs: number };
export type TNotifier = (notification: TNotification) => Promise<TBilan>;

/** Une alerte qui n'a pas joint l'appareil sous douze heures n'a plus d'intérêt. */
const DUREE_DE_VIE_SECONDES = 12 * 60 * 60;

/** Envoie une notification à chaque appareil abonné, et oublie ceux que le service de push dit désabonnés. */
export const creerNotifier =
	(push: TConfig["push"], magasin: TMagasin): TNotifier =>
	async (notification) => {
		const bilan: TBilan = { envoyees: 0, echecs: 0 };

		await Promise.all(
			magasin.abonnements().map(async (abonnement) => {
				try {
					await webpush.sendNotification(abonnement, JSON.stringify(notification), {
						TTL: DUREE_DE_VIE_SECONDES,
						urgency: "high",
						timeout: 15_000,
						vapidDetails: { subject: push.sujet, publicKey: push.clePublique, privateKey: push.clePrivee }
					});
					bilan.envoyees += 1;
				} catch (erreur) {
					const statut = erreur instanceof WebPushError ? erreur.statusCode : null;

					// 403 : l'appareil s'est abonné avec les clés d'avant, la PWA le réabonne à sa prochaine ouverture.
					if (statut === 403 || statut === 404 || statut === 410)
						return magasin.desabonner(abonnement.endpoint);
					console.error(`Notification refusée par le service de push (${statut ?? "sans réponse"})`);
					bilan.echecs += 1;
				}
			})
		);

		return bilan;
	};
