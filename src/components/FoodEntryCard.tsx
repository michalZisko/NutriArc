import React, { useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Animated,
  PanResponder,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FoodEntry } from '../types';

const SWIPE_THRESHOLD = -80;

interface FoodEntryCardProps {
  entry: FoodEntry;
  onDelete: (timestamp: number) => void;
  onEdit: (entry: FoodEntry) => void;
}

const FoodEntryCard: React.FC<FoodEntryCardProps> = ({ entry, onDelete, onEdit }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const translateX = useRef(new Animated.Value(0)).current;
  const currentX = useRef(0);
  const isSwiping = useRef(false);

  const resetPosition = () => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 10,
    }).start();
    currentX.current = 0;
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete Entry',
      `Remove "${entry.name}" from your log?`,
      [
        { text: 'Cancel', style: 'cancel', onPress: resetPosition },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(entry.timestamp),
        },
      ],
    );
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only activate for horizontal swipes
        return Math.abs(gestureState.dx) > 10 && Math.abs(gestureState.dy) < 10;
      },
      onPanResponderGrant: () => {
        isSwiping.current = true;
      },
      onPanResponderMove: (_, gestureState) => {
        const newX = Math.min(0, Math.max(-120, gestureState.dx));
        translateX.setValue(newX);
        currentX.current = newX;
      },
      onPanResponderRelease: () => {
        isSwiping.current = false;
        if (currentX.current < SWIPE_THRESHOLD) {
          confirmDelete();
        } else {
          resetPosition();
        }
      },
      onPanResponderTerminate: () => {
        isSwiping.current = false;
        resetPosition();
      },
    })
  ).current;

  const handlePress = () => {
    if (currentX.current < -10) {
      resetPosition();
    } else {
      onEdit(entry);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Delete background */}
      <View style={styles.deleteBackground}>
        <View style={styles.deleteContent}>
          <Ionicons name="trash-outline" size={20} color={colors.white} />
          <Text style={styles.deleteLabel}>Delete</Text>
        </View>
      </View>

      {/* Swipeable card */}
      <Animated.View
        style={[styles.card, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        <Pressable onPress={handlePress}>
          <View style={styles.topRow}>
            <View style={styles.nameContainer}>
              <Text style={styles.name} numberOfLines={1}>
                {entry.name}
              </Text>
              <Text style={styles.weight}>{entry.weight_g}g</Text>
            </View>
            <View style={styles.caloriesContainer}>
              <Text style={styles.calories}>{Math.round(entry.calories)} kcal</Text>
            </View>
          </View>
          <View style={styles.macroRow}>
            <MacroPill label="P" value={entry.protein_g} color={colors.protein} styles={styles} />
            <MacroPill label="C" value={entry.carbs_total_g} color={colors.carbs} styles={styles} />
            <MacroPill label="F" value={entry.fat_total_g} color={colors.fat} styles={styles} />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
};

interface MacroPillProps {
  label: string;
  value: number;
  color: string;
  styles: ReturnType<typeof createStyles>;
}

const MacroPill: React.FC<MacroPillProps> = ({ label, value, color, styles }) => (
  <View style={[styles.pill, { borderColor: color + '44' }]}>
    <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    <Text style={styles.pillValue}>{Math.round(value * 10) / 10}g</Text>
  </View>
);

const createStyles = (colors: Colors) => StyleSheet.create({
  wrapper: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  deleteBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.error,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: spacing.lg,
  },
  deleteContent: {
    alignItems: 'center',
    gap: 2,
  },
  deleteLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.white,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nameContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginRight: spacing.sm,
  },
  name: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
    flexShrink: 1,
  },
  weight: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  caloriesContainer: {
    alignItems: 'flex-end',
  },
  calories: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  macroRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs - 1,
    gap: spacing.xs,
  },
  pillLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  pillValue: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.regular,
    color: colors.textSecondary,
  },
});

export default FoodEntryCard;
