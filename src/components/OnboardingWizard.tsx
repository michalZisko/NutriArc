import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import {
  UserProfile,
  DEFAULT_USER_PROFILE,
  DIETARY_OPTIONS,
  DietaryPreference,
  MacroMode,
  ACTIVITY_LEVEL_OPTIONS,
  ActivityLevel,
  Gender,
} from '../types';
import {
  saveUserProfile,
  calculateMacrosFromWeight,
  updateGoals,
  saveWeightRecord,
} from '../database/database';
import Logo from './Logo';

const TOTAL_STEPS = 6;
const ONBOARDING_KEY = '@nutriarc_onboarding_complete';

const COMMON_ALLERGENS = [
  'Peanuts',
  'Tree Nuts',
  'Dairy',
  'Eggs',
  'Shellfish',
  'Soy',
  'Wheat',
  'Gluten',
];

const MACRO_MODE_OPTIONS: { value: MacroMode; label: string; desc: string }[] = [
  { value: 'surplus', label: 'Surplus', desc: '+300 kcal' },
  { value: 'maintenance', label: 'Maintain', desc: 'balanced' },
  { value: 'deficit', label: 'Deficit', desc: '-300 kcal' },
  { value: 'aggressive_deficit', label: 'Aggr. Deficit', desc: '-500 kcal' },
];

interface OnboardingWizardProps {
  onComplete: () => void;
}

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<UserProfile>({ ...DEFAULT_USER_PROFILE });
  const [customAllergen, setCustomAllergen] = useState('');

  const updateProfile = (partial: Partial<UserProfile>) => {
    setProfile(prev => ({ ...prev, ...partial }));
  };

  const handlePickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      updateProfile({ avatarUri: result.assets[0].uri });
    }
  };

  const toggleAllergen = (allergen: string) => {
    const current = profile.allergies;
    if (current.includes(allergen)) {
      updateProfile({ allergies: current.filter(a => a !== allergen) });
    } else {
      updateProfile({ allergies: [...current, allergen] });
    }
  };

  const addCustomAllergen = () => {
    const trimmed = customAllergen.trim();
    if (trimmed && !profile.allergies.includes(trimmed)) {
      updateProfile({ allergies: [...profile.allergies, trimmed] });
      setCustomAllergen('');
    }
  };

  const handleComplete = async () => {
    await saveUserProfile(profile);
    if (profile.weight_kg > 0) {
      const goals = calculateMacrosFromWeight(profile.weight_kg, profile.macroMode, profile);
      await updateGoals(goals);
      const today = new Date().toISOString().split('T')[0];
      await saveWeightRecord({
        date: today,
        weight_kg: profile.weight_kg,
        bodyFatPercent: 0,
        muscleMassPercent: 0,
      });
    }
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    onComplete();
  };

  const goNext = () => setStep(s => Math.min(s + 1, TOTAL_STEPS - 1));
  const goBack = () => setStep(s => Math.max(s - 1, 0));

  // Compute macros preview for step 4
  const macroPreview = profile.weight_kg > 0
    ? calculateMacrosFromWeight(profile.weight_kg, profile.macroMode, profile)
    : null;
  const previewKcal = macroPreview
    ? macroPreview.protein_g * 4 + macroPreview.carbs_g * 4 + macroPreview.fat_g * 9
    : 0;

  // ==================== Step renderers ====================

  const renderWelcome = () => (
    <View style={styles.stepCenter}>
      <Logo size={72} />
      <Text style={styles.welcomeTitle}>
        <Text style={{ color: colors.text }}>Nutri</Text>
        <Text style={{ color: colors.accent }}>Arc</Text>
      </Text>
      <Text style={styles.welcomeSubtitle}>Your AI-powered nutrition companion</Text>
      <Text style={styles.whyText}>
        Let's personalize your experience in a few quick steps.{'\n'}
        Everything is optional — you can always update it later in Settings.
      </Text>
      <TouchableOpacity style={styles.primaryButton} onPress={goNext} activeOpacity={0.7}>
        <Text style={styles.primaryButtonText}>Get Started</Text>
      </TouchableOpacity>
    </View>
  );

  const renderNameAvatar = () => (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepEmoji}>{'\uD83D\uDC4B'}</Text>
      <Text style={styles.stepTitle}>Who are you?</Text>
      <Text style={styles.whyText}>
        AI features like NutriSupport and Insights will address you by name and tailor nutrition advice to your profile.
      </Text>

      <TouchableOpacity onPress={handlePickAvatar} style={styles.avatarPicker} activeOpacity={0.7}>
        {profile.avatarUri ? (
          <Image source={{ uri: profile.avatarUri }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Ionicons name="camera" size={28} color={colors.textMuted} />
          </View>
        )}
        <Text style={styles.avatarHint}>Tap to add photo</Text>
      </TouchableOpacity>

      <Text style={styles.fieldLabel}>Your Name</Text>
      <TextInput
        style={styles.textInput}
        value={profile.name}
        onChangeText={text => updateProfile({ name: text })}
        placeholder="e.g. Michal"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
      />
    </ScrollView>
  );

  const renderDietary = () => (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepEmoji}>{'\uD83E\uDD57'}</Text>
      <Text style={styles.stepTitle}>Dietary Preference</Text>
      <Text style={styles.whyText}>
        NutriArc's AI will suggest meals that match your diet and filter out foods that don't fit your lifestyle.
      </Text>

      <View style={styles.dietGrid}>
        {DIETARY_OPTIONS.map(option => {
          const selected = profile.dietaryPreference === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              style={[styles.dietCard, selected && styles.dietCardSelected]}
              onPress={() => updateProfile({ dietaryPreference: option.value as DietaryPreference })}
              activeOpacity={0.7}
            >
              <Text style={styles.dietCardEmoji}>{option.icon}</Text>
              <Text style={[styles.dietCardLabel, selected && styles.dietCardLabelSelected]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );

  const renderAllergies = () => (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepEmoji}>{'\uD83D\uDEE1\uFE0F'}</Text>
      <Text style={styles.stepTitle}>Any Allergies?</Text>
      <Text style={styles.whyText}>
        We'll never recommend foods containing your allergens. Your safety comes first.
      </Text>

      <View style={styles.chipGrid}>
        {COMMON_ALLERGENS.map(allergen => {
          const active = profile.allergies.includes(allergen);
          return (
            <TouchableOpacity
              key={allergen}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => toggleAllergen(allergen)}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{allergen}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Custom allergens */}
      {profile.allergies.filter(a => !COMMON_ALLERGENS.includes(a)).length > 0 && (
        <View style={styles.customAllergenTags}>
          {profile.allergies.filter(a => !COMMON_ALLERGENS.includes(a)).map(a => (
            <TouchableOpacity
              key={a}
              style={[styles.chip, styles.chipActive]}
              onPress={() => toggleAllergen(a)}
              activeOpacity={0.7}
            >
              <Text style={styles.chipTextActive}>{a} ✕</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.customInputRow}>
        <TextInput
          style={[styles.textInput, { flex: 1 }]}
          value={customAllergen}
          onChangeText={setCustomAllergen}
          placeholder="Add custom allergen"
          placeholderTextColor={colors.textMuted}
          onSubmitEditing={addCustomAllergen}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[styles.addButton, !customAllergen.trim() && { opacity: 0.4 }]}
          onPress={addCustomAllergen}
          disabled={!customAllergen.trim()}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={22} color={colors.white} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderWeightGoal = () => (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepEmoji}>{'\uD83C\uDFAF'}</Text>
      <Text style={styles.stepTitle}>Weight & Goal</Text>
      <Text style={styles.whyText}>
        Your weight drives macro calculations: 2g protein/kg, 1.1g fat/kg, carbs fill the rest — adjusted by your goal.
      </Text>

      <View style={styles.weightRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.fieldLabel}>Current Weight (kg)</Text>
          <TextInput
            style={styles.textInput}
            value={profile.weight_kg > 0 ? String(profile.weight_kg) : ''}
            onChangeText={text => {
              const num = Math.max(0, parseFloat(text) || 0);
              updateProfile({ weight_kg: num });
            }}
            placeholder="e.g. 80"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ width: spacing.md }} />
        <View style={{ flex: 1 }}>
          <Text style={styles.fieldLabel}>Target Weight (kg)</Text>
          <TextInput
            style={styles.textInput}
            value={profile.targetWeight_kg > 0 ? String(profile.targetWeight_kg) : ''}
            onChangeText={text => {
              const num = Math.max(0, parseFloat(text) || 0);
              updateProfile({ targetWeight_kg: num });
            }}
            placeholder="e.g. 75"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>
      </View>

      <View style={styles.weightRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Height (cm)</Text>
          <TextInput
            style={styles.textInput}
            value={profile.height_cm > 0 ? String(profile.height_cm) : ''}
            onChangeText={text => {
              const num = Math.max(0, parseFloat(text) || 0);
              updateProfile({ height_cm: num });
            }}
            placeholder="optional"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ width: spacing.md }} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Gender</Text>
          <View style={[styles.modeRow, { marginTop: 0 }]}>
            {(['male', 'female', 'other'] as Gender[]).map(g => {
              const selected = profile.gender === g;
              const labels: Record<Gender, string> = { male: 'Male', female: 'Female', other: 'Other' };
              return (
                <TouchableOpacity
                  key={g}
                  style={[styles.modeCard, selected && styles.modeCardSelected, { paddingVertical: 10 }]}
                  onPress={() => updateProfile({ gender: g })}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.modeLabel, selected && styles.modeLabelSelected, { fontSize: fontSize.xs }]}>
                    {labels[g]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <Text style={[styles.fieldLabel, { marginTop: spacing.lg }]}>Activity Level</Text>
      <View style={styles.activityList}>
        {ACTIVITY_LEVEL_OPTIONS.map(opt => {
          const selected = profile.activityLevel === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[styles.activityCard, selected && styles.activityCardSelected]}
              onPress={() => updateProfile({ activityLevel: opt.value })}
              activeOpacity={0.7}
            >
              <Text style={[styles.modeLabel, selected && styles.modeLabelSelected]}>
                {opt.label}
              </Text>
              <Text style={[styles.modeDesc, selected && styles.modeDescSelected]}>
                {opt.description}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.fieldLabel, { marginTop: spacing.lg }]}>Goal Mode</Text>
      <View style={styles.modeRow}>
        {MACRO_MODE_OPTIONS.map(opt => {
          const selected = profile.macroMode === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[styles.modeCard, selected && styles.modeCardSelected]}
              onPress={() => updateProfile({ macroMode: opt.value })}
              activeOpacity={0.7}
            >
              <Text style={[styles.modeLabel, selected && styles.modeLabelSelected]}>
                {opt.label}
              </Text>
              <Text style={[styles.modeDesc, selected && styles.modeDescSelected]}>
                {opt.desc}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {macroPreview && (
        <View style={styles.macroPreview}>
          <Text style={styles.macroPreviewTitle}>Your Daily Targets</Text>
          <View style={styles.macroPreviewRow}>
            <View style={styles.macroPreviewItem}>
              <Text style={[styles.macroPreviewValue, { color: colors.protein }]}>
                {macroPreview.protein_g}g
              </Text>
              <Text style={styles.macroPreviewLabel}>Protein</Text>
            </View>
            <View style={styles.macroPreviewItem}>
              <Text style={[styles.macroPreviewValue, { color: colors.carbs }]}>
                {macroPreview.carbs_g}g
              </Text>
              <Text style={styles.macroPreviewLabel}>Carbs</Text>
            </View>
            <View style={styles.macroPreviewItem}>
              <Text style={[styles.macroPreviewValue, { color: colors.fat }]}>
                {macroPreview.fat_g}g
              </Text>
              <Text style={styles.macroPreviewLabel}>Fat</Text>
            </View>
            <View style={styles.macroPreviewItem}>
              <Text style={[styles.macroPreviewValue, { color: colors.accent }]}>
                {previewKcal}
              </Text>
              <Text style={styles.macroPreviewLabel}>kcal</Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderComplete = () => {
    const filled: string[] = [];
    if (profile.name) filled.push(`Name: ${profile.name}`);
    if (profile.dietaryPreference !== 'omnivore') {
      const opt = DIETARY_OPTIONS.find(o => o.value === profile.dietaryPreference);
      filled.push(`Diet: ${opt?.icon} ${opt?.label}`);
    }
    if (profile.allergies.length > 0) filled.push(`Allergies: ${profile.allergies.join(', ')}`);
    if (profile.weight_kg > 0) filled.push(`Weight: ${profile.weight_kg} kg`);
    if (profile.targetWeight_kg > 0) filled.push(`Target: ${profile.targetWeight_kg} kg`);
    if (profile.height_cm > 0) filled.push(`Height: ${profile.height_cm} cm`);
    const actLabel = ACTIVITY_LEVEL_OPTIONS.find(o => o.value === profile.activityLevel)?.label;
    if (actLabel && profile.activityLevel !== 'moderately_active') filled.push(`Activity: ${actLabel}`);

    return (
      <View style={styles.stepCenter}>
        <Text style={styles.completeEmoji}>{'\uD83C\uDF89'}</Text>
        <Text style={styles.stepTitle}>You're All Set!</Text>

        {filled.length > 0 ? (
          <View style={styles.summaryCard}>
            {filled.map((line, i) => (
              <Text key={i} style={styles.summaryLine}>{line}</Text>
            ))}
          </View>
        ) : (
          <Text style={styles.whyText}>
            No worries — you can set up your profile anytime in Settings.
          </Text>
        )}

        {macroPreview && (
          <View style={styles.macroPreview}>
            <Text style={styles.macroPreviewTitle}>Calculated Macros</Text>
            <View style={styles.macroPreviewRow}>
              <View style={styles.macroPreviewItem}>
                <Text style={[styles.macroPreviewValue, { color: colors.protein }]}>
                  {macroPreview.protein_g}g
                </Text>
                <Text style={styles.macroPreviewLabel}>P</Text>
              </View>
              <View style={styles.macroPreviewItem}>
                <Text style={[styles.macroPreviewValue, { color: colors.carbs }]}>
                  {macroPreview.carbs_g}g
                </Text>
                <Text style={styles.macroPreviewLabel}>C</Text>
              </View>
              <View style={styles.macroPreviewItem}>
                <Text style={[styles.macroPreviewValue, { color: colors.fat }]}>
                  {macroPreview.fat_g}g
                </Text>
                <Text style={styles.macroPreviewLabel}>F</Text>
              </View>
              <View style={styles.macroPreviewItem}>
                <Text style={[styles.macroPreviewValue, { color: colors.accent }]}>
                  {previewKcal}
                </Text>
                <Text style={styles.macroPreviewLabel}>kcal</Text>
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.primaryButton} onPress={handleComplete} activeOpacity={0.7}>
          <Text style={styles.primaryButtonText}>Start Tracking</Text>
        </TouchableOpacity>
      </View>
    );
  };

  // ==================== Main render ====================

  const stepRenderers = [
    renderWelcome,
    renderNameAvatar,
    renderDietary,
    renderAllergies,
    renderWeightGoal,
    renderComplete,
  ];

  const showNav = step > 0 && step < TOTAL_STEPS - 1;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Progress dots */}
        <View style={styles.progressRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === step && styles.dotActive,
                i < step && styles.dotDone,
              ]}
            />
          ))}
        </View>

        {/* Content */}
        <View style={styles.content}>
          {stepRenderers[step]()}
        </View>

        {/* Navigation */}
        {showNav && (
          <View style={styles.navBar}>
            <TouchableOpacity onPress={goBack} style={styles.navButton} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
              <Text style={styles.navButtonText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={goNext} style={styles.navButton} activeOpacity={0.7}>
              <Text style={styles.navSkipText}>Skip</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={goNext} style={styles.navNextButton} activeOpacity={0.7}>
              <Text style={styles.navNextText}>Next</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ==================== Styles ====================

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: spacing.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.accent,
  },
  dotDone: {
    backgroundColor: colors.accent,
    opacity: 0.4,
  },
  content: {
    flex: 1,
  },
  // Steps
  stepCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  stepScroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  stepEmoji: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  stepTitle: {
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  whyText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  // Welcome
  welcomeTitle: {
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.bold,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  welcomeSubtitle: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  // Primary button
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.xxl,
    marginTop: spacing.lg,
  },
  primaryButtonText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.white,
    textAlign: 'center',
  },
  // Avatar
  avatarPicker: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.surfaceLight,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  // Fields
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  textInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.md,
    color: colors.text,
  },
  // Dietary grid
  dietGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  dietCard: {
    width: '30%',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  dietCardSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dietCardEmoji: {
    fontSize: 28,
  },
  dietCardLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  dietCardLabelSelected: {
    color: colors.white,
    fontWeight: fontWeight.semibold,
  },
  // Allergen chips
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  chipTextActive: {
    color: colors.white,
    fontWeight: fontWeight.semibold,
  },
  customAllergenTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  customInputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Weight & Goal
  weightRow: {
    flexDirection: 'row',
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modeCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  modeCardSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  modeLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  modeLabelSelected: {
    color: colors.white,
  },
  modeDesc: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  modeDescSelected: {
    color: colors.white,
    opacity: 0.8,
  },
  // Activity level list
  activityList: {
    gap: spacing.sm,
  },
  activityCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  activityCardSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  // Macro preview
  macroPreview: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  macroPreviewTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  macroPreviewRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  macroPreviewItem: {
    alignItems: 'center',
  },
  macroPreviewValue: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  macroPreviewLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  // Complete
  completeEmoji: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    width: '100%',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  summaryLine: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  // Navigation bar
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  navButtonText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
  navSkipText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: fontWeight.medium,
  },
  navNextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  navNextText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.white,
  },
});
