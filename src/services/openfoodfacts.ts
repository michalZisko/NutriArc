import { AIAnalysisResult, FoodSearchResult } from '../types';

const BASE_URL = 'https://world.openfoodfacts.org/api/v2/product';

/**
 * Per-100g nutrition data from Open Food Facts.
 * All macro values are per 100g so we can scale to any serving size.
 */
export interface NutritionPer100g {
  name: string;
  defaultServingG: number;
  calories_per100g: number;
  protein_per100g: number;
  carbs_total_per100g: number;
  carbs_fiber_per100g: number;
  carbs_sugar_per100g: number;
  fat_total_per100g: number;
  fat_saturated_per100g: number;
  fat_monounsaturated_per100g: number;
}

/**
 * Look up a barcode and return per-100g nutrition data.
 * This allows the caller to scale values to any serving size.
 */
export async function lookupBarcodePer100g(barcode: string): Promise<NutritionPer100g | null> {
  try {
    const response = await fetch(`${BASE_URL}/${barcode}.json`);
    if (!response.ok) return null;

    const data = await response.json();
    if (data.status !== 1 || !data.product) return null;

    const product = data.product;
    const n = product.nutriments || {};

    // Determine default serving weight
    const servingG = Number(product.serving_quantity) || Number(product.product_quantity) || 100;

    return {
      name: product.product_name || product.generic_name || 'Unknown product',
      defaultServingG: servingG,
      calories_per100g: Number(n['energy-kcal_100g'] || 0),
      protein_per100g: Number(n.proteins_100g || 0),
      carbs_total_per100g: Number(n.carbohydrates_100g || 0),
      carbs_fiber_per100g: Number(n.fiber_100g || 0),
      carbs_sugar_per100g: Number(n.sugars_100g || 0),
      fat_total_per100g: Number(n.fat_100g || 0),
      fat_saturated_per100g: Number(n['saturated-fat_100g'] || 0),
      fat_monounsaturated_per100g: Number(n['monounsaturated-fat_100g'] || 0),
    };
  } catch (error) {
    console.error('Open Food Facts lookup failed:', error);
    return null;
  }
}

/**
 * Scale per-100g nutrition data to a specific weight in grams.
 */
export function scaleNutritionToWeight(data: NutritionPer100g, weightG: number): AIAnalysisResult {
  const factor = weightG / 100;
  return {
    name: data.name,
    weight_g: weightG,
    calories: Math.round(data.calories_per100g * factor),
    protein_g: Math.round(data.protein_per100g * factor * 10) / 10,
    carbs_total_g: Math.round(data.carbs_total_per100g * factor * 10) / 10,
    carbs_fiber_g: Math.round(data.carbs_fiber_per100g * factor * 10) / 10,
    carbs_sugar_added_g: Math.round(data.carbs_sugar_per100g * factor * 10) / 10,
    fat_total_g: Math.round(data.fat_total_per100g * factor * 10) / 10,
    fat_saturated_g: Math.round(data.fat_saturated_per100g * factor * 10) / 10,
    fat_monounsaturated_g: Math.round(data.fat_monounsaturated_per100g * factor * 10) / 10,
  };
}

/**
 * Legacy function — look up a barcode and return nutrition for default serving.
 */
export async function lookupBarcode(barcode: string): Promise<AIAnalysisResult | null> {
  const per100g = await lookupBarcodePer100g(barcode);
  if (!per100g) return null;
  return scaleNutritionToWeight(per100g, per100g.defaultServingG);
}

/**
 * Text search for food products on Open Food Facts.
 */
export async function searchOpenFoodFacts(query: string, pageSize: number = 10): Promise<FoodSearchResult[]> {
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=${pageSize}`;
    const response = await fetch(url);
    if (!response.ok) return [];

    const data = await response.json();
    const products: any[] = data.products || [];

    return products
      .filter(p => p.nutriments && p.product_name)
      .map(p => {
        const n = p.nutriments;
        return {
          id: `off-${p.code || p._id}`,
          source: 'off' as const,
          name: p.product_name,
          brand: p.brands || undefined,
          calories_per100g: Number(n['energy-kcal_100g'] || 0),
          protein_per100g: Number(n.proteins_100g || 0),
          carbs_per100g: Number(n.carbohydrates_100g || 0),
          fat_per100g: Number(n.fat_100g || 0),
          fiber_per100g: Number(n.fiber_100g || 0) || undefined,
          defaultServingG: Number(p.serving_quantity) || 100,
        };
      })
      .filter(r => r.calories_per100g > 0);
  } catch {
    return [];
  }
}
