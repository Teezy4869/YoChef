import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export type HapticKind = "light" | "medium" | "success" | "warning";

/** Triggers subtle native tactile feedback; safely no-ops on web and unsupported devices. */
export function triggerHaptic(kind: HapticKind = "light"): void {
  if (Platform.OS === "web") return;
  const feedback =
    kind === "success"
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === "warning"
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        : Haptics.impactAsync(kind === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  // The calls are async: a device or Expo Go build without haptics rejects rather than throws.
  feedback.catch(() => undefined);
}
