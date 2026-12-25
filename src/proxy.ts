import { NextResponse, type NextRequest } from "next/server";

/** Optimistic gate only; pages re-check the session against the database. */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("aiq_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/learn/:path*", "/draw/:path*", "/welcome"] };
