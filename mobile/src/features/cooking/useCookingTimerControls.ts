import { useState } from "react";

import {
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  remainingSeconds,
} from "@/features/recipes/timer";
import type { RecipeStep } from "@/features/recipes/types";
import type { useStepTimers } from "@/features/recipes/useStepTimers";
import { triggerHaptic } from "@/lib/haptics";

type StepTimers = ReturnType<typeof useStepTimers>;

/**
 * Manages per-step custom timer durations, quick adjustments, edit modal state,
 * and derived active/completed timer lists for the current cooking run.
 */
export function useCookingTimerControls(
  steps: RecipeStep[],
  currentStep: RecipeStep,
  timers: StepTimers,
) {
  const [customDurations, setCustomDurations] = useState<
    Record<number, number>
  >({});
  const [editingStep, setEditingStep] = useState<number | null>(null);

  const state = timers.get(currentStep.stepNumber);
  const defaultDuration =
    currentStep.timerEnabled && currentStep.durationSeconds !== null
      ? currentStep.durationSeconds
      : null;
  const hasCustom = customDurations[currentStep.stepNumber] !== undefined;
  const hasTimer = defaultDuration !== null || hasCustom;
  const duration =
    customDurations[currentStep.stepNumber] ?? defaultDuration ?? 60;
  const isModified =
    defaultDuration !== null &&
    hasCustom &&
    customDurations[currentStep.stepNumber] !== defaultDuration;
  const isCustomOnly = defaultDuration === null && hasCustom;

  const adjustTime = (delta: number) => {
    triggerHaptic("light");
    if (state.status === "idle") {
      const nextDuration = Math.max(
        MIN_TIMER_SECONDS,
        Math.min(MAX_TIMER_SECONDS, duration + delta),
      );
      setCustomDurations((prev) => ({
        ...prev,
        [currentStep.stepNumber]: nextDuration,
      }));
    } else if (state.status === "running" || state.status === "paused") {
      timers.adjust(currentStep.stepNumber, delta);
      const nextDuration = Math.max(
        MIN_TIMER_SECONDS,
        Math.min(MAX_TIMER_SECONDS, duration + delta),
      );
      setCustomDurations((prev) => ({
        ...prev,
        [currentStep.stepNumber]: nextDuration,
      }));
    }
  };

  const resetToDefault = () => {
    if (defaultDuration === null) return;
    setCustomDurations((prev) => {
      const next = { ...prev };
      delete next[currentStep.stepNumber];
      return next;
    });
    if (state.status !== "idle") {
      timers.reset(currentStep.stepNumber);
    }
  };

  const removeCustomTimer = () => {
    timers.reset(currentStep.stepNumber);
    setCustomDurations((prev) => {
      const next = { ...prev };
      delete next[currentStep.stepNumber];
      return next;
    });
  };

  const handleSaveModal = (savedSeconds: number) => {
    if (editingStep === null) return;
    const sNum = editingStep;
    setCustomDurations((prev) => ({ ...prev, [sNum]: savedSeconds }));
    const sState = timers.get(sNum);
    if (sState.status === "running" || sState.status === "paused") {
      timers.setRemaining(sNum, savedSeconds);
    }
    setEditingStep(null);
  };

  const editingTargetStep = steps.find((s) => s.stepNumber === editingStep);
  const editingDefault =
    editingTargetStep?.timerEnabled &&
    editingTargetStep.durationSeconds !== null
      ? editingTargetStep.durationSeconds
      : 60;
  const editingDuration =
    editingStep !== null
      ? (customDurations[editingStep] ?? editingDefault)
      : 60;
  const editingState =
    editingStep !== null
      ? timers.get(editingStep)
      : { status: "idle" as const };
  const modalInitial = Math.round(
    remainingSeconds(editingState, editingDuration, timers.clock),
  );

  const activeDoneStep = steps.find(
    (s) => timers.get(s.stepNumber).status === "done",
  );
  const otherRunning = steps.filter(
    (s) =>
      s.stepNumber !== currentStep.stepNumber &&
      timers.running.includes(s.stepNumber),
  );

  return {
    customDurations,
    editingStep,
    setEditingStep,
    state,
    defaultDuration,
    hasTimer,
    duration,
    isModified,
    isCustomOnly,
    adjustTime,
    resetToDefault,
    removeCustomTimer,
    handleSaveModal,
    modalInitial,
    activeDoneStep,
    otherRunning,
  };
}
