import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { NOTICE_MS, NoticeModal } from '@/components/NoticeModal';

function Host() {
  const [text, setText] = useState<string | null>('Đã thêm');
  return <NoticeModal text={text} setText={setText} />;
}

describe('NoticeModal', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

  it('goes away by itself', () => {
    render(<Host />);
    wait(NOTICE_MS - 1);
    expect(screen.getByText('Đã thêm')).toBeTruthy();
    wait(1);
    expect(screen.queryByTestId('notice-modal')).toBeNull();
  });

  it('goes away at once with OK', () => {
    render(<Host />);
    fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByTestId('notice-modal')).toBeNull();
  });
});
