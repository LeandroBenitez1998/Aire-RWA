import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

// ponytail: deterministic tests only; add an `agents` block (AI Gateway model) for agent.act flows.
export default {
  targets: [
    {
      engine: web(),
      app: { url: process.env.APP_URL ?? "http://localhost:3000" },
    },
  ],
} satisfies E2EConfig;
