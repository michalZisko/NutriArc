import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase, addFoodEntry } from './database';
import { FoodEntry } from '../types';

const MOCK_DATA_FLAG = '@nutriarc_mock_data_inserted';

interface MockFood {
  name: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  weight_g: number;
  calories: number;
  protein_g: number;
  carbs_total_g: number;
  carbs_fiber_g: number;
  carbs_sugar_added_g: number;
  fat_total_g: number;
  fat_saturated_g: number;
  fat_monounsaturated_g: number;
}

const breakfastFoods: MockFood[] = [
  { name: 'Oatmeal with Berries', meal_type: 'breakfast', weight_g: 350, calories: 380, protein_g: 14, carbs_total_g: 62, carbs_fiber_g: 8, carbs_sugar_added_g: 5, fat_total_g: 8, fat_saturated_g: 1.5, fat_monounsaturated_g: 2.5 },
  { name: 'Eggs', meal_type: 'breakfast', weight_g: 200, calories: 310, protein_g: 24, carbs_total_g: 2, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 22, fat_saturated_g: 7, fat_monounsaturated_g: 9 },
  { name: 'Greek Yogurt', meal_type: 'breakfast', weight_g: 250, calories: 220, protein_g: 30, carbs_total_g: 12, carbs_fiber_g: 0, carbs_sugar_added_g: 4, fat_total_g: 6, fat_saturated_g: 3, fat_monounsaturated_g: 1.5 },
  { name: 'Protein Shake', meal_type: 'breakfast', weight_g: 400, calories: 280, protein_g: 40, carbs_total_g: 18, carbs_fiber_g: 2, carbs_sugar_added_g: 3, fat_total_g: 5, fat_saturated_g: 1, fat_monounsaturated_g: 1.5 },
  { name: 'Banana', meal_type: 'breakfast', weight_g: 120, calories: 105, protein_g: 1.3, carbs_total_g: 27, carbs_fiber_g: 3, carbs_sugar_added_g: 0, fat_total_g: 0.4, fat_saturated_g: 0.1, fat_monounsaturated_g: 0.1 },
];

const lunchFoods: MockFood[] = [
  { name: 'Chicken Breast', meal_type: 'lunch', weight_g: 250, calories: 410, protein_g: 58, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 18, fat_saturated_g: 5, fat_monounsaturated_g: 7 },
  { name: 'Brown Rice', meal_type: 'lunch', weight_g: 200, calories: 260, protein_g: 6, carbs_total_g: 55, carbs_fiber_g: 4, carbs_sugar_added_g: 0, fat_total_g: 2, fat_saturated_g: 0.4, fat_monounsaturated_g: 0.7 },
  { name: 'Quinoa Bowl', meal_type: 'lunch', weight_g: 300, calories: 370, protein_g: 14, carbs_total_g: 58, carbs_fiber_g: 6, carbs_sugar_added_g: 0, fat_total_g: 8, fat_saturated_g: 1, fat_monounsaturated_g: 2.5 },
  { name: 'Salmon Fillet', meal_type: 'lunch', weight_g: 200, calories: 400, protein_g: 44, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 24, fat_saturated_g: 5, fat_monounsaturated_g: 8 },
  { name: 'Sweet Potato', meal_type: 'lunch', weight_g: 200, calories: 180, protein_g: 4, carbs_total_g: 42, carbs_fiber_g: 6, carbs_sugar_added_g: 0, fat_total_g: 0.2, fat_saturated_g: 0, fat_monounsaturated_g: 0 },
];

const dinnerFoods: MockFood[] = [
  { name: 'Steak', meal_type: 'dinner', weight_g: 250, calories: 500, protein_g: 52, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 32, fat_saturated_g: 13, fat_monounsaturated_g: 14 },
  { name: 'Chicken Breast', meal_type: 'dinner', weight_g: 220, calories: 360, protein_g: 50, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 16, fat_saturated_g: 4.5, fat_monounsaturated_g: 6 },
  { name: 'Salmon Fillet', meal_type: 'dinner', weight_g: 220, calories: 440, protein_g: 48, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 26, fat_saturated_g: 5.5, fat_monounsaturated_g: 9 },
  { name: 'Brown Rice', meal_type: 'dinner', weight_g: 180, calories: 234, protein_g: 5, carbs_total_g: 50, carbs_fiber_g: 3.5, carbs_sugar_added_g: 0, fat_total_g: 1.8, fat_saturated_g: 0.3, fat_monounsaturated_g: 0.6 },
  { name: 'Avocado', meal_type: 'dinner', weight_g: 80, calories: 128, protein_g: 1.6, carbs_total_g: 7, carbs_fiber_g: 5, carbs_sugar_added_g: 0, fat_total_g: 12, fat_saturated_g: 1.7, fat_monounsaturated_g: 8 },
  { name: 'Olive Oil Dressing', meal_type: 'dinner', weight_g: 20, calories: 160, protein_g: 0, carbs_total_g: 0, carbs_fiber_g: 0, carbs_sugar_added_g: 0, fat_total_g: 18, fat_saturated_g: 2.5, fat_monounsaturated_g: 13 },
];

const snackFoods: MockFood[] = [
  { name: 'Almonds', meal_type: 'snack', weight_g: 40, calories: 230, protein_g: 8, carbs_total_g: 8, carbs_fiber_g: 5, carbs_sugar_added_g: 0, fat_total_g: 20, fat_saturated_g: 1.5, fat_monounsaturated_g: 12.5 },
  { name: 'Protein Shake', meal_type: 'snack', weight_g: 350, calories: 240, protein_g: 35, carbs_total_g: 12, carbs_fiber_g: 1, carbs_sugar_added_g: 2, fat_total_g: 5, fat_saturated_g: 1, fat_monounsaturated_g: 1.5 },
  { name: 'Banana', meal_type: 'snack', weight_g: 120, calories: 105, protein_g: 1.3, carbs_total_g: 27, carbs_fiber_g: 3, carbs_sugar_added_g: 0, fat_total_g: 0.4, fat_saturated_g: 0.1, fat_monounsaturated_g: 0.1 },
  { name: 'Greek Yogurt', meal_type: 'snack', weight_g: 200, calories: 176, protein_g: 24, carbs_total_g: 10, carbs_fiber_g: 0, carbs_sugar_added_g: 3, fat_total_g: 5, fat_saturated_g: 2.5, fat_monounsaturated_g: 1 },
];

// Meal time hours
const mealHours = {
  breakfast: 8,
  lunch: 12,
  dinner: 19,
  snack: 15,
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function applyVariation(value: number, variationPct: number): number {
  const factor = 1 + (Math.random() * 2 - 1) * variationPct;
  return Math.round(value * factor * 10) / 10;
}

// Day meal plans - each plan is a combination of foods that roughly hits targets
// Target: ~180g protein, ~250g carbs, ~110g fat per day
interface DayPlan {
  breakfast: MockFood[];
  lunch: MockFood[];
  dinner: MockFood[];
  snack: MockFood[];
}

function generateDayPlan(): DayPlan {
  const plans: DayPlan[] = [
    {
      breakfast: [breakfastFoods[0], breakfastFoods[2]], // Oatmeal + Greek Yogurt
      lunch: [lunchFoods[0], lunchFoods[1]], // Chicken + Brown Rice
      dinner: [dinnerFoods[0], dinnerFoods[4]], // Steak + Avocado
      snack: [snackFoods[0]], // Almonds
    },
    {
      breakfast: [breakfastFoods[3], breakfastFoods[4]], // Protein Shake + Banana
      lunch: [lunchFoods[3], lunchFoods[2]], // Salmon + Quinoa Bowl
      dinner: [dinnerFoods[1], dinnerFoods[3], dinnerFoods[5]], // Chicken + Rice + Olive Oil
      snack: [snackFoods[3]], // Greek Yogurt
    },
    {
      breakfast: [breakfastFoods[1], breakfastFoods[0]], // Eggs + Oatmeal
      lunch: [lunchFoods[0], lunchFoods[4]], // Chicken + Sweet Potato
      dinner: [dinnerFoods[2], dinnerFoods[3]], // Salmon + Brown Rice
      snack: [snackFoods[1]], // Protein Shake
    },
    {
      breakfast: [breakfastFoods[2], breakfastFoods[4]], // Greek Yogurt + Banana
      lunch: [lunchFoods[3], lunchFoods[1]], // Salmon + Brown Rice
      dinner: [dinnerFoods[0], dinnerFoods[4], dinnerFoods[5]], // Steak + Avocado + Olive Oil
      snack: [snackFoods[0], snackFoods[2]], // Almonds + Banana
    },
    {
      breakfast: [breakfastFoods[3], breakfastFoods[1]], // Protein Shake + Eggs
      lunch: [lunchFoods[2], lunchFoods[0]], // Quinoa Bowl + Chicken
      dinner: [dinnerFoods[1], dinnerFoods[3], dinnerFoods[4]], // Chicken + Rice + Avocado
      snack: [snackFoods[3]], // Greek Yogurt
    },
  ];

  return pickRandom(plans);
}

export async function insertMockData(): Promise<void> {
  const database = await getDatabase();

  // Check if there are already entries
  const existing = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM food_log'
  );
  if (existing && existing.count > 0) {
    return; // Skip if data already exists
  }

  // Generate entries for the last 7 days (today - 6 through today)
  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const date = new Date();
    date.setDate(date.getDate() - dayOffset);
    date.setMinutes(0, 0, 0);

    const plan = generateDayPlan();
    const variation = 0.1; // +/- 10%

    const meals: { foods: MockFood[]; mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack' }[] = [
      { foods: plan.breakfast, mealType: 'breakfast' },
      { foods: plan.lunch, mealType: 'lunch' },
      { foods: plan.dinner, mealType: 'dinner' },
      { foods: plan.snack, mealType: 'snack' },
    ];

    for (const meal of meals) {
      for (let i = 0; i < meal.foods.length; i++) {
        const food = meal.foods[i];
        const mealDate = new Date(date);
        mealDate.setHours(mealHours[meal.mealType], i * 5, 0, 0);

        const entry: FoodEntry = {
          timestamp: mealDate.getTime(),
          meal_type: meal.mealType,
          name: food.name,
          weight_g: applyVariation(food.weight_g, variation),
          calories: applyVariation(food.calories, variation),
          protein_g: applyVariation(food.protein_g, variation),
          carbs_total_g: applyVariation(food.carbs_total_g, variation),
          carbs_fiber_g: applyVariation(food.carbs_fiber_g, variation),
          carbs_sugar_added_g: applyVariation(food.carbs_sugar_added_g, variation),
          fat_total_g: applyVariation(food.fat_total_g, variation),
          fat_saturated_g: applyVariation(food.fat_saturated_g, variation),
          fat_monounsaturated_g: applyVariation(food.fat_monounsaturated_g, variation),
        };

        await addFoodEntry(entry);
      }
    }
  }

  await AsyncStorage.setItem(MOCK_DATA_FLAG, 'true');
  console.log('Mock data inserted successfully');
}

export async function clearMockData(): Promise<void> {
  const flag = await AsyncStorage.getItem(MOCK_DATA_FLAG);
  if (flag !== 'true') return;

  const database = await getDatabase();
  await database.execAsync('DELETE FROM food_log');
  await database.execAsync('DELETE FROM daily_summary');
  await AsyncStorage.removeItem(MOCK_DATA_FLAG);
  console.log('Mock data cleared for prod mode');
}
