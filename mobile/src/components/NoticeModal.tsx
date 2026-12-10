import { useEffect } from "react";
import { Modal, StyleSheet, View } from "react-native";

import { colors, radius, shadows, spacing } from "@/theme/tokens";

import { AppIcon } from "./AppIcon";
import { AppText } from "./AppText";
import { Button } from "./Button";

export const NOTICE_MS = 3000;

/** A success message over the whole screen: gone after a few seconds, or at once with OK. */
export function NoticeModal({
  text,
  setText,
}: {
  text: string | null;
  setText: (none: null) => void;
}) {
  useEffect(() => {
    if (text === null) return;
    const timer = setTimeout(() => setText(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [text, setText]);

  if (text === null) return null;

  const close = () => setText(null);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={close}
      testID="notice-modal"
    >
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <AppIcon name="checkmark-circle" size={40} tone="success" />
          <AppText align="center" accessibilityLiveRegion="polite">
            {text}
          </AppText>
          <Button title="OK" onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.backdrop,
  },
  box: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    ...shadows.sheet,
  },
});
