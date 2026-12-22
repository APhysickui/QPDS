import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { callPrice, formatChips } from '../controls.js';
import { outcomeShares, raiseEV } from '../equity.js';
import { rangeSummary, toggleClass } from '../ranges.js';
import { parseReplay, validateSituation } from '../replay.js';
import { translations } from '../translations.js';
import { examples } from '../workbench.js';

const fixture = name => JSON.parse(readFileSync(new URL(`../../tests/fixtures/${name}.json`, import.meta.url), 'utf8'));
const { valid, invalid } = fixture('ranges');
const hand = fixture('dpoker-hand-v1');

describe('shared range grammar', () => {
    it.each(valid)('counts combinations for %s', (text, total) => {
        expect(rangeSummary(text).legal.size).toBe(total);
    });
    it.each(invalid)('rejects %s', text => expect(() => rangeSummary(text)).toThrow());
    it('counts blockers by card rather than removing whole hand classes', () => {
        const report = rangeSummary('QQ,JJ,AQ,KQ', ['as', 'KS', 'Qs', 'Js', '2h']);
        expect(report.legal.size).toBe(24);
        expect(report.available).toBe(1081);
        expect(report.classCounts.get('QQ')).toBe(3);
        expect(rangeSummary('', ['As', 'Ah']).legal.size).toBe(1225);
        expect(rangeSummary('AA', ['Ah', 'As', 'Ad']).legal.size).toBe(0);
    });
    it('promotes and clears a partial hand without dropping other exact combos', () => {
        const text = toggleClass('AhKh,KsAd,QQ', 'AKs');
        expect(rangeSummary(text).legal.size).toBe(11);
        expect(rangeSummary(toggleClass(text, 'AKs')).legal.size).toBe(7);
    });
});

describe('on-device review', () => {
    it('uses only the viewer’s decision-time information', () => {
        const raw = structuredClone(hand);
        Object.assign(raw.decisions[0].situation, {other_cards: ['Ad', 'Kd'], villain_range: 'AA', result: 'fold'});
        const replay = parseReplay(JSON.stringify(raw));
        expect(replay.decisions.map(step => step.payload.board.length)).toEqual([0, 3, 4, 5]);
        expect(replay.decisions[0].payload).toEqual(hand.decisions[0].situation);
        for (const key of ['room','players','payouts','other_cards','villain_range','result','viewer']) {
            expect(JSON.stringify(replay)).not.toContain(`"${key}"`);
        }
    });
    it('keeps a side pot blocked in the payload too', () => {
        const raw = structuredClone(hand);
        raw.decisions[0].situation.side_pot = true;
        const first = parseReplay(JSON.stringify(raw)).decisions[0];
        expect(first.analysis_supported).toBe(false);
        expect(first.payload.side_pot).toBe(true);
    });
    it.each([{schemaVersion: true}, {viewer: 'nobody'}, {decisions: Array(129).fill({})}, {format: 'dpoker.seat'}])(
        'rejects invalid records', changes => {
            expect(() => parseReplay(JSON.stringify({...hand, ...changes}))).toThrow();
        });
    it.each([{hero_cards: ['as', 'AS']}, {to_call: 10000}, {street: 'TURN'}, {num_opponents: false},
        {can_raise: 1}, {hero_bet: '9'}, {min_raise: 0}, {position: 'unknown'}])(
        'checks the same card and betting constraints as the API', changes => {
            expect(() => validateSituation({...hand.decisions[0].situation, ...changes}, true)).toThrow();
        });
    it('validates all examples and their live continuing ranges', () => {
        for (const example of examples) {
            const {hero_cards, board} = validateSituation(example);
            const known = [...hero_cards, ...board];
            const {legal} = rangeSummary(example.villain_range || '', known);
            expect(legal.size).toBeGreaterThan(0);
            if (!example.continuing_range) continue;
            const sub = rangeSummary(example.continuing_range, known).legal;
            expect([...sub].every(combo => legal.has(combo))).toBe(true);
        }
    });
});

describe('results', () => {
    it.each([[0, '0'], [-0.001, '0'], [0.01, '0.01'], [59.6, '59.6'], [61.76, '61.76'], [10, '10']])(
        'does not round chip amount %s to a multiple of five', (value, shown) => {
            expect(formatChips(value)).toBe(shown);
        });
    it('includes the call exactly once when pricing a pot', () => {
        expect(callPrice(100, 20)).toEqual({after: 120, threshold: 1 / 6});
        expect(callPrice(0, 0)).toEqual({after: 0, threshold: 0});
    });
    it('distinguishes a three-way tie from a win', () => {
        expect(outcomeShares({equity: 1/3, outcomes: {win: 0, tie: 100, loss: 0}})).toEqual([0,1,0]);
    });
    it('prices the called branch, folds and uncalled excess separately', () => {
        expect(raiseEV(100, 25, 5, 1, 0)).toBe(100);
        expect(raiseEV(100, 25, 5, 0, 0)).toBe(-25);
        expect(raiseEV(100, 25, 5, 0.4, 0.5)).toBe(64);
    });
    it('resolves all static translation keys in both languages', () => {
        const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
        const keys = [...source.matchAll(/data-i18n(?:-aria|-placeholder)?="([^"]+)"/g)].map(match => match[1]);
        for (const key of keys) {
            for (const locale of ['zh','en']) {
                const value = key.split('.').reduce((obj, part) => obj?.[part], translations[locale]);
                expect(typeof value, `${locale}.${key}`).toBe('string');
            }
        }
    });
});
