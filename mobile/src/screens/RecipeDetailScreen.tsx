import { ActivityIndicator } from "react-native";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { coverUrl } from "@/features/recipes/api/recipeApi";
import { RecipeDetailView } from "@/features/recipes/components/detail/RecipeDetailView";
import { useRecipeDetail } from "@/features/recipes/hooks/useRecipeDetail";
import { useSupabase } from "@/lib/supabase";
import { colors } from "@/theme/tokens";

export function RecipeDetailScreen({
  route,
  navigation,
}: RootStackScreenProps<"RecipeDetail">) {
  const supabase = useSupabase();
  const { loading, error, recipe, notFound, retry } = useRecipeDetail(
    supabase,
    route.params.slug,
  );

  if (loading) {
    return (
      <Screen centered testID="recipe-detail-loading">
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel="Đang tải công thức"
        />
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen centered testID="recipe-detail-error">
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được công thức"
          message={error}
          action={
            <>
              <Button title="Thử lại" icon="refresh" onPress={retry} />
              {navigation.canGoBack() ? (
                <Button
                  title="Quay lại"
                  variant="ghost"
                  onPress={() => navigation.goBack()}
                />
              ) : null}
            </>
          }
        />
      </Screen>
    );
  }
  if (notFound || !recipe) {
    return (
      <Screen centered testID="recipe-detail-notfound">
        <EmptyState
          icon="restaurant-outline"
          tone="muted"
          title="Không tìm thấy công thức"
          message="Công thức này không tồn tại hoặc chưa được công bố."
          action={
            navigation.canGoBack() ? (
              <Button
                title="Quay lại"
                variant="secondary"
                onPress={() => navigation.goBack()}
              />
            ) : undefined
          }
        />
      </Screen>
    );
  }
  // Mounted only once the recipe exists, so servings can start from its default.
  return (
    <RecipeDetailView
      recipe={recipe}
      imageUri={coverUrl(supabase, recipe.coverImagePath)}
      onCook={(servings) =>
        navigation.navigate("CookingMode", { slug: recipe.slug, servings })
      }
    />
  );
}
