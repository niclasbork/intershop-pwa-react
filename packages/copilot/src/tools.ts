import { tool } from 'ai';
import { z } from 'zod';

import { CheckoutProfile, CopilotBackend, CopilotCategory, CopilotRoutes, CopilotToolResult } from './types';

/**
 * Die Werkzeuge des Copilot. Sie kennen nur das `CopilotBackend` — kein ICM,
 * kein Next.js, kein React. Dadurch sind sie ohne Server testbar und beim
 * Wechsel des Commerce-Backends unverändert weiterverwendbar.
 *
 * Konvention: Ein Tool wirft nicht, sondern liefert `{ error }` zurück. Das
 * Modell kann den Fehler dann erklären, statt dass der Stream abbricht.
 */

/**
 * URL-Schema der React-Storefront in diesem Repo. Dient als Vorgabe und als
 * Vorlage für andere Frontends — wer andere Routen hat, übergibt eigene.
 */
export const defaultCopilotRoutes: CopilotRoutes = {
  home: () => '/',
  search: (query: string) => `/search?q=${encodeURIComponent(query)}`,
  product: (sku: string) => `/product/${encodeURIComponent(sku)}`,
  category: (categoryId: string) => `/category/${categoryId}`,
  cart: () => '/cart',
  checkout: () => '/checkout',
  account: () => '/account',
  login: () => '/login',
  register: () => '/register',
};

/**
 * Kategorie im Baum finden — tolerant gegenüber Groß-/Kleinschreibung und
 * gegenüber dem Namen statt der ID. Die ID selbst ist im ICM case-sensitive,
 * ein "computers" statt "Computers" führt sonst direkt in eine 404.
 */
function findCategory(categories: CopilotCategory[], needle: string): CopilotCategory | undefined {
  const wanted = needle.trim().toLowerCase();

  for (const category of categories) {
    if (category.id.toLowerCase() === wanted || category.name.toLowerCase() === wanted) {
      return category;
    }

    const hit = findCategory(category.subCategories ?? [], needle);

    if (hit) {
      return hit;
    }
  }

  return undefined;
}

async function guard<T>(fn: () => Promise<CopilotToolResult<T>>): Promise<CopilotToolResult<T> | { error: string }> {
  try {
    return await fn();
  } catch (error) {
    console.error('[copilot] Tool fehlgeschlagen:', error);

    return { error: 'Das hat auf der Shop-Seite nicht geklappt. Bitte später erneut versuchen.' };
  }
}

export interface CopilotToolsOptions {
  /** Zugriff auf das Commerce-System. */
  backend: CopilotBackend;
  /** URLs der Storefront; ohne Angabe die des React-Storefronts in diesem Repo. */
  routes?: CopilotRoutes;
}

export function createCopilotTools({ backend, routes = defaultCopilotRoutes }: CopilotToolsOptions) {
  return {
    search_products: tool({
      description:
        'Sucht Produkte im Shop-Sortiment. Immer benutzen, bevor über Produkte, Preise oder Verfügbarkeit gesprochen wird. Zeigt die Treffer zusätzlich auf der Suchergebnisseite an.',
      inputSchema: z.object({
        query: z.string().min(1).describe('Suchbegriff, z.B. "Laptop" oder "Kamera Tasche"'),
        limit: z.number().int().min(1).max(12).optional().describe('Maximale Trefferzahl, Standard 6'),
      }),
      execute: ({ query, limit }) =>
        guard(async () => {
          const { total, products } = await backend.searchProducts(query, limit ?? 6);

          return {
            query,
            total,
            products,
            ui: { navigate: routes.search(query) },
          };
        }),
    }),

    get_product: tool({
      description: 'Liefert Details, Preis und Verfügbarkeit zu einer bekannten SKU.',
      inputSchema: z.object({
        sku: z.string().min(1).describe('SKU aus einem vorherigen Suchergebnis'),
      }),
      execute: ({ sku }) =>
        guard(async () => {
          const product = await backend.getProduct(sku);

          return product ? { product } : { error: `Kein Produkt mit der SKU ${sku} gefunden.` };
        }),
    }),

    browse_categories: tool({
      description:
        'Listet den Kategoriebaum des Shops mit den gültigen Kategorie-IDs. Vor jeder Navigation in eine Kategorie aufrufen — IDs sind case-sensitive und lassen sich nicht erraten.',
      inputSchema: z.object({}),
      execute: () => guard(async () => ({ categories: await backend.getCategories() })),
    }),

    view_cart: tool({
      description: 'Liest den aktuellen Warenkorb (Positionen, Mengen, Summe).',
      inputSchema: z.object({}),
      execute: () => guard(async () => ({ cart: await backend.getCart() })),
    }),

    update_cart: tool({
      description:
        'Ändert den Warenkorb: Artikel hinzufügen, Menge setzen, Position entfernen oder Warenkorb leeren. Nur SKUs aus vorherigen Tool-Ergebnissen verwenden.',
      inputSchema: z.object({
        operation: z.enum(['add', 'set_quantity', 'remove', 'clear']),
        items: z
          .array(
            z.object({
              sku: z.string().min(1),
              quantity: z.number().int().min(0).optional().describe('Menge; bei "add" Standard 1'),
            })
          )
          .optional()
          .describe('Bei "clear" leer lassen'),
      }),
      execute: ({ operation, items }) =>
        guard(async () => {
          const targets = items ?? [];

          if (operation !== 'clear' && targets.length === 0) {
            return { error: 'Für diese Operation wird mindestens eine SKU benötigt.' };
          }

          switch (operation) {
            case 'add':
              await backend.addToCart(targets.map(item => ({ sku: item.sku, quantity: item.quantity ?? 1 })));
              break;
            case 'set_quantity':
              for (const item of targets) {
                await backend.setCartQuantity(item.sku, item.quantity ?? 1);
              }
              break;
            case 'remove':
              for (const item of targets) {
                await backend.removeFromCart(item.sku);
              }
              break;
            case 'clear':
              await backend.clearCart();
              break;
          }

          return {
            operation,
            cart: await backend.getCart(),
            ui: { navigate: routes.cart(), refresh: true },
          };
        }),
    }),

    navigate: tool({
      description:
        'Öffnet eine Seite des Shops. Nur nutzen, wenn der Nutzer wirklich woanders hin möchte — Suche und Warenkorb-Änderungen navigieren bereits von selbst.',
      inputSchema: z.object({
        page: z.enum(['home', 'search', 'product', 'category', 'cart', 'checkout', 'account', 'login', 'register']),
        query: z.string().optional().describe('Nur für page="search"'),
        sku: z.string().optional().describe('Nur für page="product"'),
        categoryId: z.string().optional().describe('Nur für page="category"; ID oder Name aus browse_categories'),
      }),
      execute: ({ page, query, sku, categoryId }) =>
        guard(async () => {
          const missing = { error: `Für "${page}" fehlt die nötige Angabe.` };

          switch (page) {
            case 'search':
              return query ? { page, ui: { navigate: routes.search(query) } } : missing;

            case 'product':
              return sku ? { page, ui: { navigate: routes.product(sku) } } : missing;

            case 'category': {
              if (!categoryId) {
                return missing;
              }

              // Erst gegen den echten Baum auflösen — sonst landet eine geratene
              // ID ("computers" statt "Computers") in einer 404.
              const categories = await backend.getCategories();
              const match = findCategory(categories, categoryId);

              return match
                ? { page, category: match.name, ui: { navigate: routes.category(match.id) } }
                : {
                    error: `Die Kategorie "${categoryId}" gibt es nicht. Verfügbar: ${categories
                      .map(category => category.name)
                      .join(', ')}.`,
                  };
            }

            default:
              return { page, ui: { navigate: routes[page]() } };
          }
        }),
    }),

    prepare_checkout: tool({
      description:
        'Öffnet die Kasse mit vorausgefüllten Adressdaten. NUR mit Angaben aufrufen, die der Nutzer selbst genannt hat — niemals Daten erfinden. Bestellt nichts: Der Nutzer muss den Kauf selbst abschicken.',
      inputSchema: z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        addressLine1: z.string().min(1).describe('Straße und Hausnummer'),
        postalCode: z.string().min(1),
        city: z.string().min(1),
        countryCode: z.string().length(2).optional().describe('ISO-Ländercode wie DE, AT oder US; Standard DE'),
      }),
      execute: input =>
        guard(async () => {
          const cart = await backend.getCart();

          if (cart.items.length === 0) {
            return { error: 'Der Warenkorb ist leer — erst Artikel hinzufügen, dann zur Kasse.' };
          }

          const profile: CheckoutProfile = {
            firstName: input.firstName,
            lastName: input.lastName,
            addressLine1: input.addressLine1,
            postalCode: input.postalCode,
            city: input.city,
            countryCode: (input.countryCode ?? 'DE').toUpperCase(),
          };

          return {
            profile,
            hint: 'Formular ist vorausgefüllt. Der Nutzer prüft und kauft selbst.',
            ui: { navigate: routes.checkout(), checkoutProfile: profile },
          };
        }),
    }),
  };
}

export type CopilotTools = ReturnType<typeof createCopilotTools>;
