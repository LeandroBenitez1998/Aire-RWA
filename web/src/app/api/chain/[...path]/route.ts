import { chainUpstream, isAllowedChainPath } from "@/lib/chain-proxy";

// Server-side proxy to Demeter's Blockfrost API for preprod, so the browser
// never sees DEMETER_API_KEY (set it in web/.env.local). Without a key it
// forwards to the hosted demo's proxy, so a fresh clone runs unconfigured.
type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context): Promise<Response> {
  const path = (await params).path.join("/");
  if (!isAllowedChainPath(request.method, path)) {
    return Response.json({ error: "endpoint not allowed" }, { status: 403 });
  }
  const { search } = new URL(request.url);
  const upstream = await fetch(chainUpstream(process.env.DEMETER_API_KEY, path, search), {
    method: request.method,
    headers: { "Content-Type": request.headers.get("Content-Type") ?? "application/json" },
    body: request.method === "POST" ? await request.arrayBuffer() : undefined,
    cache: "no-store",
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });
}

export const GET = forward;
export const POST = forward;
