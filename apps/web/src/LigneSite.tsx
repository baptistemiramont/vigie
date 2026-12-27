import { type TSite } from "@vigie/schemas";

import { ancreSite } from "./ancres";
import { Etat, LIBELLES_SITE } from "./Etat";

export const LigneSite = ({ site }: { site: TSite }) => (
	<li
		id={ancreSite(site)}
		tabIndex={-1}
	>
		<a
			href={site.url}
			target="_blank"
			rel="noreferrer"
		>
			{/* En panne, il passe devant à côté des apps, dont l'une porte souvent son nom. */}
			{site.etat === "panne" ? `Site ${site.nom}` : site.nom}
		</a>
		{site.etat === "panne" && <small>{site.detail}</small>}
		<Etat
			etat={site.etat}
			libelle={LIBELLES_SITE[site.etat]}
		/>
	</li>
);
