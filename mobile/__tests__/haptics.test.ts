import * as Haptics from "expo-haptics";

import { triggerHaptic } from "@/lib/haptics";

describe("triggerHaptic", () => {
  it("swallows a rejected haptic call instead of leaving an unhandled rejection", async () => {
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    const missing = new Error("The method or property Haptic.impactAsync is not available on android");
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(missing);
    (Haptics.notificationAsync as jest.Mock).mockRejectedValueOnce(missing);
    try {
      triggerHaptic("light");
      triggerHaptic("success");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  it("maps each kind to the matching feedback", () => {
    triggerHaptic("medium");
    triggerHaptic("warning");
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Warning);
  });
});
