import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { CustomFood, MealTemplate, MealTemplateItem, MealType } from '../types';
import {
  getAllCustomFoods,
  deleteCustomFood,
  addCustomFood,
  getAllMealTemplates,
  deleteMealTemplate,
  addMealTemplate,
} from '../database/database';

type TabKey = 'foods' | 'templates';
type ViewMode = 'list' | 'createFood' | 'createTemplate';

interface FoodLibraryModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectFood: (food: CustomFood) => void;
  onSelectTemplate: (template: MealTemplate, mealType: MealType) => void;
}

const MEAL_TYPE_OPTIONS: { type: MealType; label: string; icon: string }[] = [
  { type: 'breakfast', label: 'Breakfast', icon: 'sunny-outline' },
  { type: 'lunch', label: 'Lunch', icon: 'restaurant-outline' },
  { type: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { type: 'snack', label: 'Snack', icon: 'cafe-outline' },
];

const EMPTY_FOOD_FORM = {
  name: '',
  calories: '',
  protein_g: '',
  carbs_total_g: '',
  carbs_fiber_g: '',
  carbs_sugar_added_g: '',
  fat_total_g: '',
  fat_saturated_g: '',
  fat_monounsaturated_g: '',
};

const EMPTY_TEMPLATE_ITEM = {
  food_name: '',
  weight_g: '',
  protein_g: '',
  carbs_total_g: '',
  fat_total_g: '',
};

export default function FoodLibraryModal({
  visible,
  onClose,
  onSelectFood,
  onSelectTemplate,
}: FoodLibraryModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [activeTab, setActiveTab] = useState<TabKey>('foods');
  const [foods, setFoods] = useState<CustomFood[]>([]);
  const [templates, setTemplates] = useState<MealTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedTemplateId, setExpandedTemplateId] = useState<number | null>(null);
  const [mealPickerTemplateId, setMealPickerTemplateId] = useState<number | null>(null);

  // Create food state
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [foodForm, setFoodForm] = useState({ ...EMPTY_FOOD_FORM });

  // Create template state
  const [templateName, setTemplateName] = useState('');
  const [templateItems, setTemplateItems] = useState<typeof EMPTY_TEMPLATE_ITEM[]>([]);
  const [templateStep, setTemplateStep] = useState<1 | 2 | 3>(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [foodsData, templatesData] = await Promise.all([
        getAllCustomFoods(),
        getAllMealTemplates(),
      ]);
      setFoods(foodsData);
      setTemplates(templatesData);
    } catch (error) {
      console.error('Failed to load food library data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadData();
      setExpandedTemplateId(null);
      setMealPickerTemplateId(null);
      setViewMode('list');
    }
  }, [visible, loadData]);

  // ── Helpers ──

  const parseNum = (v: string) => parseFloat(v) || 0;

  const resetCreateFood = () => {
    setFoodForm({ ...EMPTY_FOOD_FORM });
    setViewMode('list');
  };

  const resetCreateTemplate = () => {
    setTemplateName('');
    setTemplateItems([]);
    setTemplateStep(1);
    setViewMode('list');
  };

  // ── CRUD Handlers ──

  const handleDeleteFood = useCallback((food: CustomFood) => {
    Alert.alert(
      'Delete Food',
      `Remove "${food.name}" from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteCustomFood(food.id);
            setFoods((prev) => prev.filter((f) => f.id !== food.id));
          },
        },
      ]
    );
  }, []);

  const handleDeleteTemplate = useCallback((template: MealTemplate) => {
    Alert.alert(
      'Delete Template',
      `Remove "${template.name}" from your templates?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteMealTemplate(template.id);
            setTemplates((prev) => prev.filter((t) => t.id !== template.id));
          },
        },
      ]
    );
  }, []);

  const handleUseTemplate = useCallback((template: MealTemplate) => {
    setMealPickerTemplateId(template.id);
  }, []);

  const handleMealTypeSelect = useCallback(
    (mealType: MealType) => {
      const template = templates.find((t) => t.id === mealPickerTemplateId);
      if (template) {
        onSelectTemplate(template, mealType);
      }
      setMealPickerTemplateId(null);
    },
    [templates, mealPickerTemplateId, onSelectTemplate]
  );

  // ── Create Food ──

  const handleSaveNewFood = async () => {
    const name = foodForm.name.trim();
    if (!name) {
      Alert.alert('Name required', 'Please enter a food name.');
      return;
    }
    try {
      await addCustomFood({
        name,
        weight_g: 100,
        calories: parseNum(foodForm.calories),
        protein_g: parseNum(foodForm.protein_g),
        carbs_total_g: parseNum(foodForm.carbs_total_g),
        carbs_fiber_g: parseNum(foodForm.carbs_fiber_g),
        carbs_sugar_added_g: parseNum(foodForm.carbs_sugar_added_g),
        fat_total_g: parseNum(foodForm.fat_total_g),
        fat_saturated_g: parseNum(foodForm.fat_saturated_g),
        fat_monounsaturated_g: parseNum(foodForm.fat_monounsaturated_g),
        created_at: Date.now(),
      });
      Alert.alert('Saved!', `"${name}" added to your library.`);
      resetCreateFood();
      loadData();
    } catch (e) {
      Alert.alert('Error', 'Failed to save food.');
    }
  };

  // ── Create Template ──

  const handleAddTemplateItem = () => {
    setTemplateItems((prev) => [...prev, { ...EMPTY_TEMPLATE_ITEM }]);
  };

  const handleRemoveTemplateItem = (index: number) => {
    setTemplateItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateTemplateItem = (index: number, field: string, value: string) => {
    setTemplateItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSaveTemplate = async () => {
    const name = templateName.trim();
    if (!name) {
      Alert.alert('Name required', 'Please enter a template name.');
      return;
    }
    if (templateItems.length === 0) {
      Alert.alert('No items', 'Add at least one food item to the template.');
      return;
    }
    const validItems = templateItems.filter((i) => i.food_name.trim());
    if (validItems.length === 0) {
      Alert.alert('No items', 'At least one item needs a name.');
      return;
    }

    const items: MealTemplateItem[] = validItems.map((i) => {
      const p = parseNum(i.protein_g);
      const c = parseNum(i.carbs_total_g);
      const f = parseNum(i.fat_total_g);
      return {
        food_name: i.food_name.trim(),
        weight_g: parseNum(i.weight_g),
        calories: Math.round(p * 4 + c * 4 + f * 9),
        protein_g: p,
        carbs_total_g: c,
        carbs_fiber_g: 0,
        carbs_sugar_added_g: 0,
        fat_total_g: f,
        fat_saturated_g: 0,
        fat_monounsaturated_g: 0,
      };
    });

    try {
      await addMealTemplate(name, items);
      Alert.alert('Saved!', `"${name}" template created.`);
      resetCreateTemplate();
      loadData();
    } catch (e) {
      Alert.alert('Error', 'Failed to save template.');
    }
  };

  const getTemplateTotals = (items: MealTemplateItem[]) => {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein_g,
        carbs: acc.carbs + item.carbs_total_g,
        fat: acc.fat + item.fat_total_g,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  };

  const getNewTemplateTotals = () => {
    const totals = templateItems.reduce(
      (acc, item) => ({
        protein: acc.protein + parseNum(item.protein_g),
        carbs: acc.carbs + parseNum(item.carbs_total_g),
        fat: acc.fat + parseNum(item.fat_total_g),
        weight: acc.weight + parseNum(item.weight_g),
      }),
      { protein: 0, carbs: 0, fat: 0, weight: 0 }
    );
    return {
      ...totals,
      calories: Math.round(totals.protein * 4 + totals.carbs * 4 + totals.fat * 9),
    };
  };

  const getItemKcal = (item: typeof EMPTY_TEMPLATE_ITEM) => {
    return Math.round(parseNum(item.protein_g) * 4 + parseNum(item.carbs_total_g) * 4 + parseNum(item.fat_total_g) * 9);
  };

  // ── Food Item Renderer ──

  const renderFoodItem = ({ item }: { item: CustomFood }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.7}
      onPress={() => onSelectFood(item)}
      onLongPress={() => handleDeleteFood(item)}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.cardCalories}>{Math.round(item.calories)} kcal</Text>
      </View>
      <View style={styles.cardDetails}>
        <Text style={styles.cardWeight}>per {Math.round(item.weight_g)}g</Text>
        <View style={styles.macroRow}>
          <Text style={[styles.macroText, { color: colors.protein }]}>
            P {Math.round(item.protein_g)}g
          </Text>
          <Text style={[styles.macroText, { color: colors.carbs }]}>
            C {Math.round(item.carbs_total_g)}g
          </Text>
          <Text style={[styles.macroText, { color: colors.fat }]}>
            F {Math.round(item.fat_total_g)}g
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  // ── Template Item Renderer ──

  const renderTemplateItem = ({ item }: { item: MealTemplate }) => {
    const isExpanded = expandedTemplateId === item.id;
    const showingMealPicker = mealPickerTemplateId === item.id;
    const totals = getTemplateTotals(item.items);

    return (
      <View style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setExpandedTemplateId(isExpanded ? null : item.id)}
          onLongPress={() => handleDeleteTemplate(item)}
        >
          <View style={styles.cardHeader}>
            <View style={styles.templateTitleRow}>
              <Ionicons
                name="list-outline"
                size={16}
                color={colors.accent}
                style={{ marginRight: spacing.sm }}
              />
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textMuted}
            />
          </View>
          <View style={styles.cardDetails}>
            <Text style={styles.cardWeight}>
              {item.items.length} item{item.items.length !== 1 ? 's' : ''}
            </Text>
            <View style={styles.macroRow}>
              <Text style={styles.cardCalories}>{Math.round(totals.calories)} kcal</Text>
              <Text style={[styles.macroText, { color: colors.protein }]}>
                P {Math.round(totals.protein)}g
              </Text>
              <Text style={[styles.macroText, { color: colors.carbs }]}>
                C {Math.round(totals.carbs)}g
              </Text>
              <Text style={[styles.macroText, { color: colors.fat }]}>
                F {Math.round(totals.fat)}g
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.expandedSection}>
            {item.items.map((food, index) => (
              <View key={index} style={styles.templateFoodRow}>
                <Text style={styles.templateFoodName} numberOfLines={1}>
                  {food.food_name}
                </Text>
                <Text style={styles.templateFoodDetail}>
                  {Math.round(food.weight_g)}g {'\u00B7'} {Math.round(food.calories)} kcal
                </Text>
              </View>
            ))}

            {showingMealPicker ? (
              <View style={styles.mealPickerContainer}>
                <Text style={styles.mealPickerLabel}>Add to:</Text>
                <View style={styles.mealPickerRow}>
                  {MEAL_TYPE_OPTIONS.map((option) => (
                    <TouchableOpacity
                      key={option.type}
                      style={styles.mealPickerButton}
                      onPress={() => handleMealTypeSelect(option.type)}
                    >
                      <Ionicons
                        name={option.icon as any}
                        size={18}
                        color={colors.accent}
                      />
                      <Text style={styles.mealPickerButtonText}>{option.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.useTemplateButton}
                onPress={() => handleUseTemplate(item)}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.accent} />
                <Text style={styles.useTemplateText}>Use Template</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  // ── Empty States ──

  const renderFoodsEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="nutrition-outline" size={48} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>No custom foods yet</Text>
      <Text style={styles.emptySubtitle}>
        Tap + to create your first custom food with per-100g macros
      </Text>
    </View>
  );

  const renderTemplatesEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="layers-outline" size={48} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>No meal templates yet</Text>
      <Text style={styles.emptySubtitle}>
        Tap + to create a meal template with multiple foods
      </Text>
    </View>
  );

  // ── Create Food Form ──

  const renderCreateFoodForm = () => (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.formScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.formNote}>All values are per 100g</Text>

        <View style={styles.formCard}>
          <Text style={styles.formLabel}>Food Name *</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.name}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, name: v }))}
            placeholder="e.g. Chicken Breast"
            placeholderTextColor={colors.textMuted}
          />

          <View style={styles.formDivider} />

          <Text style={styles.formLabel}>Calories (kcal)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.calories}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, calories: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <View style={styles.formDivider} />
          <Text style={styles.formGroupTitle}>Protein</Text>

          <Text style={styles.formLabel}>Protein (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.protein_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, protein_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <View style={styles.formDivider} />
          <Text style={styles.formGroupTitle}>Carbohydrates</Text>

          <Text style={styles.formLabel}>Total Carbs (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.carbs_total_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, carbs_total_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <Text style={styles.formLabel}>Fiber (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.carbs_fiber_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, carbs_fiber_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <Text style={styles.formLabel}>Added Sugar (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.carbs_sugar_added_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, carbs_sugar_added_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <View style={styles.formDivider} />
          <Text style={styles.formGroupTitle}>Fat</Text>

          <Text style={styles.formLabel}>Total Fat (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.fat_total_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, fat_total_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <Text style={styles.formLabel}>Saturated Fat (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.fat_saturated_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, fat_saturated_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />

          <Text style={styles.formLabel}>Monounsaturated Fat (g)</Text>
          <TextInput
            style={styles.formInput}
            value={foodForm.fat_monounsaturated_g}
            onChangeText={(v) => setFoodForm((p) => ({ ...p, fat_monounsaturated_g: v }))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveNewFood} activeOpacity={0.8}>
          <Ionicons name="checkmark-circle" size={20} color={colors.white} />
          <Text style={styles.saveBtnText}>Save to Library</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  // ── Create Template Wizard ──

  const renderCreateTemplateWizard = () => {
    if (templateStep === 1) {
      return (
        <View style={styles.wizardContainer}>
          <View style={styles.wizardStepIndicator}>
            <View style={[styles.stepDot, styles.stepDotActive]} />
            <View style={styles.stepLine} />
            <View style={styles.stepDot} />
            <View style={styles.stepLine} />
            <View style={styles.stepDot} />
          </View>

          <Text style={styles.wizardTitle}>Name Your Template</Text>
          <Text style={styles.wizardSubtitle}>Give it a short, memorable name</Text>

          <View style={styles.formCard}>
            <TextInput
              style={styles.formInputLarge}
              value={templateName}
              onChangeText={setTemplateName}
              placeholder="e.g. Morning Oatmeal, Post-Workout Meal"
              placeholderTextColor={colors.textMuted}
              autoFocus
            />
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, !templateName.trim() && styles.saveBtnDisabled]}
            onPress={() => {
              if (templateName.trim()) {
                setTemplateStep(2);
                if (templateItems.length === 0) handleAddTemplateItem();
              }
            }}
            disabled={!templateName.trim()}
            activeOpacity={0.8}
          >
            <Text style={styles.saveBtnText}>Next</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>
      );
    }

    if (templateStep === 2) {
      return (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.formScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.wizardStepIndicator}>
              <View style={[styles.stepDot, styles.stepDotDone]} />
              <View style={[styles.stepLine, styles.stepLineDone]} />
              <View style={[styles.stepDot, styles.stepDotActive]} />
              <View style={styles.stepLine} />
              <View style={styles.stepDot} />
            </View>

            <Text style={styles.wizardTitle}>Add Foods</Text>
            <Text style={styles.wizardSubtitle}>
              Add each food item in "{templateName.trim()}"
            </Text>

            {templateItems.map((item, index) => (
              <View key={index} style={styles.templateItemCard}>
                <View style={styles.templateItemHeader}>
                  <Text style={styles.templateItemNumber}>#{index + 1}</Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveTemplateItem(index)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={22} color={colors.error} />
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.formInput}
                  value={item.food_name}
                  onChangeText={(v) => updateTemplateItem(index, 'food_name', v)}
                  placeholder="Food name *"
                  placeholderTextColor={colors.textMuted}
                />

                <View style={styles.formRowCompact}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.formLabelSmall}>Weight (g)</Text>
                    <TextInput
                      style={styles.formInputSmall}
                      value={item.weight_g}
                      onChangeText={(v) => updateTemplateItem(index, 'weight_g', v)}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                <View style={styles.formRowCompact}>
                  <View style={styles.formFieldThird}>
                    <Text style={[styles.formLabelSmall, { color: colors.protein }]}>Protein</Text>
                    <TextInput
                      style={styles.formInputSmall}
                      value={item.protein_g}
                      onChangeText={(v) => updateTemplateItem(index, 'protein_g', v)}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={styles.formFieldThird}>
                    <Text style={[styles.formLabelSmall, { color: colors.carbs }]}>Carbs</Text>
                    <TextInput
                      style={styles.formInputSmall}
                      value={item.carbs_total_g}
                      onChangeText={(v) => updateTemplateItem(index, 'carbs_total_g', v)}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={styles.formFieldThird}>
                    <Text style={[styles.formLabelSmall, { color: colors.fat }]}>Fat</Text>
                    <TextInput
                      style={styles.formInputSmall}
                      value={item.fat_total_g}
                      onChangeText={(v) => updateTemplateItem(index, 'fat_total_g', v)}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4, textAlign: 'right' }}>
                  ⚡ {getItemKcal(item)} kcal
                </Text>
              </View>
            ))}

            <TouchableOpacity
              style={styles.addItemButton}
              onPress={handleAddTemplateItem}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.accent} />
              <Text style={styles.addItemText}>Add Another Item</Text>
            </TouchableOpacity>

            <View style={styles.wizardButtonRow}>
              <TouchableOpacity
                style={styles.wizardBackBtn}
                onPress={() => setTemplateStep(1)}
                activeOpacity={0.7}
              >
                <Text style={styles.wizardBackBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1 }]}
                onPress={() => {
                  const validItems = templateItems.filter((i) => i.food_name.trim());
                  if (validItems.length === 0) {
                    Alert.alert('No items', 'Add at least one food item with a name.');
                    return;
                  }
                  setTemplateStep(3);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.saveBtnText}>Review</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.white} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      );
    }

    // Step 3: Review
    const totals = getNewTemplateTotals();
    const validItems = templateItems.filter((i) => i.food_name.trim());

    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.formScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.wizardStepIndicator}>
          <View style={[styles.stepDot, styles.stepDotDone]} />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <View style={[styles.stepDot, styles.stepDotDone]} />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <View style={[styles.stepDot, styles.stepDotActive]} />
        </View>

        <Text style={styles.wizardTitle}>Review Template</Text>

        <View style={styles.reviewCard}>
          <Text style={styles.reviewTemplateName}>{templateName.trim()}</Text>
          <Text style={styles.reviewItemCount}>
            {validItems.length} item{validItems.length !== 1 ? 's' : ''}
          </Text>

          <View style={styles.reviewDivider} />

          {validItems.map((item, index) => (
            <View key={index} style={styles.reviewItemRow}>
              <Text style={styles.reviewItemName}>{item.food_name.trim()}</Text>
              <Text style={styles.reviewItemDetail}>
                {parseNum(item.weight_g)}g {'\u00B7'} {getItemKcal(item)} kcal
              </Text>
            </View>
          ))}

          <View style={styles.reviewDivider} />

          <View style={styles.reviewTotalsRow}>
            <Text style={styles.reviewTotalLabel}>Total</Text>
            <Text style={styles.reviewTotalValue}>{Math.round(totals.calories)} kcal</Text>
          </View>
          <View style={styles.reviewMacroRow}>
            <Text style={[styles.reviewMacro, { color: colors.protein }]}>
              P {Math.round(totals.protein)}g
            </Text>
            <Text style={[styles.reviewMacro, { color: colors.carbs }]}>
              C {Math.round(totals.carbs)}g
            </Text>
            <Text style={[styles.reviewMacro, { color: colors.fat }]}>
              F {Math.round(totals.fat)}g
            </Text>
          </View>
        </View>

        <View style={styles.wizardButtonRow}>
          <TouchableOpacity
            style={styles.wizardBackBtn}
            onPress={() => setTemplateStep(2)}
            activeOpacity={0.7}
          >
            <Text style={styles.wizardBackBtnText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, { flex: 1 }]}
            onPress={handleSaveTemplate}
            activeOpacity={0.8}
          >
            <Ionicons name="checkmark-circle" size={20} color={colors.white} />
            <Text style={styles.saveBtnText}>Save Template</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  // ── Main Render ──

  const renderHeaderRight = () => {
    if (viewMode !== 'list') return <View style={styles.closeButton} />;
    return (
      <TouchableOpacity
        style={styles.closeButton}
        onPress={() => {
          if (activeTab === 'foods') {
            setViewMode('createFood');
          } else {
            setViewMode('createTemplate');
            setTemplateStep(1);
          }
        }}
      >
        <Ionicons name="add" size={26} color={colors.accent} />
      </TouchableOpacity>
    );
  };

  const handleHeaderBack = () => {
    if (viewMode === 'createFood') {
      resetCreateFood();
    } else if (viewMode === 'createTemplate') {
      resetCreateTemplate();
    } else {
      onClose();
    }
  };

  const getHeaderTitle = () => {
    if (viewMode === 'createFood') return 'New Food';
    if (viewMode === 'createTemplate') return 'New Template';
    return 'Food Library';
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleHeaderBack}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={handleHeaderBack}>
            <Ionicons
              name={viewMode === 'list' ? 'close' : 'arrow-back'}
              size={24}
              color={colors.text}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{getHeaderTitle()}</Text>
          {renderHeaderRight()}
        </View>

        {viewMode === 'createFood' ? (
          renderCreateFoodForm()
        ) : viewMode === 'createTemplate' ? (
          renderCreateTemplateWizard()
        ) : (
          <>
            {/* Tabs */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'foods' && styles.tabActive]}
                onPress={() => setActiveTab('foods')}
              >
                <Text
                  style={[styles.tabText, activeTab === 'foods' && styles.tabTextActive]}
                >
                  My Foods
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'templates' && styles.tabActive]}
                onPress={() => setActiveTab('templates')}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'templates' && styles.tabTextActive,
                  ]}
                >
                  Meal Templates
                </Text>
              </TouchableOpacity>
            </View>

            {/* Content */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.accent} />
              </View>
            ) : activeTab === 'foods' ? (
              <FlatList
                data={foods}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderFoodItem}
                ListEmptyComponent={renderFoodsEmpty}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <FlatList
                data={templates}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderTemplateItem}
                ListEmptyComponent={renderTemplatesEmpty}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        )}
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
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.accent,
  },
  tabText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.background,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Cards ──
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    flex: 1,
    marginRight: spacing.sm,
  },
  cardCalories: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  cardDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs + 2,
  },
  cardWeight: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.regular,
    color: colors.textMuted,
  },
  macroRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  macroText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },

  // ── Template Expanded ──
  templateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  expandedSection: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  templateFoodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  templateFoodName: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    flex: 1,
    marginRight: spacing.sm,
  },
  templateFoodDetail: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  useTemplateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    gap: spacing.xs + 2,
  },
  useTemplateText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
  },

  // ── Meal Picker ──
  mealPickerContainer: {
    marginTop: spacing.sm,
  },
  mealPickerLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  mealPickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mealPickerButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
  },
  mealPickerButtonText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },

  // ── Empty State ──
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptySubtitle: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    lineHeight: 20,
  },

  // ── Create Food Form ──
  formScrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  formNote: {
    fontSize: fontSize.sm,
    color: colors.accent,
    fontWeight: fontWeight.medium,
    textAlign: 'center',
    marginBottom: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.sm,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  formLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formInput: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: fontSize.md,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  formInputLarge: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.lg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'center',
  },
  formDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  formGroupTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
    marginBottom: spacing.sm,
  },
  saveBtn: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },

  // ── Template Wizard ──
  wizardContainer: {
    flex: 1,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  wizardStepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    gap: 0,
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceLight,
    borderWidth: 2,
    borderColor: colors.border,
  },
  stepDotActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  stepDotDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: colors.border,
  },
  stepLineDone: {
    backgroundColor: colors.success,
  },
  wizardTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  wizardSubtitle: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  wizardButtonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  wizardBackBtn: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wizardBackBtnText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },

  // ── Template Item Card ──
  templateItemCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  templateItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  templateItemNumber: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.accent,
  },
  formRowCompact: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  formFieldHalf: {
    flex: 1,
  },
  formFieldThird: {
    flex: 1,
  },
  formLabelSmall: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  formInputSmall: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  addItemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  addItemText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
  },

  // ── Review ──
  reviewCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  reviewTemplateName: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  reviewItemCount: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  reviewDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  reviewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
  },
  reviewItemName: {
    fontSize: fontSize.md,
    color: colors.text,
    flex: 1,
    marginRight: spacing.sm,
  },
  reviewItemDetail: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  reviewTotalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewTotalLabel: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  reviewTotalValue: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.accent,
  },
  reviewMacroRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  reviewMacro: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
