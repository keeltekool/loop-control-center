import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API routes: check Bearer token OR session cookie
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/auth/")) {
    const authHeader = request.headers.get("authorization");
    const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    // Vercel cron sends CRON_SECRET; it only opens the cron routes.
    // READ_API_KEY (Radar Check / Intake) only opens GET on the loop list and a loop's runs.
    const readOnly =
      request.method === "GET" && /^\/api\/loops(\/[^/]+\/runs)?\/?$/.test(pathname);
    const hasBearer =
      !!bearer &&
      (bearer === process.env.API_KEY ||
        (pathname.startsWith("/api/cron/") && bearer === process.env.CRON_SECRET) ||
        (readOnly && !!process.env.READ_API_KEY && bearer === process.env.READ_API_KEY));
    const hasSession =
      request.cookies.get("lcc_session")?.value === "authenticated";

    if (!hasBearer && !hasSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Dashboard pages: check session cookie
  if (pathname === "/" || pathname.startsWith("/dashboard")) {
    // Redirect to login if no session — but the main page IS the dashboard
  }

  // Login page: allow always
  if (pathname === "/login") {
    return NextResponse.next();
  }

  // Protected pages (everything except /login and static assets)
  const isProtected =
    pathname === "/" ||
    pathname.startsWith("/dashboard");

  if (isProtected) {
    const session = request.cookies.get("lcc_session");
    if (session?.value !== "authenticated") {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
