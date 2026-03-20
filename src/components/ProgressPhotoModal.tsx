import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  TextInput,
  Alert,
  Dimensions,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Colors, spacing, borderRadius, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { ProgressPhoto } from '../types';
import {
  addProgressPhoto,
  getAllProgressPhotos,
  deleteProgressPhoto,
  getLatestWeight,
} from '../database/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ProgressPhotoModalProps {
  visible: boolean;
  onClose: () => void;
}

type ViewMode = 'gallery' | 'capture';

export default function ProgressPhotoModal({ visible, onClose }: ProgressPhotoModalProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [viewMode, setViewMode] = useState<ViewMode>('gallery');
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Capture state
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);

  const scrollRef = useRef<ScrollView>(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const allPhotos = await getAllProgressPhotos();
      setPhotos(allPhotos);
      // Scroll to last photo after layout
      if (allPhotos.length > 0) {
        const lastIndex = allPhotos.length - 1;
        setActiveIndex(lastIndex);
        setTimeout(() => {
          scrollRef.current?.scrollTo({ x: lastIndex * SCREEN_WIDTH, animated: false });
        }, 100);
      }
    } catch (e) {
      console.error('Failed to load progress photos:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setViewMode('gallery');
      setCapturedUri(null);
      setWeightInput('');
      setNoteInput('');
      loadPhotos();
    }
  }, [visible, loadPhotos]);

  const openCamera = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
        aspect: [3, 4],
        allowsEditing: false,
      });

      if (!result.canceled && result.assets[0]) {
        setCapturedUri(result.assets[0].uri);
        setNoteInput('');
        setViewMode('capture');

        // Pre-fill weight
        const latest = await getLatestWeight();
        if (latest && latest.weight_kg > 0) {
          setWeightInput(String(latest.weight_kg));
        } else {
          setWeightInput('');
        }
      }
    } catch (e) {
      console.error('Camera error:', e);
      Alert.alert('Error', 'Could not open camera. Please check permissions.');
    }
  };

  const handleSave = async () => {
    if (!capturedUri) return;
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await addProgressPhoto({
        date: today,
        photo_uri: capturedUri,
        weight_kg: parseFloat(weightInput) || 0,
        note: noteInput.trim(),
      });

      // Refresh and go to gallery
      const allPhotos = await getAllProgressPhotos();
      setPhotos(allPhotos);
      setViewMode('gallery');
      setCapturedUri(null);
      setWeightInput('');
      setNoteInput('');

      // Scroll to newest
      const lastIndex = allPhotos.length - 1;
      setActiveIndex(lastIndex);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ x: lastIndex * SCREEN_WIDTH, animated: false });
      }, 100);
    } catch (e) {
      console.error('Save error:', e);
      Alert.alert('Error', 'Failed to save photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleRetake = () => {
    setCapturedUri(null);
    openCamera();
  };

  const handleCancelCapture = () => {
    setCapturedUri(null);
    setViewMode('gallery');
  };

  const handleDeletePhoto = (photo: ProgressPhoto) => {
    Alert.alert(
      'Delete Photo',
      'Are you sure you want to delete this progress photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProgressPhoto(photo.id);
              const allPhotos = await getAllProgressPhotos();
              setPhotos(allPhotos);
              if (activeIndex >= allPhotos.length && allPhotos.length > 0) {
                const newIndex = allPhotos.length - 1;
                setActiveIndex(newIndex);
                setTimeout(() => {
                  scrollRef.current?.scrollTo({ x: newIndex * SCREEN_WIDTH, animated: false });
                }, 50);
              } else if (allPhotos.length === 0) {
                setActiveIndex(0);
              }
            } catch (e) {
              console.error('Delete error:', e);
            }
          },
        },
      ]
    );
  };

  const onScroll = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / SCREEN_WIDTH);
    if (index !== activeIndex && index >= 0 && index < photos.length) {
      setActiveIndex(index);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const renderGallery = () => {
    if (loading) {
      return (
        <View style={styles.centeredContent}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      );
    }

    if (photos.length === 0) {
      return (
        <View style={styles.centeredContent}>
          <Ionicons name="camera-outline" size={64} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Track your transformation!</Text>
          <Text style={styles.emptySubtitle}>
            Take your first progress photo.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.galleryContainer}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          style={styles.photoScroll}
        >
          {photos.map((photo) => (
            <View key={photo.id} style={styles.photoPage}>
              <TouchableOpacity
                activeOpacity={0.9}
                onLongPress={() => handleDeletePhoto(photo)}
                delayLongPress={500}
                style={styles.photoTouchable}
              >
                <Image
                  source={{ uri: photo.photo_uri }}
                  style={styles.photoImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
              <View style={styles.photoInfo}>
                <Text style={styles.photoDate}>{formatDate(photo.date)}</Text>
                {photo.weight_kg > 0 && (
                  <Text style={styles.photoWeight}>{photo.weight_kg} kg</Text>
                )}
                {photo.note.length > 0 && (
                  <Text style={styles.photoNote}>{photo.note}</Text>
                )}
              </View>
            </View>
          ))}
        </ScrollView>

        {/* Pagination dots */}
        {photos.length > 1 && (
          <View style={styles.paginationContainer}>
            {photos.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.paginationDot,
                  index === activeIndex && styles.paginationDotActive,
                ]}
              />
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderCapture = () => {
    if (!capturedUri) return null;

    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.captureContainer}
      >
        <ScrollView
          style={styles.captureScroll}
          contentContainerStyle={styles.captureScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Image
            source={{ uri: capturedUri }}
            style={styles.previewImage}
            resizeMode="cover"
          />

          <View style={styles.formContainer}>
            <Text style={styles.formLabel}>Weight (kg)</Text>
            <TextInput
              style={styles.formInput}
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 75.5"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.formLabel}>Note (optional)</Text>
            <TextInput
              style={[styles.formInput, styles.noteInput]}
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="How are you feeling?"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.background} />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>

            <View style={styles.captureActions}>
              <TouchableOpacity style={styles.secondaryButton} onPress={handleRetake}>
                <Ionicons name="camera-reverse-outline" size={20} color={colors.accent} />
                <Text style={styles.secondaryButtonText}>Retake</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryButton} onPress={handleCancelCapture}>
                <Ionicons name="close-outline" size={20} color={colors.textSecondary} />
                <Text style={styles.secondaryButtonTextMuted}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>
            {viewMode === 'gallery' ? 'Progress Photos' : 'New Photo'}
          </Text>

          {viewMode === 'gallery' ? (
            <TouchableOpacity onPress={openCamera} style={styles.headerButton}>
              <Ionicons name="add" size={28} color={colors.accent} />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerButton} />
          )}
        </View>

        {/* Content */}
        {viewMode === 'gallery' ? renderGallery() : renderCapture()}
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },

  // Gallery
  centeredContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  galleryContainer: {
    flex: 1,
  },
  photoScroll: {
    flex: 1,
  },
  photoPage: {
    width: SCREEN_WIDTH,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  photoTouchable: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  photoImage: {
    width: SCREEN_WIDTH - spacing.md * 2,
    height: Dimensions.get('window').height * 0.6,
    borderRadius: borderRadius.lg,
  },
  photoInfo: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  photoDate: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: colors.text,
  },
  photoWeight: {
    fontSize: fontSize.sm,
    color: colors.accent,
    marginTop: spacing.xs,
    fontWeight: fontWeight.semibold,
  },
  photoNote: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceLight,
    marginHorizontal: 4,
  },
  paginationDotActive: {
    backgroundColor: colors.accent,
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Capture
  captureContainer: {
    flex: 1,
  },
  captureScroll: {
    flex: 1,
  },
  captureScrollContent: {
    paddingBottom: spacing.xxl,
  },
  previewImage: {
    width: SCREEN_WIDTH,
    height: Dimensions.get('window').height * 0.45,
  },
  formContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  formLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  formInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    minHeight: 48,
  },
  saveButtonText: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: colors.background,
  },
  captureActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  secondaryButtonText: {
    fontSize: fontSize.sm,
    color: colors.accent,
    fontWeight: fontWeight.medium,
  },
  secondaryButtonTextMuted: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: fontWeight.medium,
  },
});

