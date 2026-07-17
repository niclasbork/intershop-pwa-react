import { IcmClient } from '../client';
import {
  IcmAttribute,
  IcmMoneyValue,
  IcmProductData,
  IcmProductListElement,
  Money,
  Product,
  ProductListItem,
  ProductListResult,
} from '../types';

/**
 * Attribute, die für Produktlisten angefordert werden.
 * Referenz: products-list-attributes.ts der Intershop PWA (um Preise ergänzt).
 */
const LIST_ATTRS = 'sku,availability,manufacturer,image,listPrice,salePrice,roundedAverageRating';

function attr<T>(attributes: IcmAttribute[] | undefined, name: string): T | undefined {
  return attributes?.find(a => a.name === name)?.value as T | undefined;
}

function mapMoney(value: IcmMoneyValue | undefined): Money | undefined {
  return value ? { value: value.value, currency: value.currency } : undefined;
}

function mapListItem(client: IcmClient, element: IcmProductListElement): ProductListItem {
  const attributes = element.attributes;

  return {
    sku: attr<string>(attributes, 'sku') ?? element.uri.split('/').pop() ?? '',
    name: element.title,
    description: element.description,
    manufacturer: attr<string>(attributes, 'manufacturer'),
    available: attr<boolean>(attributes, 'availability') ?? false,
    listPrice: mapMoney(attr<IcmMoneyValue>(attributes, 'listPrice')),
    salePrice: mapMoney(attr<IcmMoneyValue>(attributes, 'salePrice')),
    image: client.absoluteUrl(attr<string>(attributes, 'image')),
  };
}

/**
 * Produkte einer Kategorie (paginiert).
 * Referenz: products.service.ts#getCategoryProducts der Intershop PWA.
 */
export async function getCategoryProducts(
  client: IcmClient,
  categoryUniqueId: string,
  options: { amount?: number; offset?: number; sortKey?: string } = {}
): Promise<ProductListResult> {
  const { amount = 12, offset = 0, sortKey } = options;

  const data = await client.get<{
    total: number;
    offset: number;
    amount: number;
    elements: IcmProductListElement[];
  }>(`categories/${categoryUniqueId}/products`, { amount, offset, sortKey, attrs: LIST_ATTRS });

  return {
    total: data.total,
    offset: data.offset,
    amount: data.amount,
    products: (data.elements ?? []).map(element => mapListItem(client, element)),
  };
}

/**
 * Produktsuche über den searchTerm-Parameter.
 * Referenz: products.service.ts#searchProducts der Intershop PWA.
 */
export async function searchProducts(
  client: IcmClient,
  searchTerm: string,
  options: { amount?: number; offset?: number; sortKey?: string } = {}
): Promise<ProductListResult> {
  const { amount = 12, offset = 0, sortKey } = options;

  const data = await client.get<{
    total: number;
    offset: number;
    amount: number;
    elements: IcmProductListElement[];
  }>('products', { searchTerm, amount, offset, sortKey, attrs: LIST_ATTRS });

  return {
    total: data.total,
    offset: data.offset,
    amount: data.amount,
    products: (data.elements ?? []).map(element => mapListItem(client, element)),
  };
}

/**
 * Produktdetail über die SKU.
 * Referenz: products.service.ts#getProduct der Intershop PWA.
 */
export async function getProduct(client: IcmClient, sku: string): Promise<Product> {
  const data = await client.get<IcmProductData>(`products/${encodeURIComponent(sku)}`);

  return {
    sku: data.sku,
    name: data.productName,
    shortDescription: data.shortDescription,
    longDescription: data.longDescription,
    manufacturer: data.manufacturer,
    available: data.availability ?? false,
    inStock: data.inStock,
    minOrderQuantity: data.minOrderQuantity,
    listPrice: mapMoney(data.listPrice),
    salePrice: mapMoney(data.salePrice),
    images: (data.images ?? []).map(image => ({
      url: client.absoluteUrl(image.effectiveUrl) ?? '',
      typeID: image.typeID,
      viewID: image.viewID,
      primary: image.primaryImage ?? false,
    })),
    averageRating: data.roundedAverageRating ? Number(data.roundedAverageRating) : undefined,
    numberOfReviews: data.numberOfReviews,
    seoAttributes: data.seoAttributes,
  };
}
