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

import type { Difficulty, RecipeSummary } from "@/features/recipes/types";

type RecipeCardCompactProps = {
  recipe: RecipeSummary;
  imageUri: string | null;
  time: string | null;
  difficulty: string | null;
  difficultyTone: string | null;
  meta: string;
  favorited: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
};

/** Compact horizontal recipe card used in tight list/rail layouts. */
export function RecipeCardCompact({
  recipe,
  imageUri,
  time,
  difficulty,
  difficultyTone,
  meta,
  favorited,
  onPress,
  onToggleFavorite,
}: RecipeCardCompactProps) {
  const diffKey: Difficulty | null = recipe.difficulty;

  return (
    <View style={styles.cardWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recipe.name}. ${meta}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.compactCard,
          pressed ? styles.pressed : null,
        ]}
      >
        <AppImage
          uri={imageUri}
          style={styles.compactImage}
          testID="recipe-card-image"
          fallbackTestID="recipe-card-no-image"
          fallbackText="Chưa có ảnh"
        />
        <View style={styles.compactBody}>
          <AppText
            variant="heading"
            numberOfLines={1}
            style={styles.compactTitle}
          >
            {recipe.name}
          </AppText>
          {recipe.categoryName || time ? (
            <View style={styles.compactMetaRow}>
              {recipe.categoryName ? (
                <AppText
                  variant="caption"
                  tone="primary"
                  numberOfLines={1}
                  style={styles.compactCategory}
                >
                  {recipe.categoryName}
                </AppText>
              ) : null}
              {recipe.categoryName && time ? (
                <AppText
                  variant="caption"
                  tone="muted"
                  style={styles.compactDot}
                >
                  ·
                </AppText>
              ) : null}
              {time ? (
                <View style={styles.compactMetaItem}>
                  <AppIcon name="time-outline" size={12} tone="muted" />
                  <AppText
                    variant="caption"
                    tone="muted"
                    numberOfLines={1}
                    style={styles.compactMetaText}
                  >
                    {time}
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}
          {difficulty && diffKey && difficultyTone ? (
            <View style={styles.compactDifficultyRow}>
              <View
                style={[
                  styles.compactDifficultyPill,
                  {
                    backgroundColor: difficultyColors[diffKey].background,
                    borderColor: difficultyColors[diffKey].border,
                  },
                ]}
              >
                <AppIcon
                  name="flame-outline"
                  size={11}
                  color={difficultyColors[diffKey].accent}
                />
                <AppText
                  variant="caption"
                  style={[
                    styles.compactDifficultyText,
                    { color: difficultyColors[diffKey].text },
                  ]}
                >
                  {difficulty}
                </AppText>
              </View>
            </View>
          ) : null}
        </View>
        <View style={styles.compactFavSpacer} />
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
          styles.compactFavBtn,
          pressed ? styles.favPressed : null,
        ]}
      >
        <AppIcon
          name={favorited ? "heart-dislike-outline" : "heart-outline"}
          size={18}
          tone={favorited ? "muted" : "default"}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    position: "relative",
  },
  pressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  favPressed: {
    transform: [{ scale: 0.92 }],
  },
  compactCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xs,
    borderRadius: radius.md,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  compactImage: {
    width: 68,
    height: 68,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  compactBody: {
    flex: 1,
    gap: 3,
    justifyContent: "center",
  },
  compactTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  compactMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  compactMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  compactDot: {
    fontSize: 12,
    lineHeight: 16,
  },
  compactCategory: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    flexShrink: 1,
  },
  compactMetaText: {
    fontSize: 12,
    lineHeight: 16,
  },
  compactDifficultyRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 1,
  },
  compactDifficultyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  compactDifficultyText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "600",
  },
  compactFavSpacer: {
    width: 36,
  },
  compactFavBtn: {
    position: "absolute",
    right: spacing.sm,
    top: "50%",
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
});
