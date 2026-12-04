import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { colors, radius, spacing, touchTarget } from "@/theme/tokens";

export type ShoppingSegment = "shopping" | "pantry";

type ShoppingHeaderProps = {
  segment: ShoppingSegment;
  toBuyCount: number;
  pantryCount: number;
  onSelectSegment: (segment: ShoppingSegment) => void;
  onOpenAdd: () => void;
};

/** Title bar, primary add button, and Shopping/Pantry segment switcher. */
export function ShoppingHeader({
  segment,
  toBuyCount,
  pantryCount,
  onSelectSegment,
  onOpenAdd,
}: ShoppingHeaderProps) {
  return (
    <View style={styles.headerBlock}>
      <View style={styles.titleRow}>
        <AppText variant="title">Đi chợ & Tủ lạnh</AppText>
        <Button
          title={segment === "shopping" ? "+ Thêm món" : "+ Thêm vào tủ lạnh"}
          variant="soft"
          size="sm"
          fullWidth={false}
          onPress={onOpenAdd}
          testID={
            segment === "shopping"
              ? "open-shopping-add-btn"
              : "open-pantry-add-btn"
          }
        />
      </View>

      <View style={styles.segments} testID="shopping-segments">
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: segment === "shopping" }}
          onPress={() => onSelectSegment("shopping")}
          style={[
            styles.segmentBtn,
            segment === "shopping" ? styles.segmentActive : null,
          ]}
          testID="segment-shopping"
        >
          <AppIcon
            name="basket-outline"
            size={16}
            tone={segment === "shopping" ? "onPrimary" : "default"}
          />
          <AppText
            variant="label"
            tone={segment === "shopping" ? "onPrimary" : "default"}
          >
            {`Cần mua (${toBuyCount})`}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: segment === "pantry" }}
          onPress={() => onSelectSegment("pantry")}
          style={[
            styles.segmentBtn,
            segment === "pantry" ? styles.segmentActive : null,
          ]}
          testID="segment-pantry"
        >
          <AppIcon
            name="snow-outline"
            size={16}
            tone={segment === "pantry" ? "onPrimary" : "default"}
          />
          <AppText
            variant="label"
            tone={segment === "pantry" ? "onPrimary" : "default"}
          >
            {`Tủ lạnh (${pantryCount})`}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: spacing.sm },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  segments: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: touchTarget - 8,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentActive: { backgroundColor: colors.primary },
});
