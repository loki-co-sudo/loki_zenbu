import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * `virtual:pwa-register/react` は Vite 専用の仮想モジュールで実ファイルが無いため、
 * Service Worker の実際の更新検知(ADR-0014/ADR-0019参照)は E2E で再現するにはコストが
 * 見合わない(意図的に別バージョンをビルドして SW を差し替える必要がある)。
 * ここではフックの戻り値をモックし、状態に応じた表示だけを純粋にテストする。
 */
const useRegisterSW = vi.fn();
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => useRegisterSW(),
}));

async function loadUpdateToast() {
  const mod = await import('./UpdateToast');
  return mod.UpdateToast;
}

describe('UpdateToast', () => {
  it('needRefresh が false / offlineReady が false なら何も表示しない', async () => {
    useRegisterSW.mockReturnValue({
      needRefresh: [false, vi.fn()],
      offlineReady: [false, vi.fn()],
      updateServiceWorker: vi.fn(),
    });
    const UpdateToast = await loadUpdateToast();
    const { container } = render(<UpdateToast />);
    expect(container).toBeEmptyDOMElement();
  });

  it('needRefresh が true なら「新しいバージョンがあります」と更新ボタンを出す', async () => {
    const updateServiceWorker = vi.fn();
    useRegisterSW.mockReturnValue({
      needRefresh: [true, vi.fn()],
      offlineReady: [false, vi.fn()],
      updateServiceWorker,
    });
    const UpdateToast = await loadUpdateToast();
    render(<UpdateToast />);

    expect(screen.getByText('新しいバージョンがあります')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('update-toast-reload'));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('offlineReady が true なら案内を出し、閉じると消える', async () => {
    const setOfflineReady = vi.fn();
    useRegisterSW.mockReturnValue({
      needRefresh: [false, vi.fn()],
      offlineReady: [true, setOfflineReady],
      updateServiceWorker: vi.fn(),
    });
    const UpdateToast = await loadUpdateToast();
    render(<UpdateToast />);

    expect(screen.getByText('オフラインでも使えるようになりました')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(setOfflineReady).toHaveBeenCalledWith(false);
  });
});
