import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { CommentSection } from "@/features/community/components/comments/CommentSection";
import { CookingPhotoSection } from "@/features/community/components/photos/CookingPhotoSection";
import { NutritionSection } from "@/features/nutrition/components/NutritionSection";
import { RatingSection } from "@/features/ratings/components/RatingSection";
import { joinMeta } from "@/features/recipes/utils/format";
import type { RecipeSource } from "@/features/recipes/types";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

type Props = {
  recipeId: string;
  source: RecipeSource | null;
};

/** Nutrition, community (ratings, cooking photos, comments), and source attribution for RecipeDetailScreen. */
export function RecipeDetailFooter({ recipeId, source }: Props) {
  return (
    <>
      <View style={styles.sectionCard}>
        <NutritionSection recipeId={recipeId} />
      </View>

      <View style={styles.sectionCard}>
        <RatingSection recipeId={recipeId} />
      </View>

      <View style={styles.sectionCard}>
        <CookingPhotoSection recipeId={recipeId} />
      </View>

      <View style={styles.sectionCard}>
        <CommentSection recipeId={recipeId} />
      </View>

      {source ? (
        <View style={styles.sourceBox} testID="recipe-source">
          <AppIcon name="book-outline" size={16} tone="muted" />
          <View style={styles.sourceCopy}>
            <AppText variant="caption" tone="muted">
              {`Nguồn: ${joinMeta([source.title, source.compiler, source.publicationYear?.toString()])}`}
            </AppText>
            {source.usageNote ? (
              <AppText variant="caption" tone="muted">
                {source.usageNote}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  sourceBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  sourceCopy: { flex: 1, gap: spacing.xxs },
});
