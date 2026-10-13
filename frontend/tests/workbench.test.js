import { describe, it, expect } from 'vitest';
import { rangeCells, expandRange } from '../workbench';
describe('range editing', () => {
    it('covers all 169 classes once', () => { expect(rangeCells()).toHaveLength(169); expect(new Set(rangeCells()).size).toBe(169); });
    it('preserves typed pairs, intervals and both suited/offsuit selections', () => { expect([...expandRange('QQ+,77-99,AK,kAs')].sort()).toEqual(['77', '88', '99', 'AA', 'AKo', 'AKs', 'KK', 'QQ']); });
    it('rejects unsupported tokens instead of discarding the original range', () => expect(() => expandRange('AA,ZZ')).toThrow());
});
