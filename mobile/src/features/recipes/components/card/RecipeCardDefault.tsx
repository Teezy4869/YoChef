import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppImage } from "@/components/AppImage";
import { AppText } from "@/components/AppText";
import {
  colors,
  difficultyColors,
  radius,
  shadows,
  spacing,
} from "@/theme/tokens";

import type { RecipeSummary } from "@/features/recipes/types";

type RecipeCardDefaultProps = {
  recipe: RecipeSummary;
  imageUri: string | null;
  pantryBadge?: string;
  pantryTone: "success" | "info";
  time: string | null;
  servings: string | null;
  difficulty: string | null;
  meta: string;
  favorited: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
};

/** Full-width recipe card with hero image, metadata chips, and optional pantry badge. */
export function RecipeCardDefault({
  recipe,
  imageUri,
  pantryBadge,
  pantryTone,
  time,
  servings,
  difficulty,
  meta,
  favorited,
  onPress,
  onToggleFavorite,
}: RecipeCardDefaultProps) {
  return (
    <View style={styles.cardWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recipe.name}. ${meta}`}
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
      >
        <View style={styles.mediaWrap}>
          <AppImage
            uri={imageUri}
            style={styles.image}
            testID="recipe-card-image"
            fallbackTestID="recipe-card-no-image"
            fallbackText="Chưa có ảnh"
          />
          {imageUri ? (
            <LinearGradient
              colors={[
                "rgba(31,26,23,0.08)",
                "transparent",
                "rgba(31,26,23,0.45)",
              ]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
          ) : null}
          {recipe.categoryName ? (
            <View style={styles.categoryPill}>
              <AppText variant="caption" style={styles.categoryText}>
                {recipe.categoryName}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <AppText variant="heading" numberOfLines={2} style={styles.title}>
            {recipe.name}
          </AppText>

          {time ||
          servings ||
          difficulty ||
          (recipe.avgScore != null && (recipe.ratingCount ?? 0) > 0) ||
          recipe.hasVideo ? (
            <View style={styles.metaRow}>
              {time ? (
                <View style={styles.metaChip}>
                  <AppIcon name="time-outline" size={14} tone="muted" />
                  <AppText variant="caption" tone="muted">
                    {time}
                  </AppText>
                </View>
              ) : null}
              {servings ? (
                <View style={styles.metaChip}>
                  <AppIcon name="people-outline" size={14} tone="muted" />
                  <AppText variant="caption" tone="muted">
                    {servings}
                  </AppText>
                </View>
              ) : null}
              {difficulty && recipe.difficulty ? (
                <View style={styles.metaChip}>
                  <AppIcon
                    name="flame-outline"
                    size={14}
                    color={difficultyColors[recipe.difficulty].accent}
                  />
                  <AppText
                    variant="caption"
                    style={[
                      styles.difficultyText,
                      { color: difficultyColors[recipe.difficulty].accent },
                    ]}
                  >
                    {difficulty}
                  </AppText>
                </View>
              ) : null}
              {recipe.avgScore != null && (recipe.ratingCount ?? 0) > 0 ? (
                <View style={styles.metaChip} testID="recipe-card-rating">
                  <AppIcon name="star" size={13} tone="star" />
                  <AppText variant="caption" tone="muted">
                    {`${recipe.avgScore.toFixed(1)} (${recipe.ratingCount})`}
                  </AppText>
                </View>
              ) : null}
              {recipe.hasVideo ? (
                <View style={styles.videoBadge} testID="recipe-card-video">
                  <AppIcon
                    name="play-circle-outline"
                    size={13}
                    tone="primary"
                  />
                  <AppText
                    variant="caption"
                    tone="primary"
                    style={styles.videoBadgeText}
                  >
                    Video
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}

          {pantryBadge ? (
            <View
              style={[
                styles.badge,
                pantryTone === "success"
                  ? styles.badgeSuccess
                  : styles.badgeInfo,
              ]}
            >
              <AppIcon
                name={
                  pantryTone === "success"
                    ? "checkmark-circle"
                    : "basket-outline"
                }
                size={14}
                tone={pantryTone === "success" ? "success" : "primary"}
              />
              <AppText
                variant="caption"
                tone={pantryTone === "success" ? "success" : "primary"}
              >
                {pantryBadge}
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          favorited
            ? `Bỏ ${recipe.name} khỏi yêu thích`
            : `Lưu ${recipe.name} vào yêu thích`
        }
        accessibilityState={{ selected: favorited }}
        onPress={onToggleFavorite}
        hitSlop={6}
        style={({ pressed }) => [
          styles.favBtn,
          pressed ? styles.favPressed : null,
        ]}
      >
        <AppIcon
          name={favorited ? "heart" : "heart-outline"}
          size={19}
          tone={favorited ? "primary" : "default"}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    position: "relative",
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.card,
  },
  pressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  mediaWrap: {
    position: "relative",
    width: "100%",
    aspectRatio: 16 / 7.5,
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  categoryPill: {
    position: "absolute",
    left: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: colors.overlayChip,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  categoryText: {
    fontWeight: "600",
    color: colors.text,
  },
  favBtn: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.overlayChip,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  favPressed: {
    transform: [{ scale: 0.92 }],
  },
  body: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.xxs,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  difficultyText: {
    fontWeight: "600",
  },
  videoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  videoBadgeText: {
    fontWeight: "600",
    fontSize: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
  },
  badgeSuccess: { backgroundColor: colors.successSoft },
  badgeInfo: { backgroundColor: colors.primarySoft },
});
