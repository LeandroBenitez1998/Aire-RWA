// Which Blockfrost endpoints the browser may reach through /api/chain. The
// proxy holds the Demeter key, so anything not listed here is refused.
const GET_ROOTS = new Set(["addresses", "txs", "epochs", "blocks", "scripts", "assets"]);
const POST_PATHS = new Set(["tx/submit", "utils/txs/evaluate"]);
const SEGMENT = /^[A-Za-z0-9_]+$/;

export function isAllowedChainPath(method: string, path: string): boolean {
  const segments = path.split("/");
  if (!segments.every((s) => SEGMENT.test(s))) return false;
  if (method === "GET") return GET_ROOTS.has(segments[0]!);
  if (method === "POST") return POST_PATHS.has(path);
  return false;
}

// The hosted demo's own proxy (same allowlist, holds its own key). A fresh
// clone without DEMETER_API_KEY reads preprod through it, so the demo runs
// with no configuration.
const HOSTED_CHAIN_PROXY = "https://aire-rwa.vercel.app/api/chain";

/** Where /api/chain forwards <path><search>: Demeter when a key is set, else the hosted proxy. */
export function chainUpstream(key: string | undefined, path: string, search: string): string {
  const k = key?.trim();
  return k
    ? `https://${k}.cardano-preprod.blockfrost-m1.demeter.run/api/v0/${path}${search}`
    : `${HOSTED_CHAIN_PROXY}/${path}${search}`;
}
