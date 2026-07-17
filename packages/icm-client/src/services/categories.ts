import { IcmClient } from '../client';
import { Category, CategoryPathEntry, IcmCategoryData } from '../types';

function mapCategory(data: IcmCategoryData): Category {
  const path: CategoryPathEntry[] = (data.categoryPath ?? [{ id: data.id, name: data.name }]).map((entry, index, all) => ({
    id: entry.id,
    name: entry.name ?? entry.id,
    uniqueId: all
      .slice(0, index + 1)
      .map(p => p.id)
      .join('/'),
  }));

  return {
    id: data.id,
    uniqueId: path[path.length - 1]?.uniqueId ?? data.id,
    name: data.name,
    description: data.description,
    hasOnlineProducts: data.hasOnlineProducts ?? false,
    productCount: data.onlineProductsCountInSubCategories ?? 0,
    subCategories: (data.subCategories ?? []).map(mapCategory),
    path,
  };
}

/**
 * Sortierter Kategoriebaum bis zur angegebenen Tiefe (z.B. für die Hauptnavigation).
 * Referenz: categories.service.ts#getTopLevelCategories der Intershop PWA.
 */
export async function getCategoryTree(client: IcmClient, depth = 1): Promise<Category[]> {
  const data = await client.get<{ elements: IcmCategoryData[] }>('categories', {
    view: 'tree',
    limit: depth,
    imageView: 'NO-IMAGE',
  });

  return (data.elements ?? []).map(mapCategory);
}

/**
 * Einzelne Kategorie über ihren Pfad (uniqueId mit "/"-Trennung).
 * Referenz: categories.service.ts#getCategory der Intershop PWA.
 */
export async function getCategory(client: IcmClient, uniqueId: string): Promise<Category> {
  const data = await client.get<IcmCategoryData>(`categories/${uniqueId}`);

  return mapCategory(data);
}
