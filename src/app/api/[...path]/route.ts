/**
 * Relais vers l'API Django quand API_PROXY_TARGET est défini (ex. https://api.lanfialink.com) :
 * le navigateur appelle /api/... sur le dashboard lui-même, donc pas de CORS à ouvrir côté serveur
 * pour tester un dashboard local contre l'API déployée. Sans API_PROXY_TARGET : 404.
 */
import type { NextRequest } from "next/server";

const TARGET = (process.env.API_PROXY_TARGET || "").replace(/\/+$/, "");

// En-têtes propres à la connexion entre navigateur et dashboard, à ne pas retransmettre
const HOP_HEADERS = ["host", "connection", "content-length", "accept-encoding", "origin", "referer", "cookie"];

async function relay(req: NextRequest) {
  if (!TARGET) return new Response("Relais API désactivé (API_PROXY_TARGET non défini).", { status: 404 });
  const url = new URL(req.url);
  const headers = new Headers(req.headers);
  HOP_HEADERS.forEach((h) => headers.delete(h));
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const upstream = await fetch(`${TARGET}${url.pathname}${url.search}`, {
    method: req.method, headers, body: hasBody ? await req.arrayBuffer() : undefined, redirect: "manual", cache: "no-store",
  });
  const out = new Headers(upstream.headers);
  ["content-encoding", "content-length", "transfer-encoding", "connection"].forEach((h) => out.delete(h));
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

export { relay as GET, relay as POST, relay as PUT, relay as PATCH, relay as DELETE, relay as OPTIONS };
