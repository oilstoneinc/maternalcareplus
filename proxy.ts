import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
  "/api/migrate",
  "/unauthorized(.*)",
]);

export default clerkMiddleware(
  async (auth, req) => {
    const pathname = req.nextUrl.pathname;

    if (!isPublicRoute(req)) {
      if (pathname.startsWith("/api/")) {
        await auth.protect();
      } else {
        await auth.protect({
          unauthenticatedUrl: new URL("/sign-in", req.url).toString(),
        });
      }
    }

    const { userId, sessionClaims } = await auth();

    if (userId) {
      const role =
        (sessionClaims?.publicMetadata as { role?: string })?.role ||
        (sessionClaims?.unsafeMetadata as { role?: string })?.role;

      // Fast-path role routing when role is present in JWT claims.
      // If role is missing from JWT claims (e.g. default Clerk session token),
      // let app/page.tsx or app/dashboard/page.tsx resolve it from Neon DB.
      if (role && (pathname === "/" || pathname === "/dashboard")) {
        switch (role) {
          case "pregnant_woman":
            return NextResponse.redirect(new URL("/dashboard/pregnant-woman", req.url));
          case "father":
            return NextResponse.redirect(new URL("/dashboard/father", req.url));
          case "midwife":
          case "hospital_staff":
            return NextResponse.redirect(new URL("/dashboard/hospital", req.url));
          case "admin":
            return NextResponse.redirect(new URL("/dashboard/admin", req.url));
        }
      }

      if (role && pathname.startsWith("/dashboard/hospital") && role !== "hospital_staff" && role !== "admin" && role !== "midwife") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
      if (role && pathname.startsWith("/dashboard/midwife") && role !== "midwife" && role !== "admin") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
      if (role && pathname.startsWith("/dashboard/pregnant-woman") && role !== "pregnant_woman" && role !== "admin") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
      if (role && pathname.startsWith("/dashboard/father") && role !== "father" && role !== "admin") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
      if (role && pathname.startsWith("/dashboard/admin") && role !== "admin") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
    }
  },
  {
    signInUrl: "/sign-in",
  }
);

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
