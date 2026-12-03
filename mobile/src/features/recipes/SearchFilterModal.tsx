import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { foldVi, type CatalogIngredient } from "@/features/pantry/pantryApi";
import {
  colors,
  radius,
  spacing,
  touchTarget,
  typography,
} from "@/theme/tokens";

import {
  DIFFICULTY_LABEL,
  EMPTY_ADVANCED_FILTERS,
  RATING_OPTIONS,
  SERVINGS_RANGE_OPTIONS,
  SORT_OPTIONS,
  TIME_RANGE_OPTIONS,
  type AdvancedSearchFilters,
  type Category,
  type Difficulty,
  type IngredientChip,
} from "./types";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
const MAX_SUGGESTIONS = 6;

function toggleInArray<T>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((x) => x !== item)
    : [...list, item];
}

function IngredientPickerSection({
  title,
  placeholder,
  selected,
  blockedIds,
  tone,
  ingredients,
  onAdd,
  onRemove,
  testIDPrefix,
}: {
  title: string;
  placeholder: string;
  selected: IngredientChip[];
  blockedIds: Set<string>;
  tone: "primary" | "danger";
  ingredients: CatalogIngredient[];
  onAdd: (chip: IngredientChip) => void;
  onRemove: (id: string) => void;
  testIDPrefix: string;
}) {
  const [term, setTerm] = useState("");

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

export type SearchFilterModalProps = {
  visible: boolean;
  initialFilters: AdvancedSearchFilters;
  categories: Category[];
  ingredients: CatalogIngredient[];
  signedIn: boolean;
  onClose: () => void;
  onApply: (next: AdvancedSearchFilters) => void;
};

export function SearchFilterModal(props: SearchFilterModalProps) {
  if (!props.visible) return null;
  return <SearchFilterSheet {...props} />;
}

function SearchFilterSheet({
  initialFilters,
  categories,
  ingredients,
  signedIn,
  onClose,
  onApply,
}: SearchFilterModalProps) {
  const [draft, setDraft] = useState<AdvancedSearchFilters>(initialFilters);

  const blockedIds = useMemo(() => {
    const s = new Set<string>();
    for (const i of draft.includeIngredients) s.add(i.id);
    for (const i of draft.excludeIngredients) s.add(i.id);
    return s;
  }, [draft.includeIngredients, draft.excludeIngredients]);

  const handleReset = () => {
    setDraft((prev) => ({
      ...EMPTY_ADVANCED_FILTERS,
      query: prev.query,
    }));
  };

  return (
    <BottomSheetModal
      visible
      title="Bộ lọc tìm kiếm"
      subtitle="Kết hợp nhiều tiêu chí để tìm đúng món bạn cần"
      onClose={onClose}
      testID="search-filter-modal"
      footer={
        <View style={styles.footerRow}>
          <View style={styles.footerBtn}>
            <Button
              title="Đặt lại"
              variant="secondary"
              onPress={handleReset}
              testID="filter-reset-btn"
            />
          </View>
          <View style={styles.footerBtn}>
            <Button
              title="Áp dụng"
              onPress={() => onApply(draft)}
              testID="filter-apply-btn"
            />
          </View>
        </View>
      }
    >
      <View style={styles.section}>
        <AppText variant="label">Sắp xếp theo</AppText>
        <View style={styles.wrapRow}>
          {SORT_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              selected={draft.sortBy === opt.value}
              onPress={() => setDraft((d) => ({ ...d, sortBy: opt.value }))}
            />
          ))}
        </View>
      </View>

      {categories.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="label">Danh mục (chọn nhiều)</AppText>
          <View style={styles.wrapRow}>
            {categories.map((cat) => (
              <Chip
                key={cat.slug}
                label={cat.name}
                selected={draft.categorySlugs.includes(cat.slug)}
                onPress={() =>
                  setDraft((d) => ({
                    ...d,
                    categorySlugs: toggleInArray(d.categorySlugs, cat.slug),
                  }))
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText variant="label">Độ khó (chọn nhiều)</AppText>
        <View style={styles.wrapRow}>
          {DIFFICULTIES.map((diff) => (
            <Chip
              key={diff}
              label={DIFFICULTY_LABEL[diff]}
              icon="flame-outline"
              selected={draft.difficulties.includes(diff)}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  difficulties: toggleInArray(d.difficulties, diff),
                }))
              }
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label">Tổng thời gian nấu</AppText>
        <View style={styles.wrapRow}>
          {TIME_RANGE_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              icon="time-outline"
              selected={draft.timeRange === opt.value}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  timeRange: d.timeRange === opt.value ? null : opt.value,
                }))
              }
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="label">Khẩu phần mặc định</AppText>
        <View style={styles.wrapRow}>
          {SERVINGS_RANGE_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              icon="people-outline"
              selected={draft.servingsRange === opt.value}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  servingsRange:
                    d.servingsRange === opt.value ? null : opt.value,
                }))
              }
            />
          ))}
        </View>
      </View>

      <IngredientPickerSection
        title="Phải có nguyên liệu (đủ tất cả)"
        placeholder="Nhập tên nguyên liệu muốn có..."
        selected={draft.includeIngredients}
        blockedIds={blockedIds}
        tone="primary"
        ingredients={ingredients}
        testIDPrefix="include-ing"
        onAdd={(chip) =>
          setDraft((d) => ({
            ...d,
            includeIngredients: [...d.includeIngredients, chip],
          }))
        }
        onRemove={(id) =>
          setDraft((d) => ({
            ...d,
            includeIngredients: d.includeIngredients.filter((x) => x.id !== id),
          }))
        }
      />

      <IngredientPickerSection
        title="Tránh nguyên liệu (dị ứng / không thích)"
        placeholder="Nhập tên nguyên liệu cần loại trừ..."
        selected={draft.excludeIngredients}
        blockedIds={blockedIds}
        tone="danger"
        ingredients={ingredients}
        testIDPrefix="exclude-ing"
        onAdd={(chip) =>
          setDraft((d) => ({
            ...d,
            excludeIngredients: [...d.excludeIngredients, chip],
          }))
        }
        onRemove={(id) =>
          setDraft((d) => ({
            ...d,
            excludeIngredients: d.excludeIngredients.filter((x) => x.id !== id),
          }))
        }
      />

      <View style={styles.section}>
        <AppText variant="label">Đánh giá & Video</AppText>
        <View style={styles.wrapRow}>
          {RATING_OPTIONS.map((score) => (
            <Chip
              key={score}
              label={`Từ ${score.toFixed(1)}★`}
              icon="star"
              iconTone="star"
              selected={draft.minRating === score}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  minRating: d.minRating === score ? null : score,
                }))
              }
            />
          ))}
          <Chip
            label="Có video hướng dẫn"
            icon="play-circle-outline"
            selected={draft.hasVideo}
            onPress={() => setDraft((d) => ({ ...d, hasVideo: !d.hasVideo }))}
          />
        </View>
      </View>

      {signedIn ? (
        <View style={styles.section}>
          <AppText variant="label">Từ tủ lạnh của bạn</AppText>
          <View style={styles.wrapRow}>
            <Chip
              label="Ưu tiên món khớp tủ lạnh"
              icon="snow-outline"
              selected={draft.pantryMode === "boost"}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  pantryMode: d.pantryMode === "boost" ? null : "boost",
                }))
              }
            />
            <Chip
              label="Chỉ món đủ 100%"
              icon="checkmark-circle-outline"
              selected={draft.pantryMode === "full_only"}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  pantryMode: d.pantryMode === "full_only" ? null : "full_only",
                }))
              }
            />
          </View>
        </View>
      ) : null}
    </BottomSheetModal>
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
  footerRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  footerBtn: {
    flex: 1,
  },
});
