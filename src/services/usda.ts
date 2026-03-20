import { FoodSearchResult } from '../types';

// USDA FoodData Central — free public API key
// Register at https://fdc.nal.usda.gov/api-key-signup.html for your own
const USDA_API_KEY = 'DEMO_KEY';
const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';

interface USDANutrient {
  nutrientId: number;
  nutrientName: string;
  value: number;
  unitName: string;
}

interface USDAFood {
  fdcId: number;
  description: string;
  brandName?: string;
  brandOwner?: string;
  foodNutrients: USDANutrient[];
  servingSize?: number;
  servingSizeUnit?: string;
}

// Nutrient IDs
const ENERGY = 1008;
const PROTEIN = 1003;
const CARBS = 1005;
const FAT = 1004;
const FIBER = 1079;

function extractNutrient(nutrients: USDANutrient[], id: number): number {
  const n = nutrients.find(n => n.nutrientId === id);
  return n ? Math.round(n.value * 10) / 10 : 0;
}

export async function searchUSDA(query: string, pageSize: number = 15): Promise<FoodSearchResult[]> {
  const url = `${BASE_URL}/foods/search?api_key=${USDA_API_KEY}&query=${encodeURIComponent(query)}&pageSize=${pageSize}&dataType=Foundation,SR%20Legacy`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`USDA API error: ${response.status}`);

  const data = await response.json();
  const foods: USDAFood[] = data.foods || [];

  return foods.map(food => ({
    id: `usda-${food.fdcId}`,
    source: 'usda' as const,
    name: food.description,
    brand: food.brandName || food.brandOwner || undefined,
    calories_per100g: extractNutrient(food.foodNutrients, ENERGY),
    protein_per100g: extractNutrient(food.foodNutrients, PROTEIN),
    carbs_per100g: extractNutrient(food.foodNutrients, CARBS),
    fat_per100g: extractNutrient(food.foodNutrients, FAT),
    fiber_per100g: extractNutrient(food.foodNutrients, FIBER) || undefined,
    defaultServingG: food.servingSize && food.servingSizeUnit === 'g' ? food.servingSize : 100,
  }));
}
