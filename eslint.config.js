import js from "@eslint/js";
import prettier from "eslint-plugin-prettier/recommended";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: ["**/dist/**", "**/dev-dist/**", "**/coverage/**"] },
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		files: ["**/*.{js,ts,tsx}"],
		languageOptions: { ecmaVersion: 2024, globals: globals.es2024 },
		plugins: { "simple-import-sort": simpleImportSort },
		rules: {
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
			"@typescript-eslint/no-explicit-any": "error",
			"@typescript-eslint/no-non-null-assertion": "error",
			"@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
			eqeqeq: ["error", "always"],
			"no-var": "error",
			"prefer-const": "error",
			"no-duplicate-imports": "error",
			"simple-import-sort/imports": "error",
			"simple-import-sort/exports": "error"
		}
	},
	// L'agent et les schémas tournent sous Node : la console y est le journal.
	{
		files: ["apps/agent/**/*.ts", "packages/**/*.ts", "*.js", "*.ts"],
		languageOptions: { globals: globals.node }
	},
	{
		files: ["apps/web/**/*.{ts,tsx}"],
		languageOptions: { globals: globals.browser },
		plugins: { "react-hooks": reactHooks },
		rules: {
			"react-hooks/rules-of-hooks": "error",
			"react-hooks/exhaustive-deps": "error"
		}
	},
	// Les scripts servis tels quels par le site, hors de Vite.
	{
		files: ["apps/web/public/**/*.js"],
		languageOptions: { globals: globals.browser }
	},
	{
		files: ["apps/web/src/sw.ts"],
		languageOptions: { globals: globals.serviceworker }
	},
	prettier
);
