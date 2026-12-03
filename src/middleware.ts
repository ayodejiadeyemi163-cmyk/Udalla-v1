import { NextResponse, type NextRequest } from "next/server";
import { sessionSecret } from "@/lib/env";
import {
  SESSION_COOKIE,
  SESSION_IDLE_MS,
  SESSION_TTL_MS,
  VISITOR_COOKIE,
  signSession,
  verifySession,
} from "@/lib/session-token";

const VISITOR_MAX_AGE = 60 * 60 * 24 * 30;
const PROTECTED = ["/dashboard", "/admin", "/lawyer"];

function buildCsp(nonce: string): string {
  const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
    : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

function crossOriginRequest(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return false;

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return true;
    } catch {
      return true;
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return true;

  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Payment webhooks arrive from the provider with their own signature check.
  if (pathname.startsWith("/api/payments/")) {
    return NextResponse.next();
  }

  if (crossOriginRequest(request)) {
    return new NextResponse("Cross origin request blocked.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const nonce = crypto.randomUUID().replaceAll("-", "");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const visitor = request.cookies.get(VISITOR_COOKIE)?.value;
  const newVisitor = visitor ? null : crypto.randomUUID();
  if (newVisitor) request.cookies.set(VISITOR_COOKIE, newVisitor);

  let response: NextResponse;
  let refreshedToken: string | null = null;

  if (PROTECTED.some((prefix) => pathname.startsWith(prefix))) {
    let payload = null;
    try {
      payload = await verifySession(
        request.cookies.get(SESSION_COOKIE)?.value,
        sessionSecret(),
      );
    } catch {
      payload = null;
    }

    if (!payload) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;
      response = NextResponse.redirect(url);
    } else {
      const now = Date.now();
      if (payload.idleUntil - now < SESSION_IDLE_MS / 2) {
        refreshedToken = await signSession(
          {
            userId: payload.userId,
            expiresAt: payload.expiresAt,
            idleUntil: now + SESSION_IDLE_MS,
            issuedAt: payload.issuedAt,
            version: payload.version,
          },
          sessionSecret(),
        );
      }
      response = NextResponse.next({ request: { headers: requestHeaders } });
    }
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");

  if (newVisitor) {
    response.cookies.set(VISITOR_COOKIE, newVisitor, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VISITOR_MAX_AGE,
    });
  }

  if (refreshedToken) {
    response.cookies.set(SESSION_COOKIE, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
  }

  response.headers.set("X-Robots-Tag", pathname.startsWith("/thank-you") ? "noindex" : "all");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|xml)$).*)",
  ],
};
