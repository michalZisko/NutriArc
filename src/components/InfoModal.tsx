import React from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

interface InfoModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function InfoModal({ visible, onClose }: InfoModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      animationType="slide"
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>How to Use NutriArc</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>X</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Getting Started */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Getting Started</Text>
            <Text style={styles.sectionText}>
              NutriArc helps you track your daily nutrition with AI-powered food
              analysis. Set up your profile and macro goals in Settings, then
              start logging your meals.
            </Text>
          </View>

          {/* Adding Food */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Adding Food</Text>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>📷</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>Barcode Scan</Text>
                <Text style={styles.methodDescription}>
                  Scan a product barcode to automatically look up nutritional
                  info from Open Food Facts database. No API key needed.
                </Text>
              </View>
            </View>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>📸</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>Photo Label</Text>
                <Text style={styles.methodDescription}>
                  Take a photo of a nutrition label and AI will extract all
                  macro information automatically. Requires API key.
                </Text>
              </View>
            </View>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>🍽️</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>Photo Food</Text>
                <Text style={styles.methodDescription}>
                  Take a photo of your actual food on a plate. AI identifies
                  each item and estimates weight. Review and edit the list,
                  then AI calculates all macros. Requires API key.
                </Text>
              </View>
            </View>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>💬</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>Text Description</Text>
                <Text style={styles.methodDescription}>
                  Describe your food in natural language (e.g., "200g chicken
                  breast with rice") and AI estimates the macros. Requires API
                  key.
                </Text>
              </View>
            </View>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>📚</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>From Catalog</Text>
                <Text style={styles.methodDescription}>
                  Pick from your saved custom foods or meal templates.
                  Macros scale automatically when you adjust the weight.
                  No API key needed.
                </Text>
              </View>
            </View>

            <View style={styles.methodItem}>
              <Text style={styles.methodIcon}>✏️</Text>
              <View style={styles.methodContent}>
                <Text style={styles.methodTitle}>Manual Entry</Text>
                <Text style={styles.methodDescription}>
                  Enter nutritional values manually. No API key needed.
                </Text>
              </View>
            </View>
          </View>

          {/* Editing & Deleting */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'✏️'} Edit & Delete Entries</Text>
            <Text style={styles.sectionText}>
              Tap any food entry to edit its weight — all macros recalculate
              proportionally. Swipe an entry left to reveal the delete button.
            </Text>
          </View>

          {/* User Profile */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>👤 User Profile</Text>
            <Text style={styles.sectionText}>
              Set up your profile in Settings with your name, dietary
              preferences, allergies, weight, height, date of birth, gender,
              and activity level. This personalizes all AI features — meal
              suggestions avoid your allergens and respect your dietary
              preferences.
            </Text>
          </View>

          {/* Smart Macro Goals */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🎯 Smart Macro Goals</Text>
            <Text style={styles.sectionText}>
              NutriArc uses a tiered TDEE calculation to set your calorie
              target:
            </Text>
            <Text style={styles.sectionText}>
              {'1.'} Mifflin-St Jeor (most accurate) — used when height, date
              of birth and gender are set.{'\n'}
              {'2.'} Katch-McArdle — used when body fat % is set.{'\n'}
              {'3.'} Simple formula — weight × 22 × activity multiplier.
            </Text>
            <Text style={styles.sectionText}>
              Your activity level (Sedentary → Extremely Active) scales the
              TDEE with a multiplier from 1.2 to 1.9. Choose a goal mode:
            </Text>
            <Text style={styles.sectionText}>
              {'• Surplus'} +300 kcal · 1.65g protein/kg{'\n'}
              {'• Maintenance'} baseline · 1.8g protein/kg{'\n'}
              {'• Deficit'} −300 kcal · 2.0g protein/kg{'\n'}
              {'• Aggressive Deficit'} −500 kcal · 2.2g protein/kg
            </Text>
            <Text style={styles.sectionText}>
              Carbs are calculated from the remaining calories after protein
              and fat. Changing your activity level, height, gender, or weight
              in Settings updates the macro preview live — tap Save to apply.
            </Text>
          </View>

          {/* NutriSupport */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🤖 NutriSupport</Text>
            <Text style={styles.sectionText}>
              Your AI nutrition advisor. Get healthy meal suggestions based on
              your remaining daily goals, eating history, dietary preferences,
              and allergies. Choose a meal type and optionally set a calorie
              target.
            </Text>
            <Text style={styles.sectionText}>
              Ask for a full 7-day meal plan with a combined shopping list —
              then export the list to your favorite shopping app.
            </Text>
            <Text style={styles.sectionText}>
              Every conversation is saved automatically. Tap the history icon
              in the header to browse past sessions, read them in full, or
              delete ones you no longer need. Your active session is preserved
              when you close the modal and resumes where you left off.
            </Text>
          </View>

          {/* Insights */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💡 Insights</Text>
            <Text style={styles.sectionText}>
              Get AI-powered analysis of your eating habits over 7, 14, or 30
              days. Receive honest, no-nonsense feedback on your diet quality,
              macro balance, and goal adherence. The AI knows your profile and
              tailors feedback accordingly.
            </Text>
          </View>

          {/* Junk Food Guardian */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🛡️ Nutrition Guardian</Text>
            <Text style={styles.sectionText}>
              When you log unhealthy food or excessive portions, NutriArc's
              AI will give you a reality check. It's designed to be honest
              (and a bit sarcastic) to help keep you on track.
            </Text>
          </View>

          {/* History & Weight */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📊 History & Weight Tracking</Text>
            <Text style={styles.sectionText}>
              View your nutrition trends over 7, 14, or 30 days with charts
              for calories, protein, carbs, and fat. Each chart shows a
              dashed goal line so you can see how you compare to your
              targets. Tap any data point for a tooltip with the exact value.
            </Text>
            <Text style={styles.sectionText}>
              Your weight history is also tracked — update it in your profile
              and watch your progress over time.
            </Text>
          </View>

          {/* Food Library */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'\uD83D\uDCDA'} Food Library</Text>
            <Text style={styles.sectionText}>
              Save your own custom foods with per-100g macros for quick reuse.
              When logging, just enter the actual weight and macros scale
              automatically.
            </Text>
            <Text style={styles.sectionText}>
              Create Meal Templates to save entire meals (e.g., your daily
              breakfast) as multi-item combos. Use templates to log all items
              at once with a single tap.
            </Text>
          </View>

          {/* Progress Photos */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'\uD83D\uDCF8'} Progress Photos</Text>
            <Text style={styles.sectionText}>
              Track your body transformation with daily photos. Each photo is
              paired with your current weight and an optional note.
            </Text>
            <Text style={styles.sectionText}>
              Swipe through your gallery to see visual progress over time.
              Long-press any photo to delete it.
            </Text>
          </View>

          {/* Shopping List Export */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'\uD83D\uDED2'} Shopping List Export</Text>
            <Text style={styles.sectionText}>
              When NutriSupport suggests a meal, tap the shopping cart icon to
              export the ingredient list. Share it via Messages, Notes, or any
              other app on your phone.
            </Text>
          </View>

          {/* Fasting Timer */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'\u23F1\uFE0F'} Fasting Timer</Text>
            <Text style={styles.sectionText}>
              Track intermittent or extended fasts with a live countdown
              and circular progress ring. Choose from presets (16:8, 18:6,
              20:4, 24h, 36h) or enter a custom duration.
            </Text>
            <Text style={styles.sectionText}>
              During an active fast, adding food is blocked with a
              motivational prompt to help you stay on track. You'll receive
              a notification when your fast is complete.
            </Text>
            <Text style={styles.sectionText}>
              The History section has two tabs — Timeline shows your past
              fasts with completion status, and Stats shows a line chart of
              your fast durations over the last 30 sessions plus a completion
              rate ring so you can track your consistency over time.
            </Text>
          </View>

          {/* Weekly Report */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📋 Weekly Report</Text>
            <Text style={styles.sectionText}>
              Every Sunday evening NutriArc automatically shows a structured
              summary of your week: days tracked, logging streak, average
              calories vs. goal, macro breakdown with goal-hit days for
              protein, carbs and fat, and your weight change over the period.
            </Text>
            <Text style={styles.sectionText}>
              You'll also receive a notification at 8 PM on Sunday as a
              reminder to review your progress. The report can be reopened
              any time from the home screen.
            </Text>
          </View>

          {/* Logging Streak */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{'\uD83D\uDD25'} Logging Streak</Text>
            <Text style={styles.sectionText}>
              Stay consistent! NutriArc tracks your consecutive days of
              food logging and displays your current streak on the home
              screen. Your personal best is shown alongside for extra
              motivation.
            </Text>
          </View>

          {/* AI Features Setup */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>AI Features Setup</Text>
            <Text style={styles.sectionText}>
              AI features (Photo Label, Photo Food, Text Description,
              NutriSupport, Insights, Nutrition Guardian) require an
              Anthropic API key. Go to Settings to add your key.
            </Text>
            <Text style={styles.linkText}>
              Get your API key at console.anthropic.com
            </Text>
            <Text style={styles.sectionText}>
              Your API key is stored only on your device and used directly with
              Anthropic's API — no middleman.
            </Text>
          </View>

          {/* Privacy */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Privacy</Text>
            <Text style={styles.sectionText}>
              All your nutrition data is stored locally on your device using
              SQLite.
            </Text>
            <Text style={styles.sectionText}>
              AI features use your own Anthropic API key — no NutriArc accounts
              or third-party data collection.
            </Text>
            <Text style={styles.sectionText}>
              Your food log and profile never leave your device unless you use
              an AI feature, which sends only the specific data needed to
              Anthropic's API.
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  section: {
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
    marginBottom: spacing.sm,
  },
  sectionText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.regular,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  linkText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.accent,
    marginBottom: spacing.sm,
    lineHeight: 22,
  },
  methodItem: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  methodIcon: {
    fontSize: fontSize.xl,
    marginRight: spacing.md,
    marginTop: 2,
  },
  methodContent: {
    flex: 1,
  },
  methodTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  methodDescription: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.regular,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});

