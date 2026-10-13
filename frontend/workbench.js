const RANKS = 'AKQJT98765432';
export function rangeCells() { return [...RANKS].flatMap((a, i) => [...RANKS].map((b, j) => i === j ? a + b : i < j ? a + b + 's' : b + a + 'o')); }
export function expandRange(value) {
    const result = new Set();
    for (const raw of value.replace(/\s/g, '').split(',').filter(Boolean)) {
        const token = raw.toUpperCase();
        if (/^([2-9TJQKA])\1\+$/.test(token)) {
            for (const r of RANKS.slice(0, RANKS.indexOf(token[0]) + 1))
                result.add(r + r);
        }
        else if (/^([2-9TJQKA])\1-([2-9TJQKA])\2$/.test(token)) {
            const a = RANKS.indexOf(token[0]), b = RANKS.indexOf(token[3]);
            for (const r of RANKS.slice(Math.min(a, b), Math.max(a, b) + 1))
                result.add(r + r);
        }
        else if (/^[2-9TJQKA]{2}[SO]?$/.test(token)) {
            const [a, b] = [token[0], token[1]].sort((x, y) => RANKS.indexOf(x) - RANKS.indexOf(y));
            if (a === b)
                result.add(a + b);
            else if (token.length === 2) {
                result.add(a + b + 's');
                result.add(a + b + 'o');
            }
            else
                result.add(a + b + token[2].toLowerCase());
        }
        else
            throw new Error(`无法识别范围 ${raw}`);
    }
    return result;
}
const base = { pot_size: 100, to_call: 20, hero_stack: 500, villain_stack: 500, position: 'BTN', num_opponents: 1, risk_preference: 5, hero_bet: 0, min_raise: 20, can_raise: true };
const examples = [
    { name: '翻前 · AA 对抗 KK', payload: { ...base, hero_cards: ['As', 'Ah'], board: [], street: 'PREFLOP', villain_range: 'KK' } },
    { name: '翻牌 · 同花与顺子组合听牌', payload: { ...base, hero_cards: ['As', 'Ks'], board: ['Qs', 'Js', '2h'], street: 'FLOP', villain_range: 'QQ,JJ,AQ,KQ' } },
    { name: '河牌 · 公共四条不等于优势', payload: { ...base, to_call: 80, min_raise: 80, hero_cards: ['3s', '3h'], board: ['Ks', 'Kd', 'Kh', 'Kc', '2s'], street: 'RIVER', villain_range: 'AA' } }
];
export function initWorkbench({ gather, apply, request, onError }) {
    const root = document.getElementById('workbench');
    root.innerHTML = `<details class="practice"><summary>复盘与练习 <small>REVIEW / PRACTICE</small></summary><div class="practice-body"><p>导入自己的已结束牌局，回到当时的信息，比较下一步选择。</p><label>导入 DPoker 手牌记录<input id="historyFile" type="file" accept="application/json,.json"></label><div id="replayControls" hidden><label>你的决策点<select id="replayStep"></select></label><p id="replayNote" role="status"></p></div><label>典型练习<select id="practiceExample"><option value="">选择一个局面</option>${examples.map((e, i) => `<option value="${i}">${e.name}</option>`).join('')}</select></label><div class="save-row"><input id="situationName" maxlength="40" aria-label="局面名称" placeholder="给这个局面起个名字"><button id="saveSituation" type="button">保存局面</button></div><div class="save-row"><select id="savedSituation" aria-label="已保存的局面"></select><button id="loadSituation" type="button">载入</button><button id="deleteSituation" type="button">删除</button></div><p>保存在本机浏览器，最多 20 个。复盘不会读取对手未公开底牌或提前使用后续公共牌。</p></div></details><details class="range-editor"><summary>对手范围编辑器 <small>13 × 13</small></summary><p>上三角同花，下三角不同花；未选择时按随机范围。也可继续使用原范围输入框。</p><div class="range-grid" role="group" aria-label="起手牌范围"></div><button id="clearRange" type="button">清空范围</button></details><details class="betting-limits"><summary>下注限制（可选）</summary><div class="limit-fields"><label>本街已经投入<input id="heroBetInput" type="number" min="0" value="0"></label><label>最小完整加注增量<input id="minRaiseInput" type="number" min="0.01" placeholder="未知时留空"></label><label class="check-label"><input id="canRaiseInput" type="checkbox" checked>允许加注</label></div></details>`;
    const $ = id => document.getElementById(id), range = $('rangeInput'), grid = root.querySelector('.range-grid');
    const buttons = rangeCells().map(token => { const b = document.createElement('button'); b.type = 'button'; b.textContent = token; b.dataset.hand = token; b.className = token.length === 2 ? 'pair' : token.endsWith('s') ? 'suited' : 'offsuit'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { try {
        const selected = expandRange(range.value);
        selected.has(token) ? selected.delete(token) : selected.add(token);
        range.value = [...selected].join(',');
        range.dispatchEvent(new Event('input', { bubbles: true }));
    }
    catch (e) {
        onError(e.message);
    } }; grid.append(b); return b; });
    const sync = () => { try {
        const selected = expandRange(range.value);
        for (const b of buttons)
            b.setAttribute('aria-pressed', String(selected.has(b.dataset.hand)));
    }
    catch {
        for (const b of buttons)
            b.setAttribute('aria-pressed', 'false');
    } };
    range.addEventListener('input', sync);
    $('clearRange').onclick = () => { range.value = ''; range.dispatchEvent(new Event('input', { bubbles: true })); };
    sync();
    let replay = null;
    const showStep = () => { if (!replay)
        return; const d = replay.decisions[Number($('replayStep').value)]; apply(d.payload, { blocked: !d.analysis_supported }); $('replayNote').textContent = `第 ${replay.hand} 手 · 当时选择 ${d.action}。${d.analysis_supported ? '可修改对手范围比较假设；修改牌面或筹码会转为手动练习。' : '存在全下／边池，仅支持权益分析。'}${replay.truncated ? ' 原记录只保存了前 128 次行动。' : ''}`; sync(); };
    $('historyFile').onchange = async (e) => { const file = e.target.files?.[0]; if (!file)
        return; try {
        if (file.size > 1000000)
            throw new Error('手牌文件不能超过 1 MB');
        replay = await request('/api/parse_hand_history', { history_text: await file.text() });
        const select = $('replayStep');
        select.replaceChildren();
        replay.decisions.forEach((d, i) => { const option = document.createElement('option'); option.value = i; option.textContent = `${i + 1}. ${d.payload.street} · 底池 ${d.payload.pot_size} · 待跟注 ${d.payload.to_call}`; select.append(option); });
        $('replayControls').hidden = false;
        showStep();
    }
    catch (error) {
        onError(error.message);
    }
    finally {
        e.target.value = '';
    } };
    $('replayStep').onchange = showStep;
    $('practiceExample').onchange = e => { if (e.target.value === '')
        return; apply(examples[Number(e.target.value)].payload); $('replayControls').hidden = true; sync(); };
    let saved = [];
    try {
        const raw = JSON.parse(localStorage.getItem('qpds.situations.v1') || '[]');
        if (Array.isArray(raw))
            saved = raw.filter(x => typeof x?.name === 'string' && x?.payload && Array.isArray(x.payload.hero_cards)).slice(-20);
    }
    catch { }
    const renderSaved = () => { $('savedSituation').replaceChildren(); saved.forEach((entry, i) => { const o = document.createElement('option'); o.value = i; o.textContent = entry.name; $('savedSituation').append(o); }); $('loadSituation').disabled = $('deleteSituation').disabled = !saved.length; };
    const persist = () => { localStorage.setItem('qpds.situations.v1', JSON.stringify(saved)); renderSaved(); };
    $('saveSituation').onclick = () => { try {
        const payload = gather();
        if (payload.hero_cards.length !== 2)
            throw new Error('先选择两张底牌再保存');
        const name = $('situationName').value.trim() || `${payload.hero_cards.join(' ')} · ${payload.street}`;
        saved = [...saved, { name, payload }].slice(-20);
        persist();
        $('situationName').value = '';
    }
    catch (e) {
        onError(e.message);
    } };
    $('loadSituation').onclick = () => { try {
        const entry = saved[Number($('savedSituation').value)];
        if (entry) {
            apply(entry.payload);
            $('replayControls').hidden = true;
            sync();
        }
    }
    catch (e) {
        onError('无法读取该局面：' + e.message);
    } };
    $('deleteSituation').onclick = () => { try {
        saved.splice(Number($('savedSituation').value), 1);
        persist();
    }
    catch (e) {
        onError(e.message);
    } };
    renderSaved();
    localizeWorkbench(root);
}

function localizeWorkbench(root) {
    const copies = {
        '复盘与练习': 'Review & practice',
        '导入自己的已结束牌局，回到当时的信息，比较下一步选择。': 'Import a finished hand and compare decisions using only information known at the time.',
        '导入 DPoker 手牌记录': 'Import a DPoker hand',
        '你的决策点': 'Your decision point',
        '典型练习': 'Practice examples',
        '选择一个局面': 'Choose a situation',
        '翻前 · AA 对抗 KK': 'Preflop · AA versus KK',
        '翻牌 · 同花与顺子组合听牌': 'Flop · Flush and straight combo draw',
        '河牌 · 公共四条不等于优势': 'River · Quads on board need not favor you',
        '给这个局面起个名字': 'Name this situation',
        '局面名称': 'Situation name',
        '已保存的局面': 'Saved situations',
        '保存局面': 'Save situation',
        '载入': 'Load',
        '删除': 'Delete',
        '保存在本机浏览器，最多 20 个。复盘不会读取对手未公开底牌或提前使用后续公共牌。': 'Keep up to 20 situations in this browser. Replay excludes hidden opponent cards and future board cards.',
        '对手范围编辑器': 'Opponent range editor',
        '上三角同花，下三角不同花；未选择时按随机范围。也可继续使用原范围输入框。': 'Suited above the diagonal, offsuit below. Empty means random. You can also type a range.',
        '清空范围': 'Clear range',
        '下注限制（可选）': 'Betting limits (optional)',
        '本街已经投入': 'Already bet this street',
        '最小完整加注增量': 'Minimum full raise increment',
        '未知时留空': 'Leave empty if unknown',
        '允许加注': 'Raising permitted',
    };
    const textNodes=[];
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){const node=walker.currentNode,key=node.textContent.trim();if(copies[key])textNodes.push({node,key});}
    const attributes=[];
    for(const node of root.querySelectorAll('[placeholder],[aria-label]'))for(const attr of ['placeholder','aria-label']){const key=node.getAttribute(attr);if(copies[key])attributes.push({node,attr,key});}
    const update=()=>{const en=document.documentElement.lang==='en';for(const {node,key} of textNodes)node.textContent=en?copies[key]:key;for(const {node,attr,key} of attributes)node.setAttribute(attr,en?copies[key]:key);};
    new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});update();
}
