import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FoodEntry } from '../types';

interface EditFoodModalProps {
  visible: boolean;
  entry: FoodEntry | null;
  onClose: () => void;
  onSave: (updatedEntry: FoodEntry) => void;
}

const EditFoodModal: React.FC<EditFoodModalProps> = ({ visible, entry, onClose, onSave }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [weightText, setWeightText] = useState('');
  const [originalEntry, setOriginalEntry] = useState<FoodEntry | null>(null);

  useEffect(() => {
    if (entry) {
      setOriginalEntry(entry);
      setWeightText(String(Math.round(entry.weight_g)));
    }
  }, [entry]);

  const newWeight = parseFloat(weightText) || 0;
  const ratio = originalEntry && originalEntry.weight_g > 0
    ? newWeight / originalEntry.weight_g
    : 1;

  const preview = originalEntry ? {
    calories: Math.round(originalEntry.calories * ratio),
    protein_g: Math.round(originalEntry.protein_g * ratio * 10) / 10,
    carbs_total_g: Math.round(originalEntry.carbs_total_g * ratio * 10) / 10,
    fat_total_g: Math.round(originalEntry.fat_total_g * ratio * 10) / 10,
  } : null;

  const hasChanged = originalEntry && newWeight !== originalEntry.weight_g && newWeight > 0;

  const handleSave = () => {
    if (!originalEntry || !hasChanged) return;

    const updated: FoodEntry = {
      ...originalEntry,
      weight_g: newWeight,
      calories: originalEntry.calories * ratio,
      protein_g: originalEntry.protein_g * ratio,
      carbs_total_g: originalEntry.carbs_total_g * ratio,
      carbs_fiber_g: originalEntry.carbs_fiber_g * ratio,
      carbs_sugar_added_g: originalEntry.carbs_sugar_added_g * ratio,
      fat_total_g: originalEntry.fat_total_g * ratio,
      fat_saturated_g: originalEntry.fat_saturated_g * ratio,
      fat_monounsaturated_g: originalEntry.fat_monounsaturated_g * ratio,
    };
    onSave(updated);
  };

  if (!entry || !originalEntry) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Edit Entry</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.foodName}>{entry.name}</Text>

          <View style={styles.inputSection}>
            <Text style={styles.label}>Weight (grams)</Text>
            <TextInput
              style={styles.input}
              value={weightText}
              onChangeText={setWeightText}
              keyboardType="numeric"
              placeholder="Enter weight in grams"
              placeholderTextColor={colors.textMuted}
              selectTextOnFocus
              autoFocus
            />
          </View>

          {preview && (
            <View style={styles.previewSection}>
              <Text style={styles.previewTitle}>Nutritional Values</Text>
              <View style={styles.previewGrid}>
                <View style={styles.previewItem}>
                  <Text style={styles.previewValue}>{preview.calories}</Text>
                  <Text style={styles.previewLabel}>kcal</Text>
                </View>
                <View style={[styles.previewItem, { borderColor: colors.protein + '44' }]}>
                  <Text style={[styles.previewValue, { color: colors.protein }]}>{preview.protein_g}g</Text>
                  <Text style={styles.previewLabel}>Protein</Text>
                </View>
                <View style={[styles.previewItem, { borderColor: colors.carbs + '44' }]}>
                  <Text style={[styles.previewValue, { color: colors.carbs }]}>{preview.carbs_total_g}g</Text>
                  <Text style={styles.previewLabel}>Carbs</Text>
                </View>
                <View style={[styles.previewItem, { borderColor: colors.fat + '44' }]}>
                  <Text style={[styles.previewValue, { color: colors.fat }]}>{preview.fat_total_g}g</Text>
                  <Text style={styles.previewLabel}>Fat</Text>
                </View>
              </View>
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveButton, !hasChanged && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={!hasChanged}
            activeOpacity={0.7}
          >
            <Text style={[styles.saveButtonText, !hasChanged && styles.saveButtonTextDisabled]}>
              Save Changes
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  closeButton: {
    padding: spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  foodName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  inputSection: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  previewSection: {
    marginBottom: spacing.xl,
  },
  previewTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  previewGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  previewItem: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  previewValue: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  previewLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  saveButton: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  saveButtonDisabled: {
    backgroundColor: colors.surfaceLight,
  },
  saveButtonText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  saveButtonTextDisabled: {
    color: colors.textMuted,
  },
});

export default EditFoodModal;
