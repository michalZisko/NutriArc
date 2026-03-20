export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodEntry {
  timestamp: number;
  meal_type: MealType;
  name: string;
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

export interface DailySummary {
  date: string;
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
}

export interface MacroGoals {
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export type MacroMode = 'surplus' | 'deficit' | 'maintenance' | 'aggressive_deficit';

export type DietaryPreference =
  | 'omnivore'
  | 'vegetarian'
  | 'vegan'
  | 'pescatarian'
  | 'carnivore'
  | 'keto'
  | 'paleo';

export const DIETARY_OPTIONS: { value: DietaryPreference; label: string; icon: string }[] = [
  { value: 'omnivore', label: 'Omnivore', icon: '🍽️' },
  { value: 'vegetarian', label: 'Vegetarian', icon: '🥬' },
  { value: 'vegan', label: 'Vegan', icon: '🌱' },
  { value: 'pescatarian', label: 'Pescatarian', icon: '🐟' },
  { value: 'carnivore', label: 'Carnivore', icon: '🥩' },
  { value: 'keto', label: 'Keto', icon: '🥑' },
  { value: 'paleo', label: 'Paleo', icon: '🦴' },
];

export interface UserProfile {
  name: string;
  dateOfBirth: string; // YYYY-MM-DD or empty
  dietaryPreference: DietaryPreference;
  allergies: string[];
  favoriteFoods: string[];
  dislikedFoods: string[];
  weight_kg: number;
  bodyFatPercent: number; // 0 if not set
  muscleMassPercent: number; // 0 if not set
  targetWeight_kg: number;
  macroMode: MacroMode;
  avatarUri: string; // local URI to profile photo, empty = default broccoli
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: '',
  dateOfBirth: '',
  dietaryPreference: 'omnivore',
  allergies: [],
  favoriteFoods: [],
  dislikedFoods: [],
  weight_kg: 0,
  bodyFatPercent: 0,
  muscleMassPercent: 0,
  targetWeight_kg: 0,
  macroMode: 'maintenance',
  avatarUri: '',
};

export interface WeightRecord {
  date: string;
  weight_kg: number;
  bodyFatPercent: number;
  muscleMassPercent: number;
}

export interface AIAnalysisResult {
  name: string;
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

export type InputMethod = 'barcode' | 'photo' | 'text' | 'manual';

// ========== Custom Foods & Meal Templates ==========

export interface CustomFood {
  id: number;
  name: string;
  weight_g: number;
  calories: number;
  protein_g: number;
  carbs_total_g: number;
  carbs_fiber_g: number;
  carbs_sugar_added_g: number;
  fat_total_g: number;
  fat_saturated_g: number;
  fat_monounsaturated_g: number;
  created_at: number;
}

export interface MealTemplateItem {
  food_name: string;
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

export interface MealTemplate {
  id: number;
  name: string;
  items: MealTemplateItem[];
  created_at: number;
}

// ========== Progress Photos ==========

export interface ProgressPhoto {
  id: number;
  date: string;
  photo_uri: string;
  weight_kg: number;
  note: string;
}

// ========== Fasting ==========

export interface FastingState {
  startTime: number;      // timestamp ms
  targetHours: number;    // e.g., 16, 18, 20, 24, 36
  isActive: boolean;
}

export const FASTING_PRESETS: { label: string; hours: number }[] = [
  { label: '16:8', hours: 16 },
  { label: '18:6', hours: 18 },
  { label: '20:4', hours: 20 },
  { label: '24h', hours: 24 },
  { label: '36h', hours: 36 },
];

// ========== Food Search ==========

export interface FoodSearchResult {
  id: string;              // 'usda-{fdcId}' or 'off-{barcode}'
  source: 'usda' | 'off';
  name: string;
  brand?: string;
  calories_per100g: number;
  protein_per100g: number;
  carbs_per100g: number;
  fat_per100g: number;
  fiber_per100g?: number;
  defaultServingG: number;
}

// ========== Fasting History ==========

export type FastingResult = 'completed' | 'cancelled';

export interface FastingRecord {
  id: number;
  startTime: number;       // timestamp ms
  endTime: number;         // timestamp ms
  targetHours: number;     // planned duration
  actualHours: number;     // actual elapsed hours (rounded to 1 decimal)
  result: FastingResult;   // completed or cancelled early
}
