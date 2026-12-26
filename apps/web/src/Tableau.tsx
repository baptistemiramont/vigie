import { useQuery } from "@tanstack/react-query";
import { estEnCours, type TReleve } from "@vigie/schemas";
import { useEffect } from "react";

import { ErreurAgent, lireReleve } from "./agent";
import { Alertes } from "./Alertes";
import { CarteApp } from "./CarteApp";
import { Etat } from "./Etat";
import { duree, heure, octets, pourcent } from "./formats";
import { SelecteurTheme } from "./SelecteurTheme";

/** Rapide pendant un Geste, pour en voir la fin ; tranquille sinon. */
const rythme = (releve: TReleve | undefined): number =>
	releve?.apps.some(({ geste }) => estEnCours(geste)) ? 2_000 : 10_000;

const resumer = ({ dockerRepond, apps, sites }: TReleve): string => {
	if (!dockerRepond) return "Docker ne répond plus";

	const pannes = [...apps, ...sites].filter(({ etat }) => etat === "panne").length;

	if (pannes > 0) return pannes === 1 ? "1 panne en cours" : `${pannes} pannes en cours`;
	// Une app qui redémarre en boucle passe par là entre deux chutes : rien ne dit encore qu'elle va bien.
	return apps.some(({ etat }) => etat === "demarre") ? "Démarrage en cours" : "Tout va bien";
};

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
				<div className={error ? "perime" : undefined}>
					<section
						aria-label="VPS"
						className="jauges"
					>
						<Jauge
							nom="Disque"
							valeur={releve.vps.disque.pourcent}
							detail={`${octets(releve.vps.disque.utilise)} sur ${octets(releve.vps.disque.total)}`}
						/>
						<Jauge
							nom="Mémoire"
							valeur={releve.vps.memoire.pourcent}
							detail={`${octets(releve.vps.memoire.utilise)} sur ${octets(releve.vps.memoire.total)}`}
						/>
						<Jauge
							nom="Processeur"
							valeur={releve.vps.charge}
							detail="Charge sur 1 minute"
						/>
					</section>

					<section>
						<h2>Apps</h2>
						{releve.dockerRepond ? (
							<ul className="cartes">
								{releve.apps.map((app) => (
									<CarteApp
										key={app.id}
										app={app}
										joignable={!error}
									/>
								))}
							</ul>
						) : (
							<p>Leur état est inconnu tant que Docker ne répond pas.</p>
						)}
					</section>

					<section>
						<h2>Sites</h2>
						<ul className="lignes">
							{releve.sites.map(({ nom, url, etat, detail }) => (
								<li key={url}>
									<a
										href={url}
										target="_blank"
										rel="noreferrer"
									>
										{nom}
									</a>
									{etat === "panne" && <small>{detail}</small>}
									<Etat
										etat={etat}
										libelle={etat === "arret" ? "Arrêté" : undefined}
									/>
								</li>
							))}
						</ul>
					</section>
				</div>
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
