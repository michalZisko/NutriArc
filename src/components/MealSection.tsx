import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FoodEntry, MealType } from '../types';
import { mealLabels, mealEmojis } from '../constants/meals';
import FoodEntryCard from './FoodEntryCard';

interface MealSectionProps {
  mealType: MealType;
  entries: FoodEntry[];
  onDelete: (timestamp: number) => void;
  onEdit: (entry: FoodEntry) => void;
}

const MealSection: React.FC<MealSectionProps> = ({
  mealType,
  entries,
  onDelete,
  onEdit,
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [collapsed, setCollapsed] = useState(false);

  const totalCalories = entries.reduce(
    (sum, entry) => sum + entry.calories,
    0,
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => !prev);
  };

  if (entries.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Pressable onPress={toggleCollapsed} style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.emoji}>{mealEmojis[mealType]}</Text>
          <Text style={styles.mealName}>{mealLabels[mealType]}</Text>
          <Text style={styles.entryCount}>({entries.length})</Text>
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.totalCalories}>
            {Math.round(totalCalories)} kcal
          </Text>
          <Text style={styles.chevron}>{collapsed ? '▸' : '▾'}</Text>
        </View>
      </Pressable>
      {!collapsed && (
        <View style={styles.entriesList}>
          {entries.map((entry) => (
            <FoodEntryCard
              key={entry.timestamp}
              entry={entry}
              onDelete={onDelete}
              onEdit={onEdit}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  emoji: {
    fontSize: fontSize.lg,
  },
  mealName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  entryCount: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  totalCalories: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  chevron: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  entriesList: {
    paddingLeft: spacing.xs,
  },
});

export default MealSection;
