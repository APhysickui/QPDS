import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8') + readFileSync(resolve(process.cwd(), 'app.js'), 'utf8');
const positionDataMatch = source.match(
  /<script type="application\/json" id="positionModelData">([\s\S]*?)<\/script>/,
);
const positionsByPlayerCount = JSON.parse(positionDataMatch[1]);

describe('static application contracts', () => {
  it('sends the selected opponent count to both analysis endpoints', () => {
    expect(source).toContain('num_opponents: state.numOpponents');
    expect(source).toContain('num_opponents: payload.num_opponents');
  });

  it('adapts position choices to the number of seated players', () => {
    expect(positionsByPlayerCount['2']).toEqual(['BTN', 'BB']);
    expect(positionsByPlayerCount['6']).toEqual(
      ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
    );
    expect(positionsByPlayerCount['9']).toHaveLength(9);
    expect(source).toContain("return positions.includes('BTN') ? 'BTN' : positions[0]");
    expect(source).toContain('renderPositionSelect();');
    expect(source).toContain('id="positionHint"');
  });

  it('preserves valid zero-valued equity and break-even results', () => {
    expect(source).toContain("typeof data.equity === 'number'");
    expect(source).toContain("typeof data.break_even_equity === 'number'");
  });

  it('renders uncertainty and strategy approximation metadata', () => {
    expect(source).toContain('confidence_interval_95');
    expect(source).toContain('id="strategySnapshot"');
    expect(source).toContain('data.action_distribution');
    expect(source).toContain('data.strategy_mode');
  });

  it('gives every modal dialog semantics and a labelled title', () => {
    const overlays = source.match(/<div class="modal-overlay"[^>]*>/g) || [];
    expect(overlays).toHaveLength(5);
    for (const overlay of overlays) {
      expect(overlay).toContain('role="dialog"');
      expect(overlay).toContain('aria-modal="true"');
      expect(overlay).toMatch(/aria-labelledby="[^"]+"/);
    }
  });
});
