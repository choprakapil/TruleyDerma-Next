import { NextResponse } from "next/server";

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Protect all /admin routes except /admin/login and static assets
  const isLoginPath = pathname === "/admin/login" || pathname === "/admin/login/";
  if (pathname.startsWith("/admin") && !isLoginPath) {
    const sessionCookie = request.cookies.get("trulyderma_admin_session");

    if (!sessionCookie || !sessionCookie.value) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("from", pathname === "/admin" || pathname === "/admin/" ? "/admin/dashboard" : pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // If already logged in and visiting /admin/login, redirect to /admin/dashboard
  if (isLoginPath) {
    const sessionCookie = request.cookies.get("trulyderma_admin_session");
    if (sessionCookie && sessionCookie.value) {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
