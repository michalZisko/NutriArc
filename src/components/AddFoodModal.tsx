import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FoodEntry, MealType, AIAnalysisResult, CustomFood, FoodSearchResult } from '../types';
import { detectMealType, mealLabels } from '../constants/meals';
import { addCustomFood } from '../database/database';
import {
  analyzeTextInput,
  analyzeImage,
  isAIConfigured,
  identifyFoodFromPhoto,
  estimateFoodItemsMacros,
  IdentifiedFoodItem,
} from '../services/ai';
import {
  lookupBarcodePer100g,
  scaleNutritionToWeight,
  NutritionPer100g,
} from '../services/openfoodfacts';
import { searchFood } from '../services/foodSearch';
import { useNetwork } from '../hooks/useNetwork';

type Step = 'method' | 'search' | 'barcode' | 'photo' | 'text' | 'manual' | 'result' | 'foodphoto' | 'foodreview';

interface AddFoodModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (entry: FoodEntry | FoodEntry[]) => void;
  onOpenLibrary?: () => void;
}

interface FormData {
  name: string;
  weight_g: string;
  calories: string;
  protein_g: string;
  carbs_total_g: string;
  carbs_fiber_g: string;
  carbs_sugar_added_g: string;
  fat_total_g: string;
  fat_saturated_g: string;
  fat_monounsaturated_g: string;
}

const emptyFormData: FormData = {
  name: '',
  weight_g: '',
  calories: '',
  protein_g: '',
  carbs_total_g: '',
  carbs_fiber_g: '',
  carbs_sugar_added_g: '',
  fat_total_g: '',
  fat_saturated_g: '',
  fat_monounsaturated_g: '',
};

function resultToFormData(result: AIAnalysisResult): FormData {
  return {
    name: result.name,
    weight_g: String(result.weight_g),
    calories: String(result.calories),
    protein_g: String(result.protein_g),
    carbs_total_g: String(result.carbs_total_g),
    carbs_fiber_g: String(result.carbs_fiber_g),
    carbs_sugar_added_g: String(result.carbs_sugar_added_g),
    fat_total_g: String(result.fat_total_g),
    fat_saturated_g: String(result.fat_saturated_g),
    fat_monounsaturated_g: String(result.fat_monounsaturated_g),
  };
}

function parseNum(value: string): number {
  const n = parseFloat(value);
  return isNaN(n) ? 0 : n;
}

function calculateCalories(form: FormData): number {
  const protein = parseNum(form.protein_g);
  const carbs = parseNum(form.carbs_total_g);
  const fat = parseNum(form.fat_total_g);
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const SCAN_AREA_SIZE = 260;
const CORNER_SIZE = 24;
const CORNER_THICKNESS = 3;

const AddFoodModal: React.FC<AddFoodModalProps> = ({ visible, onClose, onSave, onOpenLibrary }) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { isConnected } = useNetwork();

  const OfflineBanner = () => (
    <View style={styles.offlineBanner}>
      <Ionicons name="wifi-outline" size={18} color={colors.warning} />
      <Text style={styles.offlineBannerText}>
        This feature requires an internet connection
      </Text>
    </View>
  );
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [step, setStep] = useState<Step>('method');
  const [formData, setFormData] = useState<FormData>(emptyFormData);
  const [mealType, setMealType] = useState<MealType>(detectMealType());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textDescription, setTextDescription] = useState('');
  const [barcodeScanned, setBarcodeScanned] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);

  // Photo Food state
  const [foodItems, setFoodItems] = useState<IdentifiedFoodItem[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemWeight, setNewItemWeight] = useState('');

  // Food search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FoodSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchPer100gRef = useRef<FoodSearchResult | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Barcode: per-100g data for weight-based recalculation
  const barcodePer100gRef = useRef<NutritionPer100g | null>(null);

  // Barcode accumulation for reliable scanning
  const barcodeAccumulator = useRef<Map<string, number>>(new Map());
  const barcodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animated scan line
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (step === 'barcode' && !loading) {
      scanLineAnim.setValue(0);
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanLineAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
      return () => animation.stop();
    }
  }, [step, loading, scanLineAnim]);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setStep('method');
      setFormData(emptyFormData);
      setMealType(detectMealType());
      setLoading(false);
      setError(null);
      setTextDescription('');
      setBarcodeScanned(false);
      setFoodItems([]);
      setEditingIndex(null);
      setAddingItem(false);
      setSearchQuery('');
      setSearchResults([]);
      setSearchLoading(false);
      searchPer100gRef.current = null;
      barcodePer100gRef.current = null;
      barcodeAccumulator.current.clear();
      if (barcodeTimerRef.current) {
        clearTimeout(barcodeTimerRef.current);
        barcodeTimerRef.current = null;
      }

      isAIConfigured().then(setAiEnabled).catch(() => setAiEnabled(false));
    }
  }, [visible]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const goBack = useCallback(() => {
    setError(null);
    setStep('method');
  }, []);

  const updateFormField = useCallback(
    (field: keyof FormData, value: string) => {
      // When weight changes and we have per-100g data, recalculate all macros
      if (field === 'weight_g' && barcodePer100gRef.current) {
        const newWeight = parseFloat(value);
        if (!isNaN(newWeight) && newWeight > 0) {
          const scaled = scaleNutritionToWeight(barcodePer100gRef.current, newWeight);
          setFormData(resultToFormData(scaled));
          return;
        }
      }

      // Search result per-100g recalculation
      if (field === 'weight_g' && searchPer100gRef.current) {
        const newWeight = parseFloat(value);
        if (!isNaN(newWeight) && newWeight > 0) {
          const s = searchPer100gRef.current;
          const factor = newWeight / 100;
          setFormData(prev => ({
            ...prev,
            weight_g: value,
            calories: String(Math.round(s.calories_per100g * factor)),
            protein_g: String(Math.round(s.protein_per100g * factor * 10) / 10),
            carbs_total_g: String(Math.round(s.carbs_per100g * factor * 10) / 10),
            carbs_fiber_g: String(Math.round((s.fiber_per100g || 0) * factor * 10) / 10),
            fat_total_g: String(Math.round(s.fat_per100g * factor * 10) / 10),
          }));
          return;
        }
      }

      setFormData((prev) => {
        const updated = { ...prev, [field]: value };
        if (field === 'protein_g' || field === 'carbs_total_g' || field === 'fat_total_g') {
          updated.calories = String(calculateCalories(updated));
        }
        return updated;
      });
    },
    [],
  );

  // --- Barcode ---
  const handleBarcodeScan = useCallback(
    ({ data }: { data: string }) => {
      if (barcodeScanned || loading) return;

      // Accumulate scans
      const acc = barcodeAccumulator.current;
      acc.set(data, (acc.get(data) || 0) + 1);

      // Clear existing timer
      if (barcodeTimerRef.current) {
        clearTimeout(barcodeTimerRef.current);
      }

      // After 250ms of stable scanning, process the most common barcode
      barcodeTimerRef.current = setTimeout(async () => {
        if (barcodeScanned || loading) return;

        // Find the barcode scanned most frequently
        let bestCode = data;
        let bestCount = 0;
        acc.forEach((count, code) => {
          if (count > bestCount) {
            bestCount = count;
            bestCode = code;
          }
        });

        acc.clear();
        setBarcodeScanned(true);
        setLoading(true);
        setError(null);

        try {
          const per100g = await lookupBarcodePer100g(bestCode);
          if (per100g) {
            // Store per-100g data so weight changes can recalculate
            barcodePer100gRef.current = per100g;
            const scaled = scaleNutritionToWeight(per100g, per100g.defaultServingG);
            setFormData(resultToFormData(scaled));
            setStep('result');
          } else {
            setError('Product not found. Try again or enter manually.');
            setBarcodeScanned(false); // Allow re-scan
          }
        } catch (e) {
          setError('Failed to look up barcode. Please try again.');
          setBarcodeScanned(false); // Allow re-scan
        } finally {
          setLoading(false);
        }
      }, 250);
    },
    [barcodeScanned, loading],
  );

  const startBarcodeScan = useCallback(async () => {
    if (!isConnected) {
      setStep('barcode');
      return;
    }

    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        setError('Camera permission is required to scan barcodes.');
        return;
      }
    }

    setBarcodeScanned(false);
    setError(null);
    setStep('barcode');
  }, [isConnected, cameraPermission, requestCameraPermission]);

  // --- Photo Label ---
  const handlePhotoCapture = useCallback(async () => {
    if (!isConnected) {
      setStep('photo');
      return;
    }

    setStep('photo');
    setLoading(true);
    setError(null);

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]) {
        setLoading(false);
        setStep('method');
        return;
      }

      const uri = result.assets[0].uri;
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: 'base64' as const,
      });

      const analysis = await analyzeImage(base64);
      setFormData(resultToFormData(analysis));
      setStep('result');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to analyze photo.';
      setError(message);
      setStep('method');
    } finally {
      setLoading(false);
    }
  }, [isConnected]);

  // --- Photo Food ---
  const handleFoodPhotoCapture = useCallback(async () => {
    if (!isConnected) {
      setError('This feature requires an internet connection.');
      return;
    }

    setStep('foodphoto');
    setLoading(true);
    setError(null);

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]) {
        setLoading(false);
        setStep('method');
        return;
      }

      const uri = result.assets[0].uri;
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: 'base64' as const,
      });

      const items = await identifyFoodFromPhoto(base64);
      setFoodItems(items);
      setStep('foodreview');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to analyze food photo.';
      setError(message);
      setStep('method');
    } finally {
      setLoading(false);
    }
  }, [isConnected]);

  const handleRemoveFoodItem = useCallback((index: number) => {
    setFoodItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleStartEditWeight = useCallback((index: number) => {
    setEditingIndex(index);
    setEditWeight(String(foodItems[index].weight_g));
  }, [foodItems]);

  const handleConfirmEditWeight = useCallback(() => {
    if (editingIndex === null) return;
    const newWeight = parseFloat(editWeight);
    if (isNaN(newWeight) || newWeight <= 0) return;

    setFoodItems((prev) =>
      prev.map((item, i) =>
        i === editingIndex ? { ...item, weight_g: Math.round(newWeight) } : item
      )
    );
    setEditingIndex(null);
    setEditWeight('');
  }, [editingIndex, editWeight]);

  const handleAddItem = useCallback(() => {
    if (!newItemName.trim()) return;
    const weight = parseFloat(newItemWeight) || 100;
    setFoodItems((prev) => [
      ...prev,
      { name: newItemName.trim(), weight_g: Math.round(weight) },
    ]);
    setNewItemName('');
    setNewItemWeight('');
    setAddingItem(false);
  }, [newItemName, newItemWeight]);

  const handleConfirmFoodItems = useCallback(async () => {
    if (foodItems.length === 0) {
      Alert.alert('No items', 'Add at least one food item.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const macroResults = await estimateFoodItemsMacros(foodItems);
      const entries: FoodEntry[] = macroResults.map((result, idx) => ({
        timestamp: Date.now() + idx, // unique timestamps
        meal_type: mealType,
        name: result.name,
        weight_g: result.weight_g,
        calories: result.calories,
        protein_g: result.protein_g,
        carbs_total_g: result.carbs_total_g,
        carbs_fiber_g: result.carbs_fiber_g,
        carbs_sugar_added_g: result.carbs_sugar_added_g,
        fat_total_g: result.fat_total_g,
        fat_saturated_g: result.fat_saturated_g,
        fat_monounsaturated_g: result.fat_monounsaturated_g,
      }));

      onSave(entries);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to estimate macros.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [foodItems, mealType, onSave]);

  // --- Text ---
  const handleTextAnalyze = useCallback(async () => {
    if (!textDescription.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const result = await analyzeTextInput(textDescription.trim());
      setFormData(resultToFormData(result));
      setStep('result');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to analyze text.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [textDescription]);

  // --- Save (single item) ---
  const handleSave = useCallback(() => {
    const entry: FoodEntry = {
      timestamp: Date.now(),
      meal_type: mealType,
      name: formData.name || 'Unknown food',
      weight_g: parseNum(formData.weight_g),
      calories: parseNum(formData.calories),
      protein_g: parseNum(formData.protein_g),
      carbs_total_g: parseNum(formData.carbs_total_g),
      carbs_fiber_g: parseNum(formData.carbs_fiber_g),
      carbs_sugar_added_g: parseNum(formData.carbs_sugar_added_g),
      fat_total_g: parseNum(formData.fat_total_g),
      fat_saturated_g: parseNum(formData.fat_saturated_g),
      fat_monounsaturated_g: parseNum(formData.fat_monounsaturated_g),
    };
    onSave(entry);
  }, [formData, mealType, onSave]);

  const handleSaveToLibrary = useCallback(async () => {
    const name = formData.name?.trim();
    if (!name) {
      Alert.alert('Name required', 'Please enter a food name before saving to library.');
      return;
    }
    try {
      await addCustomFood({
        name,
        weight_g: parseNum(formData.weight_g),
        calories: parseNum(formData.calories),
        protein_g: parseNum(formData.protein_g),
        carbs_total_g: parseNum(formData.carbs_total_g),
        carbs_fiber_g: parseNum(formData.carbs_fiber_g),
        carbs_sugar_added_g: parseNum(formData.carbs_sugar_added_g),
        fat_total_g: parseNum(formData.fat_total_g),
        fat_saturated_g: parseNum(formData.fat_saturated_g),
        fat_monounsaturated_g: parseNum(formData.fat_monounsaturated_g),
        created_at: Date.now(),
      });
      Alert.alert('Saved!', `"${name}" has been added to your Food Library.`);
    } catch (e) {
      Alert.alert('Error', 'Failed to save to library.');
    }
  }, [formData]);

  // --- Render Helpers ---

  const renderMethodRow = (
    icon: keyof typeof Ionicons.glyphMap,
    title: string,
    subtitle: string,
    onPress: (() => void) | undefined,
    disabled?: boolean,
    isLast?: boolean,
  ) => (
    <TouchableOpacity
      style={[styles.methodRow, !isLast && styles.methodRowBorder, disabled && styles.methodRowDisabled]}
      onPress={disabled ? undefined : onPress}
      activeOpacity={disabled ? 1 : 0.6}
    >
      <View style={styles.methodRowIcon}>
        <Ionicons name={icon} size={22} color={disabled ? colors.textMuted : colors.accent} />
      </View>
      <View style={styles.methodRowContent}>
        <Text style={[styles.methodRowTitle, disabled && { color: colors.textMuted }]}>{title}</Text>
        <Text style={[styles.methodRowSubtitle, disabled && { color: colors.textMuted }]}>
          {disabled ? 'Requires API key — set up in Settings' : subtitle}
        </Text>
      </View>
      {disabled ? (
        <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </TouchableOpacity>
  );

  const renderMethodSelection = () => (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.methodContainer}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Add Food</Text>

      {/* Quick Add */}
      <Text style={styles.methodSectionLabel}>Quick Add</Text>
      <View style={styles.methodSection}>
        {renderMethodRow('search-outline', 'Food Search', 'Search by name', () => {
          setSearchQuery('');
          setSearchResults([]);
          setError(null);
          setStep('search');
        })}
        {renderMethodRow('barcode-outline', 'Barcode Scan', 'Scan a product', startBarcodeScan)}
        {renderMethodRow('library-outline', 'Food Library', 'Saved foods', () => {
          if (onOpenLibrary) {
            onClose();
            setTimeout(() => onOpenLibrary(), 150);
          }
        }, false, true)}
      </View>

      {/* AI Features */}
      <Text style={styles.methodSectionLabel}>AI Features</Text>
      <View style={styles.methodSection}>
        {renderMethodRow('camera-outline', 'Photo Label', 'Nutrition label', aiEnabled ? handlePhotoCapture : undefined, !aiEnabled)}
        {renderMethodRow('fast-food-outline', 'Photo Food', 'Identify from photo', aiEnabled ? handleFoodPhotoCapture : undefined, !aiEnabled)}
        {renderMethodRow('chatbubble-outline', 'Text Description', 'Describe in text', aiEnabled ? () => {
          setError(null);
          setTextDescription('');
          setStep('text');
        } : undefined, !aiEnabled, true)}
      </View>

      {/* Other */}
      <Text style={styles.methodSectionLabel}>Other</Text>
      <View style={styles.methodSection}>
        {renderMethodRow('create-outline', 'Manual Entry', 'Enter manually', () => {
          setFormData(emptyFormData);
          setError(null);
          setStep('result');
        }, false, true)}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}
    </ScrollView>
  );

  // --- Food Search ---
  const handleSearchQueryChange = useCallback((text: string) => {
    setSearchQuery(text);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    const trimmed = text.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    searchDebounceRef.current = setTimeout(async () => {
      try {
        const results = await searchFood(trimmed);
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  }, []);

  const handleSelectSearchResult = useCallback((item: FoodSearchResult) => {
    searchPer100gRef.current = item;
    barcodePer100gRef.current = null;
    const weight = item.defaultServingG;
    const factor = weight / 100;
    setFormData({
      name: item.brand ? `${item.name} (${item.brand})` : item.name,
      weight_g: String(weight),
      calories: String(Math.round(item.calories_per100g * factor)),
      protein_g: String(Math.round(item.protein_per100g * factor * 10) / 10),
      carbs_total_g: String(Math.round(item.carbs_per100g * factor * 10) / 10),
      carbs_fiber_g: String(Math.round((item.fiber_per100g || 0) * factor * 10) / 10),
      carbs_sugar_added_g: '0',
      fat_total_g: String(Math.round(item.fat_per100g * factor * 10) / 10),
      fat_saturated_g: '0',
      fat_monounsaturated_g: '0',
    });
    setError(null);
    setStep('result');
  }, []);

  const renderSearchResultItem = useCallback(({ item }: { item: FoodSearchResult }) => (
    <TouchableOpacity style={styles.searchResultRow} onPress={() => handleSelectSearchResult(item)}>
      <View style={styles.searchResultInfo}>
        <Text style={styles.searchResultName} numberOfLines={1}>{item.name}</Text>
        {item.brand && <Text style={styles.searchResultBrand} numberOfLines={1}>{item.brand}</Text>}
        <View style={styles.searchResultMacros}>
          <Text style={styles.searchResultCalories}>{Math.round(item.calories_per100g)} kcal</Text>
          <Text style={styles.searchResultMacroText}>
            P {item.protein_per100g}g · C {item.carbs_per100g}g · F {item.fat_per100g}g
          </Text>
        </View>
      </View>
      <View style={styles.searchResultBadge}>
        <Text style={styles.searchResultBadgeText}>{item.source === 'usda' ? 'USDA' : 'OFF'}</Text>
      </View>
    </TouchableOpacity>
  ), [handleSelectSearchResult, styles]);

  const renderSearchStep = () => (
    <View style={{ flex: 1 }}>
      <Text style={styles.stepTitle}>Food Search</Text>
      <View style={styles.searchInputContainer}>
        <Ionicons name="search-outline" size={20} color={colors.textMuted} style={{ marginLeft: spacing.md }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search foods (e.g. chicken breast)"
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={handleSearchQueryChange}
          autoFocus
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => handleSearchQueryChange('')} style={{ paddingRight: spacing.md }}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {!isConnected ? (
        <OfflineBanner />
      ) : searchLoading ? (
        <View style={styles.searchLoadingContainer}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.searchLoadingText}>Searching...</Text>
        </View>
      ) : searchResults.length === 0 && searchQuery.trim().length > 0 ? (
        <View style={styles.searchEmptyContainer}>
          <Ionicons name="nutrition-outline" size={48} color={colors.textMuted} />
          <Text style={styles.searchEmptyText}>No results found</Text>
        </View>
      ) : searchQuery.trim().length === 0 ? (
        <View style={styles.searchEmptyContainer}>
          <Ionicons name="search-outline" size={48} color={colors.textMuted} />
          <Text style={styles.searchEmptyText}>Type to search foods</Text>
          <Text style={styles.searchEmptyHint}>Data from USDA & Open Food Facts</Text>
        </View>
      ) : (
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item.id}
          renderItem={renderSearchResultItem}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          keyboardShouldPersistTaps="handled"
        />
      )}
      <TouchableOpacity style={styles.backButton} onPress={goBack}>
        <Ionicons name="arrow-back" size={20} color={colors.text} />
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </View>
  );

  const renderScannerOverlay = () => {
    const scanLineTranslateY = scanLineAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, SCAN_AREA_SIZE - 4],
    });

    return (
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.overlayTop} />
        <View style={styles.overlayMiddleRow}>
          <View style={styles.overlaySide} />
          <View style={styles.scanArea}>
            <View style={[styles.corner, styles.cornerTopLeft]} />
            <View style={[styles.corner, styles.cornerTopRight]} />
            <View style={[styles.corner, styles.cornerBottomLeft]} />
            <View style={[styles.corner, styles.cornerBottomRight]} />
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: scanLineTranslateY }] },
              ]}
            />
          </View>
          <View style={styles.overlaySide} />
        </View>
        <View style={styles.overlayBottom}>
          <Text style={styles.scanHintText}>Point camera at barcode</Text>
        </View>
      </View>
    );
  };

  const renderBarcodeScanner = () => (
    <View style={styles.scannerContainer}>
      <Text style={styles.stepTitle}>Scan Barcode</Text>
      {!isConnected ? (
        <OfflineBanner />
      ) : loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Looking up product...</Text>
        </View>
      ) : (
        <View style={styles.cameraWrapper}>
          <CameraView
            style={styles.camera}
            onBarcodeScanned={barcodeScanned ? undefined : handleBarcodeScan}
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
            }}
          />
          {renderScannerOverlay()}
        </View>
      )}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorActions}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setError(null);
                setBarcodeScanned(false);
                barcodeAccumulator.current.clear();
              }}
            >
              <Text style={styles.secondaryButtonText}>Scan Again</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setFormData(emptyFormData);
                setError(null);
                setStep('result');
              }}
            >
              <Text style={styles.secondaryButtonText}>Enter Manually</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      <TouchableOpacity style={styles.backButton} onPress={goBack}>
        <Ionicons name="arrow-back" size={20} color={colors.text} />
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </View>
  );

  const renderTextInput = () => (
    <View style={styles.textInputContainer}>
      <Text style={styles.stepTitle}>Describe Your Food</Text>
      {!isConnected ? (
        <OfflineBanner />
      ) : (
        <>
          <TextInput
            style={styles.descriptionInput}
            placeholder='e.g. "200g chicken breast with rice"'
            placeholderTextColor={colors.textMuted}
            value={textDescription}
            onChangeText={setTextDescription}
            multiline
            autoFocus
          />
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={styles.loadingText}>Analyzing...</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.analyzeButton,
                !textDescription.trim() && styles.buttonDisabled,
              ]}
              onPress={handleTextAnalyze}
              disabled={!textDescription.trim()}
            >
              <Text style={styles.analyzeButtonText}>Analyze</Text>
            </TouchableOpacity>
          )}
        </>
      )}
      {error && <Text style={styles.errorText}>{error}</Text>}
      <TouchableOpacity style={styles.backButton} onPress={goBack}>
        <Ionicons name="arrow-back" size={20} color={colors.text} />
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </View>
  );

  const renderFormField = (
    label: string,
    field: keyof FormData,
    isText?: boolean,
  ) => (
    <View style={styles.formField} key={field}>
      <Text style={styles.formLabel}>{label}</Text>
      <TextInput
        style={styles.formInput}
        value={formData[field]}
        onChangeText={(value) => updateFormField(field, value)}
        keyboardType={isText ? 'default' : 'decimal-pad'}
        placeholderTextColor={colors.textMuted}
        placeholder="0"
      />
    </View>
  );

  const renderResultForm = () => (
    <ScrollView
      style={styles.formScrollView}
      contentContainerStyle={styles.formContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.stepTitle}>Food Details</Text>

      {renderFormField('Name', 'name', true)}

      <View style={styles.formSectionHeader}>
        <Text style={styles.formSectionTitle}>General</Text>
      </View>
      <View style={styles.formRow}>
        {renderFormField('Weight (g)', 'weight_g')}
        {renderFormField('Calories', 'calories')}
      </View>

      <View style={styles.formSectionHeader}>
        <Text style={[styles.formSectionTitle, { color: colors.protein }]}>Protein</Text>
      </View>
      {renderFormField('Protein (g)', 'protein_g')}

      <View style={styles.formSectionHeader}>
        <Text style={[styles.formSectionTitle, { color: colors.carbs }]}>Carbohydrates</Text>
      </View>
      {renderFormField('Total Carbs (g)', 'carbs_total_g')}
      <View style={styles.formRow}>
        {renderFormField('Fiber (g)', 'carbs_fiber_g')}
        {renderFormField('Added Sugar (g)', 'carbs_sugar_added_g')}
      </View>

      <View style={styles.formSectionHeader}>
        <Text style={[styles.formSectionTitle, { color: colors.fat }]}>Fat</Text>
      </View>
      {renderFormField('Total Fat (g)', 'fat_total_g')}
      <View style={styles.formRow}>
        {renderFormField('Saturated (g)', 'fat_saturated_g')}
        {renderFormField('Monounsat. (g)', 'fat_monounsaturated_g')}
      </View>

      <View style={styles.formSectionHeader}>
        <Text style={styles.formSectionTitle}>Meal</Text>
      </View>
      <View style={styles.mealSelector}>
        {MEAL_TYPES.map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.mealPill,
              mealType === type && styles.mealPillActive,
            ]}
            onPress={() => setMealType(type)}
          >
            <Text
              style={[
                styles.mealPillText,
                mealType === type && styles.mealPillTextActive,
              ]}
            >
              {mealLabels[type]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
        <Text style={styles.saveButtonText}>Save</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.saveToLibraryButton} onPress={handleSaveToLibrary}>
        <Ionicons name="bookmark-outline" size={18} color={colors.accent} />
        <Text style={styles.saveToLibraryText}>Save to Library</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.backButton} onPress={goBack}>
        <Ionicons name="arrow-back" size={20} color={colors.text} />
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderPhotoLoading = () => (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.loadingText}>Analyzing photo...</Text>
      {!isConnected && <OfflineBanner />}
    </View>
  );

  const renderFoodPhotoLoading = () => (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.loadingText}>Identifying food items...</Text>
    </View>
  );

  // --- Food Photo Review ---
  const renderFoodReview = () => (
    <ScrollView
      style={styles.formScrollView}
      contentContainerStyle={styles.formContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.stepTitle}>Review Items</Text>
      <Text style={styles.foodReviewSubtitle}>
        AI identified these food items. Edit weights, remove incorrect items, or add missing ones.
      </Text>

      {/* Meal selector */}
      <View style={styles.mealSelector}>
        {MEAL_TYPES.map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.mealPill,
              mealType === type && styles.mealPillActive,
            ]}
            onPress={() => setMealType(type)}
          >
            <Text
              style={[
                styles.mealPillText,
                mealType === type && styles.mealPillTextActive,
              ]}
            >
              {mealLabels[type]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Food items list */}
      {foodItems.map((item, index) => (
        <View key={index} style={styles.foodItemRow}>
          <View style={styles.foodItemInfo}>
            <Text style={styles.foodItemName}>{item.name}</Text>
            {editingIndex === index ? (
              <View style={styles.editWeightRow}>
                <TextInput
                  style={styles.editWeightInput}
                  value={editWeight}
                  onChangeText={setEditWeight}
                  keyboardType="decimal-pad"
                  autoFocus
                  selectTextOnFocus
                />
                <Text style={styles.editWeightUnit}>g</Text>
                <TouchableOpacity
                  style={styles.editWeightConfirm}
                  onPress={handleConfirmEditWeight}
                >
                  <Ionicons name="checkmark" size={18} color={colors.success} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.editWeightCancel}
                  onPress={() => setEditingIndex(null)}
                >
                  <Ionicons name="close" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.foodItemWeight}>{item.weight_g}g</Text>
            )}
          </View>
          <View style={styles.foodItemActions}>
            {editingIndex !== index && (
              <TouchableOpacity
                style={styles.foodItemAction}
                onPress={() => handleStartEditWeight(index)}
              >
                <Ionicons name="pencil-outline" size={18} color={colors.accent} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.foodItemAction}
              onPress={() => handleRemoveFoodItem(index)}
            >
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {foodItems.length === 0 && (
        <View style={styles.emptyFoodItems}>
          <Text style={styles.emptyFoodItemsText}>No items. Add food items manually.</Text>
        </View>
      )}

      {/* Add item */}
      {addingItem ? (
        <View style={styles.addItemForm}>
          <TextInput
            style={styles.addItemInput}
            placeholder="Food name"
            placeholderTextColor={colors.textMuted}
            value={newItemName}
            onChangeText={setNewItemName}
            autoFocus
          />
          <View style={styles.addItemWeightRow}>
            <TextInput
              style={styles.addItemWeightInput}
              placeholder="100"
              placeholderTextColor={colors.textMuted}
              value={newItemWeight}
              onChangeText={setNewItemWeight}
              keyboardType="decimal-pad"
            />
            <Text style={styles.addItemWeightUnit}>g</Text>
          </View>
          <View style={styles.addItemButtons}>
            <TouchableOpacity
              style={[styles.addItemConfirm, !newItemName.trim() && styles.buttonDisabled]}
              onPress={handleAddItem}
              disabled={!newItemName.trim()}
            >
              <Text style={styles.addItemConfirmText}>Add</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addItemCancelBtn}
              onPress={() => {
                setAddingItem(false);
                setNewItemName('');
                setNewItemWeight('');
              }}
            >
              <Text style={styles.addItemCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.addItemButton}
          onPress={() => setAddingItem(true)}
        >
          <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
          <Text style={styles.addItemButtonText}>Add item</Text>
        </TouchableOpacity>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Confirm button */}
      <TouchableOpacity
        style={[styles.saveButton, (loading || foodItems.length === 0) && styles.buttonDisabled]}
        onPress={handleConfirmFoodItems}
        disabled={loading || foodItems.length === 0}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <Text style={styles.saveButtonText}>
            Estimate & Save ({foodItems.length} item{foodItems.length !== 1 ? 's' : ''})
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.backButton} onPress={goBack}>
        <Ionicons name="arrow-back" size={20} color={colors.text} />
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderStep = () => {
    switch (step) {
      case 'method':
        return renderMethodSelection();
      case 'search':
        return renderSearchStep();
      case 'barcode':
        return renderBarcodeScanner();
      case 'photo':
        return renderPhotoLoading();
      case 'text':
        return renderTextInput();
      case 'result':
        return renderResultForm();
      case 'foodphoto':
        return renderFoodPhotoLoading();
      case 'foodreview':
        return renderFoodReview();
      default:
        return renderMethodSelection();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        {loading && step === 'method' ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.loadingText}>Processing...</Text>
          </View>
        ) : (
          renderStep()
        )}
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
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  closeButton: {
    padding: spacing.sm,
  },

  // Method Selection
  methodContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  // Categorized method list
  methodSectionLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  methodSection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  methodRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  methodRowDisabled: {
    opacity: 0.4,
  },
  methodRowIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  methodRowContent: {
    flex: 1,
  },
  methodRowTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  methodRowSubtitle: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Search step
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  searchLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  searchLoadingText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  searchEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  searchEmptyText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  searchEmptyHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  searchResultInfo: {
    flex: 1,
  },
  searchResultName: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  searchResultBrand: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  searchResultMacros: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  searchResultCalories: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
  },
  searchResultMacroText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  searchResultBadge: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: spacing.sm,
  },
  searchResultBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
  },

  // Step Title
  stepTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },

  // Barcode Scanner
  scannerContainer: { flex: 1, paddingTop: spacing.md },
  cameraWrapper: {
    flex: 1,
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  camera: { flex: 1 },

  // Scanner Overlay
  overlayTop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  overlayMiddleRow: { flexDirection: 'row', height: SCAN_AREA_SIZE },
  overlaySide: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  scanArea: { width: SCAN_AREA_SIZE, height: SCAN_AREA_SIZE },
  overlayBottom: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', alignItems: 'center', paddingTop: spacing.lg },
  scanHintText: { fontSize: fontSize.md, color: colors.text, fontWeight: fontWeight.medium },
  corner: { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE },
  cornerTopLeft: { top: 0, left: 0, borderTopWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS, borderColor: colors.accent },
  cornerTopRight: { top: 0, right: 0, borderTopWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS, borderColor: colors.accent },
  cornerBottomLeft: { bottom: 0, left: 0, borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS, borderColor: colors.accent },
  cornerBottomRight: { bottom: 0, right: 0, borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS, borderColor: colors.accent },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.error },

  // Text Input
  textInputContainer: { flex: 1, paddingTop: spacing.md },
  descriptionInput: {
    backgroundColor: colors.surface, borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    fontSize: fontSize.md, color: colors.text,
    marginHorizontal: spacing.lg, marginBottom: spacing.md,
    minHeight: 80, textAlignVertical: 'top',
    borderWidth: 1, borderColor: colors.border,
  },
  analyzeButton: {
    backgroundColor: colors.accent, borderRadius: borderRadius.md,
    paddingVertical: spacing.md, marginHorizontal: spacing.lg, alignItems: 'center',
  },
  analyzeButtonText: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.white },
  buttonDisabled: { opacity: 0.5 },

  // Loading
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  loadingText: { fontSize: fontSize.md, color: colors.textSecondary },

  // Offline Banner
  offlineBanner: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    borderRadius: borderRadius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    marginHorizontal: spacing.lg, marginBottom: spacing.md, gap: spacing.sm,
    borderWidth: 1, borderColor: colors.warning,
  },
  offlineBannerText: { fontSize: fontSize.sm, color: colors.warning, flex: 1 },

  // Error
  errorContainer: { paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  errorText: { fontSize: fontSize.sm, color: colors.error, textAlign: 'center', marginTop: spacing.sm, marginHorizontal: spacing.lg },
  errorActions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginTop: spacing.md },
  secondaryButton: { backgroundColor: colors.surfaceLight, borderRadius: borderRadius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  secondaryButtonText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.text },

  // Back Button
  backButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.sm, marginBottom: spacing.xl, gap: spacing.xs },
  backButtonText: { fontSize: fontSize.md, color: colors.text, fontWeight: fontWeight.medium },

  // Result Form
  formScrollView: { flex: 1 },
  formContent: { paddingTop: spacing.md, paddingBottom: spacing.xxl },
  formSectionHeader: { marginTop: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: spacing.lg },
  formSectionTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  formField: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm, flex: 1 },
  formLabel: { fontSize: fontSize.xs, fontWeight: fontWeight.medium, color: colors.textSecondary, marginBottom: spacing.xs },
  formInput: { backgroundColor: colors.surface, borderRadius: borderRadius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: fontSize.md, color: colors.text, borderWidth: 1, borderColor: colors.border },
  formRow: { flexDirection: 'row', gap: spacing.sm },

  // Meal Selector
  mealSelector: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.sm, marginBottom: spacing.lg },
  mealPill: { flex: 1, paddingVertical: spacing.sm, borderRadius: borderRadius.full, backgroundColor: colors.surface, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  mealPillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  mealPillText: { fontSize: fontSize.xs, fontWeight: fontWeight.medium, color: colors.textSecondary },
  mealPillTextActive: { color: colors.white, fontWeight: fontWeight.semibold },

  // Save Button
  saveButton: { backgroundColor: colors.accent, borderRadius: borderRadius.md, paddingVertical: spacing.md, marginHorizontal: spacing.lg, alignItems: 'center', marginTop: spacing.md },
  saveButtonText: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold, color: colors.white },
  saveToLibraryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: spacing.lg, marginTop: spacing.sm, paddingVertical: 10, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.border },
  saveToLibraryText: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.accent },

  // Food Review
  foodReviewSubtitle: { fontSize: fontSize.sm, color: colors.textSecondary, paddingHorizontal: spacing.lg, marginBottom: spacing.lg, lineHeight: 20 },
  foodItemRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    marginHorizontal: spacing.lg, marginBottom: spacing.sm, borderRadius: borderRadius.md,
    paddingVertical: 12, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border,
  },
  foodItemInfo: { flex: 1 },
  foodItemName: { fontSize: fontSize.md, fontWeight: fontWeight.medium, color: colors.text, marginBottom: 4 },
  foodItemWeight: { fontSize: fontSize.sm, color: colors.textSecondary },
  foodItemActions: { flexDirection: 'row', gap: 12 },
  foodItemAction: { padding: 6 },
  editWeightRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  editWeightInput: {
    backgroundColor: colors.surfaceLight, borderRadius: borderRadius.sm,
    paddingHorizontal: 10, paddingVertical: 4, fontSize: fontSize.sm,
    color: colors.text, width: 70, borderWidth: 1, borderColor: colors.accent, textAlign: 'center',
  },
  editWeightUnit: { fontSize: fontSize.sm, color: colors.textSecondary },
  editWeightConfirm: { padding: 4 },
  editWeightCancel: { padding: 4 },
  emptyFoodItems: { alignItems: 'center', paddingVertical: spacing.xl, marginHorizontal: spacing.lg },
  emptyFoodItemsText: { fontSize: fontSize.md, color: colors.textMuted },
  addItemButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: spacing.md, marginHorizontal: spacing.lg, marginBottom: spacing.md,
    borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', borderRadius: borderRadius.md,
  },
  addItemButtonText: { fontSize: fontSize.md, fontWeight: fontWeight.medium, color: colors.accent },
  addItemForm: {
    marginHorizontal: spacing.lg, marginBottom: spacing.md, backgroundColor: colors.surface,
    borderRadius: borderRadius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.accent,
  },
  addItemInput: {
    backgroundColor: colors.surfaceLight, borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: fontSize.md,
    color: colors.text, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  addItemWeightRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
  addItemWeightInput: {
    flex: 1, backgroundColor: colors.surfaceLight, borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: fontSize.md,
    color: colors.text, borderWidth: 1, borderColor: colors.border,
  },
  addItemWeightUnit: { fontSize: fontSize.md, color: colors.textSecondary, fontWeight: fontWeight.medium },
  addItemButtons: { flexDirection: 'row', gap: spacing.sm },
  addItemConfirm: { flex: 1, backgroundColor: colors.accent, borderRadius: borderRadius.sm, paddingVertical: spacing.sm, alignItems: 'center' },
  addItemConfirmText: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.white },
  addItemCancelBtn: { flex: 1, backgroundColor: colors.surfaceLight, borderRadius: borderRadius.sm, paddingVertical: spacing.sm, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  addItemCancelText: { fontSize: fontSize.md, fontWeight: fontWeight.medium, color: colors.textSecondary },
});

export default AddFoodModal;
