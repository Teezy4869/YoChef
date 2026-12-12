import { BottomSheetModal } from "@/components/BottomSheetModal";
import { IngredientRows } from "@/features/recipes/components/detail/IngredientRows";
import type { IngredientLine } from "@/features/recipes/types";

type Props = {
  visible: boolean;
  ingredients: IngredientLine[];
  defaultServings: number | null;
  servings: number;
  onClose: () => void;
};

/** Bottom sheet displaying scaled recipe ingredients during cooking mode. */
export function CookingIngredientsSheet({
  visible,
  ingredients,
  defaultServings,
  servings,
  onClose,
}: Props) {
  return (
    <BottomSheetModal
      visible={visible}
      title="Nguyên liệu cần dùng"
      subtitle={`Cho ${servings} người`}
      onClose={onClose}
      testID="cooking-ingredients"
    >
      <IngredientRows
        ingredients={ingredients}
        defaultServings={defaultServings}
        servings={servings}
      />
    </BottomSheetModal>
  );
}
