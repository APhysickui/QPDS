import { byId as $, copy, printedCard, readStorage, writeStorage } from './controls.js';
import { initRanges } from './ranges.js';
import { parseReplay, validateSituation } from './replay.js';

export { rangeCells, expandRange } from './ranges.js';

const base = { pot_size: 100, to_call: 20, hero_stack: 500, villain_stack: 500, position: 'BTN',
    num_opponents: 1, risk_preference: 5, hero_bet: 0, min_raise: 20, can_raise: true };
export const examples = [
    { ...base, hero_cards: ['As', 'Ah'], board: [], street: 'PREFLOP', villain_range: 'KK' },
    { ...base, hero_cards: ['As', 'Ks'], board: ['Qs', 'Js', '2h'], street: 'FLOP', villain_range: 'QQ,JJ,AQ,KQ' },
    { ...base, to_call: 80, min_raise: 80, hero_cards: ['3s', '3h'], board: ['Ks', 'Kd', 'Kh', 'Kc', '2s'], street: 'RIVER', villain_range: 'AA' },
    { ...base, hero_cards: ['Ah', 'Qh'], board: ['Ac', '9h', '7h', '2s'], street: 'TURN',
        villain_range: '77+,ATs+,AJo+,KQs', continuing_range: '99,77,AA,AK' },
    { ...base, hero_cards: ['2c', '3d'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'], street: 'RIVER',
        num_opponents: 2, can_raise: false, analysis_mode: 'equity' },
];

const storageKey = 'qpds.situations.v1';

function loadSaved() {
    try {
        const raw = JSON.parse(readStorage(storageKey) || '[]');
        if (Array.isArray(raw)) return raw.filter(item => typeof item?.name === 'string' && item.payload).slice(-20);
    } catch { /* A damaged entry must not stop the workspace loading. */ }
    return [];
}

export function initWorkbench({ gather, apply, onError, getState, analyze, validate, translateAction, t }) {
    const syncRanges = initRanges(getState, onError);
    const steps = $('replayStep'), replayControls = $('replayControls');
    let replay = null;
    let readId = 0;
    let manual = false;

    function describeReplay() {
        if (!replay) return;
        const i = steps.selectedIndex;
        replay.decisions.forEach(({payload}, index) => {
            steps.options[index].textContent = `${index + 1}. ${t(`streets.${payload.street}`)} · ${t('fields.pot')} ${payload.pot_size} · ${t('fields.toCall')} ${payload.to_call}`;
        });
        const decision = replay.decisions[i];
        $('replayPrev').disabled = i === 0;
        $('replayNext').disabled = i === replay.decisions.length - 1;
        const action = translateAction(decision.action);
        $('replayNote').textContent = manual ? t('review.manual') :
            copy(`第 ${replay.hand} 手 · 当时选择「${action}」。`, `Hand ${replay.hand} · Recorded action: ${action}. `) +
            t(decision.analysis_supported ? 'review.edit' : 'review.sidePot') +
            (replay.truncated ? t('review.truncated') : '');
    }

    function showStep(index) {
        if (!replay?.decisions[index]) return;
        manual = false;
        steps.selectedIndex = index;
        apply(replay.decisions[index].payload);
        describeReplay();
    }

    function detach() {
        readId++;
        if (replay) {
            manual = true;
            describeReplay();
        }
    }

    function leaveReplay() {
        readId++;
        replay = null;
        replayControls.hidden = true;
        steps.replaceChildren();
    }

    $('historyFile').onchange = async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        const current = ++readId;
        event.target.value = '';
        try {
            if (file.size > 1_000_000) throw new Error(t('review.size'));
            const text = await file.text();
            if (current !== readId) return;
            replay = parseReplay(text);
            steps.replaceChildren(...replay.decisions.map((_, i) => new Option('', String(i))));
            replayControls.hidden = false;
            showStep(0);
        } catch (error) {
            if (current === readId) onError(error.message);
        }
    };
    steps.onchange = () => showStep(steps.selectedIndex);
    $('replayPrev').onclick = () => showStep(steps.selectedIndex - 1);
    $('replayNext').onclick = () => showStep(steps.selectedIndex + 1);
    $('replayRestore').onclick = () => showStep(steps.selectedIndex);

    function chooseExample(index) {
        leaveReplay();
        apply(examples[index]);
    }
    const titles = ['aces', 'draw', 'quads', 'turn', 'split'];
    examples.forEach(({hero_cards}, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.example = i;
        const pair = document.createElement('span');
        pair.className = 'practice-pair';
        pair.setAttribute('aria-hidden', 'true');
        for (const code of hero_cards) {
            const card = document.createElement('span');
            card.dataset.suit = code[1];
            card.textContent = printedCard(code);
            pair.append(card);
        }
        const label = document.createElement('span');
        label.dataset.i18n = `review.${titles[i]}`;
        button.append(pair, label);
        button.onclick = () => chooseExample(i);
        $('practiceExamples').append(button);
    });
    $('heroExample').onclick = () => {
        chooseExample(1);
        analyze(false);
    };

    let saved = loadSaved();
    const list = $('savedSituation');
    function renderSaved(index = saved.length - 1) {
        list.replaceChildren(...saved.map((entry, i) => new Option(entry.name, String(i))));
        list.selectedIndex = Math.min(saved.length - 1, index);
        list.closest('.save-row').hidden = !saved.length;
        list.disabled = $('loadSituation').disabled = $('deleteSituation').disabled = !saved.length;
    }
    function persist(next, index) {
        if (!writeStorage(storageKey, JSON.stringify(next))) {
            onError(t('review.unavailable'));
            return false;
        }
        saved = next;
        renderSaved(index);
        onError('');
        $('saveNote').hidden = false;
        $('saveNote').textContent = `${t('review.local')} · ${saved.length} / 20`;
        return true;
    }
    $('saveSituation').onclick = () => {
        if (!validate(false, true)) return;
        const payload = gather();
        const name = $('situationName').value.trim() || `${payload.hero_cards.join(' ')} · ${payload.street}`;
        if (persist([...saved, { name, payload }].slice(-20))) $('situationName').value = '';
    };
    $('loadSituation').onclick = () => {
        try {
            const {payload} = saved[list.selectedIndex];
            validateSituation(payload);
            leaveReplay();
            apply(payload);
        } catch (error) {
            onError(error.message);
        }
    };
    $('deleteSituation').onclick = () => {
        const i = list.selectedIndex;
        if (i >= 0) persist(saved.filter((_, index) => index !== i), i);
    };
    renderSaved();
    return { detach, syncRanges, leaveReplay, cancelRead: () => { readId++; }, translate: () => { syncRanges(); describeReplay(); } };
}
