import { NextRequest, NextResponse } from 'next/server';

import { refreshTokens } from '@ish/icm-client';

import { resolveTenantByHost } from './config/tenants';
import {
  CART_TOKEN_HEADER,
  SessionData,
  USER_HEADER,
  isUsable,
  parseSession,
  serializeSession,
  sessionCookieName,
  sessionCookieOptions,
} from './lib/session';

const ICM_BASE_URL = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

/**
 * Pro Request: Tenant über den Hostname auflösen und die anonyme ICM-Session
 * am Leben halten (access_token ~10 min, refresh_token ~60 min). Die Middleware
 * ist der einzige Ort, der bei GET-Requests Cookies erneuern darf.
 */
export async function middleware(request: NextRequest) {
  const tenant = resolveTenantByHost(request.headers.get('host'));

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-tenant', tenant.id);

  const cookieName = sessionCookieName(tenant);
  const session = parseSession(request.cookies.get(cookieName)?.value);

  let refreshedSession: SessionData | undefined;
  let clearCookie = false;

  if (session) {
    if (session.user) {
      requestHeaders.set(USER_HEADER, session.user);
    }

    if (isUsable(session.accessExpires)) {
      requestHeaders.set(CART_TOKEN_HEADER, session.accessToken);
    } else if (isUsable(session.refreshExpires)) {
      try {
        const tokens = await refreshTokens(ICM_BASE_URL, tenant.channel, session.refreshToken);
        refreshedSession = { ...tokens, user: session.user };
        requestHeaders.set(CART_TOKEN_HEADER, refreshedSession.accessToken);
      } catch {
        clearCookie = true;
        requestHeaders.delete(USER_HEADER);
      }
    } else {
      clearCookie = true;
      requestHeaders.delete(USER_HEADER);
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  if (refreshedSession) {
    response.cookies.set(cookieName, serializeSession(refreshedSession), sessionCookieOptions(refreshedSession));
  } else if (clearCookie) {
    response.cookies.delete(cookieName);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
