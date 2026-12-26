import { abonner, desabonner, essayerPush, lireClePush } from "./agent";

/** Safari ne donne les push qu'à une application installée sur l'écran d'accueil. */
export const alertesPossibles = (): boolean => "serviceWorker" in navigator && "PushManager" in window;

const lireAbonnement = async (): Promise<PushSubscription | null> =>
	(await navigator.serviceWorker.ready).pushManager.getSubscription();

const enBase64Url = (octets: ArrayBuffer | null): string =>
	btoa(String.fromCharCode(...new Uint8Array(octets ?? new ArrayBuffer(0))))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");

const sAbonner = async (cle: string): Promise<PushSubscription> =>
	(await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle });

/**
 * Dit si l'appareil est abonné, et le redit à l'agent, qui a pu l'oublier. Un abonnement pris avec les clés d'avant
 * ne reçoit plus rien : il se refait.
 */
export const verifierAlertes = async (): Promise<boolean> => {
	let abonnement = await lireAbonnement();

	if (!abonnement) return false;

	const cle = await lireClePush();

	if (enBase64Url(abonnement.options.applicationServerKey) !== cle) {
		await abonnement.unsubscribe();
		abonnement = await sAbonner(cle);
	}
	await abonner(abonnement.toJSON());
	return true;
};

export const activerAlertes = async (): Promise<void> => {
	if ((await Notification.requestPermission()) !== "granted") {
		throw new Error("Les notifications sont refusées dans les réglages de l'appareil.");
	}

	await abonner((await sAbonner(await lireClePush())).toJSON());
	await essayerPush();
};

export const couperAlertes = async (): Promise<void> => {
	const abonnement = await lireAbonnement();

	if (!abonnement) return;
	await desabonner(abonnement.endpoint);
	await abonnement.unsubscribe();
};
