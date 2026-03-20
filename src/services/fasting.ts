import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { FastingState, FastingResult } from '../types';
import { addFastingRecord } from '../database/database';

const FASTING_KEY = '@nutriarc_fasting_state';

export async function getFastingState(): Promise<FastingState | null> {
  const stored = await AsyncStorage.getItem(FASTING_KEY);
  if (!stored) return null;
  const state: FastingState = JSON.parse(stored);
  // Check if a past fast was completed but not cleared
  if (state.isActive && isFastComplete(state)) {
    return state; // Still return it so UI can show completion
  }
  return state;
}

export async function startFast(targetHours: number): Promise<FastingState> {
  const state: FastingState = {
    startTime: Date.now(),
    targetHours,
    isActive: true,
  };
  await AsyncStorage.setItem(FASTING_KEY, JSON.stringify(state));
  await scheduleNotification(state);
  return state;
}

export async function endFast(result: FastingResult): Promise<void> {
  const state = await getFastingState();
  if (state) {
    const endTime = Date.now();
    await addFastingRecord(state.startTime, endTime, state.targetHours, result);
  }
  await AsyncStorage.removeItem(FASTING_KEY);
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// Legacy cancelFast kept for backward compat — now routes through endFast
export async function cancelFast(): Promise<void> {
  await endFast('cancelled');
}

export async function completeFast(): Promise<void> {
  await endFast('completed');
}

async function scheduleNotification(state: FastingState): Promise<void> {
  const endTime = state.startTime + state.targetHours * 60 * 60 * 1000;
  const secondsUntilEnd = Math.max(1, Math.floor((endTime - Date.now()) / 1000));

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Fasting Complete! \ud83c\udf89',
      body: `Congratulations! You completed your ${state.targetHours}h fast. Time to eat!`,
    },
    trigger: { seconds: secondsUntilEnd, type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL },
  });
}

export function getElapsedMs(state: FastingState): number {
  return Date.now() - state.startTime;
}

export function getTargetMs(state: FastingState): number {
  return state.targetHours * 60 * 60 * 1000;
}

export function getRemainingMs(state: FastingState): number {
  return Math.max(0, getTargetMs(state) - getElapsedMs(state));
}

export function isFastComplete(state: FastingState): boolean {
  return getElapsedMs(state) >= getTargetMs(state);
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.abs(ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export function getProgress(state: FastingState): number {
  return Math.min(1, getElapsedMs(state) / getTargetMs(state));
}
