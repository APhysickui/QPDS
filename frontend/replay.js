/** Extract allow-listed decision snapshots on device. No raw file leaves the browser. */
import { copy } from './controls.js';

const boardLengths = { PREFLOP: 0, FLOP: 3, TURN: 4, RIVER: 5 };
const positions = new Set(['BTN', 'SB', 'BB', 'UTG', 'UTG1', 'UTG2', 'MP1', 'MP2', 'MP3', 'LJ', 'HJ', 'CO']);
const actions = new Set(['fold', 'call', 'check', 'bet', 'raise', 'allin', 'all-in', 'all_in']);
const chips = ['pot_size', 'to_call', 'hero_stack', 'villain_stack', 'hero_bet', 'min_raise', 'hero_invested'];
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isChipValue = value => Number.isFinite(value) && value <= 1e9 && (value === 0 || value >= 1e-9);

export function validateSituation(raw, fromReplay = false) {
    const fail = () => { throw new Error(copy('局面中的牌面、筹码或行动限制无效。', 'Invalid cards, stacks or action limits.')); };
    if (!isObject(raw) || !Array.isArray(raw.hero_cards) || raw.hero_cards.length !== 2 ||
        !Array.isArray(raw.board) || typeof raw.street !== 'string' ||
        !Object.hasOwn(boardLengths, raw.street) || raw.board.length !== boardLengths[raw.street]) fail();
    const cards = [...raw.hero_cards, ...raw.board].map(code => {
        if (typeof code !== 'string' || !/^[2-9TJQKA][SHDC]$/i.test(code)) fail();
        return code[0].toUpperCase() + code[1].toLowerCase();
    });
    if (new Set(cards).size !== cards.length || !Number.isInteger(raw.num_opponents) ||
        raw.num_opponents < 1 || raw.num_opponents > 8 || !positions.has(raw.position)) fail();
    const payload = {hero_cards: cards.slice(0, 2), board: cards.slice(2), street: raw.street,
        position: raw.position, num_opponents: raw.num_opponents};
    for (const key of chips) {
        if (!fromReplay && ['hero_bet', 'hero_invested', 'min_raise'].includes(key) && raw[key] == null) continue;
        if (!isChipValue(raw[key])) fail();
        payload[key] = raw[key];
    }
    if (raw.to_call > raw.hero_stack || raw.min_raise < 0.01) fail();
    for (const [key, fallback] of [['can_raise', true], ['side_pot', false]]) {
        const value = fromReplay ? raw[key] : raw[key] ?? fallback;
        if (typeof value !== 'boolean') fail();
        payload[key] = value;
    }
    return payload;
}

export function parseReplay(text) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > 1_000_000) {
        throw new Error(copy('手牌文件不能超过 1 MB。', 'Hand files must be 1 MB or smaller.'));
    }
    let raw;
    try { raw = JSON.parse(text); }
    catch { throw new Error(copy('无法读取 JSON 手牌记录。', 'Invalid hand history JSON.')); }
    if (!isObject(raw) || raw.format !== 'dpoker.hand' || raw.schemaVersion !== 1 ||
        typeof raw.viewer !== 'string' || !raw.viewer.trim() ||
        !Array.isArray(raw.decisions) || raw.decisions.length > 128) {
        throw new Error(copy('仅支持 DPoker v1 手牌导出文件。', 'Select a DPoker v1 hand export.'));
    }
    const decisions = [];
    raw.decisions.forEach((decision, index) => {
        if (!isObject(decision)) throw new Error(copy('决策记录无效。', 'Invalid decision record.'));
        if (decision.actor !== raw.viewer) return;
        const payload = validateSituation(decision.situation, true);
        decisions.push({ index, payload, analysis_supported: !payload.side_pot,
            action: actions.has(decision.action) ? decision.action : '' });
    });
    if (!decisions.length) throw new Error(copy('记录中没有你的决策。', 'No decisions for the viewer in this hand.'));
    return {hand: Number.isSafeInteger(raw.hand) && raw.hand >= 0 ? raw.hand : 0,
        truncated: Boolean(raw.truncated), decisions};
}
