import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { describeHand, handReady, pickCard, streetFor } from '../design.js';
import { cardLabel, printedCard } from '../controls.js';

describe('two-card entry', () => {
    it('enables the analyzer only for complete streets', () => {
        const counts = Array.from({length: 8}, (_, i) => i);
        expect(counts.filter(handReady)).toEqual([2, 5, 6, 7]);
        expect([0, 1, 2, 3, 4, 5].map(streetFor)).toEqual(
            ['PREFLOP','FLOP','FLOP','FLOP','TURN','RIVER']);
    });

    it('allows every distinct starting pair including pairs across suits', () => {
        const deck = [...'AKQJT98765432'].flatMap(rank => [...'shdc'].map(suit => rank + suit));
        const pairs = new Set();
        for (const first of deck) {
            const original = pickCard([], first);
            for (const second of deck) {
                const cards = pickCard(original, second);
                if (first === second) {
                    expect(cards).toBe(original);
                } else {
                    pairs.add(cards.sort().join(''));
                }
            }
            expect(original).toEqual([first.toLowerCase()]);
        }
        expect(pairs.size).toBe(1326);
        expect(describeHand(['as', 'ah'])).toBe('口袋对子');
        expect(describeHand(['as', 'ks'])).toBe('同花色');
        expect(describeHand(['as', 'kh'])).toBe('不同花色');
    });

    it('keeps the full board intact when replacing a hole card', () => {
        const original = ['as','ks','qs','js','2h','4c','5d'];
        const replacement = pickCard(original, 'Ah', 0);
        expect(replacement).toEqual(['ah', ...original.slice(1)]);
        expect(pickCard(original, 'Qd', 2)).toEqual(['as','ks','qd','js','2h','4c','5d']);
        expect(original[0]).toBe('as');
        expect(pickCard(original, '2H', 1)).toBe(original);
        expect(pickCard(original, '7c')).toBe(original);
    });

    it('prints tens consistently while keeping T in deck and API codes', () => {
        expect(printedCard('TH')).toBe('10♥');
        expect(printedCard('ts')).toBe('10♠');
        expect(printedCard('Kc')).toBe('K♣');
        expect(cardLabel('Td')).toBe('方块10');
        expect(pickCard([], 'Th')).toEqual(['th']);
    });

    it('rejects invalid ranks, suits and non-contiguous edits', () => {
        const original = ['as'];
        for (const code of ['As','AS','ax','1d','?','T','Abcd','0s']) {
            expect(pickCard(original, code)).toBe(original);
        }
        for (const index of [-1,0.5,3,7]) expect(pickCard(original,'Kd',index)).toBe(original);
    });
});

it('keeps server, stake, profile and saved-hand controls out of the initial picker', () => {
    const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const main = page.slice(page.indexOf('<main '), page.indexOf('</main>'));
    expect(main).not.toMatch(/id="(potInput|toCallInput|positionSelect|riskSlider|rangeInput|methodSelect|historyFile|apiBaseInput)"/);
    const dialogs = [...page.matchAll(/<dialog [^>]*aria-labelledby="([^"]+)"[^>]*>/g)];
    expect(dialogs).toHaveLength(4);
    for (const [,title] of dialogs) expect(page).toContain(`id="${title}"`);
});
