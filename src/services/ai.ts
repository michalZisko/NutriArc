import AsyncStorage from '@react-native-async-storage/async-storage';
import { AIAnalysisResult, UserProfile } from '../types';
import { isDevMode } from '../config';

export interface AIConfig {
  anthropicKey: string;
  aiEnabled: boolean;
}

const STORAGE_KEY = '@nutriarc_ai_config';

let cachedConfig: AIConfig | null = null;

export async function getAIConfig(): Promise<AIConfig> {
  if (cachedConfig) return cachedConfig;

  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    // Ensure backward compatibility — old configs may lack aiEnabled
    cachedConfig = { aiEnabled: false, ...parsed };
    return cachedConfig!;
  }
  cachedConfig = { anthropicKey: '', aiEnabled: false };
  return cachedConfig;
}

export async function saveAIConfig(config: AIConfig): Promise<void> {
  cachedConfig = config;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export async function isAIConfigured(): Promise<boolean> {
  const config = await getAIConfig();
  // If user explicitly disabled AI features, always return false
  if (config.aiEnabled === false) return false;
  if (isDevMode()) return true;
  return !!config.anthropicKey.trim();
}

export async function validateAnthropicKey(key: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    });

    if (response.ok) return { valid: true };
    if (response.status === 401) return { valid: false, error: 'Invalid API key' };
    if (response.status === 403) return { valid: false, error: 'API key does not have access' };
    return { valid: false, error: `API error (${response.status})` };
  } catch {
    return { valid: false, error: 'Could not reach Anthropic API. Check your connection.' };
  }
}

// ========== Model Constants ==========
// Haiku = cheap & fast, used for most text-based tasks
// Sonnet = higher quality, used only for vision/image analysis
const MODEL_HAIKU = 'claude-3-5-haiku-20241022';
const MODEL_SONNET = 'claude-sonnet-4-20250514';

// ========== API Call Helpers ==========

const NUTRITION_SYSTEM_PROMPT = `You are a nutrition analysis assistant. Analyze the provided food information and return ONLY a JSON object with these exact fields:
{
  "name": "food item name",
  "weight_g": total weight in grams,
  "calories": total calories (kcal),
  "protein_g": protein in grams,
  "carbs_total_g": total carbohydrates in grams,
  "carbs_fiber_g": dietary fiber in grams,
  "carbs_sugar_added_g": "of which sugars" (added/declared sugars from nutrition label) in grams,
  "fat_total_g": total fat in grams,
  "fat_saturated_g": saturated fat in grams,
  "fat_monounsaturated_g": monounsaturated fat in grams
}

IMPORTANT:
- Return values for the TOTAL weight specified, not per 100g
- "carbs_sugar_added_g" maps to "of which sugars" / "z toho cukor" on nutrition labels
- Separate fat into saturated and monounsaturated
- Return ONLY valid JSON, no markdown, no explanation
- If you cannot determine a value, use 0`;

async function callAnthropic(
  systemPrompt: string,
  messages: Array<{ role: string; content: any }>,
  model: string = MODEL_SONNET,
  maxTokens: number = 1024,
): Promise<string> {
  const config = await getAIConfig();
  const apiKey = config.anthropicKey;

  if (!apiKey && !isDevMode()) {
    throw new Error('API key not configured. Go to Settings to add your Anthropic API key.');
  }

  if (!apiKey && isDevMode()) {
    // In dev mode without key, return mock response
    return getMockResponse(systemPrompt);
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API error: ${error}`);
  }

  const data = await response.json();
  return data.content[0].text;
}

function getMockResponse(systemPrompt: string): string {
  if (systemPrompt.includes('nutrition analysis')) {
    return JSON.stringify({
      name: 'Mock Food (DEV)',
      weight_g: 100,
      calories: 200,
      protein_g: 15,
      carbs_total_g: 25,
      carbs_fiber_g: 3,
      carbs_sugar_added_g: 5,
      fat_total_g: 6,
      fat_saturated_g: 2,
      fat_monounsaturated_g: 3,
    });
  }
  if (systemPrompt.includes('food identification')) {
    return JSON.stringify([
      { name: 'Mock Chicken (DEV)', weight_g: 150 },
      { name: 'Mock Rice (DEV)', weight_g: 200 },
    ]);
  }
  if (systemPrompt.includes('NutriSupport Chat')) {
    return 'Ahoj! 🍳 Co dnes varime? Povedz mi, na co mas chut, kolko ludi varime a ja ti pripravim kompletny recept aj s nakupnym zoznamom!';
  }
  if (systemPrompt.includes('NutriSupport')) {
    return JSON.stringify({
      name: 'Mock Healthy Meal (DEV)',
      description: 'A balanced meal for testing',
      ingredients: ['100g chicken breast', '150g brown rice', '50g broccoli'],
      calories: 450,
      protein_g: 35,
      carbs_g: 55,
      fat_g: 8,
      preparation: 'Cook everything. DEV mode mock response.',
    });
  }
  if (systemPrompt.includes('nutrition coach') || systemPrompt.includes('eating habits')) {
    return JSON.stringify({
      overallScore: 7,
      insights: ['This is a mock insight (DEV mode)'],
      warnings: ['Mock warning: no real data analyzed'],
      positives: ['Mock positive: testing works!'],
    });
  }
  if (systemPrompt.includes('junk food') || systemPrompt.includes('unhealthy')) {
    return JSON.stringify({
      isJunkFood: true,
      warning: 'DEV MODE: This is a mock junk food warning.',
    });
  }
  return '{"message": "Mock response (DEV mode)"}';
}

function parseAIResponse(text: string): AIAnalysisResult {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in AI response');
  }

  const parsed = JSON.parse(jsonMatch[0]);

  return {
    name: parsed.name || 'Unknown food',
    weight_g: Number(parsed.weight_g) || 0,
    calories: Number(parsed.calories) || 0,
    protein_g: Number(parsed.protein_g) || 0,
    carbs_total_g: Number(parsed.carbs_total_g) || 0,
    carbs_fiber_g: Number(parsed.carbs_fiber_g) || 0,
    carbs_sugar_added_g: Number(parsed.carbs_sugar_added_g) || 0,
    fat_total_g: Number(parsed.fat_total_g) || 0,
    fat_saturated_g: Number(parsed.fat_saturated_g) || 0,
    fat_monounsaturated_g: Number(parsed.fat_monounsaturated_g) || 0,
  };
}

// ========== Food Analysis ==========

export async function analyzeTextInput(description: string): Promise<AIAnalysisResult> {
  const messages = [
    {
      role: 'user',
      content: `Analyze the nutritional content of: "${description}"`,
    },
  ];

  const text = await callAnthropic(NUTRITION_SYSTEM_PROMPT, messages, MODEL_HAIKU);
  return parseAIResponse(text);
}

export async function analyzeImage(base64Image: string): Promise<AIAnalysisResult> {
  const messages = [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'Analyze this nutrition label photo. Extract all macro information and return the JSON.',
        },
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/jpeg',
            data: base64Image,
          },
        },
      ],
    },
  ];

  const text = await callAnthropic(NUTRITION_SYSTEM_PROMPT, messages);
  return parseAIResponse(text);
}

// ========== Photo Food: Identify food items from a photo ==========

export interface IdentifiedFoodItem {
  name: string;
  weight_g: number;
}

export async function identifyFoodFromPhoto(
  base64Image: string
): Promise<IdentifiedFoodItem[]> {
  const systemPrompt = `You are a food identification assistant. Look at the photo of a meal/plate/tray and identify each individual food item visible. For each item, estimate its weight in grams based on visual size.

Return ONLY a JSON array:
[
  { "name": "food item name", "weight_g": estimated weight in grams },
  ...
]

IMPORTANT:
- Identify EACH separate food item (e.g. rice, chicken breast, tomatoes — not "chicken with rice")
- If you see a sauce or dressing, include it as a separate item
- Estimate realistic weights based on visual portion size
- Return ONLY valid JSON array, no markdown, no explanation
- Use common food names in English`;

  const messages = [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'Identify each food item in this photo and estimate the weight of each. Return a JSON array.',
        },
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/jpeg',
            data: base64Image,
          },
        },
      ],
    },
  ];

  const text = await callAnthropic(systemPrompt, messages);
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('No JSON found in response');

  const parsed = JSON.parse(jsonMatch[0]);
  return parsed.map((item: any) => ({
    name: String(item.name || 'Unknown food'),
    weight_g: Number(item.weight_g) || 100,
  }));
}

export async function estimateFoodItemsMacros(
  items: IdentifiedFoodItem[]
): Promise<AIAnalysisResult[]> {
  const itemsDescription = items
    .map((item) => `- ${item.name}: ${item.weight_g}g`)
    .join('\n');

  const systemPrompt = `You are a nutrition analysis assistant. For each food item listed with its weight, estimate the complete nutritional information.

Return ONLY a JSON array of objects, one per food item, in the same order as provided:
[
  {
    "name": "food item name",
    "weight_g": weight in grams,
    "calories": total calories (kcal),
    "protein_g": protein in grams,
    "carbs_total_g": total carbohydrates in grams,
    "carbs_fiber_g": dietary fiber in grams,
    "carbs_sugar_added_g": added sugars in grams,
    "fat_total_g": total fat in grams,
    "fat_saturated_g": saturated fat in grams,
    "fat_monounsaturated_g": monounsaturated fat in grams
  },
  ...
]

IMPORTANT:
- Return values for the TOTAL weight specified, not per 100g
- Return ONLY valid JSON array, no markdown, no explanation
- If you cannot determine a value, use 0`;

  const messages = [
    {
      role: 'user',
      content: `Estimate the nutritional content for each of these food items:\n${itemsDescription}`,
    },
  ];

  const text = await callAnthropic(systemPrompt, messages, MODEL_HAIKU);
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('No JSON found in response');

  const parsed = JSON.parse(jsonMatch[0]);
  return parsed.map((item: any) => ({
    name: String(item.name || 'Unknown food'),
    weight_g: Number(item.weight_g) || 0,
    calories: Number(item.calories) || 0,
    protein_g: Number(item.protein_g) || 0,
    carbs_total_g: Number(item.carbs_total_g) || 0,
    carbs_fiber_g: Number(item.carbs_fiber_g) || 0,
    carbs_sugar_added_g: Number(item.carbs_sugar_added_g) || 0,
    fat_total_g: Number(item.fat_total_g) || 0,
    fat_saturated_g: Number(item.fat_saturated_g) || 0,
    fat_monounsaturated_g: Number(item.fat_monounsaturated_g) || 0,
  }));
}

// ========== NutriSupport: Meal Suggestion ==========

export interface MealSuggestion {
  name: string;
  description: string;
  ingredients: string[];
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  preparation: string;
}

function buildUserContextString(profile?: UserProfile): string {
  if (!profile) return '';
  const parts: string[] = [];

  if (profile.name) parts.push(`User's name: ${profile.name}`);
  if (profile.dietaryPreference !== 'omnivore') {
    parts.push(`Dietary preference: ${profile.dietaryPreference}`);
  }
  if (profile.allergies.length > 0) {
    parts.push(`CRITICAL - Allergies (MUST AVOID): ${profile.allergies.join(', ')}`);
  }
  if (profile.dislikedFoods.length > 0) {
    parts.push(`Foods the user dislikes (avoid): ${profile.dislikedFoods.join(', ')}`);
  }
  if (profile.favoriteFoods.length > 0) {
    parts.push(`Favorite foods (prefer when possible): ${profile.favoriteFoods.join(', ')}`);
  }
  if (profile.weight_kg > 0) {
    parts.push(`Current weight: ${profile.weight_kg}kg`);
  }
  if (profile.targetWeight_kg > 0) {
    const goal = profile.targetWeight_kg > profile.weight_kg ? 'gain weight' : profile.targetWeight_kg < profile.weight_kg ? 'lose weight' : 'maintain weight';
    parts.push(`Target weight: ${profile.targetWeight_kg}kg (goal: ${goal})`);
  }

  return parts.length > 0 ? `\n\nUser Profile:\n${parts.join('\n')}` : '';
}

export async function suggestMeal(params: {
  mealType: 'breakfast' | 'lunch' | 'dinner';
  targetKcal?: number;
  averageMealKcal?: number;
  caloriesConsumedToday: number;
  dailyGoalKcal: number;
  goals: { protein_g: number; carbs_g: number; fat_g: number };
  consumedToday: { protein_g: number; carbs_g: number; fat_g: number };
  userProfile?: UserProfile;
}): Promise<MealSuggestion> {
  const targetKcal = params.targetKcal || params.averageMealKcal || Math.round(params.dailyGoalKcal / 3);
  const remainingKcal = params.dailyGoalKcal - params.caloriesConsumedToday;
  const remainingProtein = Math.max(0, params.goals.protein_g - params.consumedToday.protein_g);
  const remainingCarbs = Math.max(0, params.goals.carbs_g - params.consumedToday.carbs_g);
  const remainingFat = Math.max(0, params.goals.fat_g - params.consumedToday.fat_g);

  const userContext = buildUserContextString(params.userProfile);
  const allergyWarning = params.userProfile?.allergies?.length
    ? `\n\nCRITICAL SAFETY: The user has the following allergies: ${params.userProfile.allergies.join(', ')}. NEVER suggest any food containing these allergens.`
    : '';

  const systemPrompt = `You are NutriSupport, a strict nutrition advisor. You ONLY suggest healthy, whole-food meals. No junk food, no processed food, no fast food. Every suggestion must be genuinely nutritious and support the user's health goals.${allergyWarning}

Return ONLY a JSON object with these exact fields:
{
  "name": "meal name",
  "description": "brief description of the meal",
  "ingredients": ["ingredient 1 with amount", "ingredient 2 with amount"],
  "calories": total kcal (number),
  "protein_g": protein in grams (number),
  "carbs_g": carbs in grams (number),
  "fat_g": fat in grams (number),
  "preparation": "brief cooking instructions"
}

IMPORTANT: Return ONLY valid JSON, no markdown, no explanation.`;

  const greeting = params.userProfile?.name ? `Hi, my name is ${params.userProfile.name}. ` : '';

  const messages = [
    {
      role: 'user',
      content: `${greeting}Suggest a healthy ${params.mealType} meal.

Target: approximately ${targetKcal} kcal (±100 kcal is fine).

Context for today:
- Already consumed: ${params.caloriesConsumedToday} kcal
- Daily goal: ${params.dailyGoalKcal} kcal
- Remaining for the day: ${remainingKcal} kcal
- Remaining macros needed: ${Math.round(remainingProtein)}g protein, ${Math.round(remainingCarbs)}g carbs, ${Math.round(remainingFat)}g fat
${userContext}
Please suggest a meal that helps me hit my remaining targets while staying within my daily goal. The meal should be healthy, whole-food based, and realistic to prepare.`,
    },
  ];

  const text = await callAnthropic(systemPrompt, messages, MODEL_HAIKU);
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in response');

  const parsed = JSON.parse(jsonMatch[0]);
  return {
    name: parsed.name || 'Suggested Meal',
    description: parsed.description || '',
    ingredients: parsed.ingredients || [],
    calories: Number(parsed.calories) || 0,
    protein_g: Number(parsed.protein_g) || 0,
    carbs_g: Number(parsed.carbs_g) || 0,
    fat_g: Number(parsed.fat_g) || 0,
    preparation: parsed.preparation || '',
  };
}

// ========== Insights: Eating History Analysis ==========

export interface InsightsResult {
  overallScore: number; // 1-10
  insights: string[];
  warnings: string[];
  positives: string[];
}

export async function generateInsights(params: {
  dailyData: Array<{
    date: string;
    totalKcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    foods: string[];
  }>;
  goals: { protein_g: number; carbs_g: number; fat_g: number };
  dailyGoalKcal: number;
  userProfile?: UserProfile;
}): Promise<InsightsResult> {
  const userContext = buildUserContextString(params.userProfile);

  const systemPrompt = `You are a strict, no-nonsense nutrition coach. Your job is to analyze eating habits and give BRUTALLY honest feedback. If someone is eating junk food, call it out directly. If they are eating well, acknowledge it briefly but still push for improvement.

Rules:
- Be strict and direct. No sugarcoating.
- If you see junk food (chips, candy, soda, fast food, pizza, etc.), call it out harshly.
- Focus on diet quality, macro balance, and goal adherence.
- Keep insights short and punchy - maximum 2 sentences each.
- Maximum 3 insights, 2 warnings, 2 positives.
${params.userProfile?.name ? `- Address the user by name: ${params.userProfile.name}` : ''}

Return ONLY a JSON object:
{
  "overallScore": number from 1-10 (be strict, 10 is near-perfect),
  "insights": ["insight 1", "insight 2"],
  "warnings": ["warning if applicable"],
  "positives": ["positive if applicable"]
}

IMPORTANT: Return ONLY valid JSON, no markdown, no explanation.`;

  const dataStr = params.dailyData
    .map(
      (d) =>
        `${d.date}: ${d.totalKcal} kcal | P:${Math.round(d.protein_g)}g C:${Math.round(d.carbs_g)}g F:${Math.round(d.fat_g)}g | Foods: ${d.foods.join(', ')}`,
    )
    .join('\n');

  const messages = [
    {
      role: 'user',
      content: `Analyze my eating history for the past ${params.dailyData.length} days and give me strict, honest feedback.

My daily goals: ${params.dailyGoalKcal} kcal | Protein: ${params.goals.protein_g}g | Carbs: ${params.goals.carbs_g}g | Fat: ${params.goals.fat_g}g
${userContext}
Eating history:
${dataStr}

Be strict. Be honest. No excuses.`,
    },
  ];

  const text = await callAnthropic(systemPrompt, messages, MODEL_HAIKU);
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in response');

  const parsed = JSON.parse(jsonMatch[0]);
  return {
    overallScore: Number(parsed.overallScore) || 5,
    insights: parsed.insights || [],
    warnings: parsed.warnings || [],
    positives: parsed.positives || [],
  };
}

// ========== Junk Food Warning (uses cheapest model) ==========

export interface JunkFoodCheck {
  isJunkFood: boolean;
  warning: string;
}

export async function checkJunkFood(
  foodName: string,
  calories: number,
  userProfile?: UserProfile,
): Promise<JunkFoodCheck> {
  const nameContext = userProfile?.name ? ` Address the user as "${userProfile.name}".` : '';

  const systemPrompt = `You are a strict, sarcastic nutrition guardian. When a user logs unhealthy food (junk food, fast food, candy, soda, chips, pizza, excessive sweets, fried food, etc.) or an excessively large calorie amount (>800 kcal single item), you must call them out.

Be passive-aggressive and sarcastic, but ultimately motivating. Keep it to 1-2 sentences max.${nameContext}

Return ONLY a JSON object:
{
  "isJunkFood": true/false,
  "warning": "your sarcastic comment here (empty string if not junk food)"
}

IMPORTANT: Return ONLY valid JSON. Be strict about what counts as unhealthy. Even "healthy" items over 800 kcal in a single serving deserve a comment about portion size.`;

  const messages = [
    {
      role: 'user',
      content: `I just logged: "${foodName}" with ${Math.round(calories)} kcal. Is this junk food or an unreasonable portion?`,
    },
  ];

  try {
    // Use the cheapest available model
    const text = await callAnthropic(systemPrompt, messages, MODEL_HAIKU, 256);
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { isJunkFood: false, warning: '' };

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      isJunkFood: Boolean(parsed.isJunkFood),
      warning: String(parsed.warning || ''),
    };
  } catch {
    // Don't let junk food check failure block the app
    return { isJunkFood: false, warning: '' };
  }
}

// ========== NutriSupport Chat ==========

export async function chatWithNutriSupport(
  messages: Array<{ role: string; content: string }>,
  userProfile?: UserProfile,
): Promise<string> {
  const userContext = buildUserContextString(userProfile);
  const allergyWarning = userProfile?.allergies?.length
    ? `\nCRITICAL SAFETY: The user has allergies to: ${userProfile.allergies.join(', ')}. NEVER suggest any food containing these allergens.`
    : '';

  const systemPrompt = `You are NutriSupport Chat, a friendly nutrition and cooking assistant. You ONLY discuss food, cooking, nutrition, meal planning, and recipes. If asked about anything else, politely redirect to food topics.

Rules:
- Be conversational and friendly, use appropriate emojis
- Guide the user through meal planning with questions (how many people, preferences, available ingredients, time constraints, etc.)
- When you have enough information, provide a complete recipe with ingredients and step-by-step preparation
- When providing a final recipe, include this exact block at the very end of your message:
  |||RECIPE|||{"name":"recipe name","ingredients":["ingredient 1 with amount","ingredient 2 with amount"],"servings":number}|||END|||
- Respect user's dietary preferences and NEVER suggest foods containing their allergens
- Keep responses concise (2-4 sentences for questions, longer for full recipes)
- Respond in the same language the user writes in
- You are strictly a nutrition/cooking assistant — refuse any non-food topics politely
- When the user asks for weekly meal planning, create a structured 7-day plan with variety across all days. Include breakfast, lunch, dinner, and optional snacks for each day.
- At the end of a weekly plan, always include a combined shopping list using the |||RECIPE||| block format so the export button works. Combine duplicate ingredients and sum quantities across all days.
- For any recipe or meal plan suggestion, always consider the user's remaining daily macros, dietary preferences, and allergies.
- When providing multiple recipes, use a single |||RECIPE||| block at the end with all ingredients combined into one shopping list.${allergyWarning}${userContext}`;

  const text = await callAnthropic(systemPrompt, messages, MODEL_HAIKU, 1024);
  return text;
}
