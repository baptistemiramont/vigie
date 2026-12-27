import { type TApp, type TSite } from "@vigie/schemas";

export const ancreApp = ({ id }: TApp): string => `app:${id}`;
export const ancreSite = ({ url }: TSite): string => `site:${url}`;

/** Mène au détail d'une App ou d'un Site, en dépliant ce qui le cache. */
export const allerA = (ancre: string): void => {
	const cible = document.getElementById(ancre);
	const repli = cible?.closest("details");

	if (repli) repli.open = true;
	cible?.scrollIntoView({ block: "center" });
	cible?.focus({ preventScroll: true });
};
