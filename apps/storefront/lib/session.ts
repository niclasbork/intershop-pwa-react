import { IcmTokens } from '@ish/icm-client';

import { TenantConfig } from '@/config/tenants';

/**
 * Anonyme ICM-Session als httpOnly-Cookie (JSON-serialisierte Tokens).
 * Edge-sicher (keine next/headers-Abhängigkeit), damit die Middleware
 * die Tokens lesen und rechtzeitig refreshen kann.
 */

/** Request-Header, über den die Middleware den gültigen access_token an Server Components reicht. */
export const CART_TOKEN_HEADER = 'x-cart-token';

/** Request-Header mit der E-Mail des eingeloggten Nutzers (gesetzt von der Middleware). */
export const USER_HEADER = 'x-user';

/** Anonyme oder eingeloggte ICM-Session; `user` ist die E-Mail nach Login. */
export type SessionData = IcmTokens & { user?: string };

export function sessionCookieName(tenant: Pick<TenantConfig, 'id'>): string {
  return `icm-session-${tenant.id}`;
}

export function serializeSession(session: SessionData): string {
  return JSON.stringify(session);
}

export function parseSession(value: string | undefined): SessionData | undefined {
  if (!value) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(value) as SessionData;

    return parsed.accessToken && parsed.refreshToken ? parsed : undefined;
  } catch {
    return undefined;
  }
}

const EXPIRY_BUFFER_SECONDS = 30;

export function isUsable(expires: number): boolean {
  return expires > Math.floor(Date.now() / 1000) + EXPIRY_BUFFER_SECONDS;
}

export function sessionCookieOptions(tokens: IcmTokens) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: Math.max(0, tokens.refreshExpires - Math.floor(Date.now() / 1000)),
    path: '/',
  };
}
