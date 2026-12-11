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
