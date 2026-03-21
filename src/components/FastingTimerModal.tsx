import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { LineChart } from 'react-native-chart-kit';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FastingState, FastingRecord, FASTING_PRESETS } from '../types';
import {
  getFastingState,
  startFast,
  cancelFast,
  completeFast,
  getElapsedMs,
  getRemainingMs,
  getProgress,
  isFastComplete,
  formatDuration,
} from '../services/fasting';
import { getFastingHistory } from '../database/database';

interface FastingTimerModalProps {
  visible: boolean;
  onClose: () => void;
  onFastingStateChange: (state: FastingState | null) => void;
}

const RING_SIZE = 200;
const RADIUS = 85;
const STROKE_WIDTH = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// ========== Timeline helpers ==========

function formatTimelineTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

function formatHoursShort(hours: number): string {
  if (hours === 0) return '0h';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h`;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function daysBetween(ts1: number, ts2: number): number {
  return Math.floor(Math.abs(ts2 - ts1) / (1000 * 60 * 60 * 24));
}

function getRelativeDay(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const todayStr = now.toISOString().split('T')[0];
  const dateStr = d.toISOString().split('T')[0];
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  if (dateStr === todayStr) return 'Today';
  if (dateStr === yesterdayStr) return 'Yesterday';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}`;
}

export default function FastingTimerModal({
  visible,
  onClose,
  onFastingStateChange,
}: FastingTimerModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [fastingState, setFastingState] = useState<FastingState | null>(null);
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [customHours, setCustomHours] = useState('');
  const [now, setNow] = useState(Date.now());
  const [history, setHistory] = useState<FastingRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState<'timeline' | 'stats'>('timeline');
  const [chartTooltip, setChartTooltip] = useState<{ x: number; y: number; value: number } | null>(null);

  // Load fasting state + history on mount / when modal becomes visible
  useEffect(() => {
    if (visible) {
      getFastingState().then((state) => {
        setFastingState(state);
        setSelectedHours(null);
        setCustomHours('');
      });
      loadHistory();
    } else {
      setShowHistory(false);
    }
  }, [visible]);

  const loadHistory = async () => {
    const records = await getFastingHistory(50);
    setHistory(records);
  };

  // Tick every second while fast is active
  useEffect(() => {
    if (!fastingState?.isActive) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [fastingState?.isActive]);

  const handlePresetSelect = useCallback((hours: number) => {
    setSelectedHours(hours);
    setCustomHours('');
  }, []);

  const handleCustomChange = useCallback((text: string) => {
    setCustomHours(text);
    const parsed = parseFloat(text);
    if (!isNaN(parsed) && parsed > 0) {
      setSelectedHours(parsed);
    } else {
      setSelectedHours(null);
    }
  }, []);

  const handleStartFast = useCallback(async () => {
    if (!selectedHours) return;
    const state = await startFast(selectedHours);
    setFastingState(state);
    onFastingStateChange(state);
  }, [selectedHours, onFastingStateChange]);

  const handleCancelFast = useCallback(() => {
    Alert.alert('Cancel Fast', 'Are you sure you want to cancel your current fast?', [
      { text: 'Keep Going', style: 'cancel' },
      {
        text: 'Cancel Fast',
        style: 'destructive',
        onPress: async () => {
          await cancelFast();
          setFastingState(null);
          onFastingStateChange(null);
          await loadHistory();
        },
      },
    ]);
  }, [onFastingStateChange]);

  const handleEndFast = useCallback(async () => {
    await completeFast();
    setFastingState(null);
    onFastingStateChange(null);
    await loadHistory();
  }, [onFastingStateChange]);

  // Derived values for active timer
  const complete = fastingState ? isFastComplete(fastingState) : false;
  const progress = fastingState ? getProgress(fastingState) : 0;
  const elapsed = fastingState ? getElapsedMs(fastingState) : 0;
  const remaining = fastingState ? getRemainingMs(fastingState) : 0;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  // Force recalc with `now`
  void now;

  // ========== Stats from history ==========
  const completedFasts = history.filter(r => r.result === 'completed');
  const totalFasts = history.length;
  const avgDuration = completedFasts.length > 0
    ? completedFasts.reduce((s, r) => s + r.actualHours, 0) / completedFasts.length
    : 0;
  const longestFast = completedFasts.length > 0
    ? Math.max(...completedFasts.map(r => r.actualHours))
    : 0;
  const daysSinceLastFast = history.length > 0
    ? daysBetween(history[0].endTime, Date.now())
    : -1;

  // ========== Render functions ==========

  const renderSelectionScreen = () => (
    <ScrollView
      style={styles.scrollContent}
      contentContainerStyle={styles.scrollContentContainer}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Start a Fast</Text>
      <Text style={styles.subtitle}>
        Choose a fasting window or enter a custom duration to begin tracking your fast.
      </Text>

      <View style={styles.presetsGrid}>
        {FASTING_PRESETS.map((preset) => (
          <TouchableOpacity
            key={preset.hours}
            style={[
              styles.presetButton,
              selectedHours === preset.hours && !customHours && styles.presetButtonSelected,
            ]}
            onPress={() => handlePresetSelect(preset.hours)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.presetLabel,
                selectedHours === preset.hours && !customHours && styles.presetLabelSelected,
              ]}
            >
              {preset.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.customRow}>
        <Text style={styles.customLabel}>Custom (hours)</Text>
        <TextInput
          style={styles.customInput}
          value={customHours}
          onChangeText={handleCustomChange}
          keyboardType="numeric"
          placeholder="e.g. 14"
          placeholderTextColor={colors.textMuted}
        />
      </View>

      <TouchableOpacity
        style={[styles.startButton, !selectedHours && styles.startButtonDisabled]}
        onPress={handleStartFast}
        disabled={!selectedHours}
        activeOpacity={0.7}
      >
        <Text style={styles.startButtonText}>Start Fast</Text>
      </TouchableOpacity>

      {/* History section */}
      {history.length > 0 && (
        <TouchableOpacity
          style={styles.historyToggle}
          onPress={() => setShowHistory(!showHistory)}
          activeOpacity={0.7}
        >
          <View style={styles.historyToggleLeft}>
            <Ionicons name="time-outline" size={20} color={colors.accent} />
            <Text style={styles.historyToggleText}>
              Fasting History ({totalFasts})
            </Text>
          </View>
          <Ionicons
            name={showHistory ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.textMuted}
          />
        </TouchableOpacity>
      )}

      {showHistory && renderHistorySection()}
    </ScrollView>
  );

  const renderStatsCharts = () => {
    const screenWidth = Dimensions.get('window').width;
    const chartWidth = screenWidth - spacing.lg * 4;

    // Prepare chart data: last 30 fasts, chronological order
    const chartFasts = [...history].reverse().slice(-30);
    if (chartFasts.length < 2) {
      return (
        <View style={{ padding: spacing.lg, alignItems: 'center' as const }}>
          <Text style={{ color: colors.textMuted, fontSize: fontSize.md }}>
            Need at least 2 fasts to show charts
          </Text>
        </View>
      );
    }

    const chartLabels = chartFasts.map((r, i) => {
      // Show label every 5th point to avoid crowding
      if (i % 5 === 0 || i === chartFasts.length - 1) {
        const d = new Date(r.startTime);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      }
      return '';
    });

    const chartData = chartFasts.map(r => r.actualHours);

    // Completion rate
    const completionRate = totalFasts > 0
      ? Math.round((completedFasts.length / totalFasts) * 100)
      : 0;

    // Completion ring SVG values
    const COMP_RING_SIZE = 120;
    const COMP_RADIUS = 48;
    const COMP_STROKE = 10;
    const COMP_CIRCUMFERENCE = 2 * Math.PI * COMP_RADIUS;
    const compOffset = COMP_CIRCUMFERENCE * (1 - completionRate / 100);

    // Parse accent color for chart-kit rgba
    const hexToRgb = (hex: string) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : { r: 200, g: 150, b: 80 };
    };
    const accentRgb = hexToRgb(colors.accent);

    return (
      <View style={{ gap: spacing.lg }}>
        {/* Duration over time chart */}
        <View style={styles.statsRow}>
          <View style={{ width: '100%' }}>
            <Text style={{ fontSize: fontSize.sm, fontWeight: fontWeight.semibold as any, color: colors.textSecondary, marginBottom: spacing.sm }}>
              Duration Over Time (hours)
            </Text>
            <LineChart
              data={{
                labels: chartLabels,
                datasets: [{ data: chartData }],
              }}
              width={chartWidth}
              height={180}
              chartConfig={{
                backgroundColor: colors.surface,
                backgroundGradientFrom: colors.surface,
                backgroundGradientTo: colors.surface,
                color: (opacity = 1) => `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${opacity})`,
                labelColor: () => colors.textMuted,
                propsForDots: {
                  r: '3',
                  stroke: colors.accent,
                  fill: colors.surface,
                },
                decimalPlaces: 1,
              }}
              bezier
              withInnerLines={false}
              fromZero={false}
              onDataPointClick={({ x, y, value }) => setChartTooltip({ x, y, value })}
              style={{ borderRadius: borderRadius.md }}
            />
            {chartTooltip && (
              <View style={{
                position: 'absolute',
                left: chartTooltip.x - 20,
                top: chartTooltip.y - 30,
                backgroundColor: colors.text,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 6,
              }}>
                <Text style={{ color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.bold as any }}>
                  {chartTooltip.value.toFixed(1)}h
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Completion rate */}
        <View style={[styles.statsRow, { alignItems: 'center', gap: spacing.lg }]}>
          <View style={{ alignItems: 'center' as const }}>
            <Svg width={COMP_RING_SIZE} height={COMP_RING_SIZE}>
              <Circle
                cx={COMP_RING_SIZE / 2}
                cy={COMP_RING_SIZE / 2}
                r={COMP_RADIUS}
                stroke={colors.error + '30'}
                strokeWidth={COMP_STROKE}
                fill="none"
              />
              <Circle
                cx={COMP_RING_SIZE / 2}
                cy={COMP_RING_SIZE / 2}
                r={COMP_RADIUS}
                stroke={colors.success}
                strokeWidth={COMP_STROKE}
                fill="none"
                strokeDasharray={`${COMP_CIRCUMFERENCE}`}
                strokeDashoffset={compOffset}
                strokeLinecap="round"
                rotation="-90"
                origin={`${COMP_RING_SIZE / 2}, ${COMP_RING_SIZE / 2}`}
              />
            </Svg>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: fontSize.xl, fontWeight: fontWeight.bold as any, color: colors.text }}>
                {completionRate}%
              </Text>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: fontSize.md, fontWeight: fontWeight.semibold as any, color: colors.text, marginBottom: spacing.xs }}>
              Completion Rate
            </Text>
            <Text style={{ fontSize: fontSize.sm, color: colors.textSecondary }}>
              {completedFasts.length} completed / {totalFasts} total
            </Text>
            {totalFasts - completedFasts.length > 0 && (
              <Text style={{ fontSize: fontSize.sm, color: colors.textMuted, marginTop: 2 }}>
                {totalFasts - completedFasts.length} cancelled
              </Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderHistorySection = () => (
    <View style={styles.historySection}>
      {/* Tab pills */}
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        {(['timeline', 'stats'] as const).map(tab => {
          const selected = historyTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={{
                flex: 1,
                paddingVertical: spacing.sm,
                borderRadius: borderRadius.md,
                backgroundColor: selected ? colors.accent : colors.surface,
                borderWidth: 1,
                borderColor: selected ? colors.accent : colors.border,
                alignItems: 'center' as const,
              }}
              onPress={() => { setHistoryTab(tab); setChartTooltip(null); }}
              activeOpacity={0.7}
            >
              <Text style={{
                fontSize: fontSize.sm,
                fontWeight: fontWeight.semibold as any,
                color: selected ? colors.white : colors.text,
              }}>
                {tab === 'timeline' ? 'Timeline' : 'Stats'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {historyTab === 'stats' ? renderStatsCharts() : (
      <>
      {/* Stats summary */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.accent }]}>
            {completedFasts.length}
          </Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.accent }]}>
            {formatHoursShort(avgDuration)}
          </Text>
          <Text style={styles.statLabel}>Avg Duration</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.accent }]}>
            {formatHoursShort(longestFast)}
          </Text>
          <Text style={styles.statLabel}>Longest</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: daysSinceLastFast <= 1 ? colors.success : daysSinceLastFast <= 3 ? colors.warning : colors.error }]}>
            {daysSinceLastFast < 0 ? '\u2014' : daysSinceLastFast === 0 ? 'Today' : `${daysSinceLastFast}d`}
          </Text>
          <Text style={styles.statLabel}>Last Fast</Text>
        </View>
      </View>

      {/* Timeline */}
      <View style={styles.timeline}>
        {history.map((record, index) => {
          const isCompleted = record.result === 'completed';
          const pct = Math.round((record.actualHours / record.targetHours) * 100);

          return (
            <View key={record.id} style={styles.timelineItem}>
              {/* Vertical line connector */}
              {index < history.length - 1 && (
                <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
              )}

              {/* Dot */}
              <View style={[
                styles.timelineDot,
                {
                  backgroundColor: isCompleted ? colors.success : colors.error,
                  borderColor: isCompleted ? colors.success : colors.error,
                },
              ]}>
                <Ionicons
                  name={isCompleted ? 'checkmark' : 'close'}
                  size={12}
                  color={colors.white}
                />
              </View>

              {/* Content card */}
              <View style={styles.timelineCard}>
                <View style={styles.timelineCardHeader}>
                  <Text style={styles.timelineDate}>
                    {getRelativeDay(record.startTime)}
                  </Text>
                  <Text style={[
                    styles.timelineStatus,
                    { color: isCompleted ? colors.success : colors.error },
                  ]}>
                    {isCompleted ? 'Completed' : `Cancelled (${pct}%)`}
                  </Text>
                </View>

                <View style={styles.timelineCardBody}>
                  <View style={styles.timelineTimeRow}>
                    <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                    <Text style={styles.timelineTimeText}>
                      {formatTimelineTime(record.startTime)} \u2014 {formatTimelineTime(record.endTime)}
                    </Text>
                  </View>

                  <View style={styles.timelineDurationRow}>
                    <Text style={styles.timelineDurationLabel}>Duration:</Text>
                    <Text style={[styles.timelineDurationValue, { color: isCompleted ? colors.success : colors.textSecondary }]}>
                      {formatHoursShort(record.actualHours)}
                    </Text>
                    <Text style={styles.timelineDurationTarget}>
                      / {record.targetHours}h target
                    </Text>
                  </View>

                  {/* Mini progress bar */}
                  <View style={styles.miniBarBg}>
                    <View style={[
                      styles.miniBarFill,
                      {
                        width: `${Math.min(pct, 100)}%`,
                        backgroundColor: isCompleted ? colors.success : colors.error,
                      },
                    ]} />
                  </View>
                </View>
              </View>
            </View>
          );
        })}
      </View>
      </>
      )}
    </View>
  );

  const renderActiveTimer = () => {
    const ringColor = complete ? colors.success : colors.accent;

    return (
      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.timerContentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.ringContainer}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            {/* Background circle */}
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              stroke={colors.border}
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            {/* Progress circle */}
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              stroke={ringColor}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              rotation="-90"
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.elapsedText}>{formatDuration(elapsed)}</Text>
            {!complete && (
              <Text style={styles.remainingText}>-{formatDuration(remaining)}</Text>
            )}
            {complete && <Text style={[styles.completeLabel, { color: colors.success }]}>Complete!</Text>}
          </View>
        </View>

        <Text style={styles.targetText}>
          Target: {fastingState!.targetHours}h
        </Text>
        <Text style={styles.progressText}>
          {Math.round(progress * 100)}%
        </Text>

        {complete ? (
          <>
            <Text style={[styles.completeMessage, { color: colors.success }]}>
              Fast Complete!
            </Text>
            <TouchableOpacity
              style={[styles.endButton, { backgroundColor: colors.success }]}
              onPress={handleEndFast}
              activeOpacity={0.7}
            >
              <Text style={styles.endButtonText}>End Fast</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancelFast}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancel Fast</Text>
          </TouchableOpacity>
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
          <View style={styles.headerSpacer} />
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {fastingState?.isActive ? renderActiveTimer() : renderSelectionScreen()}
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
    headerSpacer: {
      width: 32,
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
    timerContentContainer: {
      padding: spacing.lg,
      alignItems: 'center',
    },
    title: {
      fontSize: fontSize.xxl,
      fontWeight: fontWeight.bold,
      color: colors.text,
      marginBottom: spacing.sm,
    },
    subtitle: {
      fontSize: fontSize.md,
      color: colors.textSecondary,
      marginBottom: spacing.xl,
      lineHeight: 22,
    },
    presetsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.xl,
    },
    presetButton: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetButtonSelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    presetLabel: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
      color: colors.text,
    },
    presetLabelSelected: {
      color: colors.black,
    },
    customRow: {
      marginBottom: spacing.xl,
    },
    customLabel: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.medium,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    customInput: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: fontSize.lg,
      color: colors.text,
    },
    startButton: {
      backgroundColor: colors.accent,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      alignItems: 'center',
    },
    startButtonDisabled: {
      opacity: 0.4,
    },
    startButtonText: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
      color: colors.black,
    },
    ringContainer: {
      width: RING_SIZE,
      height: RING_SIZE,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    ringCenter: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    elapsedText: {
      fontSize: fontSize.xxl,
      fontWeight: fontWeight.bold,
      color: colors.text,
    },
    remainingText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    completeLabel: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
      marginTop: spacing.xs,
    },
    targetText: {
      fontSize: fontSize.md,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    progressText: {
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      color: colors.text,
      marginBottom: spacing.xl,
    },
    completeMessage: {
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      marginBottom: spacing.lg,
    },
    endButton: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xxl,
      borderRadius: borderRadius.md,
      alignItems: 'center',
    },
    endButtonText: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
      color: colors.black,
    },
    cancelButton: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xxl,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.error,
      alignItems: 'center',
    },
    cancelButtonText: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
      color: colors.error,
    },

    // ========== History toggle ==========
    historyToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xl,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    historyToggleLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    historyToggleText: {
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
      color: colors.text,
    },

    // ========== History section ==========
    historySection: {
      marginTop: spacing.md,
    },

    // Stats row
    statsRow: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      padding: spacing.md,
      marginBottom: spacing.lg,
      justifyContent: 'space-around',
    },
    statItem: {
      alignItems: 'center',
      gap: 4,
    },
    statValue: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
    },
    statLabel: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
      fontWeight: fontWeight.medium,
    },

    // Timeline
    timeline: {
      gap: 0,
    },
    timelineItem: {
      flexDirection: 'row',
      paddingLeft: 4,
      minHeight: 90,
    },
    timelineLine: {
      position: 'absolute',
      left: 13,
      top: 26,
      bottom: 0,
      width: 2,
    },
    timelineDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
      zIndex: 1,
    },
    timelineCard: {
      flex: 1,
      marginLeft: spacing.sm,
      marginBottom: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    timelineCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    timelineDate: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
      color: colors.text,
    },
    timelineStatus: {
      fontSize: fontSize.xs,
      fontWeight: fontWeight.semibold,
    },
    timelineCardBody: {
      gap: 6,
    },
    timelineTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    timelineTimeText: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
    },
    timelineDurationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    timelineDurationLabel: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },
    timelineDurationValue: {
      fontSize: fontSize.sm,
      fontWeight: fontWeight.bold,
    },
    timelineDurationTarget: {
      fontSize: fontSize.xs,
      color: colors.textMuted,
    },
    miniBarBg: {
      height: 4,
      backgroundColor: colors.border,
      borderRadius: 2,
      overflow: 'hidden',
      marginTop: 2,
    },
    miniBarFill: {
      height: 4,
      borderRadius: 2,
    },
  });
}
