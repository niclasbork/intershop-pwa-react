/** Geldbetrag, wie ihn die ICM-API liefert (Money-Objekt). */
export interface Money {
  value: number;
  currency: string;
}

export interface CategoryPathEntry {
  id: string;
  name: string;
  /** uniqueId-Pfad bis zu diesem Element (für Breadcrumb-Links) */
  uniqueId: string;
}

export interface Category {
  /** Kategorie-ID des ICM (z.B. "Cameras-Camcorders") */
  id: string;
  /**
   * Vollständiger Pfad von der Wurzel bis zu dieser Kategorie,
   * mit "/" getrennt (z.B. "Cameras-Camcorders/832") — direkt als Routen-Segment nutzbar.
   */
  uniqueId: string;
  name: string;
  description?: string;
  hasOnlineProducts: boolean;
  productCount: number;
  subCategories: Category[];
  /** Breadcrumb-Pfad von der Wurzel bis einschließlich dieser Kategorie */
  path: CategoryPathEntry[];
}

export interface ProductListItem {
  sku: string;
  name: string;
  description?: string;
  manufacturer?: string;
  available: boolean;
  listPrice?: Money;
  salePrice?: Money;
  /** Absolute Bild-URL (bereits mit ICM-Host aufgelöst) */
  image?: string;
}

export interface ProductImage {
  /** Absolute Bild-URL */
  url: string;
  /** Größenklasse: S | M | L | ZOOM */
  typeID: string;
  /** Ansicht: front, back, ... */
  viewID: string;
  primary: boolean;
}

export interface SeoAttributes {
  metaTitle?: string;
  metaDescription?: string;
  robots?: string[];
}

export interface Product {
  sku: string;
  name: string;
  shortDescription?: string;
  longDescription?: string;
  manufacturer?: string;
  available: boolean;
  inStock?: boolean;
  minOrderQuantity?: number;
  listPrice?: Money;
  salePrice?: Money;
  images: ProductImage[];
  averageRating?: number;
  numberOfReviews?: number;
  seoAttributes?: SeoAttributes;
}

export interface ProductListResult {
  total: number;
  offset: number;
  amount: number;
  products: ProductListItem[];
}

/* ---- Rohformate der ICM-REST-API (intern für Mapper) ---- */

export interface IcmAttribute {
  name: string;
  type: string;
  value: unknown;
}

export interface IcmMoneyValue {
  value: number;
  currency: string;
  currencyMnemonic?: string;
}

export interface IcmCategoryData {
  id: string;
  name: string;
  description?: string;
  hasOnlineProducts?: boolean;
  onlineProductsCountInSubCategories?: number;
  categoryPath?: { id: string; name?: string }[];
  subCategories?: IcmCategoryData[];
  elements?: IcmCategoryData[];
}

export interface IcmProductListElement {
  uri: string;
  title: string;
  description?: string;
  attributes?: IcmAttribute[];
}

export interface IcmProductData {
  sku: string;
  productName: string;
  shortDescription?: string;
  longDescription?: string;
  manufacturer?: string;
  availability?: boolean;
  inStock?: boolean;
  minOrderQuantity?: number;
  listPrice?: IcmMoneyValue;
  salePrice?: IcmMoneyValue;
  roundedAverageRating?: number | string;
  numberOfReviews?: number;
  images?: {
    effectiveUrl: string;
    typeID: string;
    viewID: string;
    primaryImage?: boolean;
  }[];
  seoAttributes?: {
    metaTitle?: string;
    metaDescription?: string;
    robots?: string[];
  };
}
