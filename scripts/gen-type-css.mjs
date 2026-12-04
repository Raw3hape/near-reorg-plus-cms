// Writes src/styles/type.css from src/design-system/type.ts, the one source of truth for the site's type. `npm run tokens`.
import fs from "node:fs";
import path from "node:path";
import { typeCss } from "../src/design-system/type.ts";

const out = path.resolve(import.meta.dirname, "../src/styles/type.css");
fs.writeFileSync(out, typeCss());
console.log("wrote", path.relative(process.cwd(), out));
