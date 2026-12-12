import { ActivityIndicator } from "react-native";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { useRecipeDetail } from "@/features/recipes/hooks/useRecipeDetail";
import { useSupabase } from "@/lib/supabase";
import { colors } from "@/theme/tokens";
import { CookingView } from "@/features/cooking/components/CookingView";

export function CookingModeScreen({
  route,
  navigation,
}: RootStackScreenProps<"CookingMode">) {
  const supabase = useSupabase();
  const { loading, error, recipe, notFound, retry } = useRecipeDetail(
    supabase,
    route.params.slug,
  );

  if (loading) {
    return (
      <Screen centered testID="cooking-loading">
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
      <Screen centered testID="cooking-error">
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được công thức"
          message={error}
          action={<Button title="Thử lại" icon="refresh" onPress={retry} />}
        />
      </Screen>
    );
  }
  if (notFound || !recipe || recipe.steps.length === 0) {
    return (
      <Screen centered testID="cooking-empty">
        <EmptyState
          icon="restaurant-outline"
          tone="muted"
          title="Chưa thể nấu theo công thức này"
          message="Công thức không tồn tại, chưa công bố hoặc chưa có các bước thực hiện."
          action={
            <Button
              title="Quay lại"
              variant="secondary"
              onPress={() => navigation.goBack()}
            />
          }
        />
      </Screen>
    );
  }
  return (
    <CookingView
      recipe={recipe}
      servings={route.params.servings}
      onExit={() => navigation.goBack()}
    />
  );
}
