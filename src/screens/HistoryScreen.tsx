import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  SafeAreaView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { DailySummary, WeightRecord, MacroGoals } from '../types';
import { getDailySummaries, getWeightHistory, getGoals, getUserProfile } from '../database/database';

const screenWidth = Dimensions.get('window').width;

type Period = 7 | 14 | 30;

const periodOptions: { label: string; value: Period }[] = [
  { label: '7 Days', value: 7 },
  { label: '14 Days', value: 14 },
  { label: '30 Days', value: 30 },
];

const formatDateLabel = (dateStr: string): string => {
  const date = new Date(dateStr + 'T12:00:00');
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const getLabelsForData = (labels: string[], maxLabels: number): string[] => {
  if (labels.length <= maxLabels) {
    return labels;
  }
  const step = Math.ceil(labels.length / maxLabels);
  return labels.map((label, i) => (i % step === 0 ? label : ''));
};

const buildWeightChartData = (
  weightRecords: WeightRecord[],
  days: number
): { dates: string[]; weights: number[] } => {
  if (weightRecords.length === 0) {
    return { dates: [], weights: [] };
  }

  const weightMap = new Map<string, number>();
  for (const record of weightRecords) {
    weightMap.set(record.date, record.weight_kg);
  }

  const today = new Date();
  const dates: string[] = [];
  const weights: number[] = [];
  let lastKnownWeight: number | null = null;

  const sortedRecords = [...weightRecords].sort((a, b) => a.date.localeCompare(b.date));
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() - days + 1);
  const startDateStr = startDate.toISOString().split('T')[0];

  for (const record of sortedRecords) {
    if (record.date <= startDateStr) {
      lastKnownWeight = record.weight_kg;
    }
  }

  for (let i = 0; i < days; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - days + 1 + i);
    const dateStr = d.toISOString().split('T')[0];

    if (weightMap.has(dateStr)) {
      lastKnownWeight = weightMap.get(dateStr)!;
    }

    if (lastKnownWeight !== null) {
      dates.push(dateStr);
      weights.push(Math.round(lastKnownWeight));
    }
  }

  return { dates, weights };
};

interface ChartSectionProps {
  title: string;
  data: number[];
  labels: string[];
  color: string;
  fromZero?: boolean;
  goalValue?: number;
}

function ChartSection({ title, data, labels, color, fromZero = true, goalValue }: ChartSectionProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; value: number } | null>(null);

  if (data.length < 1) {
    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>{title}</Text>
        <View style={styles.noDataContainer}>
          <Ionicons name="analytics-outline" size={32} color={colors.textMuted} />
          <Text style={styles.noDataText}>Not enough data yet</Text>
        </View>
      </View>
    );
  }

  const chartData = data.length === 1 ? [data[0], data[0]] : data;
  const chartLabels = labels.length === 1 ? [labels[0], labels[0]] : labels;

  // Parse goal line color from theme error color
  const goalR = parseInt(colors.error.slice(1, 3), 16);
  const goalG = parseInt(colors.error.slice(3, 5), 16);
  const goalB = parseInt(colors.error.slice(5, 7), 16);

  const datasets: any[] = [{ data: chartData }];
  if (goalValue) {
    datasets.push({
      data: chartData.map(() => goalValue),
      color: () => `rgba(${goalR}, ${goalG}, ${goalB}, 0.5)`,
      strokeDashArray: [5, 5],
      withDots: false,
    } as any);
  }

  // Parse hex color to rgb for chart-kit (needs rgba function)
  const lineR = parseInt(color.slice(1, 3), 16);
  const lineG = parseInt(color.slice(3, 5), 16);
  const lineB = parseInt(color.slice(5, 7), 16);

  const chartConfig = {
    backgroundColor: colors.surface,
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    decimalCount: 0,
    formatYLabel: (value: string) => String(Math.round(Number(value))),
    color: (opacity = 1) => `rgba(${lineR}, ${lineG}, ${lineB}, ${Math.max(opacity, 0.4)})`,
    labelColor: () => colors.textSecondary,
    propsForDots: {
      r: '4',
      strokeWidth: '2',
      stroke: color,
      fill: colors.surface,
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: colors.border,
      strokeWidth: 0.5,
    },
  };

  return (
    <View style={styles.chartCard}>
      <Text style={styles.chartTitle}>{title}</Text>
      <Pressable onPress={() => setTooltip(null)}>
        <LineChart
          data={{
            labels: chartLabels,
            datasets,
          }}
          width={screenWidth - spacing.lg * 2}
          height={200}
          chartConfig={chartConfig}
          bezier
          style={styles.chart}
          withInnerLines={true}
          withOuterLines={false}
          withVerticalLines={false}
          fromZero={fromZero}
          formatYLabel={(value) => String(Math.round(Number(value)))}
          onDataPointClick={({ x, y, value, dataset }: any) => {
            if (dataset && dataset.withDots === false) return;
            setTooltip(prev => prev?.x === x && prev?.y === y ? null : { x, y, value: Math.round(value) });
          }}
        />
      </Pressable>
      {tooltip && (
        <View style={[styles.tooltip, { left: tooltip.x - 25, top: tooltip.y + 5 }]}>
          <Text style={styles.tooltipText}>{tooltip.value}</Text>
        </View>
      )}
    </View>
  );
}

export default function HistoryScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [period, setPeriod] = useState<Period>(7);
  const [summaries, setSummaries] = useState<DailySummary[]>([]);
  const [weightData, setWeightData] = useState<{ dates: string[]; weights: number[] }>({
    dates: [],
    weights: [],
  });
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<MacroGoals | null>(null);
  const [targetWeight, setTargetWeight] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [dailyData, weightRecords, fetchedGoals, profile] = await Promise.all([
        getDailySummaries(period),
        getWeightHistory(period),
        getGoals(),
        getUserProfile(),
      ]);
      setSummaries(dailyData);
      setWeightData(buildWeightChartData(weightRecords, period));
      setGoals(fetchedGoals);
      setTargetWeight(profile.targetWeight_kg > 0 ? profile.targetWeight_kg : null);
    } catch (error) {
      console.error('Failed to load history:', error);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const maxLabels = period <= 7 ? 7 : period <= 14 ? 7 : 6;
  const macroLabels = getLabelsForData(
    summaries.map((s) => formatDateLabel(s.date)),
    maxLabels
  );

  const caloriesData = summaries.map((s) => Math.round(s.total_kcal));
  const proteinData = summaries.map((s) => Math.round(s.total_protein_g));
  const carbsData = summaries.map((s) => Math.round(s.total_carbs_g));
  const fatData = summaries.map((s) => Math.round(s.total_fat_g));

  const weightLabels = getLabelsForData(
    weightData.dates.map((d) => formatDateLabel(d)),
    maxLabels
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>History</Text>
      </View>

      <View style={styles.periodSelector}>
        {periodOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.periodPill,
              period === option.value && styles.periodPillActive,
            ]}
            onPress={() => setPeriod(option.value)}
          >
            <Text
              style={[
                styles.periodPillText,
                period === option.value && styles.periodPillTextActive,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <ChartSection
            title="Calories (kcal)"
            data={caloriesData}
            labels={macroLabels}
            color={colors.accent}
            goalValue={goals ? goals.protein_g * 4 + goals.carbs_g * 4 + goals.fat_g * 9 : undefined}
          />
          <ChartSection
            title="Protein (g)"
            data={proteinData}
            labels={macroLabels}
            color={colors.protein}
            goalValue={goals?.protein_g}
          />
          <ChartSection
            title="Carbs (g)"
            data={carbsData}
            labels={macroLabels}
            color={colors.carbs}
            goalValue={goals?.carbs_g}
          />
          <ChartSection
            title="Fat (g)"
            data={fatData}
            labels={macroLabels}
            color={colors.fat}
            goalValue={goals?.fat_g}
          />
          {weightData.weights.length > 0 && (
            <ChartSection
              title="Weight (kg)"
              data={weightData.weights}
              labels={weightLabels}
              color={colors.accent}
              fromZero={false}
              goalValue={targetWeight ?? undefined}
            />
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  periodSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  periodPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  periodPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  periodPillText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  periodPillTextActive: {
    color: colors.white,
    fontWeight: fontWeight.semibold,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    overflow: 'hidden',
  },
  chartTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  chart: {
    borderRadius: borderRadius.md,
    marginLeft: -spacing.md,
  },
  noDataContainer: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  noDataText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  tooltip: {
    position: 'absolute' as const,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 10,
  },
  tooltipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold as any,
    color: colors.text,
  },
});
