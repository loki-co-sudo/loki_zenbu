import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NumberField } from './NumberField';

describe('NumberField', () => {
  it('フォーカス中は空にでき、毎キー入力ごとに min へスナップバックしない', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<NumberField value={10} min={1} onCommit={onCommit} aria-label="値" />);

    const input = screen.getByLabelText('値');
    await user.clear(input);
    expect(input).toHaveValue(null);

    await user.type(input, '25');
    expect(input).toHaveValue(25);
  });

  it('空のまま blur すると min に丸められて確定する', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<NumberField value={10} min={5} onCommit={onCommit} aria-label="値" />);

    const input = screen.getByLabelText('値');
    await user.clear(input);
    await user.tab();

    expect(onCommit).toHaveBeenLastCalledWith(5);
    expect(input).toHaveValue(5);
  });

  it('有効な値を打ち終えるたびに onCommit が呼ばれる', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<NumberField value={1} min={1} onCommit={onCommit} aria-label="値" />);

    await user.type(screen.getByLabelText('値'), '2');
    expect(onCommit).toHaveBeenCalledWith(12);
  });

  it('withBackspace ありだとバックスペースボタンが出て、1文字消せる', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<NumberField value={100} min={10} onCommit={onCommit} withBackspace aria-label="値" />);

    await user.click(screen.getByRole('button', { name: '1文字消す' }));
    expect(onCommit).toHaveBeenCalledWith(10);
    expect(screen.getByLabelText('値')).toHaveValue(10);
  });

  it('withBackspace 無しだとバックスペースボタンは出ない', () => {
    render(<NumberField value={100} min={10} onCommit={vi.fn()} aria-label="値" />);
    expect(screen.queryByRole('button', { name: '1文字消す' })).not.toBeInTheDocument();
  });
});
