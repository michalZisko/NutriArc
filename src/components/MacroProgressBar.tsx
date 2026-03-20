import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

interface MacroProgressBarProps {
  label: string;
  current: number;
  goal: number;
  color: string;
  dimColor: string;
  unit?: string;
}

const getKcalMultiplier = (label: string): number => {
  const lower = label.toLowerCase();
  if (lower === 'fat') return 9;
  return 4;
};

const MacroProgressBar: React.FC<MacroProgressBarProps> = ({
  label,
  current,
  goal,
  color,
  dimColor,
  unit = 'g',
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const animatedWidth = useRef(new Animated.Value(0)).current;
  const progress = goal > 0 ? Math.min(current / goal, 1) : 0;

  useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: progress,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [progress, animatedWidth]);

  const kcalEquivalent = Math.round(current * getKcalMultiplier(label));

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color }]}>{label}</Text>
        <Text style={styles.values}>
          {Math.round(current)}{' '}
          <Text style={styles.valuesMuted}>/ {Math.round(goal)} {unit}</Text>
        </Text>
      </View>
      <View style={[styles.barBackground, { backgroundColor: dimColor }]}>
        <Animated.View
          style={[
            styles.barFill,
            {
              backgroundColor: color,
              width: animatedWidth.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
      <Text style={styles.kcalText}>{kcalEquivalent} kcal</Text>
    </View>
  );
};

const BAR_HEIGHT = 8;

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  values: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  valuesMuted: {
    color: colors.textSecondary,
    fontWeight: fontWeight.regular,
  },
  barBackground: {
    height: BAR_HEIGHT,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: borderRadius.sm,
  },
  kcalText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});

export default MacroProgressBar;
