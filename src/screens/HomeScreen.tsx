import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Modal,
  Alert,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Circle } from 'react-native-svg';

import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { FoodEntry, MacroGoals, CustomFood, MealTemplate, MealType, FastingState } from '../types';
import {
  getGoals,
  getFoodEntriesForDate,
  addFoodEntry,
  addFoodEntries,
  deleteFoodEntry,
  updateFoodEntry,
  getUserProfile,
  getLastCheckInDate,
  setLastCheckInDate,
  getCurrentStreak,
  getLongestStreak,
} from '../database/database';
import { mealOrder, detectMealType } from '../constants/meals';
import { isAIConfigured, checkJunkFood } from '../services/ai';
import {
  getFastingState,
  cancelFast,
  formatDuration,
  getElapsedMs,
  getRemainingMs,
  isFastComplete,
} from '../services/fasting';
import ThemedMacroBar from '../components/ThemedMacroBar';
import MealSection from '../components/MealSection';
import AddFoodModal from '../components/AddFoodModal';
import EditFoodModal from '../components/EditFoodModal';
import NutriSupportModal from '../components/NutriSupportModal';
import InsightsModal from '../components/InsightsModal';
import InfoModal from '../components/InfoModal';
import Logo from '../components/Logo';
import FoodLibraryModal from '../components/FoodLibraryModal';
import ProgressPhotoModal from '../components/ProgressPhotoModal';
import FastingTimerModal from '../components/FastingTimerModal';
import WeeklyReportModal from '../components/WeeklyReportModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const formatDateDisplay = (dateStr: string): string => {
  const date = new Date(dateStr + 'T12:00:00');
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' };
  const formatted = date.toLocaleDateString('en-US', options);

  if (dateStr === todayStr) return `Today, ${formatted}`;
  if (dateStr === yesterdayStr) return `Yesterday, ${formatted}`;
  return formatted;
};

const getTodayStr = (): string => {
  return new Date().toISOString().split('T')[0];
};

const shiftDate = (dateStr: string, days: number): string => {
  const date = new Date(dateStr + 'T12:00:00');
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
};

const RING_SIZE = 160;
const RING_RADIUS = 66;
const RING_STROKE = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface CalorieRingProps {
  consumed: number;
  goal: number;
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  colors: Colors;
  styles: ReturnType<typeof createStyles>;
}

function CalorieRing({ consumed, goal, proteinKcal, carbsKcal, fatKcal, colors, styles }: CalorieRingProps) {
  const remaining = Math.max(0, goal - consumed);
  const over = consumed > goal ? consumed - goal : 0;

  // Each macro segment as a fraction of the goal (capped at 1.0 total)
  const total = proteinKcal + carbsKcal + fatKcal;
  const scale = goal > 0 && total > 0 ? Math.min(1, total / goal) / total : 0;
  const pFrac = proteinKcal * scale;
  const cFrac = carbsKcal * scale;
  const fFrac = fatKcal * scale;

  // Cumulative rotation offsets (each segment starts where the previous ended)
  const pRotation = -90;
  const cRotation = pRotation + pFrac * 360;
  const fRotation = cRotation + cFrac * 360;

  const cx = RING_SIZE / 2;
  const cy = RING_SIZE / 2;

  return (
    <View style={styles.calorieRingWrapper}>
      <View style={styles.calorieRingContainer}>
        <Svg width={RING_SIZE} height={RING_SIZE}>
          {/* Background track */}
          <Circle
            cx={cx} cy={cy} r={RING_RADIUS}
            stroke={colors.surfaceLight}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          {/* Fat segment (drawn first = bottom layer) */}
          {fFrac > 0 && (
            <Circle
              cx={cx} cy={cy} r={RING_RADIUS}
              stroke={over > 0 ? colors.error : colors.fat}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${fFrac * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeLinecap="round"
              rotation={fRotation}
              origin={`${cx}, ${cy}`}
            />
          )}
          {/* Carbs segment */}
          {cFrac > 0 && (
            <Circle
              cx={cx} cy={cy} r={RING_RADIUS}
              stroke={over > 0 ? colors.error : colors.carbs}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${cFrac * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeLinecap="round"
              rotation={cRotation}
              origin={`${cx}, ${cy}`}
            />
          )}
          {/* Protein segment (drawn last = top layer, starts at 12 o'clock) */}
          {pFrac > 0 && (
            <Circle
              cx={cx} cy={cy} r={RING_RADIUS}
              stroke={over > 0 ? colors.error : colors.protein}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${pFrac * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeLinecap="round"
              rotation={pRotation}
              origin={`${cx}, ${cy}`}
            />
          )}
        </Svg>
        <View style={styles.calorieRingCenter}>
          <Text style={styles.calorieRingConsumed}>{Math.round(consumed).toLocaleString()}</Text>
          <Text style={styles.calorieRingGoalLine}>/ {Math.round(goal).toLocaleString()} kcal</Text>
        </View>
      </View>
      {/* Left / Over chip */}
      {over > 0 ? (
        <View style={[styles.calorieChip, { backgroundColor: colors.error + '20' }]}>
          <Ionicons name="warning" size={14} color={colors.error} />
          <Text style={[styles.calorieChipText, { color: colors.error }]}>
            +{Math.round(over).toLocaleString()} kcal over
          </Text>
        </View>
      ) : (
        <View style={[styles.calorieChip, { backgroundColor: colors.accent + '20' }]}>
          <Ionicons name="flame" size={14} color={colors.accent} />
          <Text style={[styles.calorieChipText, { color: colors.accent }]}>
            {Math.round(remaining).toLocaleString()} kcal left
          </Text>
        </View>
      )}
    </View>
  );
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const navigation = useNavigation<any>();
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [goals, setGoals] = useState<MacroGoals>({ protein_g: 150, carbs_g: 200, fat_g: 70 });
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNutriSupport, setShowNutriSupport] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [junkFoodWarning, setJunkFoodWarning] = useState<string | null>(null);
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [userName, setUserName] = useState('');
  const [showFoodLibrary, setShowFoodLibrary] = useState(false);
  const [showProgressPhotos, setShowProgressPhotos] = useState(false);
  const [editEntry, setEditEntry] = useState<FoodEntry | null>(null);
  const [streak, setStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [fastingState, setFastingState] = useState<FastingState | null>(null);
  const [showFastingModal, setShowFastingModal] = useState(false);
  const [showWeeklyReport, setShowWeeklyReport] = useState(false);
  const [, setNow] = useState(Date.now());

  const checkForJunkFood = async (entries: FoodEntry[]) => {
    try {
      const [aiReady, profile] = await Promise.all([isAIConfigured(), getUserProfile()]);
      if (!aiReady) return;

      for (const entry of entries) {
        const result = await checkJunkFood(entry.name, entry.calories, profile);
        if (result.isJunkFood && result.warning) {
          setJunkFoodWarning(result.warning);
          break; // show one warning at a time
        }
      }
    } catch (e) {
      // silently fail
    }
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedGoals, fetchedEntries, aiReady, currentStreak, longest, fState] = await Promise.all([
        getGoals(),
        getFoodEntriesForDate(selectedDate),
        isAIConfigured(),
        getCurrentStreak(),
        getLongestStreak(),
        getFastingState(),
      ]);
      setGoals(fetchedGoals);
      setEntries(fetchedEntries);
      setAiEnabled(aiReady);
      setStreak(currentStreak);
      setLongestStreak(longest);
      setFastingState(fState);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Fasting timer tick
  useEffect(() => {
    if (!fastingState?.isActive) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [fastingState?.isActive]);

  // Daily check-in
  useEffect(() => {
    const checkDailyCheckIn = async () => {
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const lastCheckIn = await getLastCheckInDate();
        if (lastCheckIn !== todayStr) {
          const profile = await getUserProfile();
          setUserName(profile.name);
          setShowCheckIn(true);
          await setLastCheckInDate(todayStr);
        }
      } catch (e) {
        // silently fail
      }
    };
    checkDailyCheckIn();
  }, []);

  // Weekly report: auto-show Sunday evening (after 8pm) or Monday morning (before noon)
  useEffect(() => {
    const checkWeeklyReport = async () => {
      try {
        const now = new Date();
        const day = now.getDay(); // 0=Sun
        const hour = now.getHours();
        const isSundayEvening = day === 0 && hour >= 20;
        const isMondayMorning = day === 1 && hour < 12;

        if (!isSundayEvening && !isMondayMorning) return;

        const todayStr = now.toISOString().split('T')[0];
        const lastReport = await AsyncStorage.getItem('@nutriarc_last_weekly_report');

        // Check if already shown this week (within last 2 days)
        if (lastReport) {
          const lastDate = new Date(lastReport + 'T00:00:00');
          const diffDays = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays < 2) return;
        }

        setShowWeeklyReport(true);
      } catch {
        // silently fail
      }
    };
    checkWeeklyReport();
  }, []);

  // Schedule weekly report notification (Sunday 8 PM)
  useEffect(() => {
    const scheduleWeeklyNotification = async () => {
      try {
        // Cancel any previous weekly report notification
        const existingId = await AsyncStorage.getItem('@nutriarc_weekly_notif_id');
        if (existingId) {
          await Notifications.cancelScheduledNotificationAsync(existingId);
        }

        const notifId = await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Weekly Report Ready!',
            body: 'Check how your nutrition week went. Tap to see your report.',
            data: { type: 'weekly_report' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
            weekday: 1, // Sunday
            hour: 20,
            minute: 0,
            repeats: true,
          },
        });

        await AsyncStorage.setItem('@nutriarc_weekly_notif_id', notifId);
      } catch {
        // Notification scheduling failed — not critical
      }
    };
    scheduleWeeklyNotification();
  }, []);

  // Handle notification tap for weekly report
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      if (data?.type === 'weekly_report') {
        setShowWeeklyReport(true);
      }
    });
    return () => subscription.remove();
  }, []);

  const totalProtein = entries.reduce((sum, e) => sum + e.protein_g, 0);
  const totalCarbs = entries.reduce((sum, e) => sum + e.carbs_total_g, 0);
  const totalFat = entries.reduce((sum, e) => sum + e.fat_total_g, 0);
  const totalKcal = entries.reduce((sum, e) => sum + e.calories, 0);
  const goalKcal = goals.protein_g * 4 + goals.carbs_g * 4 + goals.fat_g * 9;

  const handleSave = async (entry: FoodEntry | FoodEntry[]) => {
    try {
      if (Array.isArray(entry)) {
        await addFoodEntries(entry);
      } else {
        await addFoodEntry(entry);
      }
      setShowAddModal(false);
      // Check junk food for each entry
      checkForJunkFood(Array.isArray(entry) ? entry : [entry]);
      await loadData();
    } catch (error) {
      console.error('Failed to add entry:', error);
    }
  };

  const handleDelete = async (timestamp: number) => {
    try {
      await deleteFoodEntry(timestamp);
      await loadData();
    } catch (error) {
      console.error('Failed to delete entry:', error);
    }
  };

  const handleEdit = (entry: FoodEntry) => setEditEntry(entry);

  const handleEditSave = async (updatedEntry: FoodEntry) => {
    try {
      await updateFoodEntry(updatedEntry);
      setEditEntry(null);
      await loadData();
    } catch (error) {
      console.error('Failed to update entry:', error);
    }
  };

  const handleFabPress = () => {
    if (fastingState?.isActive && !isFastComplete(fastingState)) {
      Alert.alert(
        'Fasting Active \uD83D\uDCAA',
        `You're ${formatDuration(getRemainingMs(fastingState))} away from completing your ${fastingState.targetHours}h fast. Stay strong!`,
        [
          { text: 'Keep Fasting', style: 'cancel' },
          {
            text: 'End Fast & Add Food',
            style: 'destructive',
            onPress: async () => {
              await cancelFast();
              setFastingState(null);
              setShowAddModal(true);
            },
          },
        ]
      );
    } else {
      setShowAddModal(true);
    }
  };

  const handleSelectCustomFood = async (food: CustomFood) => {
    const entry: FoodEntry = {
      timestamp: Date.now(),
      meal_type: detectMealType() as MealType,
      name: food.name,
      weight_g: food.weight_g,
      calories: food.calories,
      protein_g: food.protein_g,
      carbs_total_g: food.carbs_total_g,
      carbs_fiber_g: food.carbs_fiber_g,
      carbs_sugar_added_g: food.carbs_sugar_added_g,
      fat_total_g: food.fat_total_g,
      fat_saturated_g: food.fat_saturated_g,
      fat_monounsaturated_g: food.fat_monounsaturated_g,
    };
    setShowFoodLibrary(false);
    await handleSave(entry);
  };

  const handleSelectTemplate = async (template: MealTemplate, mealType: MealType) => {
    const entries: FoodEntry[] = template.items.map((item, idx) => ({
      timestamp: Date.now() + idx,
      meal_type: mealType,
      name: item.food_name,
      weight_g: item.weight_g,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_total_g: item.carbs_total_g,
      carbs_fiber_g: item.carbs_fiber_g,
      carbs_sugar_added_g: item.carbs_sugar_added_g,
      fat_total_g: item.fat_total_g,
      fat_saturated_g: item.fat_saturated_g,
      fat_monounsaturated_g: item.fat_monounsaturated_g,
    }));
    setShowFoodLibrary(false);
    await handleSave(entries);
  };

  const goToPreviousDay = () => setSelectedDate((prev) => shiftDate(prev, -1));
  const goToNextDay = () => setSelectedDate((prev) => shiftDate(prev, 1));

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setShowInfo(true)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="book-outline" size={22} color={colors.textSecondary} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Logo size={32} />
          <Text style={styles.headerLogo}>
            <Text style={styles.headerLogoNutri}>Nutri</Text>
            <Text style={styles.headerLogoArc}>Arc</Text>
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Junk Food Warning */}
      {junkFoodWarning && (
        <View style={styles.junkFoodWarning}>
          <View style={styles.junkFoodWarningContent}>
            <Ionicons name="warning" size={20} color={colors.warning} style={{ marginRight: 8 }} />
            <Text style={styles.junkFoodWarningText}>{junkFoodWarning}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setJunkFoodWarning(null)}
            style={styles.junkFoodDismiss}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={18} color={colors.warning} />
          </TouchableOpacity>
        </View>
      )}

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
          <View style={styles.dateNav}>
            <TouchableOpacity onPress={goToPreviousDay} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="chevron-back" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.dateText}>{formatDateDisplay(selectedDate)}</Text>
            <TouchableOpacity onPress={goToNextDay} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="chevron-forward" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Streak Display */}
          {streak > 0 && (
            <View style={styles.streakContainer}>
              <Text style={styles.streakText}>{'\uD83D\uDD25'} {streak} day streak</Text>
              {longestStreak > streak && (
                <Text style={styles.longestStreakText}>Best: {longestStreak}</Text>
              )}
            </View>
          )}

          {/* Fasting Banner */}
          {fastingState?.isActive && (
            <Pressable onPress={() => setShowFastingModal(true)} style={styles.fastingBanner}>
              <Ionicons name="timer-outline" size={20} color={colors.accent} />
              <View style={styles.fastingBannerInfo}>
                <Text style={styles.fastingBannerTitle}>
                  {isFastComplete(fastingState) ? 'Fast Complete! \uD83C\uDF89' : 'Fasting in progress'}
                </Text>
                <Text style={styles.fastingBannerTime}>
                  {formatDuration(getElapsedMs(fastingState))} / {fastingState.targetHours}h
                </Text>
              </View>
              {!isFastComplete(fastingState) && (
                <Text style={styles.fastingBannerRemaining}>
                  {formatDuration(getRemainingMs(fastingState))} left
                </Text>
              )}
            </Pressable>
          )}

          {/* Calorie Ring */}
          <CalorieRing
            consumed={totalKcal}
            goal={goalKcal}
            proteinKcal={totalProtein * 4}
            carbsKcal={totalCarbs * 4}
            fatKcal={totalFat * 9}
            colors={colors}
            styles={styles}
          />

          <View style={styles.macrosContainer}>
            <ThemedMacroBar type="protein" current={totalProtein} goal={goals.protein_g} />
            <ThemedMacroBar type="carbs" current={totalCarbs} goal={goals.carbs_g} />
            <ThemedMacroBar type="fat" current={totalFat} goal={goals.fat_g} />
          </View>

          {/* Feature Buttons Grid */}
          <View style={styles.aiFeaturesGrid}>
            <View style={styles.aiFeaturesGridRow}>
              <TouchableOpacity
                style={[styles.aiFeatureButton, !aiEnabled && styles.aiFeatureDisabled]}
                onPress={() => aiEnabled && setShowNutriSupport(true)}
                activeOpacity={aiEnabled ? 0.7 : 1}
              >
                <Ionicons name="restaurant-outline" size={20} color={aiEnabled ? colors.accent : colors.textMuted} />
                <Text style={[styles.aiFeatureText, !aiEnabled && styles.aiFeatureTextDisabled]}>
                  NutriSupport
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.aiFeatureButton, !aiEnabled && styles.aiFeatureDisabled]}
                onPress={() => aiEnabled && setShowInsights(true)}
                activeOpacity={aiEnabled ? 0.7 : 1}
              >
                <Ionicons name="bulb-outline" size={20} color={aiEnabled ? colors.accent : colors.textMuted} />
                <Text style={[styles.aiFeatureText, !aiEnabled && styles.aiFeatureTextDisabled]}>
                  Insights
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.aiFeaturesGridRow}>
              <TouchableOpacity
                style={styles.aiFeatureButton}
                onPress={() => setShowProgressPhotos(true)}
                activeOpacity={0.7}
              >
                <Ionicons name="body-outline" size={20} color={colors.accent} />
                <Text style={styles.aiFeatureText}>Progress</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.aiFeatureButton}
                onPress={() => setShowFastingModal(true)}
                activeOpacity={0.7}
              >
                <Ionicons name="timer-outline" size={20} color={colors.accent} />
                <Text style={styles.aiFeatureText}>Fasting</Text>
              </TouchableOpacity>
            </View>
          </View>

          {!aiEnabled && (
            <Text style={styles.aiDisabledNote}>
              AI features require an API key — set up in Settings
            </Text>
          )}

          <View style={styles.foodLog}>
            {entries.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="restaurant-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyText}>No entries yet. Tap + to add food.</Text>
              </View>
            ) : (
              mealOrder.map((mealType) => {
                const mealEntries = entries.filter((e) => e.meal_type === mealType);
                if (mealEntries.length === 0) return null;
                return (
                  <MealSection
                    key={mealType}
                    mealType={mealType}
                    entries={mealEntries}
                    onDelete={handleDelete}
                    onEdit={handleEdit}
                  />
                );
              })
            )}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Powered by Anthropic</Text>
            <Text style={styles.footerText}>{'\u00A9'} 2026 Michal {'\u017D'}i{'\u0161'}ko</Text>
          </View>
        </ScrollView>
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={handleFabPress}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={32} color={colors.white} />
      </TouchableOpacity>

      <AddFoodModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={handleSave}
        onOpenLibrary={() => setShowFoodLibrary(true)}
      />

      <NutriSupportModal
        visible={showNutriSupport}
        onClose={() => setShowNutriSupport(false)}
        caloriesConsumedToday={totalKcal}
        dailyGoalKcal={goalKcal}
        goals={goals}
        consumedToday={{ protein_g: totalProtein, carbs_g: totalCarbs, fat_g: totalFat }}
      />

      <InsightsModal
        visible={showInsights}
        onClose={() => setShowInsights(false)}
        goals={goals}
        dailyGoalKcal={goalKcal}
      />

      <InfoModal
        visible={showInfo}
        onClose={() => setShowInfo(false)}
      />

      <FoodLibraryModal
        visible={showFoodLibrary}
        onClose={() => setShowFoodLibrary(false)}
        onSelectFood={handleSelectCustomFood}
        onSelectTemplate={handleSelectTemplate}
      />

      <ProgressPhotoModal
        visible={showProgressPhotos}
        onClose={() => setShowProgressPhotos(false)}
      />

      <EditFoodModal
        visible={!!editEntry}
        entry={editEntry}
        onClose={() => setEditEntry(null)}
        onSave={handleEditSave}
      />

      <FastingTimerModal
        visible={showFastingModal}
        onClose={() => setShowFastingModal(false)}
        onFastingStateChange={setFastingState}
      />

      <WeeklyReportModal
        visible={showWeeklyReport}
        onClose={() => setShowWeeklyReport(false)}
      />

      {/* Daily Check-in Modal */}
      <Modal
        visible={showCheckIn}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCheckIn(false)}
      >
        <View style={styles.checkInOverlay}>
          <View style={styles.checkInCard}>
            <Text style={styles.checkInGreeting}>
              {userName ? `Hello, ${userName}!` : 'Good morning!'} {'\uD83D\uDC4B'}
            </Text>
            <Text style={styles.checkInMessage}>
              Would you like to update your profile or weight?
            </Text>
            <View style={styles.checkInButtons}>
              <TouchableOpacity
                style={styles.checkInButtonPrimary}
                onPress={() => {
                  setShowCheckIn(false);
                  navigation.navigate('Settings');
                }}
              >
                <Text style={styles.checkInButtonPrimaryText}>Yes, take me to Settings</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.checkInButtonSecondary}
                onPress={() => setShowCheckIn(false)}
              >
                <Text style={styles.checkInButtonSecondaryText}>No thanks</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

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
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLogo: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
  },
  headerLogoNutri: {
    color: colors.text,
    fontWeight: fontWeight.bold,
  },
  headerLogoArc: {
    color: colors.accent,
    fontWeight: fontWeight.bold,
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
    paddingBottom: 100,
  },
  dateNav: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  dateText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    minWidth: 180,
    textAlign: 'center',
  },
  // Calorie ring
  calorieRingWrapper: {
    alignItems: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  calorieRingContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calorieRingCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calorieRingConsumed: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    lineHeight: fontSize.xl + 2,
  },
  calorieRingGoalLine: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textMuted,
    marginTop: 2,
  },
  calorieChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  calorieChipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  macrosContainer: {
    paddingHorizontal: spacing.lg,
    gap: 12,
    marginBottom: spacing.lg,
  },
  aiFeaturesGrid: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  aiFeaturesGridRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  aiFeatureButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  aiFeatureDisabled: {
    opacity: 0.4,
  },
  aiFeatureText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.accent,
  },
  aiFeatureTextDisabled: {
    color: colors.textMuted,
  },
  aiDisabledNote: {
    textAlign: 'center',
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  foodLog: {
    paddingHorizontal: spacing.lg,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    marginTop: spacing.md,
  },
  footerText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  // Streak styles
  streakContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  streakText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.warning,
  },
  longestStreakText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  // Fasting banner styles
  fastingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  fastingBannerInfo: {
    flex: 1,
  },
  fastingBannerTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
  },
  fastingBannerTime: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  fastingBannerRemaining: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textMuted,
  },
  // Junk food warning styles
  junkFoodWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.carbsDim,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: borderRadius.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  junkFoodWarningContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  junkFoodWarningText: {
    fontSize: fontSize.sm,
    color: colors.text,
    flex: 1,
    lineHeight: 20,
  },
  junkFoodDismiss: {
    padding: 4,
  },
  // Check-in modal styles
  checkInOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  checkInCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  checkInGreeting: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  checkInMessage: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  checkInButtons: {
    width: '100%',
    gap: spacing.sm,
  },
  checkInButtonPrimary: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  checkInButtonPrimaryText: {
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
  },
  checkInButtonSecondary: {
    backgroundColor: 'transparent',
    borderRadius: borderRadius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  checkInButtonSecondaryText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
  },
});
