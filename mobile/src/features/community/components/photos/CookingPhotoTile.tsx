import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppImage } from "@/components/AppImage";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { colors, radius, spacing } from "@/theme/tokens";
import type { CookingPhoto } from "@/features/community/api/cookingPhotosApi";
import { ReportButton } from "@/features/community/components/reports/ReportButton";

import type { LightboxPhoto } from "./CookingPhotoLightbox";

type CookingPhotoTileProps = {
  photo: CookingPhoto;
  userId: string | null;
  confirming: boolean;
  busy: boolean;
  onOpenLightbox: (lightbox: LightboxPhoto) => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

/** Single cooking photo grid tile with author, pending status, and owner/report actions. */
export function CookingPhotoTile({
  photo: p,
  userId,
  confirming,
  busy,
  onOpenLightbox,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: CookingPhotoTileProps) {
  const mine = p.userId === userId;
  const author = p.authorName ?? "Người dùng YoChef";
  const label = [p.caption, `Ảnh của ${p.authorName ?? "người dùng YoChef"}`]
    .filter(Boolean)
    .join(". ");

  return (
    <View style={styles.tile} testID="photo-tile">
      {p.url ? (
        <Pressable
          style={styles.photoButton}
          accessibilityRole="button"
          accessibilityLabel={`Xem lớn ${label}`}
          onPress={() =>
            onOpenLightbox({ url: p.url!, caption: p.caption, author })
          }
        >
          <AppImage
            uri={p.url}
            style={styles.photo}
            accessibilityLabel={label}
            fallbackIcon="image-outline"
            fallbackText="Không tải được ảnh"
          />
        </Pressable>
      ) : (
        <View
          style={[styles.photo, styles.missing]}
          accessible
          accessibilityLabel={label}
        >
          <AppIcon name="image-outline" size={24} tone="muted" />
          <AppText variant="caption" tone="muted" align="center">
            Không tải được ảnh
          </AppText>
        </View>
      )}
      {p.caption ? <AppText variant="caption">{p.caption}</AppText> : null}
      <AppText variant="caption" tone="muted">
        {author}
      </AppText>
      {mine && p.status === "pending" ? (
        <View style={styles.pendingBadge}>
          <AppText variant="caption" tone="primary">
            Đang chờ duyệt
          </AppText>
        </View>
      ) : null}
      {mine && confirming ? (
        <View style={styles.actions}>
          <Button
            title="Xóa"
            variant="danger"
            size="sm"
            fullWidth={false}
            loading={busy}
            disabled={busy}
            onPress={onConfirmDelete}
          />
          <Button
            title="Không xóa"
            variant="ghost"
            size="sm"
            fullWidth={false}
            disabled={busy}
            onPress={onCancelDelete}
          />
        </View>
      ) : mine ? (
        <Button
          title="Xóa ảnh"
          variant="ghost"
          size="sm"
          fullWidth={false}
          disabled={busy}
          onPress={onRequestDelete}
        />
      ) : userId ? (
        <ReportButton userId={userId} table="cooking_photos" targetId={p.id} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: "47%", gap: spacing.xxs },
  photoButton: { width: "100%" },
  photo: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  missing: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
    gap: spacing.xs,
  },
  pendingBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
