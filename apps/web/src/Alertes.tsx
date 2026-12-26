import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { activerAlertes, alertesPossibles, couperAlertes, verifierAlertes } from "./abonnement";

export const Alertes = () => {
	const requetes = useQueryClient();
	const { data: actives } = useQuery({
		queryKey: ["alertes"],
		queryFn: verifierAlertes,
		enabled: import.meta.env.PROD && alertesPossibles()
	});
	const bascule = useMutation({
		mutationFn: () => (actives ? couperAlertes() : activerAlertes()),
		onSettled: () => requetes.invalidateQueries({ queryKey: ["alertes"] })
	});

	if (!alertesPossibles()) {
		return <p>Pour recevoir les alertes sur iPhone, ajoute Vigie à l'écran d'accueil et ouvre-la de là.</p>;
	}

	return (
		<>
			<button
				type="button"
				disabled={bascule.isPending}
				onClick={() => bascule.mutate()}
			>
				{actives ? "Couper les alertes sur cet appareil" : "Recevoir les alertes sur cet appareil"}
			</button>
			{bascule.error && (
				<p
					role="alert"
					className="erreur"
				>
					{bascule.error.message}
				</p>
			)}
		</>
	);
};
