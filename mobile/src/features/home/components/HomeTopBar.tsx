import { Image, Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import {
  colors,
  radius,
  shadows,
  spacing,
  touchTarget,
} from "@/theme/tokens";

const LOGO_MARK = require("../../../../assets/logo-mark.png");

interface HomeTopBarProps {
  onPressSearch: () => void;
}

/** Brand header and search bar trigger for HomeScreen. */
export function HomeTopBar({ onPressSearch }: HomeTopBarProps) {
  return (
    <View style={styles.topBar}>
      <View style={styles.brandRow}>
        <Image
          source={LOGO_MARK}
          style={styles.logo}
          accessibilityRole="image"
          accessibilityLabel="Logo YoChef"
          testID="home-logo"
        />
        <View style={styles.brandCopy}>
          <AppText variant="title">Khám phá món Việt</AppText>
          <AppText variant="caption" tone="muted">
            Công thức chuẩn vị · Chỉnh khẩu phần linh hoạt
          </AppText>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tìm công thức"
        onPress={onPressSearch}
        style={({ pressed }) => [
          styles.searchBox,
          pressed ? styles.searchBoxPressed : null,
        ]}
        testID="home-search-trigger"
      >
        <AppIcon name="search-outline" size={19} tone="muted" />
        <AppText variant="body" tone="muted" style={styles.searchPlaceholder}>
          Tìm món ăn, nguyên liệu, bộ lọc...
        </AppText>
        <View style={styles.searchFilterHint}>
          <AppIcon name="options-outline" size={16} tone="primary" />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  logo: {
    width: 44,
    height: 44,
  },
  brandCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    ...shadows.card,
  },
  searchBoxPressed: {
    opacity: 0.88,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 15,
  },
  searchFilterHint: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
