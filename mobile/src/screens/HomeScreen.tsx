import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { MainTabScreenProps } from "@/app/navigation/types";
import { HomeFeedBody } from "@/features/home/components/HomeFeedBody";
import { HomeFilterHeader } from "@/features/home/components/HomeFilterHeader";
import { HomeTopBar } from "@/features/home/components/HomeTopBar";
import { useHomeScreen } from "@/features/home/hooks/useHomeScreen";
import { colors } from "@/theme/tokens";

export const SEARCH_DEBOUNCE_MS = 350;

export function HomeScreen({ navigation }: MainTabScreenProps<"Home">) {
  const h = useHomeScreen();

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <HomeTopBar onPressSearch={() => navigation.navigate("Search")} />
      <HomeFeedBody
        supabase={h.supabase}
        pantryOnly={h.pantryOnly}
        pantryState={h.pantryState}
        search={h.search}
        hasFilters={h.hasFilters}
        refreshing={h.refreshing}
        onRefresh={h.handleRefresh}
        onRetryPantry={h.retryPantry}
        onExitPantry={() => h.setPantrySelected(false)}
        onResetFilters={h.resetFilters}
        onSelectRecipe={(slug) => navigation.navigate("RecipeDetail", { slug })}
        header={
          <HomeFilterHeader
            categories={h.categories}
            signedIn={h.signedIn}
            pantryOnly={h.pantryOnly}
            selectedCategorySlug={h.filters.categorySlug}
            hasFilters={h.hasFilters}
            loading={h.pantryOnly ? h.pantryState.loading : h.search.loading}
            error={h.pantryOnly ? h.pantryState.error : h.search.error}
            total={h.pantryOnly ? h.pantryState.total : h.search.total}
            onSelectAll={() => {
              h.setPantrySelected(false);
              h.patchFilters({ categorySlug: null });
            }}
            onTogglePantry={() => h.setPantrySelected((v) => !v)}
            onSelectCategory={(categorySlug) =>
              h.patchFilters({ categorySlug })
            }
            onResetFilters={h.resetFilters}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
