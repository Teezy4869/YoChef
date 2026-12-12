import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/types";
import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { useAuth } from "@/features/auth/stores/AuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { triggerHaptic } from "@/lib/haptics";
import { useSupabase } from "@/lib/supabase";
import { colors, spacing } from "@/theme/tokens";

import { CookingPhotoComposer } from "./CookingPhotoComposer";
import {
  CookingPhotoLightbox,
  type LightboxPhoto,
} from "./CookingPhotoLightbox";
import {
  addCookingPhoto,
  deleteCookingPhoto,
  fetchCookingPhotos,
  PHOTOS_PAGE,
  type CookingPhoto,
} from "@/features/community/api/cookingPhotosApi";
import { CookingPhotoTile } from "./CookingPhotoTile";
import {
  pickCookingPhoto,
  type PhotoSource,
  type PickedPhoto,
} from "@/features/community/utils/pickCookingPhoto";

type Loaded = {
  key: string;
  photos: CookingPhoto[];
  hasMore: boolean;
  error: string | null;
};

/** Photos of this recipe by its cooks, newest first; signed-in users add and remove their own. */
export function CookingPhotoSection({ recipeId }: { recipeId: string }) {
  const supabase = useSupabase();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [limit, setLimit] = useState(PHOTOS_PAGE);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const [caption, setCaption] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<LightboxPhoto | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const userKey = `${recipeId}#${userId ?? "guest"}`;
  const key = `${userKey}#${limit}#${attempt}`;

  useEffect(() => {
    let active = true;
    fetchCookingPhotos(supabase, recipeId, limit).then(
      (r) => active && setLoaded({ key, ...r, error: null }),
      (e: unknown) =>
        active &&
        setLoaded({ key, photos: [], hasMore: false, error: getErrorMessage(e) }),
    );
    return () => {
      active = false;
    };
  }, [supabase, recipeId, limit, key]);

  // Keep this user's last photos on screen while a refresh runs; never show another user's.
  const current =
    loaded && loaded.key.startsWith(`${userKey}#`) ? loaded : null;
  const refreshing = loaded?.key !== key;

  const choose = async (source: PhotoSource) => {
    setNotice(null);
    try {
      const result = await pickCookingPhoto(source);
      if (result === "denied") {
        setNotice({
          tone: "error",
          message:
            "YoChef chưa được dùng camera. Hãy cho phép trong phần cài đặt của máy.",
        });
      } else if (result) {
        setPicked(result);
      }
    } catch {
      setNotice({
        tone: "error",
        message:
          source === "camera"
            ? "Không mở được camera."
            : "Không mở được thư viện ảnh.",
      });
    }
  };

  const run = async (action: () => Promise<void>, success: string | null) => {
    setNotice(null);
    setBusy(true);
    try {
      await action();
      triggerHaptic("success");
      if (success) setNotice({ tone: "success", message: success });
      setAttempt((n) => n + 1);
      return true;
    } catch (e) {
      setNotice({ tone: "error", message: getErrorMessage(e) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const post = async () => {
    if (!userId || !picked) return;
    const ok = await run(
      () => addCookingPhoto(supabase, userId, recipeId, picked, caption),
      "Đã gửi. Ảnh sẽ hiện công khai sau khi được duyệt.",
    );
    if (ok) {
      setPicked(null);
      setCaption("");
    }
  };

  return (
    <View style={styles.root} testID="cooking-photos">
      <View style={styles.head}>
        <AppIcon name="camera-outline" size={20} tone="primary" />
        <AppText variant="title">Ảnh món đã nấu</AppText>
      </View>

      <CookingPhotoComposer
        signedIn={Boolean(userId)}
        picked={picked}
        caption={caption}
        busy={busy}
        onSignIn={() => navigation.navigate("SignIn")}
        onChoose={choose}
        onChangeCaption={setCaption}
        onPost={post}
        onDiscard={() => setPicked(null)}
      />

      {notice ? <Banner tone={notice.tone} message={notice.message} /> : null}
      {current?.error ? <Banner tone="error" message={current.error} /> : null}

      {!current ? (
        <ActivityIndicator
          color={colors.primary}
          accessibilityLabel="Đang tải ảnh"
        />
      ) : current.photos.length === 0 && !current.error ? (
        <AppText tone="muted">Chưa có ảnh nào.</AppText>
      ) : (
        <View style={styles.grid}>
          {current.photos.map((p) => (
            <CookingPhotoTile
              key={p.id}
              photo={p}
              userId={userId}
              confirming={confirming === p.id}
              busy={busy}
              onOpenLightbox={setLightbox}
              onRequestDelete={() => setConfirming(p.id)}
              onCancelDelete={() => setConfirming(null)}
              onConfirmDelete={async () => {
                if (await run(() => deleteCookingPhoto(supabase, p), null)) {
                  setConfirming(null);
                }
              }}
            />
          ))}
        </View>
      )}

      {current?.hasMore ? (
        <Button
          title="Xem thêm ảnh"
          variant="secondary"
          loading={refreshing}
          disabled={refreshing}
          onPress={() => setLimit((n) => n + PHOTOS_PAGE)}
        />
      ) : null}

      {lightbox ? (
        <CookingPhotoLightbox
          photo={lightbox}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
});
