import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Colors, fontSize, fontWeight } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { MacroGoals } from '../types';

interface MacroRingProps {
  protein: number;
  carbs: number;
  fat: number;
  goals: MacroGoals;
  size?: number;
}

const STROKE_WIDTH = 10;
const GAP = 14;

interface RingData {
  current: number;
  goal: number;
  color: string;
  radius: number;
}

const MacroRing: React.FC<MacroRingProps> = ({
  protein,
  carbs,
  fat,
  goals,
  size = 160,
}) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const center = size / 2;
  const totalKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);

  const rings: RingData[] = [
    {
      current: fat,
      goal: goals.fat_g,
      color: colors.fat,
      radius: center - STROKE_WIDTH / 2 - GAP * 2,
    },
    {
      current: carbs,
      goal: goals.carbs_g,
      color: colors.carbs,
      radius: center - STROKE_WIDTH / 2 - GAP,
    },
    {
      current: protein,
      goal: goals.protein_g,
      color: colors.protein,
      radius: center - STROKE_WIDTH / 2,
    },
  ];

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {rings.map((ring, index) => {
          const circumference = 2 * Math.PI * ring.radius;
          const progress = ring.goal > 0 ? Math.min(ring.current / ring.goal, 1) : 0;
          const strokeDashoffset = circumference * (1 - progress);

          return (
            <React.Fragment key={index}>
              <Circle
                cx={center}
                cy={center}
                r={ring.radius}
                stroke={ring.color}
                strokeOpacity={0.2}
                strokeWidth={STROKE_WIDTH}
                fill="none"
              />
              <Circle
                cx={center}
                cy={center}
                r={ring.radius}
                stroke={ring.color}
                strokeWidth={STROKE_WIDTH}
                fill="none"
                strokeDasharray={`${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                rotation={-90}
                origin={`${center}, ${center}`}
              />
            </React.Fragment>
          );
        })}
      </Svg>
      <View style={styles.centerLabel}>
        <Text style={styles.kcalValue}>{totalKcal}</Text>
        <Text style={styles.kcalUnit}>kcal</Text>
      </View>
    </View>
  );
};

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kcalValue: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  kcalUnit: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
    marginTop: -2,
  },
});

export default MacroRing;
