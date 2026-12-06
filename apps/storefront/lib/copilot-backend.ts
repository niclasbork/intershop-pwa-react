import {
  addItemsToBasket,
  Category,
  getCategoryTree,
  getCurrentBasket,
  getProduct,
  IcmError,
  removeBasketItem,
  searchProducts,
  updateBasketItem,
} from '@ish/icm-client';
import { CopilotBackend, CopilotCart, CopilotCategory, CopilotProduct } from '@ish/copilot';

import { TenantConfig } from '@/config/tenants';

import { basketClientFor } from './cart';
import { icmClientFor } from './icm';

/**
 * Der ICM-Adapter des Copilot: übersetzt die Backend-Abstraktion aus
 * @ish/copilot in Aufrufe des ICM-SDKs. Ein anderes Commerce-System bekommt
 * eine zweite Datei dieser Art — Tools, Prompt und Chat-UI bleiben gleich.
 */
export function createIcmCopilotBackend(tenant: TenantConfig, apiToken: string): CopilotBackend {
  const catalogClient = icmClientFor(tenant);
  const basketClient = basketClientFor(tenant);

  /** Basket-Position zu einer SKU finden (der Copilot denkt in SKUs, das ICM in Item-IDs). */
  async function findLineItem(sku: string) {
    const basket = await getCurrentBasket(basketClient, apiToken);

    return basket?.lineItems.find(item => item.sku === sku);
  }

  /** 404 = Position bereits weg; für den Copilot kein Fehler. */
  async function ignoreMissing(operation: Promise<unknown>) {
    try {
      await operation;
    } catch (error) {
      if (!(error instanceof IcmError && error.status === 404)) {
        throw error;
      }
    }
  }

  return {
    async searchProducts(query, limit) {
      const result = await searchProducts(catalogClient, query, { amount: limit });

      return {
        total: result.total,
        products: result.products.map((product): CopilotProduct => ({
          sku: product.sku,
          name: product.name,
          description: product.description,
          manufacturer: product.manufacturer,
          price: product.salePrice ?? product.listPrice,
          available: product.available,
        })),
      };
    },

    async getProduct(sku) {
      try {
        const product = await getProduct(catalogClient, sku);

        return {
          sku: product.sku,
          name: product.name,
          description: product.shortDescription ?? product.longDescription,
          manufacturer: product.manufacturer,
          price: product.salePrice ?? product.listPrice,
          available: product.available && product.inStock !== false,
        };
      } catch (error) {
        if (error instanceof IcmError && error.status === 404) {
          return undefined;
        }

        throw error;
      }
    },

    async getCategories() {
      // uniqueId statt id: enthält den vollen Pfad und passt damit direkt in
      // die Route /category/[...slug] — genau wie die Links in der Navigation.
      const toCopilot = (category: Category): CopilotCategory => ({
        id: category.uniqueId,
        name: category.name,
        productCount: category.productCount,
        subCategories: category.subCategories.length ? category.subCategories.map(toCopilot) : undefined,
      });

      // Tiefe 2 = Hauptkategorien inkl. direkter Unterkategorien.
      return (await getCategoryTree(catalogClient, 2)).map(toCopilot);
    },

    async getCart(): Promise<CopilotCart> {
      const basket = await getCurrentBasket(basketClient, apiToken);

      if (!basket) {
        return { items: [], totalQuantity: 0 };
      }

      const items = await Promise.all(
        basket.lineItems.map(async item => {
          try {
            const product = await getProduct(catalogClient, item.sku);

            return { sku: item.sku, name: product.name, quantity: item.quantity, total: item.total };
          } catch {
            return { sku: item.sku, name: item.sku, quantity: item.quantity, total: item.total };
          }
        })
      );

      return { items, totalQuantity: basket.totalQuantity, grandTotal: basket.grandTotal };
    },

    async addToCart(items) {
      await addItemsToBasket(basketClient, apiToken, items);
    },

    async setCartQuantity(sku, quantity) {
      const lineItem = await findLineItem(sku);

      if (!lineItem) {
        if (quantity > 0) {
          await addItemsToBasket(basketClient, apiToken, [{ sku, quantity }]);
        }

        return;
      }

      await ignoreMissing(
        quantity > 0
          ? updateBasketItem(basketClient, apiToken, lineItem.id, quantity)
          : removeBasketItem(basketClient, apiToken, lineItem.id)
      );
    },

    async removeFromCart(sku) {
      const lineItem = await findLineItem(sku);

      if (lineItem) {
        await ignoreMissing(removeBasketItem(basketClient, apiToken, lineItem.id));
      }
    },

    async clearCart() {
      const basket = await getCurrentBasket(basketClient, apiToken);

      for (const item of basket?.lineItems ?? []) {
        await ignoreMissing(removeBasketItem(basketClient, apiToken, item.id));
      }
    },
  };
}
