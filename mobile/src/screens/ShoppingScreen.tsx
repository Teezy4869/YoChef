import { SignInPrompt } from "@/components/SignInPrompt";
import { useAuth } from "@/features/auth/stores/AuthProvider";
import { ShoppingView } from "@/features/shopping/components/ShoppingView";

export { itemQuantity } from "@/features/shopping/components/ShoppingItemRow";

export function ShoppingScreen() {
  const { status, session } = useAuth();
  if (status !== "signedIn" || !session) {
    return (
      <SignInPrompt
        title="Chợ & Tủ"
        message="Đăng nhập để lưu nguyên liệu cần mua từ công thức và quản lý tủ lạnh của bạn."
        testID="shopping-guest"
      />
    );
  }
  // key: a different user starts from a clean list and pantry.
  return <ShoppingView key={session.user.id} userId={session.user.id} />;
}
