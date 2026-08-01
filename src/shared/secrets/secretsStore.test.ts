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
});
