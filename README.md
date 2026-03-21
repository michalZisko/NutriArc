# NutriArc

<div align="center">

**AI-powered nutrition tracking, right on your phone.**

Track your meals, get personalized suggestions, and receive honest feedback about your eating habits — all powered by Claude AI and stored locally on your device.

[![Expo](https://img.shields.io/badge/Expo-SDK_54-000020?style=flat&logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.81-61DAFB?style=flat&logo=react)](https://reactnative.dev)
[![Anthropic](https://img.shields.io/badge/Powered_by-Anthropic-D4A574?style=flat)](https://anthropic.com)

</div>

---

## Features

### Smart Food Logging (6 input methods)

- **Food Search** — search across USDA FoodData Central and Open Food Facts databases simultaneously, with per-100g data that scales to any serving size
- **Barcode Scanner** — scan product barcodes for instant nutritional data from Open Food Facts (with debounced multi-scan handling)
- **Food Library** — quick-add from your saved custom foods or reusable meal templates
- **Photo Label** — photograph nutrition labels and let AI extract the macros (Claude Sonnet vision)
- **Photo Food** — take a photo of your meal, AI identifies individual items and estimates portions
- **Text Description** — describe your food naturally and AI estimates the nutritional content
- **Manual Entry** — enter macros by hand when you prefer

### AI-Powered Features (requires Anthropic API key)

- **NutriSupport** — personalized meal suggestions based on your goals, preferences, allergies, and remaining daily macros, with interactive chat for recipe adjustments. Every session is persisted — browse, read and delete past conversations from the history panel
- **Insights** — brutally honest AI analysis of your eating habits (7/14/30 day periods)
- **Nutrition Guardian** — sarcastic but motivating warnings when you log junk food or excessive portions

### Smart Macro Goals & TDEE Calculator

- Onboarding collects height, date of birth, gender, and activity level for accurate TDEE
- Tiered TDEE calculation:
  1. **Mifflin-St Jeor** — when height + age + gender are available (most accurate)
  2. **Katch-McArdle** — when body fat % is set (uses lean body mass)
  3. **Simple** — weight × 22 × activity multiplier
  4. **Legacy fallback** — weight × 30 (no profile data)
- Activity multipliers: Sedentary 1.2 · Lightly Active 1.375 · Moderately Active 1.55 · Very Active 1.725 · Extremely Active 1.9
- TDEE is adjusted down by 6% for conservative real-world estimates
- Mode-specific macro ratios:
  - **Surplus** — 1.65g protein/kg, 1.0g fat/kg, +300 kcal
  - **Maintenance** — 1.8g protein/kg, 1.1g fat/kg
  - **Deficit** — 2.0g protein/kg, 1.0g fat/kg, −300 kcal
  - **Aggressive Deficit** — 2.2g protein/kg, 0.9g fat/kg, −500 kcal
- Carbs calculated from remaining calories after protein and fat
- Changing activity level, height, gender, or weight in Settings updates macro preview live

### Personalized Experience

- Dietary preferences (omnivore, vegetarian, vegan, keto, paleo, Mediterranean, pescatarian)
- Allergy tracking — AI never suggests foods containing your allergens
- Favourite and disliked foods for better AI suggestions
- Profile avatar

### Fasting Timer

- Preset fasting protocols: 16:8, 18:6, 20:4, 24h, 36h, or custom hours
- Circular progress ring visualization
- Fasting history with two tabs: **Timeline** (completion status per session) and **Stats** (line chart of durations over last 30 fasts + completion rate donut ring)
- Push notification on fast completion
- State persisted across app restarts

### Weekly Report

- Auto-shown every Sunday evening (and on Monday morning if the app wasn't opened Sunday)
- Push notification at 8 PM Sunday as a reminder
- Structured data only — no AI: days tracked, logging streak, average kcal vs. goal, macro breakdown (protein/carbs/fat) with goal-hit days, weight change over the week

### Progress Photos

- Capture progress photos with camera
- Gallery view of all past photos
- Weight and notes recorded per photo
- Relative date labels (Today, Yesterday, etc.)

### History & Tracking

- Nutrition charts (calories, protein, carbs, fat) over 7/14/30 days
- Weight history tracking with trend visualization
- Streak tracking (current and longest)
- Daily check-in prompts

### Food Library & Meal Templates

- Save frequently eaten custom foods with full macro data
- Create reusable meal templates (multi-item meals)
- Quick-add templates to log all items at once

### Privacy First

- All data stored locally on your device (SQLite)
- Your own Anthropic API key — no middleman accounts
- No third-party data collection

---

## Local Development Setup

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- [Expo Go](https://expo.dev/go) app on your iPhone or Android device
- An [Anthropic API key](https://console.anthropic.com/) (optional — needed for AI features)

### Installation

```bash
# Install dependencies
yarn install

# Start the development server
npx expo start
```

### Running on Your Device

1. Make sure your phone and computer are on the same Wi-Fi network
2. Open **Expo Go** on your phone
3. Scan the QR code shown in the terminal
4. The app will build and load on your device

### Running on Simulator

```bash
# iOS Simulator (macOS only)
npx expo run:ios

# Android Emulator
npx expo run:android
```

### Configuration

1. Open the app — the **Onboarding Wizard** walks you through name, dietary preferences, allergies, API key, body metrics (weight, height, date of birth, gender, activity level) and goal mode
2. Macro targets are auto-calculated using the Mifflin-St Jeor formula based on your profile
3. You can update all profile fields and macro mode any time in **Settings** — changes preview live before you save
4. Add your **Anthropic API Key** in Settings to enable AI features

### Dev Mode

To test AI features without an API key, edit `src/config.ts`:

```typescript
export const APP_MODE: AppMode = 'dev'; // Change from 'prod' to 'dev'
```

In dev mode, AI features return mock data and the version displays as "DEV".

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native + Expo SDK 54 |
| Language | TypeScript |
| Database | expo-sqlite (local SQLite) |
| Config/State | AsyncStorage |
| AI | Anthropic Claude API (Haiku for text, Sonnet for vision) |
| Navigation | React Navigation (bottom tabs) |
| Charts | react-native-chart-kit |
| Camera | expo-camera + expo-image-picker |
| Food Data | USDA FoodData Central API + Open Food Facts API |
| Notifications | expo-notifications |

---

## Project Structure

```
src/
├── components/              # Reusable UI components
│   ├── AddFoodModal.tsx        # Food entry with 6 input methods + food search
│   ├── EditFoodModal.tsx       # Edit existing food entries
│   ├── FoodLibraryModal.tsx    # Custom food library + meal templates
│   ├── FoodEntryCard.tsx       # Individual food entry display
│   ├── MealSection.tsx         # Group foods by meal type
│   ├── NutriSupportModal.tsx   # AI meal suggestions + chat with persistent history
│   ├── InsightsModal.tsx       # AI eating habit analysis
│   ├── FastingTimerModal.tsx   # Fasting timer with presets, history & stats charts
│   ├── ProgressPhotoModal.tsx  # Progress photos with weight tracking
│   ├── WeeklyReportModal.tsx   # Sunday weekly nutrition summary (no AI)
│   ├── OnboardingWizard.tsx    # 6-step onboarding with TDEE setup
│   ├── MacroProgressBar.tsx    # Horizontal macro progress indicator
│   ├── MacroRing.tsx           # Circular macro progress ring
│   ├── ThemedMacroBar.tsx      # Themed macro bar component
│   ├── InfoModal.tsx           # In-app guide
│   └── Logo.tsx                # App branding
├── screens/                 # Main app screens
│   ├── HomeScreen.tsx          # Daily food log, calorie ring, fasting badge
│   ├── HistoryScreen.tsx       # Charts, trends, weight history
│   └── SettingsScreen.tsx      # Profile, macro goals, AI config
├── services/                # External service integrations
│   ├── ai.ts                   # Anthropic Claude API (text, vision, suggestions)
│   ├── foodSearch.ts           # Unified search (USDA + Open Food Facts)
│   ├── usda.ts                 # USDA FoodData Central API
│   ├── openfoodfacts.ts        # Open Food Facts barcode lookup + text search
│   └── fasting.ts              # Fasting timer state & notifications
├── database/                # Local data layer
│   └── database.ts             # SQLite operations + macro calculation
├── constants/               # Theme, meal types
│   └── theme.ts                # Dark/light theme definitions
├── types/                   # TypeScript interfaces
│   └── index.ts                # UserProfile, MacroGoals, MacroMode, etc.
├── hooks/                   # Custom React hooks
│   └── useNetwork.ts           # Network connectivity detection
└── config.ts                # App mode (dev/prod) & version
```

---

<div align="center">

**v1.6.0** · Built by Michal Zisko · Powered by [Anthropic](https://anthropic.com)

</div>
