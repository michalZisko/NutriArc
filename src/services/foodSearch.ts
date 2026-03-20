import { FoodSearchResult } from '../types';
import { searchUSDA } from './usda';
import { searchOpenFoodFacts } from './openfoodfacts';

/**
 * Unified food search — queries USDA and Open Food Facts in parallel,
 * merges results with USDA first (higher quality generics),
 * deduplicates by normalized name, and limits to 25 results.
 */
export async function searchFood(query: string): Promise<FoodSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const [usdaResult, offResult] = await Promise.allSettled([
    searchUSDA(trimmed, 15),
    searchOpenFoodFacts(trimmed, 10),
  ]);

  const usdaFoods = usdaResult.status === 'fulfilled' ? usdaResult.value : [];
  const offFoods = offResult.status === 'fulfilled' ? offResult.value : [];

  // Deduplicate: USDA takes priority, track seen normalized names
  const seen = new Set<string>();
  const results: FoodSearchResult[] = [];

  for (const food of [...usdaFoods, ...offFoods]) {
    const key = food.name.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(food);
    if (results.length >= 25) break;
  }

  return results;
}
