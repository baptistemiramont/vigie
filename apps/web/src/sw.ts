/// <reference lib="webworker" />
/**
 * Le service worker de Vigie : il garde l'application pour l'ouvrir hors ligne, et affiche les alertes. Rien de
 * ce que l'agent répond n'est gardé ici.
 */
import { schemaNotification } from "@vigie/schemas";
import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

declare const self: ServiceWorkerGlobalScope & {
	__WB_MANIFEST: Array<{ url: string; revision: string | null } | string>;
};

void self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html")));

const lireCharge = (donnees: PushMessageData | null) => {
	try {
		return schemaNotification.parse(donnees?.json());
	} catch {
		// Le navigateur exige qu'un push se voie, même illisible.
		return { titre: "Vigie", corps: "Quelque chose a changé sur le VPS." };
	}
};

self.addEventListener("push", (evenement) => {
	const { titre, corps } = lireCharge(evenement.data);

	evenement.waitUntil(
		self.registration.showNotification(titre, {
			body: corps,
			icon: "pwa-192x192.png",
			badge: "pwa-64x64.png",
			lang: "fr"
		})
	);
});

self.addEventListener("notificationclick", (evenement) => {
	evenement.notification.close();
	evenement.waitUntil(
		(async () => {
			const [fenetre] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });

			await (fenetre ? fenetre.focus() : self.clients.openWindow(self.registration.scope));
		})()
	);
});
