import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import type { RootStackParamList } from "@/app/navigation/types";
import { useAuth } from "@/features/auth/stores/AuthProvider";
import { useFavorites } from "@/features/favorites/stores/FavoritesProvider";
import { triggerHaptic } from "@/lib/haptics";

import { joinMeta, servingsLabel, timeLabel } from "@/features/recipes/utils/format";
import { RecipeCardCompact } from "./RecipeCardCompact";
import { RecipeCardDefault } from "./RecipeCardDefault";
import {
  DIFFICULTY_LABEL,
  DIFFICULTY_TONE,
  type RecipeSummary,
} from "@/features/recipes/types";

/** Recipe summary card supporting default and compact layouts with favorite toggling. */
export function RecipeCard({
  recipe,
  imageUri,
  pantryBadge,
  pantryTone = "info",
  variant = "default",
  onPress,
}: {
  recipe: RecipeSummary;
  imageUri: string | null;
  pantryBadge?: string;
  pantryTone?: "success" | "info";
  variant?: "default" | "compact";
  onPress: () => void;
}) {
  const { status } = useAuth();
  const { isFavorite, toggle } = useFavorites();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const favorited = status === "signedIn" && isFavorite(recipe.id);

  const time = timeLabel(recipe.prepTimeMinutes, recipe.cookTimeMinutes);
  const servings = servingsLabel(recipe.defaultServings);
  const difficulty = recipe.difficulty
    ? DIFFICULTY_LABEL[recipe.difficulty]
    : null;
  const difficultyTone = recipe.difficulty
    ? DIFFICULTY_TONE[recipe.difficulty]
    : null;
  const meta = joinMeta([time, servings, difficulty]);

  const handleToggleFavorite = () => {
    triggerHaptic("light");
    if (status !== "signedIn") {
      navigation.navigate("SignIn");
      return;
    }
    void toggle(recipe.id);
  };

  if (variant === "compact") {
    return (
      <RecipeCardCompact
        recipe={recipe}
        imageUri={imageUri}
        time={time}
        difficulty={difficulty}
        difficultyTone={difficultyTone}
        meta={meta}
        favorited={favorited}
        onPress={onPress}
        onToggleFavorite={handleToggleFavorite}
      />
    );
  }

  return (
    <RecipeCardDefault
      recipe={recipe}
      imageUri={imageUri}
      pantryBadge={pantryBadge}
      pantryTone={pantryTone}
      time={time}
      servings={servings}
      difficulty={difficulty}
      meta={meta}
      favorited={favorited}
      onPress={onPress}
      onToggleFavorite={handleToggleFavorite}
    />
  );
}
