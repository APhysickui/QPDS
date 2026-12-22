import { byId as $, cardLabel, copy, formatChips, gridNavigation, symbols } from './controls.js';

const percent = (value, digits = 1) => `${(100 * value).toFixed(digits)}%`;
const cases = n => n.toLocaleString('en-US');
const signed = number => (number > 0 ? '+' : '') + number.toFixed(1);
const points = number => signed(number * 100) + copy(' 个百分点', ' pp');

function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

export function outcomeShares(stats) {
    const { win, tie, loss } = stats.outcomes;
    const total = win + tie + loss;
    return [win, tie, loss].map(count => count / total);
}

export function describeEstimate(stats) {
    if (stats.method === 'exact') {
        return copy(`精确枚举 · ${cases(stats.iterations)} 种摊牌`, `Exact · ${cases(stats.iterations)} showdowns`);
    }
    const samples = cases(stats.iterations);
    const partial = stats.iterations < stats.requested_iterations ? ` / ${cases(stats.requested_iterations)}` : '';
    return copy(`模拟 · ${samples}${partial} 个有效样本`, `Monte Carlo · ${samples}${partial} valid samples`);
}

function renderOutcomes(stats, threshold) {
    const report = $('equityReport');
    report.replaceChildren();
    report.hidden = !stats?.outcomes;
    if (report.hidden) return;
    const topline = node('div', 'equity-topline');
    const label = node('div', 'equity-heading');
    label.append(node('span', '', copy('底池权益', 'Pot equity')), node('strong', '', percent(stats.equity, 2)));
    const method = node('div', 'equity-method');
    method.append(node('span', 'estimate-method', describeEstimate(stats)));
    if (stats.method === 'monte_carlo') {
        const interval = stats.confidence_interval_95.map(x => percent(x, 2)).join(' – ');
        method.append(node('span', '', copy('95% 抽样区间 ', '95% sampling interval ') + interval));
    } else {
        method.append(node('span', '', copy(`对手可用组合 ${cases(stats.legal_combos)} 组`, `${cases(stats.legal_combos)} live combinations`)));
    }
    topline.append(label, method);
    const bar = node('div', 'equity-bar');
    bar.setAttribute('aria-hidden', 'true');
    const legend = node('div', 'outcomes');
    const labels = [copy('独赢', 'Win'), copy('平分', 'Tie'), copy('落败', 'Loss')];
    const counts = [stats.outcomes.win, stats.outcomes.tie, stats.outcomes.loss];
    outcomeShares(stats).forEach((share, index) => {
        const segment = node('i');
        segment.style.width = percent(share, 5);
        bar.append(segment);
        const item = node('div');
        item.append(node('span', '', labels[index]), node('strong', '', percent(share, 2)));
        item.title = `${cases(counts[index])} / ${cases(stats.iterations)}`;
        legend.append(item);
    });
    report.append(topline, bar, legend);
    const note = node('p', 'equity-note');
    if (typeof threshold === 'number' && threshold > 0) {
        const difference = stats.equity - threshold;
        note.textContent = copy('权益与跟注门槛之差 ', 'Equity minus call threshold ') + points(difference);
        const [low, high] = stats.confidence_interval_95;
        if (stats.method !== 'exact' && low <= threshold && high >= threshold) {
            note.textContent += copy('。抽样区间跨过门槛，可增加模拟次数。', '. Sampling uncertainty spans this threshold. Try more samples.');
        }
    } else {
        note.textContent = copy('权益计入平分底池时你分得的份额。', 'Equity includes your share of split pots.');
    }
    report.append(note);
}

function renderRunouts(stats, street) {
    const report = $('runoutReport');
    const previous = report.querySelector('[aria-pressed="true"]')?.dataset.runout;
    report.replaceChildren();
    report.hidden = !stats?.next_cards?.length;
    if (report.hidden) return;
    const title = node('div', 'runout-heading');
    const next = street === 'FLOP' ? copy('转牌', 'Turn') : copy('河牌', 'River');
    title.append(node('h3', '', copy(`${next}权益图`, `${next} equity map`)), node('span', '', 'NEXT CARD'));
    const guidance = copy('点选一张牌，查看它出现后的摊牌权益。', 'Pick a card to see showdown equity if it lands next.');
    const hint = node('p', 'equity-note', guidance);
    const grid = node('div', 'runout-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', guidance);
    const live = new Map(stats.next_cards.map(entry => [entry.card, entry]));
    const buttons = [];
    const detail = node('div', 'runout-detail');
    detail.setAttribute('role', 'status');

    function select(entry) {
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.runout === entry.card));
        const delta = entry.equity - stats.equity;
        const card = node('strong', 'runout-selected', entry.card[0] + symbols[entry.card[1]]);
        const info = node('div');
        info.append(node('strong', '', percent(entry.equity, 2)), node('span', '', points(delta)));
        const weight = node('div');
        weight.append(node('span', '', copy('出现概率 ', 'Chance ') + percent(entry.probability, 2)),
            node('span', '', cases(entry.cases) + (stats.method === 'exact' ? copy(' 种摊牌', ' showdowns') : copy(' 个样本', ' samples'))));
        detail.replaceChildren(card, info, weight);
    }

    for (const suit of 'shdc') {
        for (const rank of 'AKQJT98765432') {
            const key = rank + suit;
            const entry = live.get(key);
            const button = node('button', '', rank + symbols[suit]);
            button.type = 'button';
            button.dataset.runout = key;
            button.disabled = !entry;
            if (entry) {
                const delta = entry.equity - stats.equity;
                const band = delta > 0.2 ? 'hot' : delta > 0.02 ? 'up' : delta < -0.2 ? 'cold' : delta < -0.02 ? 'down' : 'flat';
                button.dataset.band = band;
                button.title = `${cardLabel(key)} · ${percent(entry.equity, 2)} · ${points(delta)}`;
                button.setAttribute('aria-label', button.title);
                button.onclick = () => select(entry);
                button.onfocus = () => select(entry);
            } else {
                button.title = copy('已知、被阻断或未抽到', 'Known, blocked or not sampled');
            }
            buttons.push(button);
            grid.append(button);
        }
    }
    const first = live.get(previous) || stats.next_cards.reduce((a, b) => a.equity >= b.equity ? a : b);
    select(first);
    gridNavigation(grid, buttons);
    const legend = node('div', 'runout-legend');
    legend.append(node('span', '', copy('权益降低', 'Lower')), node('i'), node('span', '', copy('权益提高', 'Higher')));
    report.append(title, hint, grid, legend, detail);
    if (stats.method === 'monte_carlo') {
        report.append(node('p', 'equity-note', copy('每张牌仅使用相关样本，波动大于总体模拟。', 'Each card uses a subset of simulations and has higher sampling error.')));
    }
}

export function raiseEV(pot, investment, opponentCall, fold, equity) {
    const calledEV = equity * (pot + investment + opponentCall) - investment;
    return pot * fold + (1 - fold) * calledEV;
}

function sensitivity(data, payload, translateAction) {
    const raises = data.candidates.filter(c => typeof c.called_ev === 'number');
    if (raises.length === 0) return null;
    const section = node('details', 'sensitivity');
    section.append(node('summary', '', copy('如果对手更常跟注？', 'What if they call more often?')));
    const fields = node('div', 'sensitivity-body');
    const model = data.continuing_stats
        ? `${copy('基于跟注范围', 'From continuing range')} · ${describeEstimate(data.continuing_stats)}`
        : copy('默认假设被跟注时权益不变。', 'The default assumes the same equity when called.');
    fields.append(node('p', 'equity-note', model));
    const choice = node('select');
    choice.setAttribute('aria-label', copy('试算的加注金额', 'Raise size to explore'));
    for (const [i, candidate] of raises.entries()) {
        const action = translateAction(candidate.action);
        const opening = action === translateAction('bet');
        const label = action + (opening ? ' ' : copy('至 ', ' to ')) + formatChips(candidate.raise_to);
        choice.append(new Option(label, String(i), false, candidate.amount === data.amount));
    }
    const slider = text => {
        const label = node('label');
        const input = node('input');
        input.type = 'range';
        input.min = '0';
        input.max = '100';
        input.step = '0.1';
        const display = node('strong');
        label.append(node('span', '', text), display, input);
        fields.append(label);
        return {input, display};
    };
    fields.append(choice);
    const folds = slider(copy('全部弃牌的概率', 'Everyone folds'));
    const share = slider(copy('被跟注时的权益', 'Equity when called'));
    const output = node('output', 'scenario-result');
    const reset = node('button', '', copy('还原假设', 'Reset assumptions'));
    reset.type = 'button';
    // Keep the server's full precision for sliders that have not been
    // changed. The range control itself rounds to a tenth of a point.
    function probability(slider, original) {
        return slider.input.value === slider.initial ? original : Number(slider.input.value) / 100;
    }
    const update = () => {
        const c = raises[choice.selectedIndex];
        const fold = probability(folds, c.fold_probability);
        const equity = probability(share, c.called_equity);
        folds.display.textContent = percent(fold);
        share.display.textContent = percent(equity);
        const ev = raiseEV(payload.pot_size, c.effective_investment, c.opponent_call, fold, equity);
        output.textContent = copy('试算 EV ', 'Scenario EV ') + ev.toFixed(2);
    };
    function restore() {
        const c = raises[choice.selectedIndex];
        folds.input.value = c.fold_probability * 100;
        share.input.value = c.called_equity * 100;
        folds.initial = folds.input.value;
        share.initial = share.input.value;
        update();
        output.textContent = copy('原始 EV ', 'Original EV ') + c.expected_value.toFixed(2);
    }
    folds.input.oninput = share.input.oninput = update;
    choice.onchange = reset.onclick = restore;
    fields.append(output, reset, node('p', 'equity-note',
        copy('仅试算这一档金额，原建议和动作权重保持不变。', 'Explores this size only. The original recommendation and weights stay fixed.')));
    section.append(fields);
    restore();
    return section;
}

export function renderCandidates(data, payload, translateAction) {
    $('candidateTable')?.remove();
    $('strategySnapshot').querySelector('.sensitivity')?.remove();
    if (!Array.isArray(data.candidates)) return;
    const table = node('table', 'candidate-table');
    table.id = 'candidateTable';
    const caption = table.createCaption();
    caption.textContent = copy('动作比较 · 筹码', 'Action comparison · chips');
    const header = table.createTHead().insertRow();
    for (const text of [copy('动作', 'Action'), copy('新增投入', 'Invest'), copy('估算 EV', 'Est. EV')]) {
        const th = node('th', '', text);
        th.scope = 'col';
        header.append(th);
    }
    const body = table.createTBody();
    for (const c of data.candidates) {
        const row = body.insertRow();
        const selected = c.action === data.action && c.amount === data.amount;
        if (selected) row.className = 'selected';
        const name = translateAction(c.action) + (selected ? ' ✓' : '');
        const action = node('th', '', name);
        action.scope = 'row';
        row.append(action);
        const amount = row.insertCell();
        amount.textContent = formatChips(c.amount);
        if (c.effective_investment < c.amount) {
            const risked = formatChips(c.effective_investment);
            amount.append(node('small', 'risked', copy(`有效 ${risked}`, `${risked} at risk`)));
        }
        row.insertCell().textContent = c.expected_value.toFixed(2);
    }
    $('strategySnapshot').append(table);
    const whatIf = sensitivity(data, payload, translateAction);
    if (whatIf) $('strategySnapshot').append(whatIf);
}

function displayTab(runouts) {
    for (const [id, active] of [['actionTab', !runouts], ['runoutTab', runouts]]) {
        const button = $(id);
        button.tabIndex = active ? 0 : -1;
        button.setAttribute('aria-selected', String(active));
        $(button.getAttribute('aria-controls')).hidden = !active;
    }
}

export function initResultTabs() {
    const tabs = $('reportTabs');
    tabs.addEventListener('click', event => {
        const tab = event.target.closest('[role=tab]');
        if (tab) displayTab(tab.id === 'runoutTab');
    });
    tabs.addEventListener('keydown', event => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const showMap = event.key === 'End' || (event.key !== 'Home' && event.target.id === 'actionTab');
        displayTab(showMap);
        $(showMap ? 'runoutTab' : 'actionTab').focus();
    });
}

function syncTabs(stats, street, canCompare) {
    const tabs = $('reportTabs');
    const showMap = !tabs.hidden && $('runoutTab').getAttribute('aria-selected') === 'true';
    tabs.hidden = !canCompare || !stats?.next_cards?.length;
    for (const id of ['actionTab', 'runoutTab']) {
        const panel = $($(id).getAttribute('aria-controls'));
        if (tabs.hidden) {
            panel.removeAttribute('role');
            panel.removeAttribute('aria-labelledby');
            panel.removeAttribute('tabindex');
        } else {
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', id);
            panel.tabIndex = 0;
        }
    }
    if (tabs.hidden) {
        $('strategySnapshot').hidden = !canCompare;
        $('runoutReport').hidden = !stats?.next_cards?.length;
        return;
    }
    $('actionTab').textContent = copy('动作比较', 'Actions & EV');
    $('runoutTab').textContent = street === 'FLOP' ? copy('转牌权益图', 'Turn equity') : copy('河牌权益图', 'River equity');
    displayTab(showMap);
}

export function renderEquity(stats, street, threshold) {
    renderOutcomes(stats, threshold);
    renderRunouts(stats, street);
    syncTabs(stats, street, typeof threshold === "number");
}
