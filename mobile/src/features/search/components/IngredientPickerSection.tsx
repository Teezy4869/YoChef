import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { foldVi, type CatalogIngredient } from "@/features/pantry/api/pantryApi";
import type { IngredientChip } from "@/features/recipes/types";
import {
  colors,
  radius,
  spacing,
  touchTarget,
  typography,
} from "@/theme/tokens";

const MAX_SUGGESTIONS = 6;

type IngredientPickerSectionProps = {
  title: string;
  placeholder: string;
  selected: IngredientChip[];
  blockedIds: Set<string>;
  tone: "primary" | "danger";
  ingredients: CatalogIngredient[];
  onAdd: (chip: IngredientChip) => void;
  onRemove: (id: string) => void;
  testIDPrefix: string;
};

/**
 * Bộ chọn nguyên liệu dạng gõ để gợi ý và gắn chip (dùng chung cho cả 2 mục:
 * "Phải có nguyên liệu" màu chính và "Tránh nguyên liệu" màu cảnh báo).
 */
export function IngredientPickerSection({
  title,
  placeholder,
  selected,
  blockedIds,
  tone,
  ingredients,
  onAdd,
  onRemove,
  testIDPrefix,
}: IngredientPickerSectionProps) {
  // Từ khóa đang gõ trong ô tìm nguyên liệu nội bộ của section này.
  const [term, setTerm] = useState("");

  // Lọc cục bộ trên danh sách `ingredients`:
  // - Bỏ qua nguyên liệu đã nằm trong `blockedIds` (đã chọn ở "phải có" hoặc "tránh").
  // - So khớp không dấu tiếng Việt (`foldVi`) trên cả tên chính và tên gọi khác (`aliases`).
  // - Giới hạn tối đa MAX_SUGGESTIONS (6) gợi ý để giao diện gọn.
  const matches = useMemo(() => {
    const q = foldVi(term);
    if (!q) return [];
    return ingredients
      .filter((ing) => !blockedIds.has(ing.id))
      .filter((ing) => {
        if (foldVi(ing.name).includes(q)) return true;
        return ing.aliases.some((a) => foldVi(a).includes(q));
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [term, ingredients, blockedIds]);

  const isDanger = tone === "danger";

  return (
    <View style={styles.section}>
      <AppText variant="label">{title}</AppText>

      {selected.length > 0 ? (
        <View style={styles.wrapRow}>
          {selected.map((chip) => (
            <Pressable
              key={chip.id}
              accessibilityRole="button"
              accessibilityLabel={`Bỏ ${chip.name}`}
              onPress={() => onRemove(chip.id)}
              style={[
                styles.selectedIngChip,
                isDanger ? styles.ingChipDanger : styles.ingChipPrimary,
              ]}
            >
              <AppText
                variant="caption"
                tone={isDanger ? "danger" : "primary"}
                style={styles.selectedIngText}
              >
                {chip.name}
              </AppText>
              <AppIcon
                name="close-circle"
                size={15}
                tone={isDanger ? "danger" : "primary"}
              />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.ingInputWrap}>
        <AppIcon name="search-outline" size={16} tone="muted" />
        <TextInput
          value={term}
          onChangeText={setTerm}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.ingInput}
          testID={`${testIDPrefix}-input`}
        />
        {term.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa tìm nguyên liệu"
            onPress={() => setTerm("")}
            hitSlop={6}
          >
            <AppIcon name="close-circle" size={16} tone="muted" />
          </Pressable>
        ) : null}
      </View>

      {matches.length > 0 ? (
        <View style={styles.wrapRow}>
          {matches.map((ing) => (
            <Pressable
              key={ing.id}
              accessibilityRole="button"
              accessibilityLabel={`Thêm ${ing.name}`}
              onPress={() => {
                onAdd({ id: ing.id, name: ing.name });
                setTerm("");
              }}
              style={styles.ingSuggestionChip}
              testID={`${testIDPrefix}-option-${ing.slug}`}
            >
              <AppIcon
                name={isDanger ? "remove-circle-outline" : "add-circle-outline"}
                size={15}
                tone={isDanger ? "danger" : "primary"}
              />
              <AppText variant="caption">{ing.name}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.xs,
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  ingInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: touchTarget - 6,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
  },
  ingInput: {
    ...typography.caption,
    fontSize: 14,
    flex: 1,
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  selectedIngChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  ingChipPrimary: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  ingChipDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
  selectedIngText: {
    fontWeight: "600",
  },
  ingSuggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
