import { NextRequest, NextResponse } from "next/server";
import { access } from "@/access";
import { ACCESS_COOKIE } from "@/core/cookie";
import { whoAmI } from "@/core/me";
import { callGateway, clearTokens, newClock, ok, readTokens, renewTokens, storeTokens, wrongOrigin } from "@/core/server";

/** Who is signed in. */
export async function GET(request: NextRequest) {
  const me = await whoAmI(request);
  return me instanceof NextResponse ? me : ok(me);
}
export async function POST(request: NextRequest) {
  const wrong = wrongOrigin(request);
  if (wrong) return wrong;
  const answer = await callGateway(request, access.signIn, { method: "POST", body: await request.text() });
  if (!answer.ok) return answer;
  const tokens = await readTokens(answer);
  return tokens instanceof NextResponse ? tokens : storeTokens(ok(null), tokens, newClock(tokens));
}
/** Ends the session here and in the backend. */
export async function DELETE(request: NextRequest) {
  const wrong = wrongOrigin(request);
  if (wrong) return wrong;
  let token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) {
    // Signing out needs a token that works, and only then is the session over for everybody.
    const tokens = await renewTokens(request);
    if (!(tokens instanceof NextResponse)) token = tokens.accessToken;
  }
  if (token) await callGateway(request, "staff/auth/logout", { method: "POST", token });
  return clearTokens(ok(null));
}
