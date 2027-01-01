import { NextRequest } from "next/server";
import { access } from "@/access";
import { ACCESS_COOKIE } from "@/core/cookie";
import { callGateway, failure, signedOut, wrongOrigin } from "@/core/server";

const PREFIX = "/api/gateway/";
const ROUTES = access.routes.map((route) => new RegExp(`^${route.replace(/:\w+/g, "[A-Za-z0-9-]{1,64}")}$`));

/** The only way from the browser to the backend: signed-in staff, and only the routes this website uses. */
async function handle(request: NextRequest) {
  const path = request.nextUrl.pathname.slice(PREFIX.length);
  if (!ROUTES.some((route) => route.test(`${request.method} ${path}`))) return failure(404, "NOT_FOUND", "Not found.");
  const read = request.method === "GET";
  const wrong = read ? undefined : wrongOrigin(request);
  if (wrong) return wrong;
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return signedOut();
  return callGateway(request, path + request.nextUrl.search, {
    method: request.method,
    token,
    body: read ? undefined : await request.text(),
  });
}
export { handle as GET, handle as PATCH, handle as POST, handle as PUT };
