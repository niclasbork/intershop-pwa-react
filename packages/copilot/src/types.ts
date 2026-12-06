/**
 * Die beiden Austauschpunkte des Copilot:
 *
 *  1. `CopilotBackend` — alles, was der Assistent im Shop tun oder wissen darf.
 *     Die Tools sprechen ausschließlich gegen dieses Interface, nie direkt mit
 *     dem ICM. Ein anderes Commerce-Backend = eine neue Implementierung dieses
 *     Interfaces; Tools, Prompt und UI bleiben unverändert.
 *
 *  2. Das Modell — siehe `model.ts`. Der Provider steckt in einer einzigen
 *     Env-Variable, nicht im Code.
 */

export interface Money {
  value: number;
  currency: string;
}

export interface CopilotProduct {
  sku: string;
  name: string;
  description?: string;
  manufacturer?: string;
  price?: Money;
  available: boolean;
}

export interface CopilotCategory {
  /** Routenfähige ID (Pfad, z.B. "Computers" oder "Computers/8025") — case-sensitive. */
  id: string;
  name: string;
  productCount: number;
  subCategories?: CopilotCategory[];
}

export interface CopilotCartItem {
  sku: string;
  name: string;
  quantity: number;
  total?: Money;
}

export interface CopilotCart {
  items: CopilotCartItem[];
  totalQuantity: number;
  grandTotal?: Money;
}

/** Adressdaten für die Vorbefüllung des Checkout-Formulars. Nie zum Bestellen. */
export interface CheckoutProfile {
  firstName: string;
  lastName: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  countryCode: string;
}

/**
 * Was das Tool-Ergebnis im Browser auslösen soll. Der Client führt das aus —
 * der Server kennt weder Router noch sessionStorage.
 */
export interface CopilotUiAction {
  /** Route, auf die navigiert werden soll (z.B. `/search/laptop`). */
  navigate?: string;
  /** Server Components neu laden (nach Warenkorb-Änderungen). */
  refresh?: boolean;
  /** Adressdaten, die das Checkout-Formular vorbefüllen sollen. */
  checkoutProfile?: CheckoutProfile;
}

/** Jedes Tool-Ergebnis kann eine UI-Aktion mitliefern. */
export type CopilotToolResult<T> = T & { ui?: CopilotUiAction };

export interface CopilotBackend {
  searchProducts(query: string, limit: number): Promise<{ total: number; products: CopilotProduct[] }>;
  getProduct(sku: string): Promise<CopilotProduct | undefined>;
  getCategories(): Promise<CopilotCategory[]>;
  getCart(): Promise<CopilotCart>;
  addToCart(items: { sku: string; quantity: number }[]): Promise<void>;
  setCartQuantity(sku: string, quantity: number): Promise<void>;
  removeFromCart(sku: string): Promise<void>;
  clearCart(): Promise<void>;
}

/**
 * Die URLs der konsumierenden Storefront. Der Copilot kennt keine Routen —
 * er bekommt sie übergeben, damit dasselbe Paket vor unterschiedlichen
 * Frontends (Next, Angular, …) mit eigenen URL-Schemata laufen kann.
 */
export interface CopilotRoutes {
  home(): string;
  search(query: string): string;
  product(sku: string): string;
  category(categoryId: string): string;
  cart(): string;
  checkout(): string;
  account(): string;
  login(): string;
  register(): string;
}

export interface CopilotShopInfo {
  /** Anzeigename des Shops (Tenant). */
  name: string;
  locale: string;
  currency: string;
}
