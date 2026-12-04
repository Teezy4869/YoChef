import { Modal, Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppImage } from "@/components/AppImage";
import { AppText } from "@/components/AppText";
import { radius, spacing, touchTarget } from "@/theme/tokens";

export type LightboxPhoto = {
  url: string;
  caption: string | null;
  author: string;
};

/** Fullscreen modal preview for a selected cooking photo. */
export function CookingPhotoLightbox({
  photo,
  onClose,
}: {
  photo: LightboxPhoto;
  onClose: () => void;
}) {
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID="photo-lightbox"
    >
      <View style={styles.lightboxBackdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng ảnh"
          onPress={onClose}
          style={styles.lightboxClose}
        >
          <AppIcon name="close" size={24} tone="onPrimary" />
        </Pressable>
        <AppImage
          uri={photo.url}
          contentFit="contain"
          style={styles.lightboxImage}
          accessibilityLabel={photo.caption ?? photo.author}
        />
        <View style={styles.lightboxCaption}>
          {photo.caption ? (
            <AppText tone="onPrimary" align="center">
              {photo.caption}
            </AppText>
          ) : null}
          <AppText
            variant="caption"
            style={styles.lightboxAuthor}
            align="center"
          >
            {photo.author}
          </AppText>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 16, 14, 0.94)",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  lightboxClose: {
    alignSelf: "flex-end",
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxImage: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: "transparent",
  },
  lightboxCaption: { gap: spacing.xxs },
  lightboxAuthor: { color: "rgba(255,255,255,0.75)" },
});
