import type { Dispatch, SetStateAction } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import {
  DIFFICULTY_LABEL,
  RATING_OPTIONS,
  SERVINGS_RANGE_OPTIONS,
  SORT_OPTIONS,
  TIME_RANGE_OPTIONS,
  type AdvancedSearchFilters,
  type Category,
  type Difficulty,
} from "@/features/recipes/types";
import { spacing } from "@/theme/tokens";

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

// Hàm tiện ích bật/tắt 1 phần tử trong mảng (dùng cho các nhóm chọn nhiều như danh mục, độ khó).
function toggleInArray<T>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((x) => x !== item)
    : [...list, item];
}

type SetDraft = Dispatch<SetStateAction<AdvancedSearchFilters>>;

/** Nhóm chip lọc phía trên: Sắp xếp, Danh mục (chọn nhiều), Độ khó (chọn nhiều), Thời gian & Khẩu phần (chọn 1). */
export function SearchPrimaryFilterSections({
  draft,
  categories,
  setDraft,
}: {
  draft: AdvancedSearchFilters;
  categories: Category[];
  setDraft: SetDraft;
}) {
  return (
    <>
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
          <AppText variant="label">Danh mục</AppText>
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
        <AppText variant="label">Độ khó</AppText>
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
    </>
  );
}

/** Nhóm chip lọc phía dưới: Đánh giá tối thiểu, Có video, và Chế độ tủ lạnh (chỉ hiện khi đã đăng nhập). */
export function SearchSecondaryFilterSections({
  draft,
  signedIn,
  setDraft,
}: {
  draft: AdvancedSearchFilters;
  signedIn: boolean;
  setDraft: SetDraft;
}) {
  return (
    <>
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
    </>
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
});
