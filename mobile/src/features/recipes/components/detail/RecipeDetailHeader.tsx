import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppImage } from "@/components/AppImage";
import { AppText } from "@/components/AppText";
import { FavoriteButton } from "@/features/favorites/components/FavoriteButton";
import { timeLabel } from "@/features/recipes/utils/format";
import { DIFFICULTY_LABEL, type RecipeDetail } from "@/features/recipes/types";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

type Props = {
  recipe: RecipeDetail;
  imageUri: string | null;
  topInset: number;
  canGoBack: boolean;
  onBack: () => void;
};

/** Hero cover image, floating back button, and overview card for RecipeDetailScreen. */
export function RecipeDetailHeader({
  recipe,
  imageUri,
  topInset,
  canGoBack,
  onBack,
}: Props) {
  const time = timeLabel(recipe.prepTimeMinutes, recipe.cookTimeMinutes);
  const difficulty = recipe.difficulty
    ? DIFFICULTY_LABEL[recipe.difficulty]
    : null;

  return (
    <>
      {imageUri ? (
        <View style={styles.heroWrap}>
          <AppImage
            uri={imageUri}
            style={styles.cover}
            accessibilityLabel={recipe.name}
          />
          <LinearGradient
            colors={[colors.scrimTop, "transparent", colors.scrimBottom]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </View>
      ) : (
        <View
          style={[styles.noHeroBanner, { paddingTop: topInset + spacing.xxl }]}
        >
          <AppIcon name="restaurant-outline" size={32} tone="primary" />
        </View>
      )}

      <View style={[styles.floatingNav, { top: topInset + spacing.sm }]}>
        {canGoBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={onBack}
            style={styles.navPill}
          >
            <AppIcon name="arrow-back" size={20} tone="default" />
          </Pressable>
        ) : (
          <View />
        )}
      </View>

      <View style={styles.overviewWrap}>
        <View style={styles.overviewCard}>
          {recipe.categoryName ? (
            <View style={styles.categoryTag}>
              <AppText
                variant="caption"
                tone="primary"
                style={styles.categoryTagText}
              >
                {recipe.categoryName}
              </AppText>
            </View>
          ) : null}
          <AppText variant="display">{recipe.name}</AppText>
          {time || difficulty ? (
            <View style={styles.metaPills}>
              {time ? (
                <View style={styles.metaPill}>
                  <AppIcon name="time-outline" size={15} tone="muted" />
                  <AppText variant="caption" tone="muted">
                    {time}
                  </AppText>
                </View>
              ) : null}
              {difficulty ? (
                <View style={styles.metaPill}>
                  <AppIcon name="flame-outline" size={15} tone="primary" />
                  <AppText variant="caption" tone="muted">
                    {difficulty}
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}
          {recipe.description ? <AppText>{recipe.description}</AppText> : null}
          <FavoriteButton recipeId={recipe.id} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    position: "relative",
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: colors.surfaceMuted,
  },
  cover: { width: "100%", height: "100%" },
  noHeroBanner: {
    width: "100%",
    paddingBottom: spacing.xl,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingNav: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 10,
  },
  navPill: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.overlayChip,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  overviewWrap: {
    paddingHorizontal: spacing.lg,
  },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  categoryTag: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  categoryTagText: { fontWeight: "600" },
  metaPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
