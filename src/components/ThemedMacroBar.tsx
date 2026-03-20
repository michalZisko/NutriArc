import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

interface ThemedMacroBarProps {
  type: 'protein' | 'carbs' | 'fat';
  current: number;
  goal: number;
}

const getMacroConfig = (colors: Colors) => ({
  protein: {
    emoji: '\u{1F969}',
    label: 'Protein',
    color: colors.protein,
    dimColor: colors.proteinDim,
  },
  carbs: {
    emoji: '\u{1F34C}',
    label: 'Carbs',
    color: colors.carbs,
    dimColor: colors.carbsDim,
  },
  fat: {
    emoji: '\u{1FAD2}',
    label: 'Fat',
    color: colors.fat,
    dimColor: colors.fatDim,
  },
});

export default function ThemedMacroBar({ type, current, goal }: ThemedMacroBarProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const macroConfig = getMacroConfig(colors);
  const config = macroConfig[type];
  const ratio = goal > 0 ? current / goal : 0;
  const barProgress = Math.min(ratio, 1); // bar fill capped at 100%
  const percentage = Math.round(ratio * 100); // real percentage (can exceed 100)
  const overBy = ratio - 1; // how much over 1.0 (e.g. 0.15 = 15% over)
  const animatedWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: barProgress,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [barProgress]);

  const fillWidth = animatedWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  // Warning level: none | mild (5-10% over) | high (>10% over)
  const warningLevel = overBy > 0.10 ? 'high' : overBy > 0.05 ? 'mild' : 'none';

  return (
    <View style={styles.container}>
      <View style={[styles.barBackground, { backgroundColor: config.dimColor }]}>
        <Animated.View
          style={[
            styles.barFill,
            {
              width: fillWidth,
              backgroundColor: warningLevel === 'high' ? colors.error : config.color,
            },
          ]}
        />
        <View style={styles.contentOverlay}>
          <View style={styles.leftSection}>
            <Text style={styles.emoji}>{config.emoji}</Text>
            <Text style={styles.label}>{config.label}</Text>
            {warningLevel === 'mild' && (
              <Ionicons name="alert-circle" size={16} color={colors.warning} />
            )}
            {warningLevel === 'high' && (
              <Ionicons name="alert-circle" size={16} color={colors.error} />
            )}
          </View>
          <View style={styles.rightSection}>
            <Text style={[
              styles.percentage,
              { color: warningLevel === 'high' ? colors.error : warningLevel === 'mild' ? colors.warning : config.color },
            ]}>
              {percentage}%
            </Text>
            <Text style={styles.grams}>
              {Math.round(current)}/{goal}g
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    width: '100%',
  },
  barBackground: {
    height: 56,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  barFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: borderRadius.lg,
    opacity: 0.25,
  },
  contentOverlay: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emoji: {
    fontSize: 28,
  },
  label: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  percentage: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  grams: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
});
