import { isAllowedChainPath } from "@/lib/chain-proxy";

// Server-side proxy to Demeter's Blockfrost API for preprod, so the browser
// never sees DEMETER_API_KEY (set it in web/.env.local).
type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context): Promise<Response> {
  const path = (await params).path.join("/");
  if (!isAllowedChainPath(request.method, path)) {
    return Response.json({ error: "endpoint not allowed" }, { status: 403 });
  }
  const key = process.env.DEMETER_API_KEY;
  if (!key) return Response.json({ error: "DEMETER_API_KEY not configured" }, { status: 500 });

  const { search } = new URL(request.url);
  const upstream = await fetch(
    `https://${key}.cardano-preprod.blockfrost-m1.demeter.run/api/v0/${path}${search}`,
    {
      method: request.method,
      headers: { "Content-Type": request.headers.get("Content-Type") ?? "application/json" },
      body: request.method === "POST" ? await request.arrayBuffer() : undefined,
      cache: "no-store",
    },
  );
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });
}

export const GET = forward;
export const POST = forward;
