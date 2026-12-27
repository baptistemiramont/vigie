import { useMutation, useQueryClient } from "@tanstack/react-query";
import { estEnCours, type TApp, type TGeste } from "@vigie/schemas";
import { useRef } from "react";

import { jouerGeste } from "./agent";
import { ancreApp } from "./ancres";
import { Etat } from "./Etat";

const GESTES: Record<TGeste, { verbe: string; enCours: string; consequence: string }> = {
	relancer: { verbe: "Relancer", enCours: "Relance…", consequence: "Elle sera coupée quelques instants." },
	demarrer: { verbe: "Démarrer", enCours: "Démarrage…", consequence: "Tous ses conteneurs démarreront." },
	arreter: {
		verbe: "Arrêter",
		enCours: "Arrêt…",
		consequence: "Elle restera arrêtée jusqu'à son prochain démarrage."
	}
};

type TCarteAppProps = {
	app: TApp;
	/** Faux quand l'agent ne répond plus : un Geste ne partirait pas. */ joignable: boolean;
};

const BoutonGeste = ({ app, geste, bloque }: { app: TApp; geste: TGeste; bloque: boolean }) => {
	const dialogue = useRef<HTMLDialogElement>(null);
	const requetes = useQueryClient();
	const jeu = useMutation({
		mutationFn: () => jouerGeste(app.id, geste),
		onSettled: () => requetes.invalidateQueries({ queryKey: ["releve"] })
	});
	const { verbe, consequence } = GESTES[geste];

	return (
		<>
			<button
				type="button"
				disabled={bloque || jeu.isPending}
				onClick={() => dialogue.current?.showModal()}
			>
				{verbe}
			</button>
			{jeu.error && (
				<p
					role="alert"
					className="erreur"
				>
					{jeu.error.message}
				</p>
			)}
			<dialog
				ref={dialogue}
				aria-label={`${verbe} ${app.nom}`}
			>
				<h3>
					{verbe} {app.nom} ?
				</h3>
				<p>{consequence}</p>
				<div className="actions">
					<button
						type="button"
						onClick={() => dialogue.current?.close()}
					>
						Annuler
					</button>
					<button
						type="button"
						className={geste === "arreter" ? "danger" : "principal"}
						onClick={() => {
							dialogue.current?.close();
							jeu.mutate();
						}}
					>
						{verbe}
					</button>
				</div>
			</dialog>
		</>
	);
};

export const CarteApp = ({ app, joignable }: TCarteAppProps) => {
	const enCours = app.geste && estEnCours(app.geste) ? app.geste.type : null;
	const gestes: TGeste[] = app.etat === "arret" ? ["demarrer"] : ["relancer", "arreter"];

	return (
		<li
			id={ancreApp(app)}
			tabIndex={-1}
			className="carte"
		>
			<div className="tete">
				<h3>{app.nom}</h3>
				<Etat
					etat={app.etat}
					libelle={enCours ? GESTES[enCours].enCours : undefined}
				/>
			</div>
			<ul className="conteneurs">
				{app.conteneurs.map(({ nom, etat, detail }) => (
					<li key={nom}>
						<span className={`point ${etat}`} />
						{nom}
						<small>{detail}</small>
					</li>
				))}
			</ul>
			{app.geste?.echec && (
				<p className="erreur">
					{GESTES[app.geste.type].verbe} a échoué : {app.geste.echec}
				</p>
			)}
			{!app.protegee && (
				<div className="actions">
					{gestes.map((geste) => (
						<BoutonGeste
							key={geste}
							app={app}
							geste={geste}
							bloque={!joignable || enCours !== null}
						/>
					))}
				</div>
			)}
		</li>
	);
};
