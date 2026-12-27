import { type TEtat, type TReleve } from "@vigie/schemas";

import { allerA, ancreApp, ancreSite } from "./ancres";
import { LIBELLES, LIBELLES_SITE } from "./Etat";

type TCarre = { ancre: string; nom: string; etat: TEtat; libelle: string };

const Groupe = ({ titre, carres }: { titre: string; carres: TCarre[] }) => (
	<section>
		<h2>
			{titre} <small>{carres.length}</small>
		</h2>
		<ul>
			{carres.map(({ ancre, nom, etat, libelle }) => (
				<li key={ancre}>
					<button
						type="button"
						className={`carre ${etat}`}
						title={nom}
						aria-label={`${nom} : ${libelle}`}
						onClick={() => allerA(ancre)}
					/>
				</li>
			))}
		</ul>
	</section>
);

/** Un carré sans nom par App et par Site : l'ensemble se lit d'un coup d'œil, le nom vient au toucher. */
export const Trame = ({ releve: { dockerRepond, apps, sites } }: { releve: TReleve }) => (
	<div className="trame">
		{dockerRepond ? (
			<Groupe
				titre="Apps"
				carres={apps.map((app) => ({
					ancre: ancreApp(app),
					nom: app.nom,
					etat: app.etat,
					libelle: LIBELLES[app.etat]
				}))}
			/>
		) : (
			<section>
				<h2>Apps</h2>
				<p>Leur état est inconnu tant que Docker ne répond pas.</p>
			</section>
		)}
		<Groupe
			titre="Sites"
			carres={sites.map((site) => ({
				ancre: ancreSite(site),
				nom: site.nom,
				etat: site.etat,
				libelle: LIBELLES_SITE[site.etat]
			}))}
		/>
	</div>
);
