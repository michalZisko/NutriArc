import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Circle, G, Line } from 'react-native-svg';
import { Colors } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

interface LogoProps {
  size?: number;
}

export default function Logo({ size = 40 }: LogoProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const center = size / 2;
  const radius = size * 0.42;
  const bgColor = colors.background;

  const proteinColor = colors.protein;
  const carbsColor = colors.carbs;
  const fatColor = colors.fat;

  const getArcPath = (startAngle: number, endAngle: number) => {
    const startRad = (startAngle - 90) * (Math.PI / 180);
    const endRad = (endAngle - 90) * (Math.PI / 180);
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;

    return `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  };

  // Icon positions - center of each 120-degree section
  // Section 1 (protein): 0-120 degrees, center at 60 degrees
  const proteinAngle = (60 - 90) * (Math.PI / 180);
  const proteinX = center + radius * 0.55 * Math.cos(proteinAngle);
  const proteinY = center + radius * 0.55 * Math.sin(proteinAngle);

  // Section 2 (carbs): 120-240 degrees, center at 180 degrees
  const carbsAngle = (180 - 90) * (Math.PI / 180);
  const carbsX = center + radius * 0.55 * Math.cos(carbsAngle);
  const carbsY = center + radius * 0.55 * Math.sin(carbsAngle);

  // Section 3 (fat): 240-360 degrees, center at 300 degrees
  const fatAngle = (300 - 90) * (Math.PI / 180);
  const fatX = center + radius * 0.55 * Math.cos(fatAngle);
  const fatY = center + radius * 0.55 * Math.sin(fatAngle);

  const iconScale = size / 40;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Pie sections */}
        {/* Protein section - top right (0 to 120) */}
        <Path d={getArcPath(0, 119.5)} fill={proteinColor} />

        {/* Carbs section - bottom (120 to 240) */}
        <Path d={getArcPath(120, 239.5)} fill={carbsColor} />

        {/* Fat section - top left (240 to 360) */}
        <Path d={getArcPath(240, 359.5)} fill={fatColor} />

        {/* Section divider lines using background color */}
        {[0, 120, 240].map((angle) => {
          const rad = (angle - 90) * (Math.PI / 180);
          const x = center + radius * Math.cos(rad);
          const y = center + radius * Math.sin(rad);
          return (
            <Line
              key={angle}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke={bgColor}
              strokeWidth={size * 0.035}
            />
          );
        })}

        {/* Steak icon in protein section - simplified geometric meat shape */}
        <G>
          <Path
            d={`M ${proteinX - 4.5 * iconScale} ${proteinY + 1 * iconScale}
                Q ${proteinX - 3 * iconScale} ${proteinY - 4 * iconScale} ${proteinX + 2 * iconScale} ${proteinY - 3.5 * iconScale}
                Q ${proteinX + 5 * iconScale} ${proteinY - 2 * iconScale} ${proteinX + 4.5 * iconScale} ${proteinY + 1 * iconScale}
                Q ${proteinX + 3 * iconScale} ${proteinY + 4 * iconScale} ${proteinX - 2 * iconScale} ${proteinY + 3.5 * iconScale}
                Q ${proteinX - 5 * iconScale} ${proteinY + 3 * iconScale} ${proteinX - 4.5 * iconScale} ${proteinY + 1 * iconScale} Z`}
            fill="#B07850"
            opacity={0.9}
          />
          {/* Fat marbling lines */}
          <Line
            x1={proteinX - 2 * iconScale}
            y1={proteinY - 1 * iconScale}
            x2={proteinX + 2.5 * iconScale}
            y2={proteinY - 1.5 * iconScale}
            stroke="#E8C4A8"
            strokeWidth={0.8 * iconScale}
            strokeLinecap="round"
            opacity={0.7}
          />
          <Line
            x1={proteinX - 1.5 * iconScale}
            y1={proteinY + 1.2 * iconScale}
            x2={proteinX + 2 * iconScale}
            y2={proteinY + 0.8 * iconScale}
            stroke="#E8C4A8"
            strokeWidth={0.8 * iconScale}
            strokeLinecap="round"
            opacity={0.7}
          />
        </G>

        {/* Banana icon in carbs section - simplified curved shape */}
        <G>
          <Path
            d={`M ${carbsX + 3.5 * iconScale} ${carbsY - 3 * iconScale}
                Q ${carbsX - 4 * iconScale} ${carbsY - 2 * iconScale} ${carbsX - 3 * iconScale} ${carbsY + 3 * iconScale}
                L ${carbsX - 1.5 * iconScale} ${carbsY + 3 * iconScale}
                Q ${carbsX - 2.5 * iconScale} ${carbsY - 0.5 * iconScale} ${carbsX + 3.5 * iconScale} ${carbsY - 1.5 * iconScale}
                Z`}
            fill="#C9A830"
            opacity={0.9}
          />
          {/* Banana tip */}
          <Circle
            cx={carbsX + 3.8 * iconScale}
            cy={carbsY - 2.2 * iconScale}
            r={0.7 * iconScale}
            fill="#8B7520"
            opacity={0.8}
          />
        </G>

        {/* Olive oil drop in fat section - clean teardrop */}
        <G>
          <Path
            d={`M ${fatX} ${fatY - 4 * iconScale}
                Q ${fatX + 3.5 * iconScale} ${fatY + 0.5 * iconScale} ${fatX} ${fatY + 4 * iconScale}
                Q ${fatX - 3.5 * iconScale} ${fatY + 0.5 * iconScale} ${fatX} ${fatY - 4 * iconScale} Z`}
            fill="#6B8F60"
            opacity={0.9}
          />
          {/* Highlight on drop */}
          <Path
            d={`M ${fatX - 0.8 * iconScale} ${fatY - 1 * iconScale}
                Q ${fatX + 0.5 * iconScale} ${fatY + 0.5 * iconScale} ${fatX - 0.5 * iconScale} ${fatY + 2 * iconScale}`}
            fill="none"
            stroke="#A8D098"
            strokeWidth={0.7 * iconScale}
            strokeLinecap="round"
            opacity={0.5}
          />
        </G>

        {/* Outer ring border */}
        <Circle
          cx={center}
          cy={center}
          r={radius + size * 0.015}
          fill="none"
          stroke={bgColor}
          strokeWidth={size * 0.025}
        />
        <Circle
          cx={center}
          cy={center}
          r={radius + size * 0.03}
          fill="none"
          stroke={proteinColor}
          strokeWidth={size * 0.012}
          opacity={0.4}
        />
      </Svg>
    </View>
  );
}

const createStyles = (colors: Colors) => StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
