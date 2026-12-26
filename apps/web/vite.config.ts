import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** GitHub Pages sert le dépôt sous son nom. */
const BASE = "/vigie/";

const AGENT = { production: "https://vigie-api.baptistemiramont.fr", development: "http://localhost:3300" };

export default defineConfig(({ mode }) => {
	// Lue par le code et par la CSP d'index.html.
	process.env.VITE_AGENT_URL ??= mode === "production" ? AGENT.production : AGENT.development;

	return {
		base: BASE,
		plugins: [
			react(),
			VitePWA({
				strategies: "injectManifest",
				srcDir: "src",
				filename: "sw.ts",
				injectRegister: false,
				// Les icônes se génèrent depuis public/favicon.svg (pwa-assets.config.ts), leurs liens sont dans index.html.
				pwaAssets: { config: true, injectThemeColor: false, includeHtmlHeadLinks: false },
				manifest: {
					id: BASE,
					name: "Vigie",
					short_name: "Vigie",
					description: "L'état des services de mon VPS",
					lang: "fr",
					start_url: BASE,
					scope: BASE,
					display: "standalone",
					theme_color: "#14171a",
					background_color: "#14171a"
				},
				injectManifest: { globPatterns: ["**/*.{js,css,html,svg,png,ico}"] }
			})
		],
		server: { port: 5174, strictPort: true }
	};
});
