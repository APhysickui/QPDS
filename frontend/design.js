/** The first two cards are private. The next three, one and one form the board. */
import { byId as $, cardLabel, copy, printedRank, readStorage, writeStorage } from './controls.js';

const ranks = 'AKQJT98765432';
const compactDeck = globalThis.matchMedia?.('(max-width: 900px) and (orientation: portrait), (max-width: 519px)');
const suits = 'shdc';
const suitNames = {
    s: ['黑桃', 'Spades'], h: ['红桃', 'Hearts'],
    d: ['方块', 'Diamonds'], c: ['梅花', 'Clubs']
};

export function streetFor(count) {
    if (count === 0) return 'PREFLOP';
    if (count === 4) return 'TURN';
    if (count === 5) return 'RIVER';
    return 'FLOP';
}

export function handReady(count) {
    return [2, 5, 6, 7].includes(count);
}

export function pickCard(cards, code, index = cards.length) {
    const card = code.toLowerCase();
    if (!/^[2-9tjqka][shdc]$/.test(card) || cards.includes(card) ||
        !Number.isInteger(index) || index < 0 || index > cards.length || index >= 7) return cards;
    const next = [...cards];
    next[index] = card;
    return next;
}

function symbol(suit) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', `#i-${suit}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
}

function artwork(rank, suit) {
    const sheet = document.createElement('span');
    sheet.className = 'paper';
    sheet.setAttribute('aria-hidden', 'true');
    sheet.dataset.suit = suit;
    sheet.style.setProperty('--crop', `${ranks.indexOf(rank) * 100 / 12}%`);
    const top = document.createElement('span');
    top.className = 'corner';
    top.dataset.value = printedRank(rank);
    top.append(symbol(suit));
    const foot = top.cloneNode(true);
    foot.classList.add('bottom');
    sheet.append(top, foot);
    return sheet;
}

function cardSlot(card, order, active, change) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card-slot';
    button.dataset.type = order < 2 ? 'hero' : 'board';
    button.dataset.index = order < 2 ? order : order - 2;
    button.dataset.filled = 'true';
    button.dataset.selected = String(active);
    button.dataset.suit = card[1];
    button.dataset.rank = card[0].toUpperCase();
    const kind = order < 2 ? copy('底牌', 'Hole card') : copy('公共牌', 'Board card');
    button.setAttribute('aria-label', `${cardLabel(card)} · ${kind} ${Number(button.dataset.index) + 1} · ${copy('换牌', 'Replace')}`);
    button.append(artwork(card[0].toUpperCase(), card[1]));
    button.onclick = () => change(order);
    return button;
}

function motionEnabled() {
    return document.documentElement.dataset.motion === 'on';
}

// Split a single continuous panorama across the visible edges of a fan.
// In portrait the second row continues the same panorama with six cards.
function place(button, i) {
    const n = i - 6, col = i < 7 ? i - 3 : i - 9.5;
    const position = (offset, factor, angle, rise, prefix) => {
        button.style.setProperty(`--${prefix}x`, `${offset * factor}%`);
        button.style.setProperty(`--${prefix}y`, `${offset ** 2 * rise}%`);
        button.style.setProperty(`--${prefix}turn`, `${offset * angle}deg`);
    };
    button.style.setProperty('--i', i);
    position(n, 54.5, 3.05, .97, 'd');
    position(col, 59, 4.2, 2.25, 'm');
    button.dataset.line = i < 7 ? 'first' : 'second';
}

function deal(source, destination) {
    if (!motionEnabled() || !source || !destination) return;
    const from = source.getBoundingClientRect();
    const to = destination.getBoundingClientRect();
    if (!to.width || !from.width) return;
    const dx = from.left + from.width / 2 - to.left - to.width / 2;
    const dy = from.top + from.height / 2 - to.top - to.height / 2;
    const ratio = Math.min(from.width / to.width, 2.5);
    destination.querySelector('.paper').animate([
        { transform: `translate(${dx}px,${dy}px) scale(${ratio}) rotate(${dx / 36}deg)`, opacity: .62 },
        { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 }
    ], { duration: 440, easing: 'cubic-bezier(.18,.75,.22,1)' });
}

function openLeaf(buttons, hovered) {
    const compact = compactDeck.matches;
    for (const [i, button] of buttons.entries()) {
        const active = hovered >= 0 && (!compact || (i < 7) === (hovered < 7));
        const leaf = button.parentElement;
        const distance = i - hovered;
        const proximity = active ? Math.max(0, 1 - Math.abs(distance) / 5) : 0;
        leaf.style.setProperty('--apart', `${Math.sign(distance) * proximity * (compact ? 8 : 15)}%`);
        leaf.style.setProperty('--lift', `${distance === 0 && active ? -21 : -(proximity ** 3) * 9}%`);
        leaf.dataset.lifted = String(distance === 0 && active);
    }
}

export function describeHand(cards) {
    if (cards.length < 2) return '';
    const [a, b] = cards;
    const ranks = [a, b].map(c => printedRank(c[0])).join(' ');
    if (a[0] === b[0]) return copy('口袋对子', 'Pocket pair');
    return a[1] === b[1] ? copy('同花色', `${ranks} suited`) : copy('不同花色', `${ranks} offsuit`);
}

export function createPicker({commit, edit, restore, hasReturnView, t}) {
    let suit = 's';
    let replacing = null;
    let cards = [];
    let history = [];
    let requestedBoard = false;
    const suitButtons = [...suits].map(value => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.suit = value;
        button.append(symbol(value), document.createElement('span'));
        button.onclick = () => selectSuit(value);
        button.onkeydown = event => {
            if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            selectSuit(suits[(suits.indexOf(suit) + (event.key === 'ArrowLeft' ? 3 : 1)) % 4]);
            suitButtons[suits.indexOf(suit)].focus();
        };
        $('suitSwitch').append(button);
        return button;
    });

    let lastDraw = null;
    let activeIndex = 0;
    const buttons = [...ranks].map((rank, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'card-button';
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        leaf.append(button);
        place(leaf, i);
        button.onclick = () => {
            const next = pickCard(cards, rank + suit, replacing ?? cards.length);
            if (next === cards) return;
            history.push(cards);
            if (history.length > 32) history.shift();
            lastDraw = {source:button.querySelector('.paper'), index: replacing ?? cards.length};
            requestedBoard = false;
            replacing = null;
            commit(next);
        };
        button.onpointerenter = event => {
            if (event.pointerType === 'mouse' && !button.disabled) openLeaf(buttons, i);
        };
        button.onfocus = () => {
            activeIndex = i;
            rove();
            if (button.matches(':focus-visible')) openLeaf(buttons, i);
        };
        $('deckGrid').append(leaf);
        return button;
    });

    function rove() {
        if (buttons[activeIndex]?.disabled) activeIndex = buttons.findIndex(b => !b.disabled);
        if (activeIndex < 0) activeIndex = 0;
        for (const [i, button] of buttons.entries()) {
            button.tabIndex = !button.disabled && activeIndex === i ? 0 : -1;
        }
    }

    const deck = $('deckGrid');
    // Arrange the actual cards on entry. A pointer or keyboard action
    // finishes the opening deal so it can never block a selection.
    if (motionEnabled()) {
        const intro = [];
        for (const [i, leaf] of [...deck.children].entries()) {
            const direction = (i - 6) / 6;
            intro.push(leaf.animate([
                {translate: `${-direction * 235}% 38%`, rotate: `${-direction * 18}deg`, opacity: 0},
                {opacity: 1, offset: .44},
                {translate: '0% 0%', rotate: '0deg', opacity: 1}
            ], {duration: 830, delay: 24 * Math.abs(i - 6), fill: 'backwards',
                easing: 'cubic-bezier(.16,.76,.17,1)'}));
        }
        const finishDeal = () => { for (const animation of intro) animation.finish(); };
        // The face may still be travelling when it is pressed. Hold the
        // pointer on that card through release before settling the fan.
        deck.addEventListener('pointerdown', event => {
            const card = event.target.closest('.card-button');
            if (!card || card.disabled) return;
            card.setPointerCapture(event.pointerId);
            finishDeal();
        }, {capture: true, once: true});
        deck.addEventListener('focusin', finishDeal, {once: true});
        $('suitSwitch').addEventListener('click', finishDeal, {once: true});
    }
    deck.onpointerleave = () => openLeaf(buttons, -1);
    deck.onfocusout = event => {
        if (!deck.contains(event.relatedTarget)) openLeaf(buttons, -1);
    };
    deck.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const i = buttons.indexOf(event.target);
        if (i < 0) return;
        const enabled = buttons.map((button,index) => button.disabled ? -1 : index).filter(index => index >= 0);
        const j = enabled.indexOf(i);
        let destination;
        if (event.key === 'Home') destination = enabled[0];
        else if (event.key === 'End') destination = enabled.at(-1);
        else if (event.key === 'ArrowLeft') destination = enabled[j-1];
        else if (event.key === 'ArrowRight') destination = enabled[j+1];
        else if (compactDeck.matches) {
            const up = event.key === 'ArrowUp';
            if ((up && i < 7) || (!up && i >= 7)) return;
            const across = enabled.filter(k => up ? k < 7 : k >= 7);
            const column = i + (up ? -6.5 : 6.5);
            destination = across.sort((a,b) => Math.abs(a-column)-Math.abs(b-column))[0];
        } else {
            const step = event.key === 'ArrowUp' ? -1 : 1;
            selectSuit(suits[(suits.indexOf(suit)+step+4)%4]);
        }
        buttons[destination]?.focus();
    };

    function selectSuit(value) {
        const changed = suit !== value;
        suit = value;
        if (changed) openLeaf(buttons, -1);
        for (const button of suitButtons) {
            const code = button.dataset.suit;
            button.lastChild.textContent = copy(...suitNames[code]);
            button.setAttribute('aria-label', button.lastChild.textContent);
            button.tabIndex = code === value ? 0 : -1;
            button.setAttribute('aria-pressed', String(code === value));
        }
        const index = buttons.indexOf(document.activeElement);
        const keyboard = document.activeElement?.matches(':focus-visible');
        deck.dataset.suit = value;
        for (const [i, button] of buttons.entries()) {
            const code = ranks[i] + suit;
            const used = cards.includes(code.toLowerCase());
            if (button.dataset.card !== code) {
                const paper = artwork(ranks[i], suit);
                button.replaceChildren(paper);
                if (changed && motionEnabled()) {
                    paper.animate([
                        {transform: 'translateY(4%) rotateY(-16deg)', filter: 'brightness(.62)'},
                        {transform: 'translateY(0) rotateY(0)', filter: 'brightness(1)'}
                    ], {duration: 330, delay: i*14, easing: 'cubic-bezier(.25,.6,.28,1)', fill: 'backwards'});
                }
            }
            button.dataset.card = code;
            button.setAttribute('aria-label', cardLabel(code));
            button.disabled = used || (cards.length >= 7 && replacing === null);
            button.dataset.used = String(used);
            button.parentElement.dataset.used = String(used);
        }
        rove();
        if (index >= 0 && buttons[index].disabled) {
            const next = [...buttons.slice(index + 1), ...buttons.slice(0, index)].find(b => !b.disabled);
            if (keyboard) (next || $('equityButton')).focus({preventScroll: true});
        }
        rove();
    }

    function cancelEdit() {
        replacing = null;
        requestedBoard = false;
        if (!restore()) render(cards);
    }
    function undo() {
        if (replacing !== null || requestedBoard) cancelEdit();
        else if (cards.length) {
            commit(history.pop() ?? cards.slice(0, -1));
        }
    }
    $('cancelEdit').onclick = cancelEdit;
    $('undoCard').onclick = undo;
    $('mainContent').addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Escape' && !$('cancelEdit').hidden) {
            event.preventDefault();
            cancelEdit();
            return;
        }
        if (!event.target.closest('#deckSection, .table-cards, .action-area')) return;
        if (event.key === 'Backspace' || event.key === 'Delete') {
            event.preventDefault();
            undo();
        }
    });
    function target(index) {
        if (replacing === index) return cancelEdit();
        edit();
        requestedBoard = index === cards.length && cards.length >= 2;
        replacing = index < cards.length ? index : null;
        if (replacing !== null) suit = cards[index][1];
        render(cards);
        const first = $('deckGrid').querySelector('[tabindex="0"]');
        first?.focus({preventScroll: true});
        if (first && first.getBoundingClientRect().bottom > innerHeight) {
            deck.scrollIntoView({block: 'center'});
        }
    }

    function render(next, reset = false) {
        if (reset) {
            suit = 's';
            history = [];
            replacing = null;
            requestedBoard = false;
        }

        cards = next;
        const count = cards.length;
        const canAnalyze = handReady(count);
        const board = cards.slice(2);
        const title = replacing !== null ? 'replace' : count < 2 ? 'start' : count === 2 ? 'hole' : 'board';
        $('pickTitle').textContent = t(requestedBoard ? 'table.board' : `table.${title}`);
        let hint = t('table.first');
        if (count === 1) hint = t('table.second');
        if (count === 2) hint = t('table.ready');
        if (count === 3 || count === 4) hint = copy(`翻牌还差 ${5 - count} 张。`, `Add ${5 - count} more to complete the flop.`);
        if (count === 5) hint = t('table.flop');
        if (count === 6) hint = t('table.turn');
        if (count === 7) hint = t('table.river');
        if (count === 1) $('pickTitle').textContent = t('table.one');
        if (replacing !== null) {
            $('pickTitle').textContent = t('table.replace');
            const label = cardLabel(cards[replacing]);
            hint = copy(`选一张牌替换${label}，或点撤销取消。`, `Pick a card to replace ${label}, or undo to cancel.`);
        }
        if (requestedBoard) hint = count === 2 ? t('table.selectFlop') : t('table.selectNext');
        $('pickHint').textContent = hint;
        $('equityButton').disabled = !canAnalyze || replacing !== null;
        $('equityButton').hidden = !canAnalyze || replacing !== null;
        $('undoCard').hidden = !count;
        $('suitSwitch').setAttribute('aria-label', t('table.suits'));
        const editing = replacing !== null || requestedBoard || hasReturnView();
        $('resetButton').hidden = !count || editing;
        $('cancelEdit').hidden = !editing;
        $('heroExample').hidden = Boolean(count);
        $('undoCard').disabled = !count;
        $('undoCard').title = t('table.undo');
        $('tableCaption').hidden = count < 2;
        $('handName').textContent = board.length ? copy(`${board.length} 张公共牌`, `${board.length} on board`) : describeHand(cards);
        $('boardArea').hidden = count < 2;
        $('addBoard').hidden = count === 7 || Boolean(board.length && !canAnalyze);
        $('addBoard').querySelector('span').textContent = count === 5 ? t('table.addTurn') :
            count === 6 ? t('table.addRiver') : t('table.addBoard');
        $('addBoard').onclick = () => target(count);
        $('heroSlots').replaceChildren(...cards.slice(0,2).map((card, i) => cardSlot(card, i, i === replacing, target)));
        $('boardSlots').replaceChildren(...board.map((card, i) => cardSlot(card, i + 2, i + 2 === replacing, target)));

        $('mainContent').dataset.cards = count;
        $('mainContent').dataset.replacing = String(replacing !== null);
        $('mainContent').dataset.ready = String(canAnalyze);
        $('mainContent').dataset.boardTarget = String(requestedBoard);
        selectSuit(suit);
        if (lastDraw) {
            openLeaf(buttons, -1);
            deal(lastDraw.source, document.querySelectorAll('.table-cards .card-slot')[lastDraw.index]);
            lastDraw = null;
        }
    }
    function finishEdit() {
        if (replacing === null && !requestedBoard) return;
        replacing = null;
        requestedBoard = false;
        render(cards);
    }
    return {render, finishEdit};
}

export function initDesign() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const toggle = $('motionToggle');
    function motion(on) {
        document.documentElement.dataset.motion = on ? 'on' : 'off';
        toggle.setAttribute('aria-checked', String(on));
    }
    motion(!reduce.matches && readStorage('qpds.motion') !== 'off');
    reduce.addEventListener('change', event => motion(!event.matches && readStorage('qpds.motion') !== 'off'));
    toggle.onclick = () => {
        const on = toggle.getAttribute('aria-checked') !== 'true';
        motion(on);
        writeStorage('qpds.motion', on ? 'on' : 'off');
    };
    document.querySelectorAll('dialog').forEach(dialog => {
        dialog.addEventListener('click', event => {
            if (event.target === dialog && !isInside(event, dialog)) dialog.close();
            if (event.target.closest('[data-close]')) dialog.close();
        });
    });
    const companion = $('pokerCompanion');
    if (['localhost','127.0.0.1'].includes(location.hostname)) companion.href = 'http://localhost:5173/DPoker/';
}

function isInside(event, dialog) {
    const rect = dialog.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
}
