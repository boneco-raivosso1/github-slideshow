import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

/**
 * Proxy (antigo "middleware") — verificação OTIMISTA de autenticação.
 *
 * Aqui apenas conferimos se o cookie de sessão existe, sem consultar o banco,
 * para redirecionar rapidamente visitantes não autenticados para o login.
 * Isso NÃO é a proteção definitiva: um cookie inventado passaria por aqui,
 * mas é rejeitado por requireAdmin() (src/lib/auth/session.ts), que valida a
 * sessão no banco em toda página e ação administrativa.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login";
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (!isLogin && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  // Páginas administrativas nunca devem ser guardadas em cache nem indexadas.
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
