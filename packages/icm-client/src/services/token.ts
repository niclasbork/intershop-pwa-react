/**
 * ICM OAuth-Token-Endpoint (ICM 11+): POST /INTERSHOP/rest/WFS/{channel}/-/token
 * Referenz: token.service.ts der Intershop PWA.
 *
 * Anonyme Nutzer bekommen access_token (~10 min) + refresh_token (~60 min).
 * Der access_token wird als "authentication-token"-Header an Basket-Requests gehängt
 * und muss vor Ablauf per refresh_token-Grant erneuert werden.
 *
 * Bewusst pure Funktionen ohne IcmClient-Abhängigkeit, damit sie auch in
 * Edge-Runtimes (z.B. Next.js Middleware) laufen.
 */

export interface IcmTokens {
  accessToken: string;
  refreshToken: string;
  /** Unix-Sekunden, wann der access_token abläuft */
  accessExpires: number;
  /** Unix-Sekunden, wann der refresh_token abläuft */
  refreshExpires: number;
}

interface TokenEndpointResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
}

async function requestTokens(baseUrl: string, channel: string, body: URLSearchParams): Promise<IcmTokens> {
  const url = `${baseUrl.replace(/\/$/, '')}/INTERSHOP/rest/WFS/${channel}/-/token`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`ICM token request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as TokenEndpointResponse;
  const now = Math.floor(Date.now() / 1000);

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    accessExpires: now + data.expires_in,
    refreshExpires: now + data.refresh_expires_in,
  };
}

/** Neue anonyme Session eröffnen. */
export async function fetchAnonymousTokens(baseUrl: string, channel: string): Promise<IcmTokens> {
  return requestTokens(baseUrl, channel, new URLSearchParams({ grant_type: 'anonymous' }));
}

/** Ablaufenden access_token über den refresh_token erneuern. */
export async function refreshTokens(baseUrl: string, channel: string, refreshToken: string): Promise<IcmTokens> {
  return requestTokens(
    baseUrl,
    channel,
    new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken })
  );
}

/** Login mit Benutzername/Passwort (ROPC-Grant). */
export async function loginWithPassword(
  baseUrl: string,
  channel: string,
  username: string,
  password: string
): Promise<IcmTokens> {
  return requestTokens(baseUrl, channel, new URLSearchParams({ grant_type: 'password', username, password }));
}
