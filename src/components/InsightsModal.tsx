import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { generateInsights, InsightsResult } from '../services/ai';
import { getFoodHistoryForInsights, getUserProfile } from '../database/database';
import { UserProfile } from '../types';

interface InsightsModalProps {
  visible: boolean;
  onClose: () => void;
  goals: { protein_g: number; carbs_g: number; fat_g: number };
  dailyGoalKcal: number;
}

type Step = 'period' | 'loading' | 'results';

const PERIOD_OPTIONS = [
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
];

function getScoreColor(score: number, colors: Colors): string {
  if (score < 4) return colors.error;
  if (score <= 6) return colors.warning;
  return colors.success;
}

export default function InsightsModal({
  visible,
  onClose,
  goals,
  dailyGoalKcal,
}: InsightsModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [step, setStep] = useState<Step>('period');
  const [result, setResult] = useState<InsightsResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | undefined>(undefined);

  useEffect(() => {
    if (visible) {
      getUserProfile().then(setUserProfile).catch(() => {});
    }
  }, [visible]);

  const handleClose = useCallback(() => {
    setStep('period');
    setResult(null);
    setError(null);
    onClose();
  }, [onClose]);

  const handleSelectPeriod = useCallback(
    async (days: number) => {
      setStep('loading');
      setError(null);

      try {
        const dailyData = await getFoodHistoryForInsights(days);
        const insights = await generateInsights({
          dailyData,
          goals,
          dailyGoalKcal,
          userProfile,
        });
        setResult(insights);
        setStep('results');
      } catch (e: any) {
        setError(e.message || 'Failed to generate insights');
        setStep('period');
      }
    },
    [goals, dailyGoalKcal, userProfile],
  );

  const renderPeriodSelection = () => (
    <View style={styles.centered}>
      <Ionicons name="analytics-outline" size={48} color={colors.accent} />
      <Text style={styles.title}>
        {userProfile?.name ? `${userProfile.name}'s Nutrition Insights` : 'AI Nutrition Insights'}
      </Text>
      <Text style={styles.subtitle}>
        Select a time period to analyze your eating habits
      </Text>
      <View style={styles.periodButtons}>
        {PERIOD_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.days}
            style={styles.periodButton}
            onPress={() => handleSelectPeriod(option.days)}
            activeOpacity={0.7}
          >
            <Text style={styles.periodButtonText}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );

  const renderLoading = () => (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.loadingText}>
        {userProfile?.name
          ? `Analyzing your habits, ${userProfile.name}...`
          : 'Analyzing your eating habits...'}
      </Text>
    </View>
  );

  const renderResults = () => {
    if (!result) return null;

    const scoreColor = getScoreColor(result.overallScore, colors);

    return (
      <ScrollView
        style={styles.resultsScroll}
        contentContainerStyle={styles.resultsContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Overall Score */}
        <View style={styles.scoreContainer}>
          <Text style={[styles.scoreValue, { color: scoreColor }]}>
            {result.overallScore}
          </Text>
          <Text style={styles.scoreLabel}>/ 10</Text>
        </View>
        <Text style={styles.scoreSublabel}>Overall Score</Text>

        {/* Insights */}
        {result.insights.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Insights</Text>
            {result.insights.map((item, index) => (
              <View key={`insight-${index}`} style={styles.listItem}>
                <Text style={styles.listIcon}>💡</Text>
                <Text style={styles.listText}>{item}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Warnings */}
        {result.warnings.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Warnings</Text>
            {result.warnings.map((item, index) => (
              <View key={`warning-${index}`} style={styles.listItem}>
                <Text style={styles.listIcon}>⚠️</Text>
                <Text style={[styles.listText, { color: colors.warning }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Positives */}
        {result.positives.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Positives</Text>
            {result.positives.map((item, index) => (
              <View key={`positive-${index}`} style={styles.listItem}>
                <Text style={styles.listIcon}>✅</Text>
                <Text style={[styles.listText, { color: colors.success }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Insights</Text>
          <View style={styles.closeButton} />
        </View>

        {/* Content */}
        <View style={styles.content}>
          {step === 'period' && renderPeriodSelection()}
          {step === 'loading' && renderLoading()}
          {step === 'results' && renderResults()}
        </View>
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceLight,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  periodButtons: {
    marginTop: spacing.xl,
    width: '100%',
    gap: spacing.md,
  },
  periodButton: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.surfaceLight,
  },
  periodButtonText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.error,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  loadingText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  resultsScroll: {
    flex: 1,
  },
  resultsContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  scoreValue: {
    fontSize: 72,
    fontWeight: fontWeight.bold,
  },
  scoreLabel: {
    fontSize: fontSize.xl,
    color: colors.textMuted,
    fontWeight: fontWeight.medium,
    marginLeft: spacing.xs,
  },
  scoreSublabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  listIcon: {
    fontSize: fontSize.md,
    marginRight: spacing.sm,
    marginTop: 2,
  },
  listText: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    lineHeight: 22,
  },
});

