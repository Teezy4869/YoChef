import { StyleSheet, View } from "react-native";

import { Button } from "@/components/Button";
import { spacing } from "@/theme/tokens";

type Props = {
  isFirst: boolean;
  isLast: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
};

/** Bottom navigation bar for stepping backward, forward, or finishing cooking. */
export function CookingNavBar({
  isFirst,
  isLast,
  onPrev,
  onNext,
  onFinish,
}: Props) {
  return (
    <View style={styles.nav}>
      <View style={styles.navButton}>
        <Button
          title="Bước trước"
          icon="arrow-back"
          variant="secondary"
          disabled={isFirst}
          onPress={onPrev}
        />
      </View>
      <View style={styles.navButton}>
        {isLast ? (
          <Button
            title="Hoàn thành"
            icon="checkmark-circle-outline"
            onPress={onFinish}
          />
        ) : (
          <Button
            title="Bước tiếp"
            rightIcon="arrow-forward"
            onPress={onNext}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: "row", gap: spacing.md, paddingTop: spacing.xs },
  navButton: { flex: 1 },
});
