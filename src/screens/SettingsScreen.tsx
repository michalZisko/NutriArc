import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    View,
    Text,
    ScrollView,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Alert,
    Image,
    Switch,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

import {
    Colors,
    spacing,
    borderRadius,
    fontSize,
    fontWeight,
} from "../constants/theme";
import { useTheme, ThemeMode } from "../contexts/ThemeContext";
import {
    getGoals,
    updateGoals,
    getUserProfile,
    saveUserProfile,
    saveWeightRecord,
    calculateMacrosFromWeight,
    getTopFoods,
} from "../database/database";
import { getAIConfig, saveAIConfig, validateAnthropicKey } from "../services/ai";
import { getDisplayVersion } from "../config";
import {
    UserProfile,
    DEFAULT_USER_PROFILE,
    MacroMode,
    DIETARY_OPTIONS,
    DietaryPreference,
    ACTIVITY_LEVEL_OPTIONS,
    ActivityLevel,
    Gender,
} from "../types";

// ========== Stepper Button ==========

interface StepperButtonProps {
    label: string;
    onPress: () => void;
    onLongPress: () => void;
}

function StepperButton({ label, onPress, onLongPress }: StepperButtonProps) {
    const { colors } = useTheme();
    const styles = createStyles(colors);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const handlePressOut = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    const handleLongPress = useCallback(() => {
        onLongPress();
        intervalRef.current = setInterval(() => {
            onLongPress();
        }, 150);
    }, [onLongPress]);

    return (
        <TouchableOpacity
            style={styles.stepperButton}
            onPress={onPress}
            onLongPress={handleLongPress}
            onPressOut={handlePressOut}
            activeOpacity={0.6}
            delayLongPress={300}
        >
            <Text style={styles.stepperButtonText}>{label}</Text>
        </TouchableOpacity>
    );
}

// ========== Macro Row ==========

interface MacroRowProps {
    label: string;
    value: number;
    color: string;
    kcalMultiplier: number;
    onChange: (newValue: number) => void;
}

function MacroRow({
    label,
    value,
    color,
    kcalMultiplier,
    onChange,
}: MacroRowProps) {
    const { colors } = useTheme();
    const styles = createStyles(colors);
    const increment = (amount: number) => {
        onChange(Math.max(0, value + amount));
    };

    return (
        <View style={styles.inputRow}>
            <View style={styles.inputLabelContainer}>
                <View style={[styles.colorDot, { backgroundColor: color }]} />
                <Text style={styles.inputLabel}>{label}</Text>
            </View>
            <View style={styles.stepperContainer}>
                <StepperButton
                    label='-'
                    onPress={() => increment(-1)}
                    onLongPress={() => increment(-5)}
                />
                <Text style={styles.stepperValue}>{value}g</Text>
                <StepperButton
                    label='+'
                    onPress={() => increment(1)}
                    onLongPress={() => increment(5)}
                />
            </View>
            <Text style={styles.kcalEquiv}>{value * kcalMultiplier} kcal</Text>
        </View>
    );
}

// ========== Tag/Chip Input ==========

interface TagInputProps {
    tags: string[];
    onAdd: (tag: string) => void;
    onRemove: (index: number) => void;
    placeholder?: string;
    note?: string;
}

function TagInput({ tags, onAdd, onRemove, placeholder, note }: TagInputProps) {
    const { colors } = useTheme();
    const styles = createStyles(colors);
    const [inputValue, setInputValue] = useState("");

    const handleAdd = () => {
        const trimmed = inputValue.trim();
        if (trimmed && !tags.includes(trimmed)) {
            onAdd(trimmed);
            setInputValue("");
        }
    };

    return (
        <View>
            {tags.length > 0 && (
                <View style={styles.tagsContainer}>
                    {tags.map((tag, index) => (
                        <View key={`${tag}-${index}`} style={styles.tag}>
                            <Text style={styles.tagText}>{tag}</Text>
                            <TouchableOpacity
                                onPress={() => onRemove(index)}
                                hitSlop={{
                                    top: 8,
                                    bottom: 8,
                                    left: 8,
                                    right: 8,
                                }}
                            >
                                <Ionicons
                                    name='close'
                                    size={14}
                                    color={colors.textMuted}
                                />
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            )}
            {note && <Text style={styles.tagNote}>{note}</Text>}
            <View style={styles.tagInputRow}>
                <TextInput
                    style={styles.tagTextInput}
                    value={inputValue}
                    onChangeText={setInputValue}
                    placeholder={placeholder || "Add item..."}
                    placeholderTextColor={colors.textMuted}
                    returnKeyType='done'
                    onSubmitEditing={handleAdd}
                />
                <TouchableOpacity
                    style={[
                        styles.tagAddButton,
                        !inputValue.trim() && styles.tagAddButtonDisabled,
                    ]}
                    onPress={handleAdd}
                    disabled={!inputValue.trim()}
                    activeOpacity={0.7}
                >
                    <Text style={styles.tagAddButtonText}>Add</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

// ========== Dietary Preference Picker ==========

interface DietaryPickerProps {
    value: DietaryPreference;
    onChange: (value: DietaryPreference) => void;
}

function DietaryPicker({ value, onChange }: DietaryPickerProps) {
    const { colors } = useTheme();
    const styles = createStyles(colors);
    const [expanded, setExpanded] = useState(false);

    const selectedOption = DIETARY_OPTIONS.find((o) => o.value === value);

    return (
        <View>
            <TouchableOpacity
                style={styles.dietarySelector}
                onPress={() => setExpanded(!expanded)}
                activeOpacity={0.7}
            >
                <Text style={styles.dietarySelectorText}>
                    {selectedOption?.icon} {selectedOption?.label}
                </Text>
                <Ionicons
                    name={expanded ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={colors.textSecondary}
                />
            </TouchableOpacity>
            {expanded && (
                <View style={styles.dietaryOptions}>
                    {DIETARY_OPTIONS.map((option) => {
                        const isSelected = option.value === value;
                        return (
                            <TouchableOpacity
                                key={option.value}
                                style={[
                                    styles.dietaryOption,
                                    isSelected && styles.dietaryOptionSelected,
                                ]}
                                onPress={() => {
                                    onChange(option.value);
                                    setExpanded(false);
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.dietaryOptionIcon}>
                                    {option.icon}
                                </Text>
                                <Text
                                    style={[
                                        styles.dietaryOptionLabel,
                                        isSelected &&
                                            styles.dietaryOptionLabelSelected,
                                    ]}
                                >
                                    {option.label}
                                </Text>
                                {isSelected && (
                                    <Ionicons
                                        name='checkmark'
                                        size={18}
                                        color={colors.accent}
                                    />
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>
            )}
        </View>
    );
}

// ========== Main Settings Screen ==========

const MACRO_MODES: { value: MacroMode; label: string }[] = [
    { value: "surplus", label: "Surplus" },
    { value: "maintenance", label: "Maintenance" },
    { value: "deficit", label: "Deficit" },
    { value: "aggressive_deficit", label: "Aggr. Deficit" },
];

export default function SettingsScreen() {
    const { colors, themeMode, setThemeMode } = useTheme();
    const styles = createStyles(colors);

    // Profile state
    const [profile, setProfile] = useState<UserProfile>({
        ...DEFAULT_USER_PROFILE,
    });
    const [savingProfile, setSavingProfile] = useState(false);
    const [showProfileSuccess, setShowProfileSuccess] = useState(false);

    // Macro goals state
    const [protein, setProtein] = useState(0);
    const [carbs, setCarbs] = useState(0);
    const [fat, setFat] = useState(0);
    const [macroMode, setMacroMode] = useState<MacroMode>("maintenance");
    const [saving, setSaving] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    // AI config state
    const [anthropicKey, setAnthropicKey] = useState("");
    const [aiEnabled, setAiEnabled] = useState(false);
    const [showAnthropicKey, setShowAnthropicKey] = useState(false);
    const [savingAI, setSavingAI] = useState(false);
    const [showAISuccess, setShowAISuccess] = useState(false);
    const [validatingKey, setValidatingKey] = useState(false);

    // Loading
    const [loading, setLoading] = useState(true);

    // Track original weight to detect changes
    const [originalWeight, setOriginalWeight] = useState(0);

    // Track whether user has interacted with profile fields (skip initial load)
    const profileTouched = useRef(false);

    useEffect(() => {
        loadAll();
    }, []);

    const loadAll = async () => {
        try {
            setLoading(true);
            const [goals, aiConfig, userProfile] = await Promise.all([
                getGoals(),
                getAIConfig(),
                getUserProfile(),
            ]);
            setProtein(goals.protein_g);
            setCarbs(goals.carbs_g);
            setFat(goals.fat_g);
            setAnthropicKey(aiConfig.anthropicKey);
            setAiEnabled(aiConfig.aiEnabled !== false);
            setProfile(userProfile);
            setMacroMode(userProfile.macroMode);
            setOriginalWeight(userProfile.weight_kg);

        } catch (error) {
            console.error("Failed to load settings:", error);
        } finally {
            setLoading(false);
        }
    };

    // ========== Profile handlers ==========

    const updateProfile = (updates: Partial<UserProfile>) => {
        profileTouched.current = true;
        setProfile((prev) => ({ ...prev, ...updates }));
    };

    // Live macro preview: recalculate when TDEE-relevant profile fields change
    useEffect(() => {
        if (!profileTouched.current) return;
        if (profile.weight_kg > 0) {
            const newGoals = calculateMacrosFromWeight(
                profile.weight_kg,
                macroMode,
                { ...profile, macroMode }
            );
            setProtein(newGoals.protein_g);
            setCarbs(newGoals.carbs_g);
            setFat(newGoals.fat_g);
        }
    }, [profile.weight_kg, profile.height_cm, profile.gender, profile.activityLevel, profile.bodyFatPercent, profile.dateOfBirth]);

    const handleSaveProfile = async () => {
        try {
            setSavingProfile(true);

            const weightChanged =
                profile.weight_kg !== originalWeight && profile.weight_kg > 0;

            await saveUserProfile({ ...profile, macroMode });

            if (weightChanged) {
                // Save weight to history
                const today = new Date().toISOString().split("T")[0];
                await saveWeightRecord({
                    date: today,
                    weight_kg: profile.weight_kg,
                    bodyFatPercent: profile.bodyFatPercent,
                    muscleMassPercent: profile.muscleMassPercent,
                });

                // Auto-calculate macros from weight
                const newGoals = calculateMacrosFromWeight(
                    profile.weight_kg,
                    macroMode,
                    { ...profile, macroMode }
                );
                setProtein(newGoals.protein_g);
                setCarbs(newGoals.carbs_g);
                setFat(newGoals.fat_g);
                await updateGoals(newGoals);
                setOriginalWeight(profile.weight_kg);
            }

            setShowProfileSuccess(true);
            setTimeout(() => setShowProfileSuccess(false), 2000);
        } catch (error) {
            console.error("Failed to save profile:", error);
            Alert.alert("Error", "Failed to save profile. Please try again.");
        } finally {
            setSavingProfile(false);
        }
    };

    // ========== Macro mode handler ==========

    const handleMacroModeChange = (mode: MacroMode) => {
        setMacroMode(mode);
        if (profile.weight_kg > 0) {
            const newGoals = calculateMacrosFromWeight(profile.weight_kg, mode, { ...profile, macroMode: mode });
            setProtein(newGoals.protein_g);
            setCarbs(newGoals.carbs_g);
            setFat(newGoals.fat_g);
        }
    };

    // ========== Macro goals handler ==========

    const totalKcal = protein * 4 + carbs * 4 + fat * 9;

    const handleSaveGoals = async () => {
        if (protein <= 0 && carbs <= 0 && fat <= 0) {
            Alert.alert(
                "Invalid Goals",
                "Please enter at least one macro goal greater than zero."
            );
            return;
        }

        try {
            setSaving(true);
            await updateGoals({
                protein_g: protein,
                carbs_g: carbs,
                fat_g: fat,
            });
            await saveUserProfile({ ...profile, macroMode });
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 2000);
        } catch (error) {
            console.error("Failed to save goals:", error);
            Alert.alert("Error", "Failed to save goals. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    // ========== AI config handler ==========

    const maskKey = (key: string) => {
        if (!key) return "";
        if (key.length <= 8)
            return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
        return key.slice(0, 4) + "\u2022\u2022\u2022\u2022" + key.slice(-4);
    };

    const handleSaveAI = async () => {
        try {
            setSavingAI(true);
            if (aiEnabled && anthropicKey.trim()) {
                setValidatingKey(true);
                const result = await validateAnthropicKey(anthropicKey.trim());
                setValidatingKey(false);
                if (!result.valid) {
                    Alert.alert("Invalid API Key", result.error || "The API key could not be verified.");
                    setAiEnabled(false);
                    await saveAIConfig({ anthropicKey: anthropicKey.trim(), aiEnabled: false });
                    return;
                }
            }
            await saveAIConfig({
                anthropicKey: anthropicKey.trim(),
                aiEnabled,
            });
            setShowAISuccess(true);
            setTimeout(() => setShowAISuccess(false), 2000);
        } catch (error) {
            Alert.alert("Error", "Failed to save AI settings.");
        } finally {
            setSavingAI(false);
            setValidatingKey(false);
        }
    };

    const handleToggleAI = async (enabled: boolean) => {
        if (enabled) {
            const key = anthropicKey.trim();
            if (!key) {
                Alert.alert("API Key Required", "Please enter your Anthropic API key first, then enable AI features.");
                return;
            }
            setValidatingKey(true);
            const result = await validateAnthropicKey(key);
            setValidatingKey(false);
            if (!result.valid) {
                Alert.alert("Invalid API Key", result.error || "The API key could not be verified.");
                return;
            }
        }
        setAiEnabled(enabled);
        try {
            await saveAIConfig({
                anthropicKey: anthropicKey.trim(),
                aiEnabled: enabled,
            });
        } catch (error) {
            console.error("Failed to toggle AI:", error);
        }
    };

    const handleDeleteAPIKey = () => {
        Alert.alert(
            "Delete API Key",
            "Are you sure you want to delete your Anthropic API key?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        setAnthropicKey("");
                        setAiEnabled(false);
                        await saveAIConfig({
                            anthropicKey: "",
                            aiEnabled: false,
                        });
                    },
                },
            ]
        );
    };

    const handlePickAvatar = () => {
        const buttons: any[] = [
            {
                text: 'Choose Photo',
                onPress: async () => {
                    const result = await ImagePicker.launchImageLibraryAsync({
                        mediaTypes: ["images"],
                        allowsEditing: true,
                        aspect: [1, 1],
                        quality: 0.7,
                    });
                    if (!result.canceled && result.assets[0]) {
                        updateProfile({ avatarUri: result.assets[0].uri });
                    }
                },
            },
        ];
        if (profile.avatarUri) {
            buttons.push({
                text: 'Remove Photo',
                style: 'destructive',
                onPress: () => updateProfile({ avatarUri: '' }),
            });
        }
        buttons.push({ text: 'Cancel', style: 'cancel' });
        Alert.alert('Profile Photo', undefined, buttons);
    };

    // ========== Tag helpers ==========

    const addAllergy = (item: string) =>
        updateProfile({ allergies: [...profile.allergies, item] });
    const removeAllergy = (index: number) =>
        updateProfile({
            allergies: profile.allergies.filter((_, i) => i !== index),
        });

    const addFavorite = (item: string) =>
        updateProfile({ favoriteFoods: [...profile.favoriteFoods, item] });
    const removeFavorite = (index: number) =>
        updateProfile({
            favoriteFoods: profile.favoriteFoods.filter((_, i) => i !== index),
        });

    const addDisliked = (item: string) =>
        updateProfile({ dislikedFoods: [...profile.dislikedFoods, item] });
    const removeDisliked = (index: number) =>
        updateProfile({
            dislikedFoods: profile.dislikedFoods.filter((_, i) => i !== index),
        });

    // ========== Loading state ==========

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.header}>
                    <Text style={styles.headerTitle}>Settings</Text>
                </View>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size='large' color={colors.accent} />
                </View>
            </SafeAreaView>
        );
    }

    // ========== Render ==========

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Settings</Text>
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps='handled'
                >
                    {/* ========== 0. Appearance Section ========== */}
                    <Text style={styles.sectionTitle}>Appearance</Text>

                    <View style={styles.card}>
                        <View style={styles.themePicker}>
                            {([
                                { mode: 'light' as ThemeMode, label: 'Light', icon: 'sunny-outline' as const },
                                { mode: 'dark' as ThemeMode, label: 'Dark', icon: 'moon-outline' as const },
                                { mode: 'system' as ThemeMode, label: 'System', icon: 'phone-portrait-outline' as const },
                            ]).map((option) => {
                                const isActive = themeMode === option.mode;
                                return (
                                    <TouchableOpacity
                                        key={option.mode}
                                        style={[
                                            styles.themeOption,
                                            isActive && styles.themeOptionActive,
                                        ]}
                                        onPress={() => setThemeMode(option.mode)}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons
                                            name={option.icon}
                                            size={20}
                                            color={isActive ? colors.white : colors.textSecondary}
                                        />
                                        <Text
                                            style={[
                                                styles.themeOptionText,
                                                isActive && styles.themeOptionTextActive,
                                            ]}
                                        >
                                            {option.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* ========== 1. User Profile Section ========== */}
                    <Text style={styles.sectionTitle}>User Profile</Text>

                    <View style={styles.card}>
                        {/* Avatar */}
                        <View style={styles.avatarContainer}>
                            <TouchableOpacity
                                onPress={handlePickAvatar}
                                activeOpacity={0.7}
                            >
                                {profile.avatarUri ? (
                                    <Image
                                        source={{ uri: profile.avatarUri }}
                                        style={styles.avatarImage}
                                    />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <Text style={styles.avatarEmoji}>
                                            {"\uD83E\uDD66"}
                                        </Text>
                                    </View>
                                )}
                                <View style={styles.avatarBadge}>
                                    <Ionicons
                                        name='camera'
                                        size={12}
                                        color={colors.white}
                                    />
                                </View>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.divider} />

                        {/* Name */}
                        <Text style={styles.fieldLabel}>Name</Text>
                        <TextInput
                            style={styles.textInput}
                            value={profile.name}
                            onChangeText={(text) =>
                                updateProfile({ name: text })
                            }
                            placeholder='Your name (optional)'
                            placeholderTextColor={colors.textMuted}
                        />

                        <View style={styles.divider} />

                        {/* Date of Birth */}
                        <Text style={styles.fieldLabel}>Date of Birth</Text>
                        <TextInput
                            style={styles.textInput}
                            value={profile.dateOfBirth}
                            onChangeText={(text) =>
                                updateProfile({ dateOfBirth: text })
                            }
                            placeholder='YYYY-MM-DD'
                            placeholderTextColor={colors.textMuted}
                            keyboardType='numbers-and-punctuation'
                        />

                        <View style={styles.divider} />

                        {/* Dietary Preference */}
                        <Text style={styles.fieldLabel}>
                            Dietary Preference
                        </Text>
                        <DietaryPicker
                            value={profile.dietaryPreference}
                            onChange={(value) =>
                                updateProfile({ dietaryPreference: value })
                            }
                        />

                        <View style={styles.divider} />

                        {/* Allergies */}
                        <Text style={styles.fieldLabel}>Allergies</Text>
                        <TagInput
                            tags={profile.allergies}
                            onAdd={addAllergy}
                            onRemove={removeAllergy}
                            placeholder='Add allergy...'
                        />

                        <View style={styles.divider} />

                        {/* Favorite Foods */}
                        <Text style={styles.fieldLabel}>Favorite Foods</Text>
                        <TagInput
                            tags={profile.favoriteFoods}
                            onAdd={addFavorite}
                            onRemove={removeFavorite}
                            placeholder='Add favorite food...'
                            note={
                                profile.favoriteFoods.length < 3
                                    ? "Favorites will be auto-populated after 14 days of tracking"
                                    : undefined
                            }
                        />

                        <View style={styles.divider} />

                        {/* Disliked Foods */}
                        <Text style={styles.fieldLabel}>Disliked Foods</Text>
                        <TagInput
                            tags={profile.dislikedFoods}
                            onAdd={addDisliked}
                            onRemove={removeDisliked}
                            placeholder='Add disliked food...'
                        />

                        <View style={styles.divider} />

                        {/* Weight */}
                        <Text style={styles.fieldLabel}>Weight (kg)</Text>
                        <TextInput
                            style={styles.textInput}
                            value={
                                profile.weight_kg > 0
                                    ? String(profile.weight_kg)
                                    : ""
                            }
                            onChangeText={(text) => {
                                const num = Math.max(0, parseFloat(text) || 0);
                                updateProfile({ weight_kg: num });
                            }}
                            placeholder='0'
                            placeholderTextColor={colors.textMuted}
                            keyboardType='decimal-pad'
                        />

                        <View style={styles.bodyCompRow}>
                            <View style={styles.bodyCompField}>
                                <Text style={styles.bodyCompLabel}>
                                    Body Fat %
                                </Text>
                                <TextInput
                                    style={styles.bodyCompInput}
                                    value={
                                        profile.bodyFatPercent > 0
                                            ? String(profile.bodyFatPercent)
                                            : ""
                                    }
                                    onChangeText={(text) => {
                                        const num = Math.max(0, parseFloat(text) || 0);
                                        updateProfile({ bodyFatPercent: num });
                                    }}
                                    placeholder='—'
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType='decimal-pad'
                                />
                            </View>
                            <View style={styles.bodyCompField}>
                                <Text style={styles.bodyCompLabel}>
                                    Muscle Mass %
                                </Text>
                                <TextInput
                                    style={styles.bodyCompInput}
                                    value={
                                        profile.muscleMassPercent > 0
                                            ? String(profile.muscleMassPercent)
                                            : ""
                                    }
                                    onChangeText={(text) => {
                                        const num = Math.max(0, parseFloat(text) || 0);
                                        updateProfile({
                                            muscleMassPercent: num,
                                        });
                                    }}
                                    placeholder='—'
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType='decimal-pad'
                                />
                            </View>
                        </View>

                        <View style={styles.divider} />

                        {/* Height */}
                        <Text style={styles.fieldLabel}>Height (cm)</Text>
                        <TextInput
                            style={styles.textInput}
                            value={
                                profile.height_cm > 0
                                    ? String(profile.height_cm)
                                    : ""
                            }
                            onChangeText={(text) => {
                                const num = Math.max(0, parseFloat(text) || 0);
                                updateProfile({ height_cm: num });
                            }}
                            placeholder='optional'
                            placeholderTextColor={colors.textMuted}
                            keyboardType='decimal-pad'
                        />

                        {/* Gender */}
                        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Gender</Text>
                        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
                            {(['male', 'female', 'other'] as Gender[]).map(g => {
                                const selected = profile.gender === g;
                                const labels: Record<Gender, string> = { male: 'Male', female: 'Female', other: 'Other' };
                                return (
                                    <TouchableOpacity
                                        key={g}
                                        style={{
                                            flex: 1,
                                            backgroundColor: selected ? colors.accent : colors.surface,
                                            borderRadius: borderRadius.md,
                                            borderWidth: 1,
                                            borderColor: selected ? colors.accent : colors.border,
                                            paddingVertical: 10,
                                            alignItems: 'center' as const,
                                        }}
                                        onPress={() => updateProfile({ gender: g })}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={{
                                            fontSize: fontSize.sm,
                                            fontWeight: fontWeight.semibold as any,
                                            color: selected ? colors.white : colors.text,
                                        }}>
                                            {labels[g]}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Activity Level */}
                        <Text style={[styles.fieldLabel, { marginTop: spacing.sm }]}>Activity Level</Text>
                        <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
                            {ACTIVITY_LEVEL_OPTIONS.map(opt => {
                                const selected = profile.activityLevel === opt.value;
                                return (
                                    <TouchableOpacity
                                        key={opt.value}
                                        style={{
                                            backgroundColor: selected ? colors.accent : colors.surface,
                                            borderRadius: borderRadius.md,
                                            borderWidth: 1,
                                            borderColor: selected ? colors.accent : colors.border,
                                            paddingVertical: spacing.sm,
                                            paddingHorizontal: spacing.md,
                                        }}
                                        onPress={() => updateProfile({ activityLevel: opt.value })}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={{
                                            fontSize: fontSize.sm,
                                            fontWeight: fontWeight.semibold as any,
                                            color: selected ? colors.white : colors.text,
                                        }}>
                                            {opt.label}
                                        </Text>
                                        <Text style={{
                                            fontSize: fontSize.xs,
                                            color: selected ? colors.white : colors.textMuted,
                                            opacity: selected ? 0.8 : 1,
                                        }}>
                                            {opt.description}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={styles.divider} />

                        {/* Target Weight */}
                        <Text style={styles.fieldLabel}>
                            Target Weight (kg)
                        </Text>
                        <TextInput
                            style={styles.textInput}
                            value={
                                profile.targetWeight_kg > 0
                                    ? String(profile.targetWeight_kg)
                                    : ""
                            }
                            onChangeText={(text) => {
                                const num = Math.max(0, parseFloat(text) || 0);
                                updateProfile({ targetWeight_kg: num });
                            }}
                            placeholder='0'
                            placeholderTextColor={colors.textMuted}
                            keyboardType='decimal-pad'
                        />
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.saveButton,
                            savingProfile && styles.saveButtonDisabled,
                        ]}
                        onPress={handleSaveProfile}
                        disabled={savingProfile}
                        activeOpacity={0.8}
                    >
                        {savingProfile ? (
                            <ActivityIndicator
                                size='small'
                                color={colors.white}
                            />
                        ) : (
                            <Text style={styles.saveButtonText}>
                                Save Profile
                            </Text>
                        )}
                    </TouchableOpacity>

                    {showProfileSuccess && (
                        <Text style={styles.successMessage}>
                            Profile saved successfully!
                        </Text>
                    )}

                    {/* ========== 2. Daily Macro Goals Section ========== */}
                    <Text style={styles.sectionTitle}>Daily Macro Goals</Text>

                    <View style={styles.card}>
                        {/* Mode selector */}
                        <View style={styles.modeSelector}>
                            {MACRO_MODES.map((mode) => {
                                const isActive = macroMode === mode.value;
                                const isDisabled = profile.weight_kg <= 0;
                                return (
                                    <TouchableOpacity
                                        key={mode.value}
                                        style={[
                                            styles.modePill,
                                            isActive && styles.modePillActive,
                                            isDisabled &&
                                                styles.modePillDisabled,
                                        ]}
                                        onPress={() => {
                                            if (!isDisabled) {
                                                handleMacroModeChange(
                                                    mode.value
                                                );
                                            }
                                        }}
                                        activeOpacity={isDisabled ? 1 : 0.7}
                                    >
                                        <Text
                                            style={[
                                                styles.modePillText,
                                                isActive &&
                                                    styles.modePillTextActive,
                                                isDisabled &&
                                                    styles.modePillTextDisabled,
                                            ]}
                                        >
                                            {mode.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {profile.weight_kg <= 0 && (
                            <Text style={styles.modeNote}>
                                Set your weight in User Profile to enable
                                auto-calculation
                            </Text>
                        )}

                        <View style={styles.divider} />

                        <MacroRow
                            label='Protein'
                            value={protein}
                            color={colors.protein}
                            kcalMultiplier={4}
                            onChange={setProtein}
                        />

                        <View style={styles.divider} />

                        <MacroRow
                            label='Carbs'
                            value={carbs}
                            color={colors.carbs}
                            kcalMultiplier={4}
                            onChange={setCarbs}
                        />

                        <View style={styles.divider} />

                        <MacroRow
                            label='Fat'
                            value={fat}
                            color={colors.fat}
                            kcalMultiplier={9}
                            onChange={setFat}
                        />

                        <View style={styles.divider} />

                        <View style={styles.totalRow}>
                            <Text style={styles.totalLabel}>Total Daily</Text>
                            <Text style={styles.totalValue}>
                                {totalKcal} kcal
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.saveButton,
                            saving && styles.saveButtonDisabled,
                        ]}
                        onPress={handleSaveGoals}
                        disabled={saving}
                        activeOpacity={0.8}
                    >
                        {saving ? (
                            <ActivityIndicator
                                size='small'
                                color={colors.white}
                            />
                        ) : (
                            <Text style={styles.saveButtonText}>
                                Save Goals
                            </Text>
                        )}
                    </TouchableOpacity>

                    {showSuccess && (
                        <Text style={styles.successMessage}>
                            Goals saved successfully!
                        </Text>
                    )}

                    {/* ========== 3. AI Configuration Section ========== */}
                    <Text style={styles.sectionTitle}>AI Configuration</Text>

                    <View style={styles.card}>
                        <Text style={styles.aiDescription}>
                            Add your Anthropic API key to enable AI-powered
                            features like food analysis from photos, text
                            descriptions, meal suggestions, and nutritional
                            insights.
                        </Text>

                        <View style={styles.divider} />

                        {/* AI Enable Toggle */}
                        <View style={styles.aiToggleRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.aiToggleLabel}>
                                    Enable AI Features
                                </Text>
                                {validatingKey && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 }}>
                                        <ActivityIndicator size="small" color={colors.accent} />
                                        <Text style={{ fontSize: 12, color: colors.textMuted }}>Validating key...</Text>
                                    </View>
                                )}
                            </View>
                            <Switch
                                value={aiEnabled}
                                onValueChange={handleToggleAI}
                                disabled={validatingKey}
                                trackColor={{
                                    false: colors.surfaceLight,
                                    true: colors.accent,
                                }}
                                thumbColor={colors.white}
                            />
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.apiKeyRow}>
                            <Text style={styles.fieldLabel}>
                                Anthropic API Key
                            </Text>
                            {aiEnabled && (
                                <TouchableOpacity
                                    onPress={() =>
                                        setShowAnthropicKey(!showAnthropicKey)
                                    }
                                >
                                    <Ionicons
                                        name={
                                            showAnthropicKey
                                                ? "eye-off-outline"
                                                : "eye-outline"
                                        }
                                        size={18}
                                        color={colors.textMuted}
                                    />
                                </TouchableOpacity>
                            )}
                        </View>
                        <TextInput
                            style={[
                                styles.apiKeyInput,
                                !aiEnabled && anthropicKey
                                    ? styles.apiKeyDisabled
                                    : null,
                            ]}
                            value={
                                showAnthropicKey && aiEnabled
                                    ? anthropicKey
                                    : maskKey(anthropicKey)
                            }
                            onChangeText={setAnthropicKey}
                            onFocus={() =>
                                aiEnabled && setShowAnthropicKey(true)
                            }
                            placeholder='sk-ant-...'
                            placeholderTextColor={colors.textMuted}
                            autoCapitalize='none'
                            autoCorrect={false}
                            editable={aiEnabled}
                        />
                    </View>

                    {!aiEnabled && anthropicKey ? (
                        <TouchableOpacity
                            style={styles.deleteKeyButton}
                            onPress={handleDeleteAPIKey}
                            activeOpacity={0.8}
                        >
                            <Ionicons
                                name='trash-outline'
                                size={18}
                                color={colors.white}
                            />
                            <Text style={styles.deleteKeyButtonText}>
                                Delete API Key
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={[
                                styles.saveButton,
                                savingAI && styles.saveButtonDisabled,
                            ]}
                            onPress={handleSaveAI}
                            disabled={savingAI}
                            activeOpacity={0.8}
                        >
                            {savingAI ? (
                                <ActivityIndicator
                                    size='small'
                                    color={colors.white}
                                />
                            ) : (
                                <Text style={styles.saveButtonText}>
                                    Save AI Settings
                                </Text>
                            )}
                        </TouchableOpacity>
                    )}

                    {showAISuccess && (
                        <Text style={styles.successMessage}>
                            AI settings saved!
                        </Text>
                    )}

                    {/* ========== 4. About Section ========== */}
                    <Text style={styles.sectionTitle}>About</Text>

                    <View style={styles.card}>
                        <View style={styles.aboutRow}>
                            <Text style={styles.aboutLabel}>App</Text>
                            <Text style={styles.aboutValue}>NutriArc</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.aboutRow}>
                            <Text style={styles.aboutLabel}>Version</Text>
                            <Text style={styles.aboutValue}>
                                {getDisplayVersion()}
                            </Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.aboutRow}>
                            <Text style={styles.aboutLabel}>Privacy</Text>
                            <Text style={styles.aboutValueWrap}>
                                All data stored locally. AI features use your
                                own API key.
                            </Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.aboutRow}>
                            <Text style={styles.aboutLabel}>Copyright</Text>
                            <Text style={styles.aboutValue}>
                                {"\u00A9"} Michal {"\u017D"}i{"\u0161"}ko
                            </Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.aboutRow}>
                            <Text style={styles.aboutLabel}>Powered by</Text>
                            <Text style={styles.aboutValue}>Anthropic</Text>
                        </View>
                    </View>

                    {/* ========== Footer ========== */}
                    <View style={styles.footer}>
                        <Text style={styles.footerText}>
                            Powered by Anthropic
                        </Text>
                        <Text style={styles.footerText}>
                            {"\u00A9"} 2026 Michal {"\u017D"}i{"\u0161"}ko
                        </Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

// ========== Styles ==========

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
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.xxl,
    },
    sectionTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.semibold,
        color: colors.text,
        marginTop: spacing.lg,
        marginBottom: spacing.md,
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
    },
    divider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.sm,
    },

    // ========== Field Label ==========
    fieldLabel: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
        marginBottom: spacing.xs,
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },

    // ========== Text Input ==========
    textInput: {
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        fontSize: fontSize.md,
        color: colors.text,
        borderWidth: 1,
        borderColor: colors.border,
    },

    // ========== Dietary Picker ==========
    dietarySelector: {
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 4,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    dietarySelectorText: {
        fontSize: fontSize.md,
        color: colors.text,
    },
    dietaryOptions: {
        marginTop: spacing.sm,
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
    },
    dietaryOption: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    dietaryOptionSelected: {
        backgroundColor: colors.surfaceHighlight,
    },
    dietaryOptionIcon: {
        fontSize: 20,
        marginRight: spacing.sm,
    },
    dietaryOptionLabel: {
        flex: 1,
        fontSize: fontSize.md,
        color: colors.text,
    },
    dietaryOptionLabelSelected: {
        color: colors.accent,
        fontWeight: fontWeight.semibold,
    },

    // ========== Tags / Chips ==========
    tagsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
        marginBottom: spacing.sm,
    },
    tag: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.full,
        paddingHorizontal: spacing.sm + 4,
        paddingVertical: spacing.xs + 2,
        gap: spacing.xs,
    },
    tagText: {
        fontSize: fontSize.sm,
        color: colors.text,
    },
    tagNote: {
        fontSize: fontSize.xs,
        color: colors.textMuted,
        fontStyle: "italic",
        marginBottom: spacing.sm,
    },
    tagInputRow: {
        flexDirection: "row",
        gap: spacing.sm,
    },
    tagTextInput: {
        flex: 1,
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        fontSize: fontSize.sm,
        color: colors.text,
        borderWidth: 1,
        borderColor: colors.border,
    },
    tagAddButton: {
        backgroundColor: colors.accent,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        justifyContent: "center",
        alignItems: "center",
    },
    tagAddButtonDisabled: {
        opacity: 0.4,
    },
    tagAddButtonText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
        color: colors.white,
    },

    // ========== Body Composition Row ==========
    bodyCompRow: {
        flexDirection: "row",
        gap: spacing.md,
        marginTop: spacing.sm,
    },
    bodyCompField: {
        flex: 1,
    },
    bodyCompLabel: {
        fontSize: fontSize.xs,
        color: colors.textMuted,
        marginBottom: spacing.xs,
    },
    bodyCompInput: {
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        fontSize: fontSize.md,
        color: colors.text,
        borderWidth: 1,
        borderColor: colors.border,
    },

    // ========== Macro Mode Selector ==========
    modeSelector: {
        flexDirection: "row",
        flexWrap: "wrap",
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.lg,
        padding: 3,
        marginBottom: spacing.sm,
        gap: 2,
    },
    modePill: {
        flexBasis: "48%",
        flexGrow: 1,
        paddingVertical: spacing.sm,
        alignItems: "center",
        borderRadius: borderRadius.full,
    },
    modePillActive: {
        backgroundColor: colors.accent,
    },
    modePillDisabled: {
        opacity: 0.4,
    },
    modePillText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
    },
    modePillTextActive: {
        color: colors.white,
        fontWeight: fontWeight.bold,
    },
    modePillTextDisabled: {
        color: colors.textMuted,
    },
    modeNote: {
        fontSize: fontSize.xs,
        color: colors.textMuted,
        fontStyle: "italic",
        textAlign: "center",
        marginBottom: spacing.xs,
    },

    // ========== Macro Stepper Row ==========
    inputRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: spacing.sm,
    },
    inputLabelContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        width: 80,
    },
    colorDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    inputLabel: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.medium,
        color: colors.text,
    },
    stepperContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
    },
    stepperButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: colors.accent,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "transparent",
    },
    stepperButtonText: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.accent,
        lineHeight: 20,
    },
    stepperValue: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.text,
        minWidth: 60,
        textAlign: "center",
    },
    kcalEquiv: {
        fontSize: fontSize.sm,
        color: colors.textMuted,
        width: 60,
        textAlign: "right",
    },
    totalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: spacing.sm,
    },
    totalLabel: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.text,
    },
    totalValue: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.accent,
    },

    // ========== Save Button ==========
    saveButton: {
        backgroundColor: colors.accent,
        borderRadius: borderRadius.md,
        paddingVertical: spacing.md,
        alignItems: "center",
        marginTop: spacing.lg,
    },
    saveButtonDisabled: {
        opacity: 0.6,
    },
    saveButtonText: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        color: colors.white,
    },
    successMessage: {
        textAlign: "center",
        fontSize: fontSize.sm,
        color: colors.success,
        fontWeight: fontWeight.medium,
        marginTop: spacing.sm,
    },

    // ========== Avatar ==========
    avatarContainer: {
        alignItems: "center",
        paddingVertical: spacing.md,
    },
    avatarImage: {
        width: 80,
        height: 80,
        borderRadius: 40,
    },
    avatarPlaceholder: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: colors.surfaceLight,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: colors.border,
    },
    avatarEmoji: {
        fontSize: 36,
    },
    avatarBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.accent,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: colors.surface,
    },

    // ========== AI Config ==========
    aiDescription: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    apiKeyRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
    },
    apiKeyInput: {
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        fontSize: fontSize.sm,
        color: colors.text,
        fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.sm,
    },
    aiToggleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: spacing.xs,
    },
    aiToggleLabel: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.medium,
        color: colors.text,
    },
    apiKeyDisabled: {
        textDecorationLine: "line-through",
        opacity: 0.5,
    },
    deleteKeyButton: {
        backgroundColor: colors.error,
        borderRadius: borderRadius.md,
        paddingVertical: spacing.md,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: spacing.sm,
        marginTop: spacing.lg,
    },
    deleteKeyButtonText: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        color: colors.white,
    },

    // ========== About ==========
    aboutRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: spacing.sm,
    },
    aboutLabel: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        marginRight: spacing.md,
    },
    aboutValue: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.medium,
        color: colors.text,
        flexShrink: 1,
        textAlign: "right",
    },
    aboutValueWrap: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.text,
        flexShrink: 1,
        textAlign: "right",
        maxWidth: "65%",
        lineHeight: 18,
    },

    // ========== Footer ==========
    footer: {
        alignItems: "center",
        paddingVertical: spacing.lg,
        marginTop: spacing.md,
    },
    footerText: {
        fontSize: fontSize.xs,
        color: colors.textMuted,
        textAlign: "center",
        lineHeight: 18,
    },

    // ========== Theme Picker ==========
    themePicker: {
        flexDirection: "row",
        backgroundColor: colors.surfaceLight,
        borderRadius: borderRadius.full,
        padding: 3,
    },
    themeOption: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: spacing.sm + 2,
        borderRadius: borderRadius.full,
    },
    themeOptionActive: {
        backgroundColor: colors.accent,
    },
    themeOptionText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
    },
    themeOptionTextActive: {
        color: colors.white,
        fontWeight: fontWeight.bold,
    },
});
