import { MealType } from '../types';

export function detectMealType(date?: Date): MealType {
  const now = date || new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const time = hours * 60 + minutes;

  if (time < 9 * 60) return 'breakfast';       // before 09:00
  if (time >= 11 * 60 && time < 14 * 60) return 'lunch';  // 11:00–14:00
  if (time >= 16 * 60 + 30) return 'dinner';   // after 16:30
  return 'snack';
}

export const mealLabels: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

export const mealEmojis: Record<MealType, string> = {
  breakfast: '\u2600\uFE0F',
  lunch: '\uD83C\uDF1E',
  dinner: '\uD83C\uDF19',
  snack: '\uD83C\uDF6A',
};

export const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
