import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  FoodEntry,
  DailySummary,
  MacroGoals,
  UserProfile,
  DEFAULT_USER_PROFILE,
  WeightRecord,
  MacroMode,
  CustomFood,
  MealTemplate,
  MealTemplateItem,
  ProgressPhoto,
  FastingRecord,
  FastingResult,
} from '../types';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('mizitracker.db');
  await initDatabase(db);
  return db;
}

async function initDatabase(database: SQLite.SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS food_log (
      timestamp INTEGER PRIMARY KEY,
      meal_type TEXT NOT NULL,
      name TEXT NOT NULL,
      weight_g REAL DEFAULT 0,
      calories REAL DEFAULT 0,
      protein_g REAL DEFAULT 0,
      carbs_total_g REAL DEFAULT 0,
      carbs_fiber_g REAL DEFAULT 0,
      carbs_sugar_added_g REAL DEFAULT 0,
      fat_total_g REAL DEFAULT 0,
      fat_saturated_g REAL DEFAULT 0,
      fat_monounsaturated_g REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS daily_summary (
      date TEXT PRIMARY KEY,
      total_kcal REAL DEFAULT 0,
      total_protein_g REAL DEFAULT 0,
      total_carbs_g REAL DEFAULT 0,
      total_fat_g REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      protein_g REAL DEFAULT 150,
      carbs_g REAL DEFAULT 250,
      fat_g REAL DEFAULT 70
    );

    CREATE TABLE IF NOT EXISTS weight_history (
      date TEXT PRIMARY KEY,
      weight_kg REAL DEFAULT 0,
      body_fat_percent REAL DEFAULT 0,
      muscle_mass_percent REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS custom_foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      weight_g REAL DEFAULT 0,
      calories REAL DEFAULT 0,
      protein_g REAL DEFAULT 0,
      carbs_total_g REAL DEFAULT 0,
      carbs_fiber_g REAL DEFAULT 0,
      carbs_sugar_added_g REAL DEFAULT 0,
      fat_total_g REAL DEFAULT 0,
      fat_saturated_g REAL DEFAULT 0,
      fat_monounsaturated_g REAL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      photo_uri TEXT NOT NULL,
      weight_kg REAL DEFAULT 0,
      note TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS fasting_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      target_hours REAL NOT NULL,
      actual_hours REAL NOT NULL,
      result TEXT NOT NULL DEFAULT 'completed'
    );
  `);

  // Ensure goals row exists
  const existing = await database.getFirstAsync<{ id: number }>('SELECT id FROM goals WHERE id = 1');
  if (!existing) {
    await database.runAsync('INSERT INTO goals (id, protein_g, carbs_g, fat_g) VALUES (1, 150, 250, 70)');
  }
}

// ========== Food Log operations ==========

export async function addFoodEntry(entry: FoodEntry): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO food_log (timestamp, meal_type, name, weight_g, calories, protein_g, carbs_total_g, carbs_fiber_g, carbs_sugar_added_g, fat_total_g, fat_saturated_g, fat_monounsaturated_g)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    entry.timestamp,
    entry.meal_type,
    entry.name,
    entry.weight_g,
    entry.calories,
    entry.protein_g,
    entry.carbs_total_g,
    entry.carbs_fiber_g,
    entry.carbs_sugar_added_g,
    entry.fat_total_g,
    entry.fat_saturated_g,
    entry.fat_monounsaturated_g
  );
  await updateDailySummary(entry.timestamp);
}

export async function addFoodEntries(entries: FoodEntry[]): Promise<void> {
  for (const entry of entries) {
    await addFoodEntry(entry);
  }
}

export async function updateFoodEntry(entry: FoodEntry): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE food_log SET weight_g=?, calories=?, protein_g=?, carbs_total_g=?, carbs_fiber_g=?, carbs_sugar_added_g=?, fat_total_g=?, fat_saturated_g=?, fat_monounsaturated_g=? WHERE timestamp=?`,
    entry.weight_g,
    entry.calories,
    entry.protein_g,
    entry.carbs_total_g,
    entry.carbs_fiber_g,
    entry.carbs_sugar_added_g,
    entry.fat_total_g,
    entry.fat_saturated_g,
    entry.fat_monounsaturated_g,
    entry.timestamp
  );
  await updateDailySummary(entry.timestamp);
}

export async function deleteFoodEntry(timestamp: number): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM food_log WHERE timestamp = ?', timestamp);
  await updateDailySummary(timestamp);
}

export async function getFoodEntriesForDate(dateStr: string): Promise<FoodEntry[]> {
  const database = await getDatabase();
  const startOfDay = new Date(dateStr);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(dateStr);
  endOfDay.setHours(23, 59, 59, 999);

  return await database.getAllAsync<FoodEntry>(
    'SELECT * FROM food_log WHERE timestamp >= ? AND timestamp <= ? ORDER BY timestamp ASC',
    startOfDay.getTime(),
    endOfDay.getTime()
  );
}

// ========== Daily Summary operations ==========

async function updateDailySummary(timestamp: number): Promise<void> {
  const database = await getDatabase();
  const date = new Date(timestamp);
  const dateStr = date.toISOString().split('T')[0];

  const startOfDay = new Date(dateStr);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(dateStr);
  endOfDay.setHours(23, 59, 59, 999);

  const result = await database.getFirstAsync<{
    total_kcal: number;
    total_protein_g: number;
    total_carbs_g: number;
    total_fat_g: number;
  }>(
    `SELECT
      COALESCE(SUM(calories), 0) as total_kcal,
      COALESCE(SUM(protein_g), 0) as total_protein_g,
      COALESCE(SUM(carbs_total_g), 0) as total_carbs_g,
      COALESCE(SUM(fat_total_g), 0) as total_fat_g
    FROM food_log WHERE timestamp >= ? AND timestamp <= ?`,
    startOfDay.getTime(),
    endOfDay.getTime()
  );

  if (result) {
    await database.runAsync(
      `INSERT OR REPLACE INTO daily_summary (date, total_kcal, total_protein_g, total_carbs_g, total_fat_g)
       VALUES (?, ?, ?, ?, ?)`,
      dateStr,
      result.total_kcal,
      result.total_protein_g,
      result.total_carbs_g,
      result.total_fat_g
    );
  }
}

export async function getDailySummaries(days: number): Promise<DailySummary[]> {
  const database = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startDateStr = startDate.toISOString().split('T')[0];

  return await database.getAllAsync<DailySummary>(
    'SELECT * FROM daily_summary WHERE date >= ? ORDER BY date ASC',
    startDateStr
  );
}

// ========== Goals operations ==========

export async function getGoals(): Promise<MacroGoals> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<MacroGoals>(
    'SELECT protein_g, carbs_g, fat_g FROM goals WHERE id = 1'
  );
  return result || { protein_g: 150, carbs_g: 250, fat_g: 70 };
}

export async function updateGoals(goals: MacroGoals): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE goals SET protein_g = ?, carbs_g = ?, fat_g = ? WHERE id = 1',
    goals.protein_g,
    goals.carbs_g,
    goals.fat_g
  );
}

// ========== User Profile (AsyncStorage) ==========

const PROFILE_STORAGE_KEY = '@nutriarc_user_profile';

let cachedProfile: UserProfile | null = null;

export async function getUserProfile(): Promise<UserProfile> {
  if (cachedProfile) return cachedProfile;
  const stored = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
  if (stored) {
    cachedProfile = { ...DEFAULT_USER_PROFILE, ...JSON.parse(stored) };
    return cachedProfile!;
  }
  cachedProfile = { ...DEFAULT_USER_PROFILE };
  return cachedProfile;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  cachedProfile = profile;
  await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

// ========== Weight History ==========

export async function saveWeightRecord(record: WeightRecord): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT OR REPLACE INTO weight_history (date, weight_kg, body_fat_percent, muscle_mass_percent)
     VALUES (?, ?, ?, ?)`,
    record.date,
    record.weight_kg,
    record.bodyFatPercent,
    record.muscleMassPercent
  );
}

export async function getWeightHistory(days: number): Promise<WeightRecord[]> {
  const database = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startDateStr = startDate.toISOString().split('T')[0];

  const records = await database.getAllAsync<{
    date: string;
    weight_kg: number;
    body_fat_percent: number;
    muscle_mass_percent: number;
  }>(
    'SELECT * FROM weight_history WHERE date >= ? ORDER BY date ASC',
    startDateStr
  );

  return records.map((r) => ({
    date: r.date,
    weight_kg: r.weight_kg,
    bodyFatPercent: r.body_fat_percent,
    muscleMassPercent: r.muscle_mass_percent,
  }));
}

export async function getLatestWeight(): Promise<WeightRecord | null> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<{
    date: string;
    weight_kg: number;
    body_fat_percent: number;
    muscle_mass_percent: number;
  }>('SELECT * FROM weight_history ORDER BY date DESC LIMIT 1');

  if (!result) return null;
  return {
    date: result.date,
    weight_kg: result.weight_kg,
    bodyFatPercent: result.body_fat_percent,
    muscleMassPercent: result.muscle_mass_percent,
  };
}

// ========== Macro Goals Calculation ==========

export function calculateMacrosFromWeight(
  weight_kg: number,
  mode: MacroMode
): MacroGoals {
  if (weight_kg <= 0) {
    return { protein_g: 150, carbs_g: 250, fat_g: 70 };
  }

  // Macro ratios per mode (protein g/kg, fat g/kg)
  let proteinPerKg: number;
  let fatPerKg: number;

  switch (mode) {
    case 'surplus':
      proteinPerKg = 1.65;
      fatPerKg = 1.0;
      break;
    case 'deficit':
      proteinPerKg = 2.0;
      fatPerKg = 1.0;
      break;
    case 'aggressive_deficit':
      proteinPerKg = 2.2;
      fatPerKg = 0.9;
      break;
    case 'maintenance':
    default:
      proteinPerKg = 1.8;
      fatPerKg = 1.1;
      break;
  }

  const protein_g = Math.round(weight_kg * proteinPerKg);
  const fat_g = Math.round(weight_kg * fatPerKg);

  // Base TDEE: 30 kcal per kg, rounded up to nearest 1 kcal
  let totalKcal = Math.ceil(weight_kg * 30);

  if (mode === 'surplus') {
    totalKcal += 300;
  } else if (mode === 'deficit') {
    totalKcal -= 300;
  } else if (mode === 'aggressive_deficit') {
    totalKcal -= 500;
  }

  // Remaining kcal for carbs
  const proteinKcal = protein_g * 4;
  const fatKcal = fat_g * 9;
  const carbsKcal = Math.max(0, totalKcal - proteinKcal - fatKcal);
  const carbs_g = Math.round(carbsKcal / 4);

  return { protein_g, carbs_g, fat_g };
}

// ========== AI Feature Helpers ==========

export async function getMealAverageKcal(
  mealType: string,
  days: number = 14
): Promise<number> {
  const database = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const result = await database.getFirstAsync<{ avg_kcal: number }>(
    `SELECT AVG(day_total) as avg_kcal FROM (
      SELECT SUM(calories) as day_total
      FROM food_log
      WHERE meal_type = ? AND timestamp >= ?
      GROUP BY date(timestamp / 1000, 'unixepoch', 'localtime')
    )`,
    mealType,
    startDate.getTime()
  );

  return result?.avg_kcal || 0;
}

export async function getFoodHistoryForInsights(
  days: number
): Promise<Array<{
  date: string;
  totalKcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  foods: string[];
}>> {
  const database = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const entries = await database.getAllAsync<FoodEntry>(
    'SELECT * FROM food_log WHERE timestamp >= ? ORDER BY timestamp ASC',
    startDate.getTime()
  );

  // Group by date
  const grouped = new Map<string, FoodEntry[]>();
  for (const entry of entries) {
    const date = new Date(entry.timestamp).toISOString().split('T')[0];
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date)!.push(entry);
  }

  return Array.from(grouped.entries()).map(([date, dayEntries]) => ({
    date,
    totalKcal: dayEntries.reduce((s, e) => s + e.calories, 0),
    protein_g: dayEntries.reduce((s, e) => s + e.protein_g, 0),
    carbs_g: dayEntries.reduce((s, e) => s + e.carbs_total_g, 0),
    fat_g: dayEntries.reduce((s, e) => s + e.fat_total_g, 0),
    foods: dayEntries.map((e) => e.name),
  }));
}

// ========== Frequently eaten foods (for favorites) ==========

export async function getTopFoods(days: number = 14, limit: number = 10): Promise<string[]> {
  const database = await getDatabase();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const results = await database.getAllAsync<{ name: string; cnt: number }>(
    `SELECT name, COUNT(*) as cnt FROM food_log
     WHERE timestamp >= ?
     GROUP BY LOWER(name)
     ORDER BY cnt DESC
     LIMIT ?`,
    startDate.getTime(),
    limit
  );

  return results.map((r) => r.name);
}

// ========== Daily Check-in ==========

const LAST_CHECKIN_KEY = '@nutriarc_last_checkin';

export async function getLastCheckInDate(): Promise<string | null> {
  return await AsyncStorage.getItem(LAST_CHECKIN_KEY);
}

export async function setLastCheckInDate(date: string): Promise<void> {
  await AsyncStorage.setItem(LAST_CHECKIN_KEY, date);
}

// ========== Custom Foods ==========

export async function addCustomFood(food: Omit<CustomFood, 'id'>): Promise<number> {
  const database = await getDatabase();
  const result = await database.runAsync(
    `INSERT INTO custom_foods (name, weight_g, calories, protein_g, carbs_total_g, carbs_fiber_g, carbs_sugar_added_g, fat_total_g, fat_saturated_g, fat_monounsaturated_g, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    food.name, food.weight_g, food.calories, food.protein_g,
    food.carbs_total_g, food.carbs_fiber_g, food.carbs_sugar_added_g,
    food.fat_total_g, food.fat_saturated_g, food.fat_monounsaturated_g,
    food.created_at
  );
  return result.lastInsertRowId;
}

export async function getAllCustomFoods(): Promise<CustomFood[]> {
  const database = await getDatabase();
  return await database.getAllAsync<CustomFood>(
    'SELECT * FROM custom_foods ORDER BY created_at DESC'
  );
}

export async function deleteCustomFood(id: number): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM custom_foods WHERE id = ?', id);
}

export async function updateCustomFood(food: CustomFood): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE custom_foods SET name=?, weight_g=?, calories=?, protein_g=?, carbs_total_g=?, carbs_fiber_g=?, carbs_sugar_added_g=?, fat_total_g=?, fat_saturated_g=?, fat_monounsaturated_g=? WHERE id=?`,
    food.name, food.weight_g, food.calories, food.protein_g,
    food.carbs_total_g, food.carbs_fiber_g, food.carbs_sugar_added_g,
    food.fat_total_g, food.fat_saturated_g, food.fat_monounsaturated_g,
    food.id
  );
}

// ========== Meal Templates ==========

export async function addMealTemplate(name: string, items: MealTemplateItem[]): Promise<number> {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO meal_templates (name, items_json, created_at) VALUES (?, ?, ?)',
    name, JSON.stringify(items), Date.now()
  );
  return result.lastInsertRowId;
}

export async function getAllMealTemplates(): Promise<MealTemplate[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ id: number; name: string; items_json: string; created_at: number }>(
    'SELECT * FROM meal_templates ORDER BY created_at DESC'
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    items: JSON.parse(r.items_json) as MealTemplateItem[],
    created_at: r.created_at,
  }));
}

export async function deleteMealTemplate(id: number): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM meal_templates WHERE id = ?', id);
}

export async function updateMealTemplate(id: number, name: string, items: MealTemplateItem[]): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE meal_templates SET name=?, items_json=? WHERE id=?',
    name, JSON.stringify(items), id
  );
}

// ========== Progress Photos ==========

export async function addProgressPhoto(photo: Omit<ProgressPhoto, 'id'>): Promise<number> {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO progress_photos (date, photo_uri, weight_kg, note) VALUES (?, ?, ?, ?)',
    photo.date, photo.photo_uri, photo.weight_kg, photo.note
  );
  return result.lastInsertRowId;
}

export async function getAllProgressPhotos(): Promise<ProgressPhoto[]> {
  const database = await getDatabase();
  return await database.getAllAsync<ProgressPhoto>(
    'SELECT * FROM progress_photos ORDER BY date ASC'
  );
}

export async function deleteProgressPhoto(id: number): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM progress_photos WHERE id = ?', id);
}

// ========== Fasting History ==========

export async function addFastingRecord(
  startTime: number,
  endTime: number,
  targetHours: number,
  result: FastingResult,
): Promise<number> {
  const database = await getDatabase();
  const actualHours = Math.round(((endTime - startTime) / (1000 * 60 * 60)) * 10) / 10;
  const dbResult = await database.runAsync(
    'INSERT INTO fasting_history (start_time, end_time, target_hours, actual_hours, result) VALUES (?, ?, ?, ?, ?)',
    startTime, endTime, targetHours, actualHours, result,
  );
  return dbResult.lastInsertRowId;
}

export async function getFastingHistory(limit: number = 50): Promise<FastingRecord[]> {
  const database = await getDatabase();
  return await database.getAllAsync<FastingRecord>(
    `SELECT id, start_time as startTime, end_time as endTime, target_hours as targetHours, actual_hours as actualHours, result
     FROM fasting_history ORDER BY start_time DESC LIMIT ?`,
    limit,
  );
}

// ========== Streak operations ==========

export async function getCurrentStreak(): Promise<number> {
  const database = await getDatabase();
  const today = new Date();
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    const row = await database.getFirstAsync<{ total_kcal: number }>(
      'SELECT total_kcal FROM daily_summary WHERE date = ?',
      dateStr
    );

    if (row && row.total_kcal > 0) {
      streak++;
    } else {
      // Allow today to be unlogged (streak still counts if yesterday was logged)
      if (i === 0) continue;
      break;
    }
  }
  return streak;
}

export async function getLongestStreak(): Promise<number> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ date: string; total_kcal: number }>(
    'SELECT date, total_kcal FROM daily_summary WHERE total_kcal > 0 ORDER BY date ASC'
  );

  let longest = 0;
  let current = 0;
  let prevDate: Date | null = null;

  for (const row of rows) {
    const d = new Date(row.date + 'T12:00:00');
    if (prevDate) {
      const diff = Math.round((d.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diff === 1) {
        current++;
      } else {
        current = 1;
      }
    } else {
      current = 1;
    }
    if (current > longest) longest = current;
    prevDate = d;
  }
  return longest;
}
