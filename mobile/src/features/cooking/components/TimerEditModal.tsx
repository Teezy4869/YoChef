import { BottomSheetModal } from "@/components/BottomSheetModal";

import { TimerEditContent } from "./TimerEditContent";

export type TimerEditModalProps = {
  visible: boolean;
  stepNumber: number;
  initialSeconds: number;
  onSave: (seconds: number) => void;
  onClose: () => void;
};

export function TimerEditModal(props: TimerEditModalProps) {
  if (!props.visible) return null;

  return (
    <BottomSheetModal
      visible
      title={`Hẹn giờ bước ${props.stepNumber}`}
      subtitle="Nhập thời gian nấu cho bước này (từ 5 giây đến 180 phút)"
      onClose={props.onClose}
      testID="timer-edit-modal"
    >
      <TimerEditContent
        key={`${props.stepNumber}-${props.initialSeconds}`}
        {...props}
      />
    </BottomSheetModal>
  );
}
