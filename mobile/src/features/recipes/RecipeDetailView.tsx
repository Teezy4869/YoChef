import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/types";
import { NoticeModal } from "@/components/NoticeModal";
import { timeLabel } from "@/features/recipes/format";
import { MissingIngredientsModal } from "@/features/recipes/MissingIngredientsModal";
import { RecipeDetailFooter } from "@/features/recipes/RecipeDetailFooter";
import { RecipeDetailHeader } from "@/features/recipes/RecipeDetailHeader";
import { RecipeIngredientsSection } from "@/features/recipes/RecipeIngredientsSection";
import { RecipeStepsSection } from "@/features/recipes/RecipeStepsSection";
import { RecipeStickyCookBar } from "@/features/recipes/RecipeStickyCookBar";
import type { RecipeDetail } from "@/features/recipes/types";
import { useRecipeDetailScreen } from "@/features/recipes/useRecipeDetailScreen";
import { colors, spacing } from "@/theme/tokens";

type Props = {
  recipe: RecipeDetail;
  imageUri: string | null;
  onCook: (servings: number) => void;
};

/** Full recipe detail view rendered once the recipe has loaded. */
export function RecipeDetailView({ recipe, imageUri, onCook }: Props) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const d = useRecipeDetailScreen(recipe, onCook);
  const time = timeLabel(recipe.prepTimeMinutes, recipe.cookTimeMinutes);
  const hasStickyBar = recipe.steps.length > 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (hasStickyBar ? 112 : spacing.xxxl) + insets.bottom },
        ]}
        testID="recipe-detail"
      >
        <RecipeDetailHeader
          recipe={recipe}
          imageUri={imageUri}
          topInset={insets.top}
          canGoBack={navigation.canGoBack()}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.bodyStack}>
          <RecipeIngredientsSection
            recipe={recipe}
            servings={d.servings}
            base={d.base}
            canScale={d.canScale}
            availability={d.availability?.lines}
            shopError={d.shopError}
            onDecrementServings={d.decrementServings}
            onIncrementServings={d.incrementServings}
            onResetServings={d.resetServings}
            addedToShopping={d.addedToShopping}
            onAddMissing={d.userId ? d.addSingleMissing : undefined}
            onAddToPantry={d.userId ? d.addSingleToPantry : undefined}
            addingToPantry={d.addingToPantry}
            onPantryChanged={d.reloadPantry}
            onAddAllToPantry={
              d.userId ? d.addAllToPantry : () => navigation.navigate("SignIn")
            }
          />
          <RecipeStepsSection recipeId={recipe.id} steps={recipe.steps} />
          <RecipeDetailFooter recipeId={recipe.id} source={recipe.source} />
        </View>
      </ScrollView>

      {hasStickyBar ? (
        <RecipeStickyCookBar
          stepCount={recipe.steps.length}
          canScale={d.canScale}
          servings={d.servings}
          time={time}
          bottomInset={insets.bottom}
          onStartCook={d.handleStartCook}
        />
      ) : null}

      <NoticeModal text={d.notice} setText={d.setNotice} />
      <MissingIngredientsModal
        visible={d.showMissingModal}
        availability={d.availability}
        addingMissing={d.addingMissing}
        addingToPantry={d.addingToPantry}
        onClose={() => d.setShowMissingModal(false)}
        onContinueCook={() => {
          d.setShowMissingModal(false);
          onCook(d.servings);
        }}
        onAddAllMissing={d.addAllMissingAndClose}
        onAddAllToPantry={d.addAllToPantryAndCook}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  root: { flex: 1, backgroundColor: colors.background },
  content: { gap: spacing.md },
  bodyStack: { paddingHorizontal: spacing.lg, gap: spacing.md },
});
