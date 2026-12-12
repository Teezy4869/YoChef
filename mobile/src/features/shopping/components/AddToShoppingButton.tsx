import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/types";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { NoticeModal } from "@/components/NoticeModal";
import { useAuth } from "@/features/auth/stores/AuthProvider";
import { removeRanOut } from "@/features/pantry/api/pantryApi";
import type { RecipeDetail } from "@/features/recipes/types";
import { triggerHaptic } from "@/lib/haptics";
import { useSupabase } from "@/lib/supabase";
import { spacing } from "@/theme/tokens";

import { addRecipe } from "@/features/shopping/api/shoppingApi";

/** Adds the recipe's ingredients, at the servings on screen, to the shopping list; those kept without an amount leave the pantry. */
export function AddToShoppingButton({
  recipe,
  servings,
  onPantryChanged,
}: {
  recipe: RecipeDetail;
  servings: number;
  onPantryChanged: () => void;
}) {
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (recipe.ingredients.length === 0) return null;

  const press = async () => {
    if (status !== "signedIn" || !session) {
      navigation.navigate("SignIn");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const added = await addRecipe(
        supabase,
        session.user.id,
        recipe,
        servings,
      );
      const ranOut = await removeRanOut(
        supabase,
        session.user.id,
        recipe.ingredients,
      );
      if (ranOut > 0) onPantryChanged();
      triggerHaptic("success");
      setNotice(
        (added.length > 0
          ? `Đã thêm ${added.length} món vào danh sách đi chợ.`
          : "Các món này đã có trong danh sách đi chợ.") +
          (recipe.ingredients.some((i) => i.isSelfPrepared)
            ? " Không gồm món ghi “Tự chuẩn bị”."
            : "") +
          (ranOut > 0 ? ` Đã bỏ ${ranOut} món “Có sẵn” khỏi tủ lạnh.` : ""),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Có lỗi xảy ra. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root} testID="add-to-shopping">
      <Button
        title={`Thêm vào đi chợ (${servings} người)`}
        icon="basket-outline"
        variant="secondary"
        loading={busy}
        onPress={press}
      />
      {error ? <Banner tone="error" message={error} /> : null}
      <NoticeModal text={notice} setText={setNotice} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
});
