/**
 * Applique le thème choisi sur cet appareil. Un script à part, chargé avant l'application : la page s'afficherait
 * sinon un instant dans le thème du système. src/theme.ts garde le choix, puis annonce le changement :
 * la clé, les valeurs et le nom de l'événement sont les mêmes des deux côtés.
 */
(() => {
	// Les couleurs de la barre d'état, une par thème, telles qu'index.html les donne.
	const barres = [...document.querySelectorAll('meta[name="theme-color"]')];
	const duSysteme = new Map(barres.map((barre) => [barre, barre.content]));
	const couleurs = {
		clair: barres.find((barre) => barre.media.includes("light")).content,
		sombre: barres.find((barre) => barre.media.includes("dark")).content
	};

	const appliquer = () => {
		const theme = localStorage.getItem("vigie:theme");
		const force = theme !== null && Object.hasOwn(couleurs, theme);

		if (force) document.documentElement.dataset.theme = theme;
		else delete document.documentElement.dataset.theme;

		for (const barre of barres) barre.content = force ? couleurs[theme] : duSysteme.get(barre);
	};

	appliquer();
	addEventListener("vigie:theme-choisi", appliquer);
})();
