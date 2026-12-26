import { useState } from "react";

import { choisirTheme, lireTheme, THEMES, type TTheme } from "./theme";

const LIBELLES: Record<TTheme, string> = { systeme: "Système", clair: "Clair", sombre: "Sombre" };

export const SelecteurTheme = () => {
	const [choisi, setChoisi] = useState(lireTheme);

	return (
		<fieldset className="themes">
			<legend>Thème</legend>
			{THEMES.map((theme) => (
				<label key={theme}>
					<input
						type="radio"
						name="theme"
						checked={theme === choisi}
						onChange={() => {
							choisirTheme(theme);
							setChoisi(theme);
						}}
					/>
					{LIBELLES[theme]}
				</label>
			))}
		</fieldset>
	);
};
