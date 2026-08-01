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
});
