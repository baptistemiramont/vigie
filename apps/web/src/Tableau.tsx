import { useQuery } from "@tanstack/react-query";
import { estEnCours, type TReleve } from "@vigie/schemas";
import { useEffect, useState } from "react";

import { passerDevant, resumer } from "./accueil";
import { ErreurAgent, lireReleve } from "./agent";
import { Alertes } from "./Alertes";
import { CarteApp } from "./CarteApp";
import { duree, heure, octets, pourcent } from "./formats";
import { LigneSite } from "./LigneSite";
import { SelecteurTheme } from "./SelecteurTheme";
import { Trame } from "./Trame";

/** Rapide pendant un Geste, pour en voir la fin ; tranquille sinon. */
const rythme = (releve: TReleve | undefined): number =>
	releve?.apps.some(({ geste }) => estEnCours(geste)) ? 2_000 : 10_000;

const Jauge = ({ nom, valeur, detail }: { nom: string; valeur: number; detail: string }) => (
	<div className="jauge">
		<div>
			<span>{nom}</span>
			<strong>{pourcent(valeur)}</strong>
		</div>
		<meter
			min={0}
			max={100}
			high={90}
			optimum={0}
			value={Math.min(valeur, 100)}
			aria-label={nom}
		/>
		<small>{detail}</small>
	</div>
);

const Releve = ({ releve, joignable }: { releve: TReleve; joignable: boolean }) => {
	const [dernier, setDernier] = useState(() => ({ releve, devant: passerDevant(releve) }));

	// Ce qui passe devant dépend aussi du relevé d'avant : il se recalcule à chaque relevé neuf, avant l'affichage.
	if (dernier.releve !== releve) setDernier({ releve, devant: passerDevant(releve, dernier.devant) });

	const { devant } = dernier;
	const { dockerRepond, apps, sites, vps } = releve;
	const appsDevant = apps.filter(({ id }) => devant.apps.has(id));
	const autresApps = apps.filter(({ id }) => !devant.apps.has(id));
	const sitesDevant = sites.filter(({ url }) => devant.sites.has(url));
	const autresSites = sites.filter(({ url }) => !devant.sites.has(url));
	const disque = (
		<Jauge
			nom="Disque"
			valeur={vps.disque.pourcent}
			detail={`${octets(vps.disque.utilise)} sur ${octets(vps.disque.total)}`}
		/>
	);
	const cartes = (liste: typeof apps) => (
		<ul className="cartes">
			{liste.map((app) => (
				<CarteApp
					key={app.id}
					app={app}
					joignable={joignable}
				/>
			))}
		</ul>
	);
	const lignes = (liste: typeof sites) => (
		<ul className="lignes">
			{liste.map((site) => (
				<LigneSite
					key={site.url}
					site={site}
				/>
			))}
		</ul>
	);

	return (
		<div className={joignable ? undefined : "perime"}>
			{(appsDevant.length > 0 || sitesDevant.length > 0 || devant.disque) && (
				<section
					aria-label="Ce qui ne va pas"
					className="devant"
				>
					{appsDevant.length > 0 && cartes(appsDevant)}
					{sitesDevant.length > 0 && lignes(sitesDevant)}
					{devant.disque && disque}
				</section>
			)}

			<Trame releve={releve} />

			<section
				aria-label="VPS"
				className="jauges"
			>
				{!devant.disque && disque}
				<Jauge
					nom="Mémoire"
					valeur={vps.memoire.pourcent}
					detail={`${octets(vps.memoire.utilise)} sur ${octets(vps.memoire.total)}`}
				/>
				<Jauge
					nom="Processeur"
					valeur={vps.charge}
					detail="Charge sur 1 minute"
				/>
			</section>

			{(autresApps.length > 0 || autresSites.length > 0) && (
				<details>
					<summary>{dockerRepond ? "Détail des apps et des sites" : "Détail des sites"}</summary>
					{autresApps.length > 0 && (
						<section>
							<h2>Apps</h2>
							{cartes(autresApps)}
						</section>
					)}
					{autresSites.length > 0 && (
						<section>
							<h2>Sites</h2>
							{lignes(autresSites)}
						</section>
					)}
				</details>
			)}
		</div>
	);
};

export const Tableau = ({ quitter }: { quitter: () => void }) => {
	const { data: releve, error } = useQuery({
		queryKey: ["releve"],
		queryFn: () => lireReleve(),
		refetchInterval: ({ state }) => rythme(state.data)
	});
	const cleRefusee = error instanceof ErreurAgent && error.statut === 401;

	useEffect(() => {
		if (cleRefusee) quitter();
	}, [cleRefusee, quitter]);

	return (
		<main>
			<header>
				<h1>{error ? "Injoignable" : releve ? resumer(releve) : "Relevé en cours…"}</h1>
				{releve && (
					<p>
						Relevé à {heure(releve.date)}, VPS allumé depuis {duree(releve.vps.allumeDepuisSecondes)}
					</p>
				)}
			</header>

			{error && (
				<p
					role="alert"
					className="bandeau"
				>
					{error.message}
					{releve && " Ce qui suit date du dernier relevé."}
				</p>
			)}

			{releve && (
				<Releve
					releve={releve}
					joignable={!error}
				/>
			)}

			<footer>
				<SelecteurTheme />
				<Alertes />
				<button
					type="button"
					onClick={quitter}
				>
					Oublier la clé sur cet appareil
				</button>
			</footer>
		</main>
	);
};
