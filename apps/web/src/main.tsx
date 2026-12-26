import "./vigie.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { ErreurAgent } from "./agent";
import { Vigie } from "./Vigie";

const requetes = new QueryClient({
	defaultOptions: {
		// Une clé refusée le restera ; une coupure, non.
		queries: { retry: (essais, erreur) => !(erreur instanceof ErreurAgent) && essais < 1 }
	}
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
	void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}

const racine = document.getElementById("racine");

if (racine) {
	createRoot(racine).render(
		<StrictMode>
			<QueryClientProvider client={requetes}>
				<Vigie />
			</QueryClientProvider>
		</StrictMode>
	);
}
