import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";
import { usePantry } from "@/features/pantry/usePantry";
import {
  clearSession,
  saveSession,
  type CookingSession,
} from "@/features/cooking/cookingSession";
import { clampServings } from "@/features/recipes/servings";
import type { RecipeDetail } from "@/features/recipes/types";
import { useCookingAlarm } from "@/features/cooking/useCookingAlarm";
import { useCookingTimerControls } from "@/features/cooking/useCookingTimerControls";
import { useStepTimers } from "@/features/cooking/useStepTimers";
import { triggerHaptic } from "@/lib/haptics";
import { useSupabase } from "@/lib/supabase";

/**
 * Coordinates an active cooking session: keep-awake, step navigation,
 * session persistence, pantry deduction check, alarm, and step timers.
 */
export function useCookingRun({
  recipe,
  servings,
  from,
  onExit,
}: {
  recipe: RecipeDetail;
  servings: number | undefined;
  from: CookingSession;
  onExit: () => void;
}) {
  useKeepAwake(); // hands are busy: the screen stays on while cooking, released on leaving
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const userId = status === "signedIn" && session ? session.user.id : null;
  const pantry = usePantry(supabase, userId);

  const steps = recipe.steps;
  const [index, setIndex] = useState(from.stepIndex);
  const [completed, setCompleted] = useState(from.completed);
  const [showIngredients, setShowIngredients] = useState(false);
  const [showDeductModal, setShowDeductModal] = useState(false);

  const { triggerAlarm, setAlarmActive, stopAlarm } = useCookingAlarm();
  const timers = useStepTimers(triggerAlarm, Date.now, from.timers);
  const { slug } = recipe;

  const currentStep = steps[index];
  const currentStepNumber = currentStep.stepNumber;

  // Leaving the screen keeps the session; only finishing or starting over ends it.
  useEffect(() => {
    saveSession(slug, currentStepNumber, completed, timers.all, Date.now());
  }, [slug, currentStepNumber, completed, timers.all]);

  const timerControls = useCookingTimerControls(steps, currentStep, timers);

  useEffect(() => {
    setAlarmActive(Boolean(timerControls.activeDoneStep));
  }, [timerControls.activeDoneStep, setAlarmActive]);

  const hasPantryMatch = useMemo(() => {
    if (!userId || pantry.items.length === 0) return false;
    const owned = new Set(pantry.items.map((p) => p.ingredientId));
    return recipe.ingredients.some(
      (i) => i.ingredientId !== null && owned.has(i.ingredientId),
    );
  }, [userId, pantry.items, recipe.ingredients]);

  const finish = () => {
    triggerHaptic("success");
    setShowDeductModal(false);
    stopAlarm();
    clearSession(slug);
    onExit();
  };

  const handleFinishPress = () => {
    if (hasPantryMatch) {
      setShowDeductModal(true);
      return;
    }
    finish();
  };

  const next = () => {
    triggerHaptic("light");
    setCompleted((c) =>
      c.includes(currentStepNumber) ? c : [...c, currentStepNumber],
    );
    setIndex((i) => Math.min(steps.length - 1, i + 1));
  };

  // Spec 21 §2: a completed step can be unmarked to repeat it.
  const unmark = () =>
    setCompleted((c) => c.filter((n) => n !== currentStepNumber));

  const confirmDoneTimer = () => {
    if (!timerControls.activeDoneStep) return;
    stopAlarm();
    timers.reset(timerControls.activeDoneStep.stepNumber);
  };

  return {
    supabase,
    pantryItems: pantry.items,
    steps,
    index,
    setIndex,
    completed,
    step: currentStep,
    stepDone: completed.includes(currentStepNumber),
    isLast: index === steps.length - 1,
    effectiveServings: clampServings(servings ?? recipe.defaultServings ?? 1),
    showIngredients,
    setShowIngredients,
    showDeductModal,
    timers,
    ...timerControls,
    next,
    unmark,
    finish,
    handleFinishPress,
    confirmDoneTimer,
  };
}
