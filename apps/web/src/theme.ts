// Les mêmes que dans public/theme.js, qui ne peut rien importer d'ici.
const THEME_STOCKE = "vigie:theme";
const THEME_CHOISI = "vigie:theme-choisi";

/** « systeme » suit le réglage de l'appareil. */
export const THEMES = ["systeme", "clair", "sombre"] as const;
export type TTheme = (typeof THEMES)[number];

export const lireTheme = (): TTheme => {
	const garde = localStorage.getItem(THEME_STOCKE);

	return THEMES.find((theme) => theme === garde) ?? "systeme";
};

/** Garde le thème sur cet appareil et l'affiche aussitôt : public/theme.js écoute ce changement. */
export const choisirTheme = (theme: TTheme): void => {
	localStorage.setItem(THEME_STOCKE, theme);
	dispatchEvent(new Event(THEME_CHOISI));
};
