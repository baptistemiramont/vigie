/**
 * Génère la clé d'accès et les clés des push, et range ce que l'agent en garde dans le secret ENV_VARS du
 * dépôt, ou avec --local dans le .env de l'agent, pour le développement. La clé d'accès s'affiche une fois, à coller dans la PWA : seule son empreinte est gardée.
 */
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

import webpush from "web-push";

const cle = randomBytes(32).toString("base64url");
const { publicKey, privateKey } = webpush.generateVAPIDKeys();
const environnement = [
	`CLE_EMPREINTE=${createHash("sha256").update(cle).digest("hex")}`,
	`VAPID_CLE_PUBLIQUE=${publicKey}`,
	`VAPID_CLE_PRIVEE=${privateKey}`
].join("\n");

if (process.argv.includes("--local")) {
	writeFileSync(".env", `${environnement}\nORIGINE_PWA=http://localhost:5174\n`, { mode: 0o600 });
} else {
	const { status } = spawnSync("gh", ["secret", "set", "ENV_VARS", "-R", "baptistemiramont/vigie"], {
		input: environnement,
		stdio: ["pipe", "inherit", "inherit"]
	});

	if (status !== 0) process.exit(1);
}

console.log(`\nLa clé d'accès, à garder dans ton gestionnaire de mots de passe :\n\n${cle}\n`);
