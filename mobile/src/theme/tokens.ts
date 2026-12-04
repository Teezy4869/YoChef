import type { ViewStyle } from "react-native";

// YoChef design tokens. Light theme only (app.json userInterfaceStyle).
// Text/background pairs meet WCAG AA (4.5:1) for body text.

export const colors = {
  background: "#FAF7F2", // warm paper, matches splash and adaptive icon
  surface: "#FFFFFF",
  surfaceElevated: "#FFFDF9",
  surfaceMuted: "#F3EDE4",
  border: "#E5DCD0",
  borderStrong: "#C9BCAB",

  text: "#1F1A17",
  textMuted: "#655B53", // 6.2:1 on background
  textOnPrimary: "#FFFFFF",

  primary: "#B93E0C", // 5.6:1 with white text
  primaryPressed: "#962F06",
  primarySoft: "#FBE7DC",
  primarySoftPressed: "#F6D7C5",

  danger: "#B42318",
  dangerSoft: "#FDECEA",
  success: "#067647",
  successSoft: "#E6F4EC",
  info: "#175CD3",
  infoSoft: "#EAF1FD",
  warning: "#B54708",
  warningSoft: "#FEF0C7",

  star: "#D97706",
  starSoft: "#FEF3C7",
  scrimTop: "rgba(31, 26, 23, 0.42)",
  scrimBottom: "rgba(31, 26, 23, 0.72)",
  backdrop: "rgba(31, 26, 23, 0.52)",
  overlayChip: "rgba(255, 253, 249, 0.92)",
} as const;

export const difficultyColors = {
  easy: {
    accent: "#16A34A",
    background: "#DCFCE7",
    border: "#86EFAC",
    text: "#15803D",
  },
  medium: {
    accent: "#CA8A04",
    background: "#FEF9C3",
    border: "#FDE047",
    text: "#A16207",
  },
  hard: {
    accent: "#DC2626",
    background: "#FEE2E2",
    border: "#FCA5A5",
    text: "#DC2626",
  },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const fonts = {
  regular: "BeVietnamPro_400Regular",
  medium: "BeVietnamPro_500Medium",
  semibold: "BeVietnamPro_600SemiBold",
  bold: "BeVietnamPro_700Bold",
} as const;

export const typography = {
  display: {
    fontSize: 28,
    lineHeight: 36,
    fontFamily: fonts.bold,
  },
  title: {
    fontSize: 22,
    lineHeight: 30,
    fontFamily: fonts.bold,
  },
  heading: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: fonts.semibold,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fonts.regular,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fonts.semibold,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fonts.regular,
  },
} as const;

export type TextVariant = keyof typeof typography;

export const shadows: Record<"card" | "floating" | "sheet", ViewStyle> = {
  card: {
    boxShadow: "0 2px 8px rgba(43, 29, 20, 0.06)",
  },
  floating: {
    boxShadow: "0 6px 16px rgba(43, 29, 20, 0.12)",
  },
  sheet: {
    boxShadow: "0 -4px 20px rgba(43, 29, 20, 0.14)",
  },
};

// Minimum touch target (Apple HIG 44pt, Material 48dp).
export const touchTarget = 48;

export const theme = {
  colors,
  difficultyColors,
  spacing,
  radius,
  fonts,
  typography,
  shadows,
  touchTarget,
} as const;
export type Theme = typeof theme;
