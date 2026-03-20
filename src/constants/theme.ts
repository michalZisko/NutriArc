export const darkColors = {
  background: '#0C0B0A',
  surface: '#1A1816',
  surfaceLight: '#252320',
  surfaceHighlight: '#302D29',
  border: '#3D3832',

  text: '#F5F0EB',
  textSecondary: '#A89F94',
  textMuted: '#6D6459',

  protein: '#D4956A',    // warm copper/salmon
  carbs: '#E8C94A',      // warm golden yellow
  fat: '#8DB580',         // olive green

  proteinDim: '#D4956A25',
  carbsDim: '#E8C94A25',
  fatDim: '#8DB58025',

  accent: '#D4A574',      // Anthropic warm copper/tan
  accentLight: '#E0BD94',
  success: '#8DB580',
  warning: '#E8C94A',
  error: '#D4756A',

  white: '#F5F0EB',
  black: '#0C0B0A',
};

export const lightColors: Colors = {
  background: '#FAF9F5',      // Anthropic light
  surface: '#F0EDE6',         // warm light gray
  surfaceLight: '#E8E6DC',    // Anthropic mid-light gray
  surfaceHighlight: '#DDD9CE',
  border: '#D0CBBD',

  text: '#141413',            // Anthropic dark
  textSecondary: '#5A564E',
  textMuted: '#8C867C',

  protein: '#C07A4A',         // deeper for light-bg contrast
  carbs: '#B89A20',
  fat: '#5E8C50',

  proteinDim: '#D4956A18',
  carbsDim: '#E8C94A18',
  fatDim: '#8DB58018',

  accent: '#D4A574',          // same warm copper/tan
  accentLight: '#C4946E',
  success: '#5E8C50',
  warning: '#B89A20',
  error: '#C4564A',

  white: '#FAF9F5',
  black: '#141413',
};

// Type for the color palette
export type Colors = typeof darkColors;

// Backward-compatible default export (dark theme)
export const colors = darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
  xxxl: 34,
};

export const fontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};
