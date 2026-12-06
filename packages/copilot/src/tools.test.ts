import { describe, expect, it, vi } from 'vitest';

import { isCopilotConfigured, isLocalCopilotModel, resolveCopilotModel, DEFAULT_COPILOT_MODEL } from './model';
import { createCopilotTools, defaultCopilotRoutes } from './tools';
import { CopilotBackend, CopilotCart, CopilotRoutes } from './types';

/** Tool-Aufruf ohne Modell: execute() direkt mit minimalem Call-Kontext. */
const callOptions = { toolCallId: 'test-call', messages: [] } as never;

function fakeBackend(overrides: Partial<CopilotBackend> = {}): CopilotBackend {
  const emptyCart: CopilotCart = { items: [], totalQuantity: 0 };

  return {
    searchProducts: vi.fn(async () => ({
      total: 1,
      products: [{ sku: '123', name: 'Laptop', available: true, price: { value: 999, currency: 'USD' } }],
    })),
    getProduct: vi.fn(async () => undefined),
    getCategories: vi.fn(async () => [
      { id: 'Computers', name: 'Computers', productCount: 939, subCategories: [{ id: 'Computers/8025', name: 'Notebooks', productCount: 42 }] },
      { id: 'Cameras-Camcorders', name: 'Cameras', productCount: 75 },
    ]),
    getCart: vi.fn(async () => emptyCart),
    addToCart: vi.fn(async () => undefined),
    setCartQuantity: vi.fn(async () => undefined),
    removeFromCart: vi.fn(async () => undefined),
    clearCart: vi.fn(async () => undefined),
    ...overrides,
  };
}

async function run<T>(tool: { execute?: (input: never, options: never) => unknown }, input: unknown): Promise<T> {
  return (await tool.execute?.(input as never, callOptions)) as T;
}

describe('copilot tools', () => {
  it('sucht Produkte und zeigt die Treffer auf der Suchseite', async () => {
    const backend = fakeBackend();
    const result = await run<{ products: unknown[]; ui: { navigate: string } }>(
      createCopilotTools({ backend }).search_products,
      { query: 'laptop pro' }
    );

    expect(backend.searchProducts).toHaveBeenCalledWith('laptop pro', 6);
    expect(result.products).toHaveLength(1);
    expect(result.ui.navigate).toBe('/search?q=laptop%20pro');
  });

  it('legt Artikel in den Warenkorb und lädt die Seite neu', async () => {
    const backend = fakeBackend();
    const result = await run<{ ui: { navigate: string; refresh: boolean } }>(createCopilotTools({ backend }).update_cart, {
      operation: 'add',
      items: [{ sku: '123', quantity: 2 }],
    });

    expect(backend.addToCart).toHaveBeenCalledWith([{ sku: '123', quantity: 2 }]);
    expect(result.ui).toEqual({ navigate: '/cart', refresh: true });
  });

  it('verlangt für Warenkorb-Operationen außer clear mindestens eine SKU', async () => {
    const result = await run<{ error: string }>(createCopilotTools({ backend: fakeBackend() }).update_cart, { operation: 'remove' });

    expect(result.error).toMatch(/SKU/);
  });

  it('meldet fehlende Angaben bei der Navigation, statt irgendwohin zu springen', async () => {
    const result = await run<{ error: string }>(createCopilotTools({ backend: fakeBackend() }).navigate, { page: 'product' });

    expect(result.error).toMatch(/product/);
  });

  it('korrigiert die Groß-/Kleinschreibung von Kategorie-IDs (sonst 404)', async () => {
    const result = await run<{ ui: { navigate: string } }>(createCopilotTools({ backend: fakeBackend() }).navigate, {
      page: 'category',
      categoryId: 'computers',
    });

    expect(result.ui.navigate).toBe('/category/Computers');
  });

  it('findet Kategorien auch über den Namen und in Unterkategorien', async () => {
    const result = await run<{ ui: { navigate: string } }>(createCopilotTools({ backend: fakeBackend() }).navigate, {
      page: 'category',
      categoryId: 'Notebooks',
    });

    expect(result.ui.navigate).toBe('/category/Computers/8025');
  });

  it('nennt bei unbekannter Kategorie die verfügbaren, statt in eine 404 zu laufen', async () => {
    const result = await run<{ error: string; ui?: unknown }>(createCopilotTools({ backend: fakeBackend() }).navigate, {
      page: 'category',
      categoryId: 'Schuhe',
    });

    expect(result.ui).toBeUndefined();
    expect(result.error).toContain('Computers');
  });

  it('nutzt die Routen der jeweiligen Storefront, nicht fest verdrahtete URLs', async () => {
    // Ein anderes Frontend (z.B. die Angular PWA) bringt sein eigenes URL-Schema mit.
    const routes: CopilotRoutes = {
      ...defaultCopilotRoutes,
      search: (query: string) => `/suche/${encodeURIComponent(query)}`,
      cart: () => '/warenkorb',
    };

    const backend = fakeBackend();
    const tools = createCopilotTools({ backend, routes });

    const search = await run<{ ui: { navigate: string } }>(tools.search_products, { query: 'laptop' });
    const cart = await run<{ ui: { navigate: string } }>(tools.update_cart, {
      operation: 'add',
      items: [{ sku: '123' }],
    });

    expect(search.ui.navigate).toBe('/suche/laptop');
    expect(cart.ui.navigate).toBe('/warenkorb');
  });

  it('gibt Backend-Fehler als Text zurück, statt den Stream abbrechen zu lassen', async () => {
    const backend = fakeBackend({
      searchProducts: vi.fn(async () => {
        throw new Error('ICM down');
      }),
    });

    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const result = await run<{ error: string }>(createCopilotTools({ backend }).search_products, { query: 'x' });

    expect(result.error).toBeTruthy();
  });
});

describe('prepare_checkout', () => {
  const filledCart: CopilotCart = {
    items: [{ sku: '123', name: 'Laptop', quantity: 1 }],
    totalQuantity: 1,
  };

  const address = {
    firstName: 'Erika',
    lastName: 'Mustermann',
    addressLine1: 'Hauptstraße 1',
    postalCode: '07743',
    city: 'Jena',
  };

  it('befüllt das Formular, löst aber keine Bestellung aus', async () => {
    const backend = fakeBackend({ getCart: vi.fn(async () => filledCart) });
    const tools = createCopilotTools({ backend });
    const result = await run<{ ui: { navigate: string; checkoutProfile: { countryCode: string } } }>(
      tools.prepare_checkout,
      { ...address, countryCode: 'at' }
    );

    expect(result.ui.navigate).toBe('/checkout');
    expect(result.ui.checkoutProfile.countryCode).toBe('AT');

    // Es gibt schlicht kein Werkzeug, das bestellen könnte.
    expect(Object.keys(tools)).not.toContain('place_order');
  });

  it('nimmt DE als Standardland', async () => {
    const backend = fakeBackend({ getCart: vi.fn(async () => filledCart) });
    const result = await run<{ ui: { checkoutProfile: { countryCode: string } } }>(
      createCopilotTools({ backend }).prepare_checkout,
      address
    );

    expect(result.ui.checkoutProfile.countryCode).toBe('DE');
  });

  it('schickt niemanden mit leerem Warenkorb zur Kasse', async () => {
    const result = await run<{ error: string }>(createCopilotTools({ backend: fakeBackend() }).prepare_checkout, address);

    expect(result.error).toMatch(/leer/);
  });
});

describe('model configuration', () => {
  it('nutzt den Gateway-Standard, wenn nichts konfiguriert ist', () => {
    expect(resolveCopilotModel({})).toBe(DEFAULT_COPILOT_MODEL);
  });

  it('lässt sich per Env-Variable auf einen anderen Anbieter umstellen', () => {
    expect(resolveCopilotModel({ COPILOT_MODEL: 'openai/gpt-5' })).toBe('openai/gpt-5');
  });

  it('schaltet allein über COPILOT_BASE_URL auf ein lokales Modell um', () => {
    const env = {
      COPILOT_BASE_URL: 'http://localhost:11434/v1',
      COPILOT_LOCAL_MODEL: 'qwen3',
      COPILOT_MODEL: 'anthropic/claude-sonnet-5',
    };

    const model = resolveCopilotModel(env);

    // Kein String = kein Gateway-Aufruf, also keine Kosten.
    expect(typeof model).not.toBe('string');
    expect((model as { modelId: string }).modelId).toBe('qwen3');
    expect(isLocalCopilotModel(env)).toBe(true);
  });

  it('fällt ohne COPILOT_BASE_URL zurück aufs Gateway', () => {
    const env = { COPILOT_LOCAL_MODEL: 'qwen3', COPILOT_MODEL: 'openai/gpt-5' };

    expect(resolveCopilotModel(env)).toBe('openai/gpt-5');
    expect(isLocalCopilotModel(env)).toBe(false);
  });

  it('ist ohne Zugang deaktiviert', () => {
    expect(isCopilotConfigured({})).toBe(false);
    expect(isCopilotConfigured({ AI_GATEWAY_API_KEY: 'key' })).toBe(true);
    // Lokal reicht die URL — ohne Key, weil dort nichts abgerechnet wird.
    expect(isCopilotConfigured({ COPILOT_BASE_URL: 'http://localhost:11434/v1' })).toBe(true);
    // Ein fremder OPENAI_API_KEY in der Shell darf den Copilot nicht aktivieren.
    expect(isCopilotConfigured({ OPENAI_API_KEY: 'key' })).toBe(false);
  });
});
