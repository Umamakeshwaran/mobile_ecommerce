// Scripts read .env files exactly the way the site does, including quotes and \$.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });
