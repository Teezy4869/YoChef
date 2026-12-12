import { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";

import { Screen } from "@/components/Screen";
import {
  clearSession,
  FRESH_SESSION,
  loadSession,
  type CookingSession,
} from "@/features/cooking/utils/cookingSession";
import type { RecipeDetail } from "@/features/recipes/types";
import { colors } from "@/theme/tokens";

import { ResumeSessionPrompt } from "./ResumeSessionPrompt";
import { CookingRun } from "./CookingRun";

type Phase =
  | { kind: "loading" }
  | { kind: "ask"; saved: CookingSession }
  | { kind: "cook"; from: CookingSession };

/** Offers to resume an unfinished session of this recipe (spec 21) before cooking. */
export function CookingView(props: {
  recipe: RecipeDetail;
  servings: number | undefined;
  onExit: () => void;
}) {
  const { slug, steps } = props.recipe;
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    loadSession(
      slug,
      steps.map((s) => s.stepNumber),
      Date.now(),
    ).then((saved) => {
      if (active)
        setPhase(
          saved
            ? { kind: "ask", saved }
            : { kind: "cook", from: FRESH_SESSION },
        );
    });
    return () => {
      active = false;
    };
  }, [slug, steps]);

  if (phase.kind === "loading") {
    return (
      <Screen centered testID="cooking-restoring">
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel="Đang mở phiên nấu"
        />
      </Screen>
    );
  }
  if (phase.kind === "ask") {
    const { saved } = phase;
    const startOver = () => {
      clearSession(slug);
      setPhase({ kind: "cook", from: FRESH_SESSION });
    };
    return (
      <ResumeSessionPrompt
        stepIndex={saved.stepIndex}
        totalSteps={steps.length}
        completedCount={saved.completed.length}
        onResume={() => setPhase({ kind: "cook", from: saved })}
        onStartOver={startOver}
      />
    );
  }
  return <CookingRun {...props} from={phase.from} />;
}
