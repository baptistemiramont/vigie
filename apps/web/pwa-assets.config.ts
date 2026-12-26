import { defineConfig, minimal2023Preset as preset } from "@vite-pwa/assets-generator/config";

// L'icône source porte déjà son fond : aucune marge ajoutée, les PNG la reprennent bord à bord.
export default defineConfig({
	headLinkOptions: {
		preset: "2023"
	},
	preset: {
		...preset,
		transparent: { ...preset.transparent, padding: 0 },
		maskable: { ...preset.maskable, padding: 0 },
		apple: { ...preset.apple, padding: 0 }
	},
	images: ["public/favicon.svg"]
});
