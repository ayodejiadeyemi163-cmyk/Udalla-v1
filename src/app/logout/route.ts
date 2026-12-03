import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser, revokeUserSessions } from "@/lib/session";

/**
 * Logout. The profile's session version is bumped before the cookie is cleared,
 * so a copy of the cookie held anywhere else stops working too.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (user) await revokeUserSessions(user.id);

  await clearSessionCookie();
  return NextResponse.redirect(new URL("/", request.url));
}
