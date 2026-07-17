export interface IcmClientConfig {
  /** Basis-URL der ICM-Instanz, z.B. https://develop.icm.intershop.de */
  baseUrl: string;
  /** ICM-Channel/Site, z.B. inSPIRED-inTRONICS-Site */
  channel: string;
  /** ICM-Application, für die Demo-Channels "rest" */
  application?: string;
  locale?: string;
  currency?: string;
  /**
   * Zusätzliche fetch-Optionen für alle Requests.
   * In Next.js z.B. { next: { revalidate: 300 } } für ISR-Caching.
   */
  fetchInit?: RequestInit;
}

export interface IcmRequestOptions {
  params?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  /** Überschreibt fetchInit aus der Client-Config für diesen Request (z.B. cache: 'no-store') */
  fetchInit?: RequestInit;
}

export class IcmError extends Error {
  constructor(readonly status: number, message: string, readonly url: string) {
    super(message);
    this.name = 'IcmError';
  }
}

export interface IcmResponse<T> {
  data: T;
  /** Response-Header, z.B. authentication-token bei anonymer Basket-Erstellung */
  headers: Headers;
}

export interface IcmClient {
  readonly config: Required<Pick<IcmClientConfig, 'baseUrl' | 'channel' | 'application' | 'locale' | 'currency'>> &
    IcmClientConfig;
  /** GET auf einen REST-Pfad relativ zur Site, z.B. get('categories', { params: { view: 'tree' } }) */
  get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T>;
  /** Beliebiger Request mit Zugriff auf Response-Header */
  request<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, options?: IcmRequestOptions): Promise<IcmResponse<T>>;
  /** Macht relative ICM-Pfade (/INTERSHOP/static/...) zu absoluten URLs */
  absoluteUrl(path: string | undefined): string | undefined;
}

export function createIcmClient(config: IcmClientConfig): IcmClient {
  const resolved = {
    application: 'rest',
    locale: 'en_US',
    currency: 'USD',
    ...config,
    baseUrl: config.baseUrl.replace(/\/$/, ''),
  };

  const restBase = `${resolved.baseUrl}/INTERSHOP/rest/WFS/${resolved.channel}/${resolved.application};loc=${resolved.locale};cur=${resolved.currency}`;

  async function request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    options: IcmRequestOptions = {}
  ): Promise<IcmResponse<T>> {
    const url = new URL(`${restBase}/${path}`);
    for (const [key, value] of Object.entries(options.params ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const fetchInit = { ...resolved.fetchInit, ...options.fetchInit };

    // Headers case-insensitiv mergen — ein Plain-Object-Spread würde bei
    // unterschiedlicher Schreibweise (Content-Type/content-type) Duplikate
    // erzeugen, die fetch aneinanderhängt und Server mit 400 quittieren.
    const headers = new Headers({ Accept: 'application/json' });
    if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    new Headers(resolved.fetchInit?.headers ?? {}).forEach((value, key) => headers.set(key, value));
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    const response = await fetch(url, {
      ...fetchInit,
      method,
      headers,
      ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');

      throw new IcmError(
        response.status,
        `ICM request failed: ${response.status} ${response.statusText}${detail ? ` — ${detail.slice(0, 500)}` : ''}`,
        url.toString()
      );
    }

    const data = (response.status === 204 ? undefined : await response.json()) as T;

    return { data, headers: response.headers };
  }

  return {
    config: resolved,

    request,

    async get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
      const { data } = await request<T>('GET', path, { params });

      return data;
    },

    absoluteUrl(path: string | undefined): string | undefined {
      if (!path) {
        return undefined;
      }
      return path.startsWith('http') ? path : `${resolved.baseUrl}${path}`;
    },
  };
}
