/** Shared keyboard and browser controls for the card grids. */
export const byId = id => document.getElementById(id);
export const copy = (zh, en) => globalThis.document?.documentElement.lang === 'en' ? en : zh;
export const symbols = { s: '♠', h: '♥', d: '♦', c: '♣' };

export function printedRank(rank) {
    return rank.toUpperCase() === 'T' ? '10' : rank.toUpperCase();
}

export function printedCard(code) {
    return printedRank(code[0]) + symbols[code[1].toLowerCase()];
}

export function cardLabel(code) {
    const suit = code[1].toLowerCase();
    const name = {s: copy('黑桃', 'spades'), h: copy('红桃', 'hearts'),
        d: copy('方块', 'diamonds'), c: copy('梅花', 'clubs')}[suit];
    const rank = printedRank(code[0]);
    return copy(name + rank, `${rank} of ${name}`);
}

export function formatChips(value) {
    if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return '–';
    return String(Number(Number(value).toFixed(2)));
}

// Storage can be blocked by privacy settings. The calculator still works then.
export function readStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

export function writeStorage(key, value) {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
}

/** One tab stop per grid. Native buttons retain Space/Enter semantics. */
export function gridNavigation(root, buttons) {
    let active = buttons.find(button => button.getAttribute('aria-pressed') === 'true');
    function sync(preferred = active) {
        active = preferred && !preferred.disabled ? preferred : buttons.find(button => !button.disabled);
        for (const button of buttons) button.tabIndex = button === active ? 0 : -1;
    }
    root.addEventListener('focusin', event => {
        if (buttons.includes(event.target)) sync(event.target);
    });
    root.addEventListener('keydown', event => {
        if (event.altKey || event.metaKey || event.shiftKey) return;
        const current = event.target;
        if (!buttons.includes(current) || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        // Read actual rows on demand: small screens may wrap each suit.
        const available = buttons.filter(button => !button.disabled);
        const row = available.filter(button => button.offsetTop === current.offsetTop);
        const i = row.indexOf(current);
        const group = event.ctrlKey ? available : row;
        let target;
        switch (event.key) {
            case 'Home': target = group[0]; break;
            case 'End': target = group.at(-1); break;
            case 'ArrowRight': target = row[i + 1]; break;
            case 'ArrowLeft': target = row[i - 1]; break;
            default: {
                const direction = event.key === 'ArrowDown' ? 1 : -1;
                const nextRows = available.filter(button => direction * (button.offsetTop - current.offsetTop) > 0);
                const next = direction === 1 ? nextRows[0] : nextRows.at(-1);
                const distance = button => Math.abs(button.offsetLeft - current.offsetLeft);
                target = nextRows.filter(button => button.offsetTop === next?.offsetTop)
                    .reduce((best, button) => distance(button) < distance(best) ? button : best, next);
            }
        }
        target?.focus();
    });
    sync();
    return sync;
}

export function callPrice(pot, cost) {
    const after = pot + cost;
    return { after, threshold: after === 0 ? 0 : cost / after };
}
