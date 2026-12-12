import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { SearchActiveTagsBar } from "@/features/search/components/SearchActiveTagsBar";
import { SearchFilterModal } from "@/features/search/components/SearchFilterModal";
import { SearchIdleSection } from "@/features/search/components/SearchIdleSection";
import { SearchResultsList } from "@/features/search/components/SearchResultsList";
import { SearchSuggestionsBox } from "@/features/search/components/SearchSuggestionsBox";
import { SearchTopBar } from "@/features/search/components/SearchTopBar";
import { useSearchScreen } from "@/features/search/hooks/useSearchScreen";
import { colors } from "@/theme/tokens";

export function SearchScreen({
  navigation,
  route,
}: RootStackScreenProps<"Search">) {
  const s = useSearchScreen(route.params);

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <SearchTopBar
        query={s.filters.query}
        activeFilterCount={s.activeFilterCount}
        onBack={() => navigation.goBack()}
        onChangeQuery={(q) => s.setQuery(q, true)}
        onClearQuery={() => s.setQuery("", false)}
        onFocusInput={() => s.setInputFocused(true)}
        onSubmit={() => s.commitQuery(s.filters.query)}
        onOpenFilter={s.openFilterModal}
      />

      {s.showSuggestions ? (
        <SearchSuggestionsBox
          suggestions={s.suggestions}
          onSelect={s.commitQuery}
        />
      ) : null}

      <SearchResultsList
        supabase={s.supabase}
        search={s.search}
        hasCriteria={s.hasCriteria}
        pantryMode={s.filters.pantryMode}
        refreshing={s.refreshing}
        onRefresh={s.handleRefresh}
        onResetAll={s.resetAll}
        onOpenFilter={() => s.setFilterModalOpen(true)}
        onSelectRecipe={(slug) => navigation.navigate("RecipeDetail", { slug })}
        topHeader={
          <>
            <SearchActiveTagsBar
              tags={s.activeTags}
              onClearAll={s.clearFiltersOnly}
            />
            {!s.hasCriteria ? (
              <SearchIdleSection
                history={s.history}
                total={s.search.total}
                loading={s.search.loading}
                error={s.search.error}
                onSelectTerm={s.commitQuery}
                onRemoveHistory={s.removeHistoryTerm}
                onClearHistory={s.clearAllHistory}
                onApplyQuickFilter={s.patchFilters}
              />
            ) : null}
          </>
        }
      />

      <SearchFilterModal
        visible={s.filterModalOpen}
        initialFilters={s.filters}
        categories={s.categories}
        ingredients={s.ingredients}
        signedIn={s.signedIn}
        onClose={() => s.setFilterModalOpen(false)}
        onApply={s.applyFilters}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
