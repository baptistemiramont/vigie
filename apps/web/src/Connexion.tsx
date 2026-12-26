import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { garderCle, lireReleve } from "./agent";

export const Connexion = ({ entrer }: { entrer: () => void }) => {
	const [cle, setCle] = useState("");
	const verification = useMutation({
		mutationFn: (essayee: string) => lireReleve(essayee),
		onSuccess: (_releve, essayee) => {
			garderCle(essayee);
			entrer();
		}
	});

	const soumettre = (evenement: FormEvent): void => {
		evenement.preventDefault();
		verification.mutate(cle.trim());
	};

	return (
		<main className="connexion">
			<img
				src={`${import.meta.env.BASE_URL}favicon.svg`}
				alt=""
				width="72"
				height="72"
			/>
			<h1>Vigie</h1>
			<form onSubmit={soumettre}>
				<label htmlFor="cle">Clé d'accès</label>
				<input
					id="cle"
					type="password"
					autoComplete="current-password"
					value={cle}
					onChange={(evenement) => setCle(evenement.target.value)}
					required
				/>
				{verification.error && (
					<p
						role="alert"
						className="erreur"
					>
						{verification.error.message}
					</p>
				)}
				<button
					type="submit"
					className="principal"
					disabled={verification.isPending}
				>
					{verification.isPending ? "Vérification…" : "Entrer"}
				</button>
			</form>
		</main>
	);
};
