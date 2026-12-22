/** Shared grammar with backend/core/calculator/ranges.py. See tests/fixtures/ranges.json. */
import { byId, copy, gridNavigation } from './controls.js';

const ranks = 'AKQJT98765432';
const suits = 'shdc';
const pairOf = token => token[0] === token[1];
const order = (a, b) => ranks.indexOf(a) - ranks.indexOf(b);
const invalid = token => { throw new Error(copy('无法识别范围 ', 'Invalid range token ') + token.slice(0, 32)); };

export function rangeCells() {
    return [...ranks].flatMap((a, i) => [...ranks].map((b, j) =>
        i === j ? a + b : i < j ? `${a + b}s` : `${b + a}o`));
}

function combinations(key) {
    const result = [];
    for (const first of suits) {
        for (const second of suits) {
            if (pairOf(key) ? suits.indexOf(first) >= suits.indexOf(second)
                : (key[2] === 's') !== (first === second)) continue;
            result.push(key[0] + first + key[1] + second);
        }
    }
    return result;
}
const cells = rangeCells();
const holdings = new Map(cells.map(key => [key, combinations(key)]));
const allCombos = [...holdings.values()].flat();

function parseClass(value) {
    const match = /^([2-9TJQKA])([2-9TJQKA])([SO]?)$/.exec(value);
    if (!match || (match[1] === match[2] && match[3])) invalid(value);
    const [high, low] = [match[1], match[2]].sort(order);
    return [ranks.indexOf(high), ranks.indexOf(low), match[3].toLowerCase()];
}

function exactCombo(token) {
    const a = token[0] + token[1].toLowerCase(), b = token[2] + token[3].toLowerCase();
    if (a === b) invalid(token);
    return (order(a[0], b[0]) || suits.indexOf(a[1]) - suits.indexOf(b[1])) < 0 ? a + b : b + a;
}

function comboClass(combo) {
    return combo[0] + combo[2] + (combo[0] === combo[2] ? '' : combo[1] === combo[3] ? 's' : 'o');
}

export function expandRange(value) {
    const result = new Set();
    function add(high, low, suffix) {
        const label = ranks[high] + ranks[low];
        if (high === low || suffix) result.add(label + suffix);
        else {
            result.add(`${label}s`);
            result.add(`${label}o`);
        }
    }
    const tokens = value.trim().toUpperCase().replace(/\s*-\s*/g, '-').replace(/\s+\+/g, '+');
    if (!tokens) return result;
    for (const token of tokens.split(/[,;\s]+/).filter(Boolean)) {
        if (/^(?:[2-9TJQKA][SHDC]){2}$/.test(token)) {
            result.add(exactCombo(token));
        } else if (token.endsWith('+')) {
            const [high, low, suffix] = parseClass(token.slice(0, -1));
            if (high === low) {
                for (let i = 0; i <= high; i++) add(i, i, '');
            } else {
                for (let i = high + 1; i <= low; i++) add(high, i, suffix);
            }
        } else if (token.includes('-')) {
            const pieces = token.split('-');
            if (pieces.length !== 2) invalid(token);
            const [a, b, suffix] = parseClass(pieces[0]), [c, d, other] = parseClass(pieces[1]);
            if (suffix !== other || (a === b) !== (c === d) || (a !== c && b - a !== d - c)) invalid(token);
            for (let i = Math.min(b, d); i <= Math.max(b, d); i++) add(a === c ? a : i - (b - a), i, suffix);
        } else {
            add(...parseClass(token));
        }
    }
    if (!result.size) invalid(value);
    return result;
}

export function rangeSummary(value, known = []) {
    const selected = expandRange(value);
    const blocked = new Set(known.filter(Boolean).map(c => c[0].toUpperCase() + c[1].toLowerCase()));
    const combos = new Set();
    for (const key of selected) {
        for (const combo of holdings.get(key) || [key]) combos.add(combo);
    }
    const legal = new Set();
    const classCounts = new Map();
    for (const combo of selected.size ? combos : allCombos) {
        if (blocked.has(combo.slice(0, 2)) || blocked.has(combo.slice(2))) continue;
        legal.add(combo);
        const key = comboClass(combo);
        classCounts.set(key, (classCounts.get(key) || 0) + 1);
    }
    const remaining = 52 - blocked.size;
    return { selected, legal, classCounts, total: selected.size ? combos.size : 1326,
        available: remaining * (remaining - 1) / 2 };
}

export function toggleClass(value, key) {
    const selected = expandRange(value);
    const wasFull = selected.has(key);
    for (const item of selected) {
        if (item === key || (item.length === 4 && comboClass(item) === key)) selected.delete(item);
    }
    if (!wasFull) selected.add(key);
    return [...selected].join(',');
}

export function initRanges(getState, onError) {
    const grid = byId('rangeGrid'), range = byId('rangeInput'), continuation = byId('continuingRange');
    const change = text => {
        range.value = text;
        range.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const buttons = cells.map(token => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = token;
        button.dataset.hand = token;
        button.className = pairOf(token) ? 'pair' : token.endsWith('s') ? 'suited' : 'offsuit';
        button.onclick = () => {
            try { change(toggleClass(range.value, token)); }
            catch (error) { onError(error.message); }
        };
        grid.append(button);
        return button;
    });
    gridNavigation(grid, buttons);
    function sync() {
        const state = getState();
        const known = [...state.heroCards, ...state.board];
        const main = byId('rangeCount'), secondary = byId('continuingCount');
        grid.setAttribute('aria-label', copy('起手牌范围，方向键移动，空格切换', 'Starting hands. Arrow keys move, Space toggles.'));
        continuation.disabled = state.numOpponents !== 1;
        secondary.textContent = continuation.disabled
            ? copy('仅单挑局面可用', 'Heads-up only')
            : copy('留空时使用画像估算弃牌率', 'Leave blank to estimate folds from the profile');
        for (const input of [range, continuation]) {
            input.removeAttribute('aria-invalid');
            input.setCustomValidity('');
        }
        let report;
        try {
            report = rangeSummary(range.value, known);
            if (!report.legal.size) throw new Error(copy('已知牌阻断了全部组合', 'Known cards block every combo'));
            const percentage = 100 * report.legal.size / report.available;
            main.textContent = (report.selected.size ? '' : copy('随机 · ', 'Random · ')) +
                copy(`${report.legal.size} / ${report.available} 组合可用`, `${report.legal.size} / ${report.available} live combos`) +
                ` · ${percentage.toFixed(1)}%`;
        } catch (error) {
            main.textContent = error.message;
            range.setAttribute('aria-invalid', 'true');
            range.setCustomValidity(error.message);
        }
        const partial = new Set([...(report?.selected || [])].filter(item => item.length === 4).map(comboClass));
        for (const button of buttons) {
            const key = button.dataset.hand;
            const count = report?.classCounts.get(key) || 0;
            const selected = report?.selected.has(key);
            button.setAttribute('aria-pressed', selected ? 'true' : partial.has(key) ? 'mixed' : 'false');
            button.dataset.blocked = String((selected || partial.has(key)) && !count);
            button.title = key + copy(` · ${count} 个已选可用组合`, ` · ${count} selected live combos`);
            button.setAttribute('aria-label', button.title);
        }
        if (report?.legal.size && !continuation.disabled && continuation.value.trim()) {
            try {
                const sub = rangeSummary(continuation.value, known);
                if (!sub.legal.size) throw new Error(copy('跟注范围被全部阻断', 'All continuing hands are blocked'));
                if ([...sub.legal].some(combo => !report.legal.has(combo))) {
                    throw new Error(copy('跟注范围须包含在对手范围内', 'Continuing hands must be in the opponent range'));
                }
                const folds = (100 * (1 - sub.legal.size / report.legal.size)).toFixed(1);
                secondary.textContent = copy(`${sub.legal.size} 组跟注 · ${folds}% 弃牌`, `${sub.legal.size} continue · ${folds}% fold`);
            } catch (error) {
                continuation.setAttribute('aria-invalid', 'true');
                continuation.setCustomValidity(error.message);
                secondary.textContent = error.message;
            }
        }
    }
    range.addEventListener('input', sync);
    continuation.addEventListener('input', sync);
    byId('clearRange').onclick = () => { continuation.value = ''; change(''); };
    for (const preset of grid.parentElement.querySelectorAll('[data-range]')) {
        preset.onclick = () => { continuation.value = ''; change(preset.dataset.range); };
    }
    sync();
    return sync;
}
