import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet } from "react-native";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { DeductPantryModal } from "@/features/pantry/components/DeductPantryModal";
import { CookingCompleteModal } from "@/features/cooking/components/CookingCompleteModal";
import { CookingHeader } from "@/features/cooking/components/CookingHeader";
import { CookingIngredientsSheet } from "@/features/cooking/components/CookingIngredientsSheet";
import { CookingNavBar } from "@/features/cooking/components/CookingNavBar";
import { CookingStepView } from "@/features/cooking/components/CookingStepView";
import { ResumeSessionPrompt } from "@/features/cooking/components/ResumeSessionPrompt";
import { StepTimersBar } from "@/features/cooking/components/StepTimersBar";
import { useCookingRun } from "@/features/cooking/hooks/useCookingRun";
import {
  clearSession,
  FRESH_SESSION,
  loadSession,
  type CookingSession,
} from "@/features/cooking/utils/cookingSession";
import { TimerEditModal } from "@/features/cooking/components/TimerEditModal";
import type { RecipeDetail } from "@/features/recipes/types";
import { useRecipeDetail } from "@/features/recipes/hooks/useRecipeDetail";
import { useSupabase } from "@/lib/supabase";
import { colors, spacing } from "@/theme/tokens";

export function CookingModeScreen({
  route,
  navigation,
}: RootStackScreenProps<"CookingMode">) {
  const supabase = useSupabase();
  const { loading, error, recipe, notFound, retry } = useRecipeDetail(
    supabase,
    route.params.slug,
  );

  if (loading) {
    return (
      <Screen centered testID="cooking-loading">
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel="Đang tải công thức"
        />
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen centered testID="cooking-error">
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được công thức"
          message={error}
          action={<Button title="Thử lại" icon="refresh" onPress={retry} />}
        />
      </Screen>
    );
  }
  if (notFound || !recipe || recipe.steps.length === 0) {
    return (
      <Screen centered testID="cooking-empty">
        <EmptyState
          icon="restaurant-outline"
          tone="muted"
          title="Chưa thể nấu theo công thức này"
          message="Công thức không tồn tại, chưa công bố hoặc chưa có các bước thực hiện."
          action={
            <Button
              title="Quay lại"
              variant="secondary"
              onPress={() => navigation.goBack()}
            />
          }
        />
      </Screen>
    );
  }
  return (
    <CookingView
      recipe={recipe}
      servings={route.params.servings}
      onExit={() => navigation.goBack()}
    />
  );
}

type Phase =
  | { kind: "loading" }
  | { kind: "ask"; saved: CookingSession }
  | { kind: "cook"; from: CookingSession };

/** Offers to resume an unfinished session of this recipe (spec 21) before cooking. */
function CookingView(props: {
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

function CookingRun({
  recipe,
  servings,
  onExit,
  from,
}: {
  recipe: RecipeDetail;
  servings: number | undefined;
  onExit: () => void;
  from: CookingSession;
}) {
  const run = useCookingRun({ recipe, servings, from, onExit });
  const { steps, index, completed, step, timers } = run;

  return (
    <Screen
      scroll={false}
      edges={["left", "right", "bottom"]}
      testID="cooking-mode"
    >
      <CookingHeader
        recipeName={recipe.name}
        steps={steps}
        currentIndex={index}
        completedSteps={completed}
        onOpenIngredients={() => run.setShowIngredients(true)}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <CookingStepView
          step={step}
          stepDone={run.stepDone}
          onUnmark={run.unmark}
          timerState={run.state}
          clock={timers.clock}
          duration={run.duration}
          defaultDuration={run.defaultDuration}
          hasTimer={run.hasTimer}
          isModified={run.isModified}
          isCustomOnly={run.isCustomOnly}
          onEditTimer={() => run.setEditingStep(step.stepNumber)}
          onAdjustTime={run.adjustTime}
          onResetToDefault={run.resetToDefault}
          onRemoveCustomTimer={run.removeCustomTimer}
          onStartTimer={() => timers.start(step.stepNumber, run.duration)}
          onPauseTimer={() => timers.pause(step.stepNumber)}
          onResumeTimer={() => timers.resume(step.stepNumber)}
          onResetTimer={() => timers.reset(step.stepNumber)}
        />

        <StepTimersBar
          steps={run.otherRunning}
          customDurations={run.customDurations}
          getTimerState={timers.get}
          clock={timers.clock}
          onSelectStep={(stepNumber) =>
            run.setIndex(steps.findIndex((s) => s.stepNumber === stepNumber))
          }
        />
      </ScrollView>

      <CookingNavBar
        isFirst={index === 0}
        isLast={run.isLast}
        onPrev={() => run.setIndex((i) => Math.max(0, i - 1))}
        onNext={run.next}
        onFinish={run.handleFinishPress}
      />

      <CookingIngredientsSheet
        visible={run.showIngredients}
        ingredients={recipe.ingredients}
        defaultServings={recipe.defaultServings}
        servings={run.effectiveServings}
        onClose={() => run.setShowIngredients(false)}
      />

      <TimerEditModal
        visible={run.editingStep !== null}
        stepNumber={run.editingStep ?? step.stepNumber}
        initialSeconds={run.modalInitial}
        onSave={run.handleSaveModal}
        onClose={() => run.setEditingStep(null)}
      />

      {run.showDeductModal ? (
        <DeductPantryModal
          visible
          client={run.supabase}
          recipe={recipe}
          servings={run.effectiveServings}
          pantryItems={run.pantryItems}
          onSkip={run.finish}
          onDone={run.finish}
        />
      ) : null}

      <CookingCompleteModal
        step={run.activeDoneStep}
        onConfirm={run.confirmDoneTimer}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.md },
});
