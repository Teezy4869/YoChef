import { RefreshControl } from "react-native";

import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { ListRowSkeleton } from "@/components/Skeleton";
import { PantryTab } from "@/features/pantry/components/PantryTab";
import { useShoppingScreen } from "@/features/shopping/hooks/useShoppingScreen";
import { colors } from "@/theme/tokens";

import { ShoppingHeader } from "./ShoppingHeader";
import { ShoppingListTab } from "./ShoppingListTab";

export function ShoppingView({ userId }: { userId: string }) {
  const s = useShoppingScreen(userId);

  if (s.segment === "shopping" && s.list.loading) {
    return (
      <Screen scroll={false} padding="compact" testID="shopping-loading">
        <ListRowSkeleton count={4} />
      </Screen>
    );
  }
  if (s.segment === "shopping" && s.list.error && s.list.items.length === 0) {
    return (
      <Screen centered testID="shopping-error">
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được danh sách đi chợ"
          message={s.list.error}
          action={
            <Button title="Thử lại" icon="refresh" onPress={s.list.reload} />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen
      testID="shopping"
      refreshControl={
        <RefreshControl
          refreshing={s.refreshing}
          onRefresh={s.handleRefresh}
          tintColor={colors.primary}
        />
      }
    >
      <ShoppingHeader
        segment={s.segment}
        toBuyCount={s.toBuy.length}
        pantryCount={s.pantry.items.length}
        onSelectSegment={s.setSegment}
        onOpenAdd={() =>
          s.segment === "shopping"
            ? s.setShowAddSheet(true)
            : s.setShowPantryAddSheet(true)
        }
      />

      {s.segment === "pantry" ? (
        <PantryTab
          pantry={s.pantry}
          addSheetOpen={s.showPantryAddSheet}
          onOpenAddSheet={() => s.setShowPantryAddSheet(true)}
          onCloseAddSheet={() => s.setShowPantryAddSheet(false)}
        />
      ) : (
        <ShoppingListTab
          list={s.list}
          toBuy={s.toBuy}
          bought={s.bought}
          addSheetOpen={s.showAddSheet}
          onOpenAddSheet={() => s.setShowAddSheet(true)}
          onCloseAddSheet={() => s.setShowAddSheet(false)}
          onMovedToPantry={s.reloadAll}
        />
      )}
    </Screen>
  );
}
