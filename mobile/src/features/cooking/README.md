# cooking: chế độ nấu từng bước

Chạy một lượt nấu: qua từng bước, hẹn giờ, lưu phiên dở dang, trừ tủ lạnh khi xong.

| Thư mục | File | Vai trò |
|---|---|---|
| `components/` | `CookingView.tsx` | Hỏi tiếp tục phiên cũ hay nấu lại, rồi mở `CookingRun` |
| `components/` | `CookingRun.tsx` | Màn nấu chính, ghép các phần bên dưới |
| `components/` | `CookingHeader.tsx` | Thanh tiến độ, tên món, số bước, nút nguyên liệu |
| `components/` | `CookingStepView.tsx` | Nội dung bước hiện tại và đồng hồ của bước |
| `components/` | `CookingNavBar.tsx` | Nút lùi, tiến, hoàn thành |
| `components/` | `StepTimersBar.tsx` | Các đồng hồ đang chạy ở bước khác |
| `components/` | `TimerEditModal.tsx`, `TimerEditContent.tsx` | Sửa thời gian hẹn giờ (khung modal và nội dung) |
| `components/` | `CookingIngredientsSheet.tsx` | Danh sách nguyên liệu khi đang nấu |
| `components/` | `CookingCompleteModal.tsx` | Báo khi hết giờ |
| `components/` | `ResumeSessionPrompt.tsx` | Hộp hỏi tiếp tục phiên |
| `hooks/` | `useCookingRun.ts` | Điều phối lượt nấu: giữ màn hình sáng, chuyển bước, lưu phiên, trừ tủ |
| `hooks/` | `useStepTimers.ts` | Một đồng hồ cho mỗi bước |
| `hooks/` | `useCookingTimerControls.ts` | Thời lượng tùy chỉnh, chỉnh nhanh, trạng thái modal hẹn giờ |
| `hooks/` | `useCookingAlarm.ts` | Chuông, rung khi hết giờ |
| `utils/` | `timer.ts` | Tính thời gian còn lại của đồng hồ |
| `utils/` | `cookingSession.ts` | Lưu và đọc phiên nấu trong máy (AsyncStorage, hết hạn sau 24 giờ) |

Điểm vào: `screens/CookingModeScreen.tsx`.
