import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { WeeklyReport } from '../types';
import { getWeeklyReportData } from '../database/database';

interface WeeklyReportModalProps {
  visible: boolean;
  onClose: () => void;
}

const LAST_REPORT_KEY = '@nutriarc_last_weekly_report';

function getLastWeekDates(): { start: string; end: string } {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ...

  // Find last Monday
  const daysToLastMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() - daysToLastMonday - 1); // last Sunday
  const startOfWeek = new Date(endOfWeek);
  startOfWeek.setDate(endOfWeek.getDate() - 6); // last Monday

  return {
    start: startOfWeek.toISOString().split('T')[0],
    end: endOfWeek.toISOString().split('T')[0],
  };
}

function getWeekNumber(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}`;
}

export default function WeeklyReportModal({ visible, onClose }: WeeklyReportModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible) {
      loadReport();
    }
  }, [visible]);

  const loadReport = async () => {
    setLoading(true);
    try {
      const { start, end } = getLastWeekDates();
      const data = await getWeeklyReportData(start, end);
      setReport(data);
      // Mark as shown
      const today = new Date().toISOString().split('T')[0];
      await AsyncStorage.setItem(LAST_REPORT_KEY, today);
    } catch (error) {
      console.error('Failed to load weekly report:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderProgressBar = (current: number, goal: number, color: string) => {
    const pct = goal > 0 ? Math.min((current / goal) * 100, 150) : 0;
    const displayPct = Math.min(pct, 100);
    return (
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${displayPct}%`, backgroundColor: color }]} />
      </View>
    );
  };

  const renderContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      );
    }

    if (!report || report.daysTracked === 0) {
      return (
        <View style={styles.loadingContainer}>
          <Text style={{ fontSize: 48 }}>{'📋'}</Text>
          <Text style={styles.emptyText}>No tracking data for last week</Text>
          <Text style={styles.emptySubtext}>Start logging your meals to see weekly reports!</Text>
        </View>
      );
    }

    const calPct = report.calorieGoal > 0 ? Math.round((report.avgCalories / report.calorieGoal) * 100) : 0;
    const protPct = report.proteinGoal > 0 ? Math.round((report.avgProtein / report.proteinGoal) * 100) : 0;
    const carbsPct = report.carbsGoal > 0 ? Math.round((report.avgCarbs / report.carbsGoal) * 100) : 0;
    const fatPct = report.fatGoal > 0 ? Math.round((report.avgFat / report.fatGoal) * 100) : 0;

    return (
      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollContentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Period */}
        <Text style={styles.periodText}>
          {getWeekNumber(report.weekStartDate)} — {getWeekNumber(report.weekEndDate)}
        </Text>

        {/* Overview Card */}
        <View style={styles.card}>
          <View style={styles.overviewRow}>
            <View style={styles.overviewItem}>
              <Text style={[styles.overviewValue, { color: colors.accent }]}>
                {report.daysTracked}/7
              </Text>
              <Text style={styles.overviewLabel}>Days Tracked</Text>
            </View>
            <View style={styles.overviewDivider} />
            <View style={styles.overviewItem}>
              <Text style={[styles.overviewValue, { color: colors.accent }]}>
                {report.currentStreak}
              </Text>
              <Text style={styles.overviewLabel}>Day Streak</Text>
            </View>
          </View>
        </View>

        {/* Calories Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Calories</Text>
          <View style={styles.macroMainRow}>
            <Text style={styles.macroAvgValue}>{report.avgCalories}</Text>
            <Text style={styles.macroAvgUnit}> avg</Text>
            <Text style={styles.macroGoalText}> / {report.calorieGoal} goal</Text>
          </View>
          {renderProgressBar(report.avgCalories, report.calorieGoal, colors.accent)}
          <Text style={[styles.macroPercentText, {
            color: calPct >= 85 && calPct <= 115 ? colors.success : colors.warning,
          }]}>
            {calPct}% of goal
          </Text>
          {(report.caloriesOverDays > 0 || report.caloriesUnderDays > 0) && (
            <View style={styles.deviationRow}>
              {report.caloriesOverDays > 0 && (
                <Text style={[styles.deviationText, { color: colors.warning }]}>
                  {report.caloriesOverDays}d over (+15%)
                </Text>
              )}
              {report.caloriesUnderDays > 0 && (
                <Text style={[styles.deviationText, { color: colors.textMuted }]}>
                  {report.caloriesUnderDays}d under (-15%)
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Macros Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Macros</Text>

          {/* Protein */}
          <View style={styles.macroRow}>
            <View style={styles.macroRowHeader}>
              <View style={[styles.macroDot, { backgroundColor: colors.protein }]} />
              <Text style={styles.macroName}>Protein</Text>
              <Text style={styles.macroValues}>
                {report.avgProtein}g / {report.proteinGoal}g ({protPct}%)
              </Text>
            </View>
            {renderProgressBar(report.avgProtein, report.proteinGoal, colors.protein)}
            <Text style={styles.macroMetText}>
              Goal met {report.proteinGoalMetDays}/{report.daysTracked} days
            </Text>
          </View>

          {/* Carbs */}
          <View style={styles.macroRow}>
            <View style={styles.macroRowHeader}>
              <View style={[styles.macroDot, { backgroundColor: colors.carbs }]} />
              <Text style={styles.macroName}>Carbs</Text>
              <Text style={styles.macroValues}>
                {report.avgCarbs}g / {report.carbsGoal}g ({carbsPct}%)
              </Text>
            </View>
            {renderProgressBar(report.avgCarbs, report.carbsGoal, colors.carbs)}
          </View>

          {/* Fat */}
          <View style={styles.macroRow}>
            <View style={styles.macroRowHeader}>
              <View style={[styles.macroDot, { backgroundColor: colors.fat }]} />
              <Text style={styles.macroName}>Fat</Text>
              <Text style={styles.macroValues}>
                {report.avgFat}g / {report.fatGoal}g ({fatPct}%)
              </Text>
            </View>
            {renderProgressBar(report.avgFat, report.fatGoal, colors.fat)}
          </View>
        </View>

        {/* Weight Card */}
        {report.weightChange !== null && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Weight</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={[styles.overviewValue, {
                color: report.weightChange === 0 ? colors.textSecondary :
                  report.weightChange < 0 ? colors.success : colors.warning,
              }]}>
                {report.weightChange > 0 ? '+' : ''}{report.weightChange} kg
              </Text>
              <Text style={styles.macroGoalText}> this week</Text>
            </View>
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
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ width: 32 }} />
          <Text style={styles.headerTitle}>Weekly Report</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        {renderContent()}
      </View>
    </Modal>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    headerTitle: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
      color: colors.accent,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surfaceLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollContent: {
      flex: 1,
    },
    scrollContentContainer: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: spacing.md,
    },
    emptyText: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
      color: colors.text,
    },
    emptySubtext: {
      fontSize: fontSize.md,
      color: colors.textMuted,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
    periodText: {
      fontSize: fontSize.md,
      color: colors.textMuted,
      textAlign: 'center',
      marginBottom: spacing.lg,
      fontWeight: fontWeight.medium,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardTitle: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: spacing.md,
    },
    overviewRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    overviewItem: {
      flex: 1,
      alignItems: 'center',
    },
    overviewValue: {
      fontSize: fontSize.xxl,
      fontWeight: fontWeight.bold,
    },
    overviewLabel: {
      fontSize: fontSize.sm,
      color: colors.textMuted,
      marginTop: 2,
    },
    overviewDivider: {
      width: 1,
      height: 40,
      backgroundColor: colors.border,
    },
    macroMainRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginBottom: spacing.sm,
    },
    macroAvgValue: {
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      color: colors.text,
    },
    macroAvgUnit: {
      fontSize: fontSize.md,
      color: colors.textSecondary,
    },
    macroGoalText: {
      fontSize: fontSize.sm,
      color: colors.textMuted,
    },
    macroPercentText: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
      marginTop: spacing.xs,
    },
    deviationRow: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.xs,
    },
    deviationText: {
      fontSize: fontSize.xs,
      fontWeight: fontWeight.medium,
    },
    macroRow: {
      marginBottom: spacing.md,
    },
    macroRowHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    macroDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: spacing.sm,
    },
    macroName: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
      color: colors.text,
      flex: 1,
    },
    macroValues: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },
    macroMetText: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
      marginTop: 4,
    },
    progressBarBg: {
      height: 6,
      backgroundColor: colors.border,
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: 6,
      borderRadius: 3,
    },
  });
}
