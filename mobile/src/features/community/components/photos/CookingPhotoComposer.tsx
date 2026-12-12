import { StyleSheet, View } from "react-native";

import { AppImage } from "@/components/AppImage";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { colors, radius, spacing } from "@/theme/tokens";

import { CAPTION_MAX } from "@/features/community/api/cookingPhotosApi";
import type { PhotoSource, PickedPhoto } from "@/features/community/utils/pickCookingPhoto";

const captionLength = (text: string) => Array.from(text.trim()).length;

type CookingPhotoComposerProps = {
  signedIn: boolean;
  picked: PickedPhoto | null;
  caption: string;
  busy: boolean;
  onSignIn: () => void;
  onChoose: (source: PhotoSource) => void;
  onChangeCaption: (text: string) => void;
  onPost: () => void;
  onDiscard: () => void;
};

/** Upload controls and caption composer for adding a cooking photo. */
export function CookingPhotoComposer({
  signedIn,
  picked,
  caption,
  busy,
  onSignIn,
  onChoose,
  onChangeCaption,
  onPost,
  onDiscard,
}: CookingPhotoComposerProps) {
  if (!signedIn) {
    return (
      <Button
        title="Đăng nhập để đăng ảnh"
        variant="secondary"
        icon="camera-outline"
        fullWidth={false}
        onPress={onSignIn}
      />
    );
  }

  if (picked) {
    const length = captionLength(caption);
    const captionError =
      length > CAPTION_MAX ? `Chú thích tối đa ${CAPTION_MAX} ký tự.` : null;

    return (
      <View style={styles.composer} testID="photo-composer">
        <AppImage
          uri={picked.uri}
          style={styles.preview}
          accessibilityLabel="Ảnh sắp đăng"
        />
        <TextField
          label="Chú thích (không bắt buộc)"
          value={caption}
          onChangeText={onChangeCaption}
          editable={!busy}
          error={captionError}
          hint={`${length}/${CAPTION_MAX}`}
        />
        <View style={styles.actions}>
          <Button
            title="Đăng ảnh"
            icon="cloud-upload-outline"
            fullWidth={false}
            loading={busy}
            disabled={busy || captionError !== null}
            onPress={onPost}
          />
          <Button
            title="Bỏ ảnh này"
            variant="ghost"
            fullWidth={false}
            disabled={busy}
            onPress={onDiscard}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.actions}>
      <Button
        title="Chụp ảnh"
        icon="camera-outline"
        variant="secondary"
        size="sm"
        fullWidth={false}
        disabled={busy}
        onPress={() => onChoose("camera")}
      />
      <Button
        title="Chọn từ thư viện"
        icon="images-outline"
        variant="secondary"
        size="sm"
        fullWidth={false}
        disabled={busy}
        onPress={() => onChoose("library")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  preview: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
