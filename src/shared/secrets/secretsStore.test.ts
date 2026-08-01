import { describe, expect, it } from 'vitest';
import { useSecrets } from './secretsStore';

describe('useSecrets', () => {
  it('discoverSecret で id を記録する', () => {
    useSecrets.setState({ discoveredIds: [] });
    useSecrets.getState().discoverSecret('loki-a');
    expect(useSecrets.getState().discoveredIds).toEqual(['loki-a']);
  });

  it('同じ id を何度呼んでも増えない', () => {
    useSecrets.setState({ discoveredIds: [] });
    useSecrets.getState().discoverSecret('loki-a');
    useSecrets.getState().discoverSecret('loki-a');
    useSecrets.getState().discoverSecret('loki-a');
    expect(useSecrets.getState().discoveredIds).toEqual(['loki-a']);
  });

  it('異なる id はそれぞれ積み上がる', () => {
    useSecrets.setState({ discoveredIds: [] });
    useSecrets.getState().discoverSecret('loki-a');
    useSecrets.getState().discoverSecret('loki-b');
    expect(useSecrets.getState().discoveredIds).toEqual(['loki-a', 'loki-b']);
  });

  it('既定では全部有効', () => {
    useSecrets.setState({ disabledIds: [] });
    expect(useSecrets.getState().isSecretEnabled('loki-a')).toBe(true);
  });

  it('toggleSecretEnabled で無効化・再度有効化できる', () => {
    useSecrets.setState({ disabledIds: [] });
    useSecrets.getState().toggleSecretEnabled('loki-a');
    expect(useSecrets.getState().isSecretEnabled('loki-a')).toBe(false);
    useSecrets.getState().toggleSecretEnabled('loki-a');
    expect(useSecrets.getState().isSecretEnabled('loki-a')).toBe(true);
  });

  it('tricksterIconChancePercent の既定値は1で、setで変更できる', () => {
    useSecrets.setState({ tricksterIconChancePercent: 1 });
    expect(useSecrets.getState().tricksterIconChancePercent).toBe(1);
    useSecrets.getState().setTricksterIconChancePercent(10);
    expect(useSecrets.getState().tricksterIconChancePercent).toBe(10);
  });

  it('setTricksterIconChancePercent は 0〜100 にクランプする', () => {
    useSecrets.getState().setTricksterIconChancePercent(-5);
    expect(useSecrets.getState().tricksterIconChancePercent).toBe(0);
    useSecrets.getState().setTricksterIconChancePercent(500);
    expect(useSecrets.getState().tricksterIconChancePercent).toBe(100);
  });
});
