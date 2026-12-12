import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect } from "react";
import { Vibration } from "react-native";

import { triggerHaptic } from "@/lib/haptics";

const ALARM_PATTERN = [0, 500, 250, 500, 250, 500];
const ALARM_AUDIO_SOURCE = require("../../../../assets/sounds/alarm.mp3");

/**
 * Manages the cooking timer alarm: configures looping audio playback,
 * exposes `triggerAlarm` (haptic + vibration) for `useStepTimers`, and
 * provides `setAlarmActive` / `stopAlarm` to control the sound.
 */
export function useCookingAlarm() {
  const player = useAudioPlayer(ALARM_AUDIO_SOURCE);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- expo-audio player configuration property
    player.loop = true;
    return () => {
      player.pause();
    };
  }, [player]);

  const setAlarmActive = useCallback(
    (active: boolean) => {
      if (active) {
        player.play();
      } else {
        player.pause();
      }
    },
    [player],
  );

  const triggerAlarm = useCallback(() => {
    triggerHaptic("warning");
    Vibration.vibrate(ALARM_PATTERN);
  }, []);

  const stopAlarm = useCallback(() => {
    player.pause();
  }, [player]);

  return { triggerAlarm, setAlarmActive, stopAlarm };
}
