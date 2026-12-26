import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/index.ts"],
	format: ["esm"],
	target: "es2022",
	platform: "node",
	// Le paquet de schémas est du TypeScript brut, sans build : il entre dans le bundle.
	noExternal: ["@vigie/schemas"],
	sourcemap: true,
	clean: true
});
