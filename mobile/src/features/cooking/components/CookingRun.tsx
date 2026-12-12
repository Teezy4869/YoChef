import { ScrollView, StyleSheet } from "react-native";

import { Screen } from "@/components/Screen";
import { DeductPantryModal } from "@/features/pantry/components/DeductPantryModal";
import { useCookingRun } from "@/features/cooking/hooks/useCookingRun";
import { type CookingSession } from "@/features/cooking/utils/cookingSession";
import type { RecipeDetail } from "@/features/recipes/types";
import { spacing } from "@/theme/tokens";

import { CookingCompleteModal } from "./CookingCompleteModal";
import { CookingHeader } from "./CookingHeader";
import { CookingIngredientsSheet } from "./CookingIngredientsSheet";
import { CookingNavBar } from "./CookingNavBar";
import { CookingStepView } from "./CookingStepView";
import { StepTimersBar } from "./StepTimersBar";
import { TimerEditModal } from "./TimerEditModal";

export function CookingRun({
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
