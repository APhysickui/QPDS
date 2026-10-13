import { translations } from './translations.js';
import { initWorkbench } from './workbench.js';
import { initDesign } from './design.js';
let analysisRun = 0;
const API_STORAGE_KEY = 'qpds.apiBaseUrl';
const API_QUERY_PARAM = 'api';
const LOCAL_API_URL = 'http://localhost:8080';
const GITHUB_DEFAULT_API_URL = 'https://qpds-backend.onrender.com';
function sanitizeApiUrl(url) {
    if (!url) {
        return null;
    }
    try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            return null;
        }
        return parsed.origin;
    }
    catch (error) {
        return null;
    }
}
function resolveDefaultApiUrl() {
    if (window.location.hostname.endsWith('github.io')) {
        return GITHUB_DEFAULT_API_URL;
    }
    const override = sanitizeApiUrl(window.API_BASE_URL);
    if (override) {
        return override;
    }
    return LOCAL_API_URL;
}
function resolveApiUrl({ skipQuery = false } = {}) {
    if (!skipQuery) {
        const params = new URLSearchParams(window.location.search);
        const fromQuery = sanitizeApiUrl(params.get(API_QUERY_PARAM));
        if (fromQuery) {
            params.delete(API_QUERY_PARAM);
            const nextQuery = params.toString();
            const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
            window.history.replaceState({}, '', nextUrl);
            localStorage.setItem(API_STORAGE_KEY, fromQuery);
            return fromQuery;
        }
    }
    const stored = sanitizeApiUrl(localStorage.getItem(API_STORAGE_KEY));
    if (stored) {
        return stored;
    }
    return resolveDefaultApiUrl();
}
let API_URL = resolveApiUrl();
let deckGrid;
let heroSlots;
let boardSlots;
let streetOptions;
let positionSelect;
let riskSlider;
let riskValue;
let langToggle;
let apiConfigBtn;
let apiStatusLabel;
let loadingIndicator;
let actionValue;
let confidenceValue;
let evValue;
let resultBanner;
let explanationBox;
let factorsGrid;
let strategySnapshot;
let strategyDistribution;
let strategyAssumptions;
let breakEvenValue;
let errorBox;
let summaryGrid;
let opponentInsightsPanel;
let opponentArchetype;
let opponentSummary;
let opponentNotesContainer;
let opponentAggressionMetric;
let opponentBettingMetric;
let opponentPsychologyMetric;
let opponentRangeMetric;
let stageValueEl;
let riskMetricValueEl;
let analysisHeroCards;
let analysisBoardCards;
let analysisSummaryModal;
let analysisStrategyModal;
let analysisOpponentModal;
let closeAnalysisSummaryBtn;
let closeAnalysisStrategyBtn;
let closeAnalysisOpponentBtn;
let analysisSummaryBtn;
let analysisStrategyBtn;
let analysisOpponentBtn;
let numOpponentsInput;
let opponentModal;
let opponentModalBtn;
let opponentInlineBtn;
let opponentModalClose;
let opponentModalCancel;
let opponentModalSave;
let opponentDraft = null;
let opAggressionInput;
let opTightnessInput;
let opBluffInput;
let opConfidenceInput;
let opTiltInput;
let opBetPctInput;
let opActionStreet;
let opActionType;
let opActionAmount;
let opActionPot;
let opNotesInput;
let opAggressionValue;
let opTightnessValue;
let opBluffValue;
let opConfidenceValue;
let opTiltValue;
const positionLabels = {
    BTN: { en: 'Dealer button (BTN)', zh: '庄家按钮位（BTN）' },
    CO: { en: 'One before button (CO)', zh: '按钮前一位（CO）' },
    HJ: { en: 'Two before button (HJ)', zh: '按钮前两位（HJ）' },
    LJ: { en: 'Three before button (LJ)', zh: '按钮前三位（LJ）' },
    MP3: { en: 'Middle position 3 (MP3)', zh: '中间位 3（MP3）' },
    MP2: { en: 'Middle position 2 (MP2)', zh: '中间位 2（MP2）' },
    MP1: { en: 'Middle position (MP)', zh: '中间位（MP）' },
    UTG2: { en: 'Third to act (UTG+2)', zh: '翻前第三位行动（UTG+2）' },
    UTG1: { en: 'Second to act (UTG+1)', zh: '翻前第二位行动（UTG+1）' },
    UTG: { en: 'First to act preflop (UTG)', zh: '翻前第一位行动（UTG）' },
    SB: { en: 'Small blind (SB)', zh: '小盲位（SB）' },
    BB: { en: 'Big blind (BB)', zh: '大盲位（BB）' }
};
const positionsByPlayerCount = Object.freeze(JSON.parse(document.getElementById('positionModelData').textContent));
const streetBoardCounts = {
    PREFLOP: 0,
    FLOP: 3,
    TURN: 4,
    RIVER: 5
};
const actionLabels = {
    en: {
        fold: 'Fold',
        check: 'Check',
        call: 'Call',
        raise: 'Raise',
        all_in: 'All-in'
    },
    zh: {
        fold: '弃牌',
        check: '过牌',
        call: '跟注',
        raise: '加注',
        all_in: '全下'
    }
};
const suits = [
    { key: 'spades', symbol: '♠', code: 's' },
    { key: 'hearts', symbol: '♥', code: 'h' },
    { key: 'diamonds', symbol: '♦', code: 'd' },
    { key: 'clubs', symbol: '♣', code: 'c' }
];
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const percentFactorKeys = new Set([
    'equity',
    'pot_odds',
    'hand_strength',
    'position_factor',
    'fold_equity',
    'board_wetness',
    'betting_pressure',
    'board_pressure',
    'range_advantage',
    'psychological_pressure',
    'bluff_tendency',
    'opponent_aggression',
    'opponent_tightness',
    'draw_probability',
    'implied_odds',
    'pot_commitment'
]);
const state = {
    language: 'zh',
    heroCards: [null, null],
    board: [null, null, null, null, null],
    street: 'PREFLOP',
    selectedSlot: null,
    position: 'BTN',
    numOpponents: 1,
    lastResult: null,
    apiStatus: 'idle',
    opponent: {
        aggression: 0.6,
        tightness: 0.5,
        bluff: 0.3,
        confidence: 0.6,
        tilt: 0.4,
        betPct: 65,
        action: {
            street: 'PREFLOP',
            type: 'bet',
            amount: null,
            pot: null
        },
        notes: ''
    },
    opponentProfile: null,
    bettingContext: null,
    analysisBlocked: false
};
const defaultOpponent = structuredClone(state.opponent);
window.addEventListener('DOMContentLoaded', () => {
    deckGrid = document.getElementById('deckGrid');
    heroSlots = document.getElementById('heroSlots');
    boardSlots = document.getElementById('boardSlots');
    streetOptions = document.getElementById('streetOptions');
    positionSelect = document.getElementById('positionSelect');
    riskSlider = document.getElementById('riskSlider');
    riskValue = document.getElementById('riskValue');
    langToggle = document.getElementById('langToggle');
    apiConfigBtn = document.getElementById('apiConfigBtn');
    apiStatusLabel = document.getElementById('apiStatusLabel');
    loadingIndicator = document.getElementById('loading');
    actionValue = document.getElementById('actionValue');
    confidenceValue = document.getElementById('confidenceValue');
    evValue = document.getElementById('evValue');
    resultBanner = document.getElementById('resultBanner');
    explanationBox = document.getElementById('explanationBox');
    factorsGrid = document.getElementById('factorsGrid');
    strategySnapshot = document.getElementById('strategySnapshot');
    strategyDistribution = document.getElementById('strategyDistribution');
    strategyAssumptions = document.getElementById('strategyAssumptions');
    breakEvenValue = document.getElementById('breakEvenValue');
    errorBox = document.getElementById('errorBox');
    summaryGrid = document.getElementById('summaryGrid');
    numOpponentsInput = document.getElementById('numOpponentsInput');
    opponentInsightsPanel = document.getElementById('opponentInsights');
    opponentArchetype = document.getElementById('opponentArchetype');
    opponentSummary = document.getElementById('opponentSummary');
    opponentNotesContainer = document.getElementById('opponentNotes');
    opponentAggressionMetric = document.getElementById('opponentAggressionMetric');
    opponentBettingMetric = document.getElementById('opponentBettingMetric');
    opponentPsychologyMetric = document.getElementById('opponentPsychologyMetric');
    opponentRangeMetric = document.getElementById('opponentRangeMetric');
    stageValueEl = document.getElementById('stageValue');
    riskMetricValueEl = document.getElementById('riskMetricValue');
    analysisHeroCards = document.getElementById('analysisHeroCards');
    analysisBoardCards = document.getElementById('analysisBoardCards');
    analysisSummaryModal = document.getElementById('analysisSummaryModal');
    analysisStrategyModal = document.getElementById('analysisStrategyModal');
    analysisOpponentModal = document.getElementById('analysisOpponentModal');
    closeAnalysisSummaryBtn = document.getElementById('closeAnalysisSummary');
    closeAnalysisStrategyBtn = document.getElementById('closeAnalysisStrategy');
    closeAnalysisOpponentBtn = document.getElementById('closeAnalysisOpponent');
    analysisSummaryBtn = document.getElementById('analysisSummaryBtn');
    analysisStrategyBtn = document.getElementById('analysisStrategyBtn');
    analysisOpponentBtn = document.getElementById('analysisOpponentBtn');
    opponentModal = document.getElementById('opponentModal');
    opponentModalBtn = document.getElementById('opponentModalBtn');
    opponentInlineBtn = document.getElementById('opponentInlineBtn');
    opponentModalClose = document.getElementById('closeOpponentModal');
    opponentModalCancel = document.getElementById('opponentModalCancel');
    opponentModalSave = document.getElementById('opponentModalSave');
    opAggressionInput = document.getElementById('opAggressionInput');
    opTightnessInput = document.getElementById('opTightnessInput');
    opBluffInput = document.getElementById('opBluffInput');
    opConfidenceInput = document.getElementById('opConfidenceInput');
    opTiltInput = document.getElementById('opTiltInput');
    opBetPctInput = document.getElementById('opBetPctInput');
    opActionStreet = document.getElementById('opActionStreet');
    opActionType = document.getElementById('opActionType');
    opActionAmount = document.getElementById('opActionAmount');
    opActionPot = document.getElementById('opActionPot');
    opNotesInput = document.getElementById('opNotesInput');
    opAggressionValue = document.getElementById('opAggressionValue');
    opTightnessValue = document.getElementById('opTightnessValue');
    opBluffValue = document.getElementById('opBluffValue');
    opConfidenceValue = document.getElementById('opConfidenceValue');
    opTiltValue = document.getElementById('opTiltValue');
    // 游戏手册相关元素
    const gameManualBtn = document.getElementById('gameManualBtn');
    const gameManualModal = document.getElementById('gameManualModal');
    const closeManualBtn = document.getElementById('closeManualBtn');
    // 新手提示相关元素
    const beginnerTip = document.getElementById('beginnerTip');
    const dismissTip = document.getElementById('dismissTip');
    // 检查是否是第一次访问
    const hasVisited = localStorage.getItem('qpds_visited');
    if (hasVisited) {
        beginnerTip.classList.add('hidden');
    }
    // 新手提示关闭事件
    dismissTip.addEventListener('click', () => {
        beginnerTip.classList.add('hidden');
        localStorage.setItem('qpds_visited', 'true');
    });
    const closeAnalysisSummary = () => {
        if (analysisSummaryModal) {
            analysisSummaryModal.classList.remove('show');
        }
    };
    const closeAnalysisStrategy = () => {
        if (analysisStrategyModal) {
            analysisStrategyModal.classList.remove('show');
        }
    };
    const closeAnalysisOpponent = () => {
        if (analysisOpponentModal) {
            analysisOpponentModal.classList.remove('show');
        }
    };
    // 游戏手册事件监听
    gameManualBtn.addEventListener('click', () => {
        gameManualModal.classList.add('show');
    });
    closeManualBtn.addEventListener('click', () => {
        gameManualModal.classList.remove('show');
    });
    // 点击模态框背景关闭
    gameManualModal.addEventListener('click', (e) => {
        if (e.target === gameManualModal) {
            gameManualModal.classList.remove('show');
        }
    });
    if (analysisSummaryBtn && analysisSummaryModal) {
        analysisSummaryBtn.addEventListener('click', () => {
            analysisSummaryModal.classList.add('show');
        });
    }
    if (closeAnalysisSummaryBtn) {
        closeAnalysisSummaryBtn.addEventListener('click', closeAnalysisSummary);
    }
    if (analysisSummaryModal) {
        analysisSummaryModal.addEventListener('click', (event) => {
            if (event.target === analysisSummaryModal) {
                closeAnalysisSummary();
            }
        });
    }
    if (analysisStrategyBtn && analysisStrategyModal) {
        analysisStrategyBtn.addEventListener('click', () => {
            analysisStrategyModal.classList.add('show');
        });
    }
    if (closeAnalysisStrategyBtn) {
        closeAnalysisStrategyBtn.addEventListener('click', closeAnalysisStrategy);
    }
    if (analysisStrategyModal) {
        analysisStrategyModal.addEventListener('click', (event) => {
            if (event.target === analysisStrategyModal) {
                closeAnalysisStrategy();
            }
        });
    }
    const openOpponentInsights = () => {
        if (analysisOpponentModal) {
            analysisOpponentModal.classList.add('show');
        }
    };
    const openOpponentConfig = () => {
        if (!opponentModal) {
            return;
        }
        opponentDraft = cloneOpponentState(state.opponent);
        syncOpponentControls();
        opponentModal.classList.add('show');
    };
    if (analysisOpponentBtn) {
        analysisOpponentBtn.addEventListener('click', openOpponentInsights);
    }
    if (opponentInlineBtn) {
        opponentInlineBtn.addEventListener('click', openOpponentConfig);
    }
    if (closeAnalysisOpponentBtn) {
        closeAnalysisOpponentBtn.addEventListener('click', closeAnalysisOpponent);
    }
    if (analysisOpponentModal) {
        analysisOpponentModal.addEventListener('click', (event) => {
            if (event.target === analysisOpponentModal) {
                closeAnalysisOpponent();
            }
        });
    }
    // ESC键关闭模态框
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') {
            return;
        }
        if (gameManualModal.classList.contains('show')) {
            gameManualModal.classList.remove('show');
        }
        if (analysisSummaryModal && analysisSummaryModal.classList.contains('show')) {
            closeAnalysisSummary();
        }
        if (analysisStrategyModal && analysisStrategyModal.classList.contains('show')) {
            closeAnalysisStrategy();
        }
        if (analysisOpponentModal && analysisOpponentModal.classList.contains('show')) {
            closeAnalysisOpponent();
        }
        if (opponentModal && opponentModal.classList.contains('show')) {
            opponentModal.classList.remove('show');
            opponentDraft = null;
        }
    });
    if (opponentModalBtn && opponentModal) {
        opponentModalBtn.addEventListener('click', openOpponentConfig);
    }
    const closeOpponentModal = () => {
        if (opponentModal) {
            opponentModal.classList.remove('show');
        }
        opponentDraft = null;
    };
    if (opponentModalClose) {
        opponentModalClose.addEventListener('click', closeOpponentModal);
    }
    if (opponentModalCancel) {
        opponentModalCancel.addEventListener('click', closeOpponentModal);
    }
    if (opponentModal) {
        opponentModal.addEventListener('click', (event) => {
            if (event.target === opponentModal) {
                closeOpponentModal();
            }
        });
    }
    if (opponentModalSave) {
        opponentModalSave.addEventListener('click', () => {
            if (opponentDraft) {
                state.opponent = cloneOpponentState(opponentDraft);
                refreshSummary();
            }
            closeOpponentModal();
        });
    }
    bootstrap();
});
function t(key) {
    const parts = key.split('.');
    let cursor = translations[state.language];
    for (const part of parts) {
        if (cursor && part in cursor) {
            cursor = cursor[part];
        }
        else {
            return key;
        }
    }
    return cursor;
}
function getPlayerCount() {
    return Math.max(2, Math.min(9, Math.round(Number(state.numOpponents) || 1) + 1));
}
function getAvailablePositions() {
    const positions = positionsByPlayerCount[getPlayerCount()];
    return state.bettingContext?.position && !positions.includes(state.bettingContext.position) ? [...positions, state.bettingContext.position] : positions;
}
function selectAvailablePosition(preferredPosition) {
    const positions = getAvailablePositions();
    if (positions.includes(preferredPosition)) {
        return preferredPosition;
    }
    return positions.includes('BTN') ? 'BTN' : positions[0];
}
function getPositionLabel(position, playerCount = getPlayerCount()) {
    if (playerCount === 2 && position === 'BTN') {
        return state.language === 'zh'
            ? '庄家 / 小盲（BTN / SB）'
            : 'Dealer / Small Blind (BTN / SB)';
    }
    return positionLabels[position]?.[state.language] || position;
}
function renderPositionSelect(preferredPosition = state.position) {
    const playerCount = getPlayerCount();
    const availablePositions = getAvailablePositions();
    const nextPosition = selectAvailablePosition(preferredPosition);
    positionSelect.innerHTML = '';
    availablePositions.forEach(value => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = getPositionLabel(value, playerCount);
        option.selected = value === nextPosition;
        positionSelect.appendChild(option);
    });
    state.position = nextPosition;
    const hint = document.getElementById('positionHint');
    if (hint) {
        const key = playerCount === 2 ? 'positionHelp.headsUp' : 'positionHelp.standard';
        hint.textContent = t(key).replace('{players}', playerCount);
    }
}
function translatePage() {
    document.documentElement.lang = state.language;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const text = t(key);
        if (typeof text === 'string') {
            el.textContent = text;
        }
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        const text = t(key);
        if (typeof text === 'string') {
            el.setAttribute('placeholder', text);
        }
    });
    // Re-translate stage labels
    streetOptions.querySelectorAll('label').forEach(label => {
        const street = label.getAttribute('data-street');
        const span = label.querySelector('span');
        if (span) {
            span.textContent = t(`streets.${street}`);
        }
    });
    renderPositionSelect(positionSelect.value || state.position);
    langToggle.textContent = state.language === 'en' ? '中文' : 'English';
    refreshSummary();
    if (state.lastResult) {
        const snapshot = state.lastResult;
        if (snapshot.kind === 'recommendation') {
            showRecommendation(snapshot.data);
        }
        else if (snapshot.kind === 'equity') {
            showEquityOnly(snapshot.data);
        }
    }
    updateApiStatusLabel();
}
function getStatusCopy() {
    const fallback = {
        apiLabel: 'API',
        checking: 'checking…',
        connected: 'online',
        failed: 'unreachable'
    };
    return (translations[state.language] && translations[state.language].status) || fallback;
}
function updateApiStatusLabel(statusOverride) {
    if (!apiStatusLabel) {
        return;
    }
    const copy = getStatusCopy();
    const status = statusOverride || state.apiStatus;
    let suffix = '';
    if (status === 'checking') {
        suffix = copy.checking;
    }
    else if (status === 'ok') {
        suffix = copy.connected;
    }
    else if (status === 'error') {
        suffix = copy.failed;
    }
    const parts = [`${copy.apiLabel}: ${API_URL}`];
    if (suffix) {
        parts.push(`(${suffix})`);
    }
    apiStatusLabel.textContent = parts.join(' ');
}
function getBackendUnavailableMessage() {
    if (state.language === 'zh') {
        return `无法连接后端服务：${API_URL}。请启动本地 Flask 后端，或点击“⚙️ API配置”按钮设置已部署的地址。`;
    }
    return `Cannot reach backend service at ${API_URL}. Start the local Flask backend or use the ⚙️ API button to point to your deployed service.`;
}
function initApiConfig() {
    if (!apiConfigBtn) {
        return;
    }
    apiConfigBtn.addEventListener('click', () => {
        const promptMessage = t('prompts.apiBase');
        const input = window.prompt(promptMessage, API_URL);
        if (input === null) {
            return;
        }
        const trimmed = input.trim();
        if (!trimmed) {
            localStorage.removeItem(API_STORAGE_KEY);
            API_URL = resolveApiUrl({ skipQuery: true });
            state.apiStatus = 'idle';
            updateApiStatusLabel();
            window.alert(t('prompts.apiBaseCleared'));
            initHealthCheck({ silent: true });
            return;
        }
        const sanitized = sanitizeApiUrl(trimmed);
        if (!sanitized) {
            window.alert(t('prompts.apiBaseInvalid'));
            return;
        }
        API_URL = sanitized;
        localStorage.setItem(API_STORAGE_KEY, API_URL);
        state.apiStatus = 'checking';
        updateApiStatusLabel('checking');
        initHealthCheck();
    });
    updateApiStatusLabel();
}
function buildDeck() {
    deckGrid.innerHTML = '';
    suits.forEach(suit => {
        const row = document.createElement('div');
        row.className = 'deck-row';
        row.dataset.suit = suit.key;
        const label = document.createElement('div');
        label.className = 'deck-suit';
        label.textContent = suit.symbol;
        row.appendChild(label);
        ranks.forEach(rank => {
            const cardCode = `${rank}${suit.code}`;
            const button = document.createElement('button');
            button.className = 'card-button';
            button.dataset.card = `${rank}${suit.code}`;
            button.dataset.suit = suit.key;
            button.innerHTML = `${rank}${suit.symbol}`;
            button.addEventListener('click', () => onDeckCardSelected(cardCode));
            row.appendChild(button);
        });
        deckGrid.appendChild(row);
    });
    updateDeckAvailability();
}
function createSlotElement(type, index, cardCode) {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'card-slot';
    slot.dataset.type = type;
    slot.dataset.index = index;
    const disabled = type === 'board' && index >= streetBoardCounts[state.street];
    slot.dataset.disabled = disabled ? 'true' : 'false';
    slot.disabled = disabled;
    slot.setAttribute('aria-label', `${type === 'hero' ? 'Hole card' : 'Board card'} ${index + 1}${cardCode ? `: ${cardCode.toUpperCase()}` : ''}`);
    if (disabled) {
        return slot;
    }
    const label = document.createElement('span');
    label.className = 'card-label';
    label.textContent = type === 'hero' ? `P${index + 1}` : `B${index + 1}`;
    slot.appendChild(label);
    if (cardCode) {
        slot.dataset.filled = 'true';
        slot.textContent = '';
        const suit = suits.find(item => item.code === cardCode[1].toLowerCase());
        slot.dataset.suit = suit?.key || '';
        const rankLabel = document.createElement('strong'); rankLabel.className = 'slot-rank'; rankLabel.textContent = cardCode[0].toUpperCase();
        const suitLabel = document.createElement('span'); suitLabel.className = 'slot-suit'; suitLabel.textContent = suit?.symbol || '';
        slot.append(rankLabel, suitLabel, label);
        const tag = document.createElement('span');
        tag.className = 'remove-tag';
        tag.textContent = '✕';
        tag.setAttribute('aria-hidden', 'true');
        slot.appendChild(tag);
    }
    else {
        slot.dataset.filled = 'false';
        slot.appendChild(label);
    }
    if (state.selectedSlot && state.selectedSlot.type === type && state.selectedSlot.index === index) {
        slot.dataset.selected = 'true';
    }
    slot.addEventListener('click', () => onSlotClick(type, index));
    return slot;
}
function renderSlots() {
    heroSlots.innerHTML = '';
    state.heroCards.forEach((card, index) => {
        heroSlots.appendChild(createSlotElement('hero', index, card));
    });
    boardSlots.innerHTML = '';
    state.board.forEach((card, index) => {
        boardSlots.appendChild(createSlotElement('board', index, card));
    });
    refreshSummary();
}
function onSlotClick(type, index) {
    clearBettingContext();
    const disabled = type === 'board' && index >= streetBoardCounts[state.street];
    if (disabled) {
        return;
    }
    const currentCard = type === 'hero' ? state.heroCards[index] : state.board[index];
    if (currentCard) {
        clearSlot(type, index);
        return;
    }
    state.selectedSlot = { type, index };
    renderSlots();
}
function clearSlot(type, index) {
    clearResult();
    if (type === 'hero') {
        state.heroCards[index] = null;
    }
    else {
        state.board[index] = null;
    }
    if (state.selectedSlot && state.selectedSlot.type === type && state.selectedSlot.index === index) {
        state.selectedSlot = null;
    }
    updateDeckAvailability();
    renderSlots();
}
function isCardUsed(cardCode) {
    const allCards = [...state.heroCards, ...state.board];
    return allCards.includes(cardCode.toLowerCase());
}
function findNextAvailableSlot() {
    for (let i = 0; i < state.heroCards.length; i += 1) {
        if (!state.heroCards[i]) {
            return { type: 'hero', index: i };
        }
    }
    const allowedBoard = streetBoardCounts[state.street];
    for (let i = 0; i < allowedBoard; i += 1) {
        if (!state.board[i]) {
            return { type: 'board', index: i };
        }
    }
    return null;
}
function onDeckCardSelected(cardCode) {
    clearResult();
    if (isCardUsed(cardCode)) {
        return;
    }
    let targetSlot = state.selectedSlot;
    if (!targetSlot) {
        targetSlot = findNextAvailableSlot();
    }
    if (!targetSlot) {
        return;
    }
    if (targetSlot.type === 'hero') {
        state.heroCards[targetSlot.index] = cardCode.toLowerCase();
    }
    else {
        state.board[targetSlot.index] = cardCode.toLowerCase();
    }
    state.selectedSlot = findNextAvailableSlot();
    updateDeckAvailability();
    renderSlots();
}
function updateDeckAvailability() {
    const used = new Set([...state.heroCards, ...state.board].filter(Boolean));
    deckGrid.querySelectorAll('.card-button').forEach(button => {
        const code = (button.dataset.card || '').toLowerCase();
        button.dataset.used = used.has(code) ? 'true' : 'false';
    });
}
function onStreetChange(value) {
    clearResult();
    state.street = value;
    // Trim board cards beyond allowed count
    const allowed = streetBoardCounts[value];
    state.board = state.board.map((card, index) => (index < allowed ? card : null));
    if (state.selectedSlot && state.selectedSlot.type === 'board' && state.selectedSlot.index >= allowed) {
        state.selectedSlot = null;
    }
    renderSlots();
}
function resetBoardSelections() {
    clearBettingContext();
    state.heroCards = [null, null];
    state.board = [null, null, null, null, null];
    state.street = 'PREFLOP';
    state.selectedSlot = null;
    streetOptions.querySelectorAll('label').forEach(label => {
        label.classList.toggle('active', label.getAttribute('data-street') === 'PREFLOP');
        label.querySelector('input').checked = label.getAttribute('data-street') === 'PREFLOP';
    });
    renderSlots();
    updateDeckAvailability();
    clearResult();
    showError('');
    state.opponent = {
        aggression: 0.6,
        tightness: 0.5,
        bluff: 0.3,
        confidence: 0.6,
        tilt: 0.4,
        betPct: 65,
        action: {
            street: 'PREFLOP',
            type: 'bet',
            amount: null,
            pot: null
        },
        notes: ''
    };
    if (opAggressionInput) {
        opAggressionInput.value = 6;
        opAggressionInput.dispatchEvent(new Event('input'));
    }
    if (opTightnessInput) {
        opTightnessInput.value = 5;
        opTightnessInput.dispatchEvent(new Event('input'));
    }
    if (opBluffInput) {
        opBluffInput.value = 3;
        opBluffInput.dispatchEvent(new Event('input'));
    }
    if (opConfidenceInput) {
        opConfidenceInput.value = 6;
        opConfidenceInput.dispatchEvent(new Event('input'));
    }
    if (opTiltInput) {
        opTiltInput.value = 4;
        opTiltInput.dispatchEvent(new Event('input'));
    }
    if (opBetPctInput) {
        opBetPctInput.value = 65;
        opBetPctInput.dispatchEvent(new Event('input'));
    }
    if (opActionStreet) {
        opActionStreet.value = 'PREFLOP';
        opActionStreet.dispatchEvent(new Event('change'));
    }
    if (opActionType) {
        opActionType.value = 'bet';
        opActionType.dispatchEvent(new Event('change'));
    }
    if (opActionAmount) {
        opActionAmount.value = '';
        opActionAmount.dispatchEvent(new Event('input'));
    }
    if (opActionPot) {
        opActionPot.value = '';
        opActionPot.dispatchEvent(new Event('input'));
    }
    if (opNotesInput) {
        opNotesInput.value = '';
        state.opponent.notes = '';
    }
    refreshSummary();
}
function buildOpponentObservationPayload() {
    const { action } = state.opponent;
    if (!action || !action.street || !action.type) {
        return null;
    }
    const payload = {
        street: action.street,
        action: action.type
    };
    if (Number.isFinite(action.amount) && Number.isFinite(action.pot) && action.pot > 0) {
        payload.amount = action.amount;
        payload.pot = action.pot;
    }
    return payload;
}
function getOpponentStatsPayload() {
    const stats = {
        aggression: state.opponent.aggression,
        tightness: state.opponent.tightness,
        bluff_frequency: state.opponent.bluff,
        recent_bet_pct: state.opponent.betPct,
        confidence: state.opponent.confidence,
        tilt: state.opponent.tilt
    };
    if (state.opponent.notes && state.opponent.notes.trim()) {
        stats.notes = state.opponent.notes.trim();
    }
    return stats;
}
function buildOpponentPreviousActions() {
    const observation = buildOpponentObservationPayload();
    if (!observation || observation.amount === undefined) {
        return null;
    }
    return [{
            actor: 'villain',
            street: observation.street,
            action: observation.action,
            amount: observation.amount,
            pot: observation.pot
        }];
}
function gatherGameState() {
    const opponentStats = getOpponentStatsPayload();
    const previousActions = buildOpponentPreviousActions();
    const payload = {
        hero_cards: state.heroCards.filter(Boolean).map(card => card.toUpperCase()),
        board: state.board.filter((card, index) => index < streetBoardCounts[state.street] && card).map(card => card.toUpperCase()),
        pot_size: parseFloat(document.getElementById('potInput').value) || 0,
        to_call: parseFloat(document.getElementById('toCallInput').value) || 0,
        hero_stack: parseFloat(document.getElementById('heroStackInput').value) || 0,
        villain_stack: parseFloat(document.getElementById('villainStackInput').value) || 0,
        position: positionSelect.value,
        street: state.street,
        villain_range: document.getElementById('rangeInput').value || null,
        hero_bet: Number(document.getElementById('heroBetInput').value) || 0,
        can_raise: document.getElementById('canRaiseInput').checked,
        risk_preference: Number(riskSlider.value),
        num_opponents: state.numOpponents,
        side_pot: state.analysisBlocked,
        opponent_stats: opponentStats
    };
    const minimum = document.getElementById('minRaiseInput').value;
    if (minimum !== '')
        payload.min_raise = Number(minimum);
    if (state.bettingContext)
        payload.hero_invested = state.bettingContext.hero_invested || 0;
    if (previousActions) {
        payload.previous_actions = previousActions;
    }
    return payload;
}
function showLoading() {
    loadingIndicator.classList.add('active');
    resultBanner.style.display = 'none';
    strategySnapshot.classList.remove('active');
    explanationBox.style.display = 'none';
    factorsGrid.innerHTML = '';
}
function hideLoading() {
    loadingIndicator.classList.remove('active');
}
function clearResult() {
    analysisRun++;
    hideLoading();
    resultBanner.style.display = 'none';
    strategySnapshot.classList.remove('active');
    strategyDistribution.innerHTML = '';
    strategyAssumptions.innerHTML = '';
    explanationBox.style.display = 'none';
    factorsGrid.innerHTML = '';
    confidenceValue.textContent = '-';
    evValue.textContent = '-';
    state.lastResult = null;
    if (opponentInsightsPanel) {
        opponentInsightsPanel.style.display = 'none';
        if (opponentArchetype)
            opponentArchetype.textContent = '';
        if (opponentSummary)
            opponentSummary.textContent = '';
        if (opponentAggressionMetric)
            opponentAggressionMetric.textContent = '-';
        if (opponentBettingMetric)
            opponentBettingMetric.textContent = '-';
        if (opponentPsychologyMetric)
            opponentPsychologyMetric.textContent = '-';
        if (opponentRangeMetric)
            opponentRangeMetric.textContent = '-';
        if (opponentNotesContainer)
            opponentNotesContainer.innerHTML = '';
    }
    state.opponentProfile = null;
}
function formatPercent(value, digits = 1) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
        return '-';
    }
    return `${(value * 100).toFixed(digits)}%`;
}
function formatFactorValue(key, value) {
    if (value === null || value === undefined) {
        return '-';
    }
    if (percentFactorKeys.has(key)) {
        return formatPercent(value);
    }
    if (key === 'outs') {
        return `${Math.round(value)}`;
    }
    return `${Number(value).toFixed(2)}`;
}
function displayFactors(factors) {
    if (!factors) {
        return;
    }
    const keys = [
        'equity',
        'hand_strength',
        'range_advantage',
        'opponent_aggression',
        'opponent_tightness',
        'betting_pressure',
        'board_wetness',
        'board_pressure',
        'psychological_pressure',
        'fold_equity',
        'bluff_tendency',
        'pot_odds',
        'position_factor',
        'stack_to_pot_ratio',
        'effective_stack',
        'implied_odds',
        'pot_commitment',
        'outs',
        'draw_probability'
    ];
    factorsGrid.innerHTML = '';
    keys.forEach(key => {
        if (factors[key] === undefined) {
            return;
        }
        const card = document.createElement('div');
        card.className = 'factor-card';
        const name = document.createElement('div');
        name.className = 'factor-name';
        const factorName = translations[state.language].factors.names[key] || key;
        name.textContent = factorName;
        const value = document.createElement('div');
        value.className = 'factor-value';
        value.textContent = formatFactorValue(key, factors[key]);
        card.appendChild(name);
        card.appendChild(value);
        factorsGrid.appendChild(card);
    });
}
function renderOpponentInsights(profile, factors) {
    if (!opponentInsightsPanel) {
        return;
    }
    let resolved = profile;
    if (!resolved && factors) {
        resolved = {
            classification: factors.opponent_classification,
            summary: factors.opponent_summary,
            notes: factors.opponent_notes,
            aggression_index: factors.opponent_aggression,
            betting_pressure: factors.betting_pressure,
            psychological_pressure: factors.psychological_pressure,
            range_advantage: factors.range_advantage
        };
    }
    if (!resolved || (!resolved.classification && !resolved.summary)) {
        opponentInsightsPanel.style.display = 'none';
        state.opponentProfile = null;
        return;
    }
    state.opponentProfile = resolved;
    opponentInsightsPanel.style.display = 'block';
    if (opponentArchetype) {
        opponentArchetype.textContent = resolved.classification || '';
    }
    if (opponentSummary) {
        opponentSummary.textContent = resolved.summary || '';
    }
    if (opponentAggressionMetric) {
        opponentAggressionMetric.textContent = formatPercent(resolved.aggression_index ?? factors?.opponent_aggression ?? 0, 1);
    }
    if (opponentBettingMetric) {
        opponentBettingMetric.textContent = formatPercent(resolved.betting_pressure ?? factors?.betting_pressure ?? 0, 1);
    }
    if (opponentPsychologyMetric) {
        opponentPsychologyMetric.textContent = formatPercent(resolved.psychological_pressure ?? factors?.psychological_pressure ?? 0, 1);
    }
    if (opponentRangeMetric) {
        opponentRangeMetric.textContent = formatPercent(resolved.range_advantage ?? factors?.range_advantage ?? 0, 1);
    }
    if (opponentNotesContainer) {
        opponentNotesContainer.innerHTML = '';
        const notes = [];
        if (Array.isArray(resolved.notes)) {
            notes.push(...resolved.notes);
        }
        else if (resolved.notes) {
            notes.push(resolved.notes);
        }
        if (factors?.opponent_notes && Array.isArray(factors.opponent_notes)) {
            notes.push(...factors.opponent_notes);
        }
        if (notes.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'insight-note';
            empty.textContent = state.language === 'zh' ? '暂无更多线索，保持观察。' : 'No additional reads yet — keep observing.';
            opponentNotesContainer.appendChild(empty);
        }
        else {
            notes.slice(0, 4).forEach(note => {
                const item = document.createElement('div');
                item.className = 'insight-note';
                item.textContent = note;
                opponentNotesContainer.appendChild(item);
            });
        }
    }
}
function getNumericValue(id) {
    const el = document.getElementById(id);
    if (!el) {
        return 0;
    }
    return parseFloat(el.value) || 0;
}
function cloneOpponentState(source) {
    return {
        aggression: source.aggression ?? 0.6,
        tightness: source.tightness ?? 0.5,
        bluff: source.bluff ?? 0.3,
        confidence: source.confidence ?? 0.6,
        tilt: source.tilt ?? 0.4,
        betPct: source.betPct ?? 65,
        action: {
            street: source.action?.street || 'PREFLOP',
            type: source.action?.type || 'bet',
            amount: source.action?.amount ?? null,
            pot: source.action?.pot ?? null
        },
        notes: source.notes || ''
    };
}
function createCardBadgeElement(cardCode) {
    const suits = { s: '♠', h: '♥', d: '♦', c: '♣' };
    const badge = document.createElement('span');
    badge.className = 'card-badge';
    if (!cardCode) {
        badge.classList.add('card-badge--empty');
        badge.textContent = '--';
        return badge;
    }
    const upper = cardCode.toUpperCase();
    const rank = upper.slice(0, 1);
    const suitCode = upper.slice(1, 2).toLowerCase();
    const symbol = suits[suitCode] || '';
    badge.textContent = `${rank}${symbol}`;
    if (suitCode) {
        badge.classList.add(`card-badge--${suitCode}`);
    }
    return badge;
}
function renderAnalysisCards() {
    if (!analysisHeroCards || !analysisBoardCards) {
        return;
    }
    const heroCards = state.heroCards.map(card => card ? card.toUpperCase() : null);
    analysisHeroCards.innerHTML = '';
    heroCards.forEach(card => {
        analysisHeroCards.appendChild(createCardBadgeElement(card));
    });
    while (analysisHeroCards.childElementCount < 2) {
        analysisHeroCards.appendChild(createCardBadgeElement(null));
    }
    const boardCards = state.board.map(card => card ? card.toUpperCase() : null);
    analysisBoardCards.innerHTML = '';
    const required = 5;
    for (let i = 0; i < required; i += 1) {
        analysisBoardCards.appendChild(createCardBadgeElement(boardCards[i] || null));
    }
}
function roundToMultiple(value, base = 5) {
    if (!Number.isFinite(value)) {
        return 0;
    }
    const sign = value >= 0 ? 1 : -1;
    let rounded = Math.round(Math.abs(value) / base) * base;
    if (rounded === 0 && value !== 0) {
        rounded = base;
    }
    return rounded * sign;
}
function formatChips(amount) {
    if (amount === null || amount === undefined || amount === '') {
        return '-';
    }
    const num = Number(amount);
    if (!Number.isFinite(num)) {
        return '-';
    }
    const rounded = roundToMultiple(num, 5);
    return `${rounded}`;
}
function refreshSummary() {
    const summaryLabels = translations[state.language].summary.items;
    const summaryData = [
        { key: 'pot', value: formatChips(getNumericValue('potInput')) },
        { key: 'toCall', value: formatChips(getNumericValue('toCallInput')) },
        { key: 'heroStack', value: formatChips(getNumericValue('heroStackInput')) },
        { key: 'villainStack', value: formatChips(getNumericValue('villainStackInput')) },
        { key: 'street', value: t(`streets.${state.street}`) },
        { key: 'position', value: getPositionLabel(state.position) },
        { key: 'numOpponents', value: `${state.numOpponents}` },
        { key: 'risk', value: `${riskSlider ? riskSlider.value : 5}/10` },
        { key: 'opponentModel', value: getOpponentSummaryText() }
    ];
    if (stageValueEl) {
        stageValueEl.textContent = t(`streets.${state.street}`);
    }
    if (riskMetricValueEl) {
        riskMetricValueEl.textContent = `${riskSlider ? riskSlider.value : 5}/10`;
    }
    renderAnalysisCards();
    if (!summaryGrid) {
        return;
    }
    summaryGrid.innerHTML = '';
    summaryData.forEach(({ key, value }) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'summary-item';
        const label = document.createElement('span');
        label.textContent = summaryLabels[key] || key;
        const strong = document.createElement('strong');
        strong.textContent = value;
        wrapper.appendChild(label);
        wrapper.appendChild(strong);
        summaryGrid.appendChild(wrapper);
    });
}
function getOpponentSummaryText() {
    const aggressionScore = Math.round((state.opponent.aggression || 0) * 10);
    const tightnessScore = Math.round((state.opponent.tightness || 0) * 10);
    if (state.language === 'zh') {
        return `激进 ${aggressionScore}/10｜范围 ${tightnessScore}/10`;
    }
    return `Agg ${aggressionScore}/10 · Range ${tightnessScore}/10`;
}
function translateAction(action) {
    if (!action) {
        return '-';
    }
    const key = action.toLowerCase();
    return actionLabels[state.language][key] || action.toUpperCase();
}
function renderStrategySummary(data) {
    const distribution = data.action_distribution || {};
    const modelValue = document.getElementById('strategyModelValue');
    const knownApproximation = data.strategy_mode === 'heuristic_equilibrium_approximation';
    modelValue.textContent = knownApproximation
        ? t('result.approximation')
        : (data.strategy_mode || t('result.approximation'));
    strategyDistribution.innerHTML = '';
    Object.entries(distribution)
        .sort((left, right) => right[1] - left[1])
        .forEach(([action, probability]) => {
        const row = document.createElement('div');
        row.className = 'strategy-action-row';
        const label = document.createElement('span');
        label.textContent = translateAction(action);
        const track = document.createElement('div');
        track.className = 'strategy-action-track';
        const fill = document.createElement('div');
        fill.className = 'strategy-action-fill';
        fill.style.width = `${Math.max(0, Math.min(1, probability)) * 100}%`;
        track.appendChild(fill);
        const value = document.createElement('strong');
        value.textContent = formatPercent(probability, 0);
        row.append(label, track, value);
        strategyDistribution.appendChild(row);
    });
    breakEvenValue.textContent = typeof data.break_even_equity === 'number'
        ? formatPercent(data.break_even_equity, 1)
        : '-';
    strategyAssumptions.innerHTML = '';
    const assumptions = (data.assumptions || t('result.assumptionItems')).map(value => state.language === 'zh' ? (assumptionTranslations[value] || value) : value);
    if (Array.isArray(assumptions)) {
        assumptions.forEach(assumption => {
            const item = document.createElement('li');
            item.textContent = assumption;
            strategyAssumptions.appendChild(item);
        });
    }
    strategySnapshot.classList.toggle('active', Object.keys(distribution).length > 0);
}
function showRecommendation(data) {
    state.lastResult = { kind: 'recommendation', data };
    const actionText = translateAction(data.action);
    if (data.amount && data.action && ['raise', 'all_in'].includes(data.action.toLowerCase()) && Number(data.amount) > 0) {
        actionValue.textContent = `${actionText}${data.raise_to != null ? (state.language === 'zh' ? '至 ' : ' to ') + formatChips(data.raise_to) : ' ' + formatChips(data.amount)}`;
    }
    else {
        actionValue.textContent = actionText;
    }
    if (typeof data.confidence === 'number') {
        confidenceValue.textContent = `${(data.confidence * 100).toFixed(1)}%`;
    }
    else {
        confidenceValue.textContent = '-';
    }
    if (typeof data.expected_value === 'number') {
        evValue.textContent = formatChips(data.expected_value);
    }
    else {
        evValue.textContent = '-';
    }
    resultBanner.style.display = 'grid';
    if (data.explanation) {
        if (state.language === 'zh' && typeof data.break_even_equity === 'number') {
            const equity = data.all_factors?.equity;
            explanationBox.textContent = `在当前范围假设下建议${actionText}。手牌权益 ${formatPercent(equity, 1)}，盈亏平衡权益 ${formatPercent(data.break_even_equity, 1)}。`;
        }
        else {
            explanationBox.textContent = data.explanation;
        }
        explanationBox.style.display = 'block';
    }
    else {
        explanationBox.style.display = 'none';
    }
    displayFactors(data.all_factors || data.factors_used);
    renderStrategySummary(data);
    renderCandidates(data);
    renderOpponentInsights(data.opponent_profile, data.all_factors);
    refreshSummary();
}
function showEquityOnly(data) {
    state.lastResult = { kind: 'equity', data };
    const percent = typeof data.win_percentage === 'number'
        ? data.win_percentage.toFixed(1)
        : (typeof data.equity === 'number' ? (data.equity * 100).toFixed(1) : '-');
    actionValue.textContent = `${percent}%`;
    confidenceValue.textContent = '-';
    evValue.textContent = '-';
    resultBanner.style.display = 'grid';
    const interval = Array.isArray(data.confidence_interval_95)
        ? data.confidence_interval_95.map(value => formatPercent(value, 1)).join(' – ')
        : null;
    explanationBox.textContent = state.language === 'zh'
        ? `当前手牌对输入范围的权益${interval ? `；95% 蒙特卡罗区间 ${interval}` : ''}`
        : `Equity versus the selected range${interval ? `; 95% Monte Carlo interval ${interval}` : ''}`;
    explanationBox.style.display = 'block';
    strategySnapshot.classList.remove('active');
    factorsGrid.innerHTML = '';
    renderOpponentInsights(data.opponent_profile || null, null);
    refreshSummary();
}
function showError(message) {
    if (!message) {
        errorBox.textContent = '';
        errorBox.classList.remove('active');
        return;
    }
    errorBox.textContent = message;
    errorBox.classList.add('active');
}
function validateBeforeRequest() {
    if (state.heroCards.filter(Boolean).length !== 2) {
        showError(t('errors.missingCards'));
        return false;
    }
    const requiredBoard = streetBoardCounts[state.street];
    if (state.board.filter(Boolean).length !== requiredBoard) {
        showError(t('errors.boardRequirement'));
        return false;
    }
    showError('');
    return true;
}
async function request(endpoint, payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            state.apiStatus = 'ok';
            updateApiStatusLabel('ok');
            const errorData = await response.json().catch(() => ({}));
            const message = errorData.error || `HTTP ${response.status}`;
            throw new Error(message);
        }
        state.apiStatus = 'ok';
        updateApiStatusLabel('ok');
        return response.json();
    }
    catch (error) {
        if (error instanceof TypeError || error.message === 'Failed to fetch') {
            state.apiStatus = 'error';
            updateApiStatusLabel('error');
            throw new Error(getBackendUnavailableMessage());
        }
        if (error.name === 'AbortError')
            throw new Error('计算超时，请减少对手数量或稍后重试。');
        throw error;
    }
    finally {
        clearTimeout(timer);
    }
}
function localizeBackendMessage(message) {
    if (state.language === 'zh') {
        if (message.includes('exactly two hero cards')) {
            return '德州扑克规则要求你必须持有两张不同的底牌。';
        }
        if (message.includes('Duplicate cards')) {
            return '出现重复卡牌，请重新选择。';
        }
        if (message.includes('community cards cannot exceed five')) {
            return '公共牌最多只能有五张。';
        }
        if (message.includes('requires exactly')) {
            return '当前阶段的公共牌数量不匹配，请核对阶段和牌面。';
        }
    }
    return message;
}
async function handleRecommendation() { return analyze(false); }
async function handleEquityOnly() { return analyze(true); }
async function analyze(equityOnly) {
    if (!equityOnly && state.analysisBlocked) { showError('此局面涉及边池，只支持权益分析。'); return; }
    if (!validateBeforeRequest()) return;
    const run=++analysisRun, payload=gatherGameState(), fingerprint=JSON.stringify(payload);
    showLoading();
    try {
        const data=await request(equityOnly?'/api/get_equity':'/api/get_recommendation',equityOnly?{
            hero_cards:payload.hero_cards,board:payload.board,villain_range:payload.villain_range,
            num_opponents: payload.num_opponents,iterations:10000
        }:payload);
        if(run===analysisRun && fingerprint===JSON.stringify(gatherGameState())) {
            if(equityOnly)showEquityOnly(data);else showRecommendation(data);
        }
    } catch(error) { if(run===analysisRun)showError(localizeBackendMessage(error.message)); }
    finally { if(run===analysisRun)hideLoading(); }
}
function initPositionSelect() {
    renderPositionSelect();
    positionSelect.addEventListener('change', () => {
        state.position = positionSelect.value;
        refreshSummary();
    });
}
function initStreetOptions() {
    streetOptions.addEventListener('change', (event) => {
        if (event.target && event.target.name === 'street') {
            clearBettingContext();
            const value = event.target.value;
            streetOptions.querySelectorAll('label').forEach(label => {
                label.classList.toggle('active', label.getAttribute('data-street') === value);
            });
            onStreetChange(value);
        }
    });
}
function initDeckAndSlots() {
    renderSlots();
    buildDeck();
}
function initNumericInputs() {
    ['potInput', 'toCallInput', 'heroStackInput', 'villainStackInput', 'numOpponentsInput'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) {
            return;
        }
        el.addEventListener('input', () => {
            clearBettingContext();
            if (id === 'numOpponentsInput') {
                const value = Math.max(1, Math.min(8, Math.round(Number(el.value) || 1)));
                state.numOpponents = value;
                el.value = value;
                renderPositionSelect();
            }
            refreshSummary();
        });
    });
}
function initLanguageToggle() {
    langToggle.addEventListener('click', () => {
        state.language = state.language === 'en' ? 'zh' : 'en';
        translatePage();
        renderSlots();
    });
}
function initButtons() {
    const analysisInputs=new Set(['rangeInput','potInput','toCallInput','heroStackInput','villainStackInput','numOpponentsInput','positionSelect','riskSlider','heroBetInput','minRaiseInput','canRaiseInput']);
    document.addEventListener('input',event=>{if(analysisInputs.has(event.target.id))clearResult();});
    document.getElementById('recommendButton').addEventListener('click', handleRecommendation);
    document.getElementById('equityButton').addEventListener('click', handleEquityOnly);
    document.getElementById('resetButton').addEventListener('click', resetBoardSelections);
}
function initRiskSlider() {
    riskSlider.addEventListener('input', () => {
        riskValue.textContent = riskSlider.value;
        refreshSummary();
    });
    riskValue.textContent = riskSlider.value;
    refreshSummary();
}
function initOpponentControls() {
    if (!opAggressionInput) {
        return;
    }
    const sliderConfigs = [
        { input: opAggressionInput, display: opAggressionValue, key: 'aggression' },
        { input: opTightnessInput, display: opTightnessValue, key: 'tightness' },
        { input: opBluffInput, display: opBluffValue, key: 'bluff' },
        { input: opConfidenceInput, display: opConfidenceValue, key: 'confidence' },
        { input: opTiltInput, display: opTiltValue, key: 'tilt' }
    ];
    sliderConfigs.forEach(({ input, display, key }) => {
        if (!input) {
            return;
        }
        const apply = () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            const rawValue = Math.max(0, Math.min(10, Number(input.value || 0)));
            opponentDraft[key] = rawValue / 10;
            if (display) {
                display.textContent = `${rawValue}/10`;
            }
        };
        input.addEventListener('input', apply);
    });
    if (opBetPctInput) {
        opBetPctInput.addEventListener('input', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            const value = Math.max(0, Math.min(400, Number(opBetPctInput.value || 0)));
            opponentDraft.betPct = value;
        });
    }
    if (opActionStreet) {
        opActionStreet.addEventListener('change', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            opponentDraft.action.street = opActionStreet.value;
        });
    }
    if (opActionType) {
        opActionType.addEventListener('change', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            opponentDraft.action.type = opActionType.value;
        });
    }
    if (opActionAmount) {
        opActionAmount.addEventListener('input', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            const value = parseFloat(opActionAmount.value);
            opponentDraft.action.amount = Number.isFinite(value) ? value : null;
        });
    }
    if (opActionPot) {
        opActionPot.addEventListener('input', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            const value = parseFloat(opActionPot.value);
            opponentDraft.action.pot = Number.isFinite(value) ? value : null;
        });
    }
    if (opNotesInput) {
        opNotesInput.addEventListener('input', () => {
            if (!opponentDraft) {
                opponentDraft = cloneOpponentState(state.opponent);
            }
            opponentDraft.notes = opNotesInput.value;
        });
    }
    syncOpponentControls();
}
function syncOpponentControls() {
    if (!opAggressionInput) {
        return;
    }
    if (!opponentDraft) {
        opponentDraft = cloneOpponentState(state.opponent);
    }
    const sliderConfigs = [
        { input: opAggressionInput, display: opAggressionValue, key: 'aggression' },
        { input: opTightnessInput, display: opTightnessValue, key: 'tightness' },
        { input: opBluffInput, display: opBluffValue, key: 'bluff' },
        { input: opConfidenceInput, display: opConfidenceValue, key: 'confidence' },
        { input: opTiltInput, display: opTiltValue, key: 'tilt' }
    ];
    sliderConfigs.forEach(({ input, display, key }) => {
        if (!input) {
            return;
        }
        const rawValue = Math.round((opponentDraft[key] || 0) * 10);
        input.value = rawValue;
        if (display) {
            display.textContent = `${rawValue}/10`;
        }
    });
    if (opBetPctInput) {
        opBetPctInput.value = opponentDraft.betPct ?? 65;
    }
    if (opActionStreet) {
        opActionStreet.value = opponentDraft.action?.street || 'PREFLOP';
    }
    if (opActionType) {
        opActionType.value = opponentDraft.action?.type || 'bet';
    }
    if (opActionAmount) {
        opActionAmount.value = opponentDraft.action?.amount ?? '';
    }
    if (opActionPot) {
        opActionPot.value = opponentDraft.action?.pot ?? '';
    }
    if (opNotesInput) {
        opNotesInput.value = opponentDraft.notes || '';
    }
}
function initHealthCheck(options = {}) {
    const { silent = false } = options;
    state.apiStatus = 'checking';
    updateApiStatusLabel('checking');
    return fetch(`${API_URL}/health`)
        .then((response) => {
        if (!response.ok) {
            throw new Error('Health check failed');
        }
        state.apiStatus = 'ok';
        updateApiStatusLabel('ok');
        if (!silent) {
            showError('');
        }
    })
        .catch(() => {
        state.apiStatus = 'error';
        updateApiStatusLabel('error');
        if (!silent) {
            showError(getBackendUnavailableMessage());
        }
    });
}
function initAccessibleModals() {
    document.querySelectorAll('.modal-overlay[role="dialog"]').forEach(modal => {
        let returnFocus = null;
        modal.setAttribute('aria-hidden', 'true');
        const syncState = () => {
            const isOpen = modal.classList.contains('show');
            modal.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
            if (isOpen) {
                returnFocus = document.activeElement;
                const first = modal.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
                first?.focus();
            }
            else if (returnFocus && document.contains(returnFocus)) {
                returnFocus.focus();
                returnFocus = null;
            }
        };
        new MutationObserver(syncState).observe(modal, {
            attributes: true,
            attributeFilter: ['class']
        });
        modal.addEventListener('keydown', event => {
            if (event.key !== 'Tab') {
                return;
            }
            const focusable = [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(element => element.offsetParent !== null);
            if (!focusable.length) {
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            }
            else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        });
    });
}
function bootstrap() {
    initDesign();
    initAccessibleModals();
    initApiConfig();
    initStreetOptions();
    initPositionSelect();
    initDeckAndSlots();
    initWorkbench({ gather: gatherGameState, apply: applySituation, request, onError: showError });
    initButtons();
    initNumericInputs();
    initRiskSlider();
    initOpponentControls();
    initLanguageToggle();
    translatePage();
    initHealthCheck();
}
function clearBettingContext() {
    if (state.bettingContext) {
        state.bettingContext = null;
        state.analysisBlocked = false;
        document.getElementById('minRaiseInput').value = '';
        document.getElementById('heroBetInput').value = '0';
        document.getElementById('canRaiseInput').checked = true;
        document.getElementById('replayNote').textContent = '已转为手动练习；请重新确认下注限制。';
    }
}
function applySituation(payload, { blocked = false } = {}) {
    if (!Array.isArray(payload.hero_cards) || payload.hero_cards.length !== 2 || !Array.isArray(payload.board) || !(payload.street in streetBoardCounts) || payload.board.length !== streetBoardCounts[payload.street])
        throw new Error('局面牌面不完整');
    const normalized = payload.hero_cards.concat(payload.board).map(c => String(c).toUpperCase());
    if (normalized.some(c => !/^[2-9TJQKA][SHDC]$/.test(c)) || new Set(normalized).size !== normalized.length)
        throw new Error('局面包含无效或重复卡牌');
    state.heroCards = normalized.slice(0, 2).map(c => c.toLowerCase());
    state.board = Array.from({ length: 5 }, (_, i) => normalized[i + 2]?.toLowerCase() || null);
    state.street = payload.street;
    state.numOpponents = payload.num_opponents;
    state.bettingContext = { ...payload };
    state.analysisBlocked = blocked || payload.side_pot === true;
    for (const [id, key] of Object.entries({ potInput: 'pot_size', toCallInput: 'to_call', heroStackInput: 'hero_stack', villainStackInput: 'villain_stack', numOpponentsInput: 'num_opponents', heroBetInput: 'hero_bet', minRaiseInput: 'min_raise' }))
        document.getElementById(id).value = payload[key] ?? '';
    document.getElementById('canRaiseInput').checked = payload.can_raise !== false;
    document.getElementById('rangeInput').value = payload.villain_range || '';
    state.opponent = structuredClone(defaultOpponent);
    const stats = payload.opponent_stats;
    if (stats) {
        for (const key of ['aggression', 'tightness', 'confidence', 'tilt'])
            if (typeof stats[key] === 'number')
                state.opponent[key] = stats[key];
        if (typeof stats.bluff_frequency === 'number')
            state.opponent.bluff = stats.bluff_frequency;
        if (typeof stats.recent_bet_pct === 'number')
            state.opponent.betPct = stats.recent_bet_pct;
    }
    opponentDraft = cloneOpponentState(state.opponent);
    syncOpponentControls();
    riskSlider.value = payload.risk_preference ?? 5;
    riskValue.textContent = riskSlider.value;
    streetOptions.querySelectorAll('label').forEach(label => { const yes = label.getAttribute('data-street') === state.street; label.classList.toggle('active', yes); label.querySelector('input').checked = yes; });
    renderPositionSelect(payload.position);
    renderSlots();
    updateDeckAvailability();
    clearResult();
    showError('');
}
function renderCandidates(data) {
    document.getElementById('candidateTable')?.remove();
    if (!Array.isArray(data.candidates))
        return;
    const table = document.createElement('table');
    table.id = 'candidateTable';
    table.className = 'candidate-table';
    const zh = state.language === 'zh';
    const caption = document.createElement('caption');
    caption.textContent = zh ? '相同假设下的动作比较（筹码）' : 'Actions under the same assumptions (chips)';
    table.append(caption);
    const header = document.createElement('tr');
    for (const text of zh ? ['动作', '新增投入', '估算 EV'] : ['Action', 'Invest', 'Est. EV']) {
        const th = document.createElement('th');
        th.textContent = text;
        header.append(th);
    }
    table.append(header);
    for (const c of data.candidates) {
        const row = document.createElement('tr');
        if (c.action === data.action && c.amount === data.amount)
            row.className = 'selected';
        for (const text of [translateAction(c.action), formatChips(c.amount), Number(c.expected_value).toFixed(2)]) {
            const td = document.createElement('td');
            td.textContent = text;
            row.append(td);
        }
        table.append(row);
    }
    strategySnapshot.append(table);
}
const assumptionTranslations = {
    'Stability tests equity +/- 2 percentage points and fold rate +/- 5 percentage points': '建议稳定性检查权益上下浮动 2 个百分点、弃牌率上下浮动 5 个百分点时主建议是否改变。',
    'Uses the supplied opponent range': '权益基于你输入的对手范围。',
    'Assumes uniformly random opponent hole cards': '未指定范围，按均匀随机对手底牌估算。',
    'EV assumes equity realization; future betting and continuing-range changes are not solved': 'EV 假设权益可实现，未求解后续下注和对手继续范围的变化。',
    'Raise EV uses the displayed investment and a heuristic all-opponents-fold rate': '加注 EV 使用表中实际投入；所有对手弃牌的概率为启发式估计。',
    'Action weights are a softmax of risk-adjusted EV, not Nash-equilibrium frequencies': '动作权重来自风险调整后的 EV，不是纳什均衡频率。',
    'Draw completion cards are not guaranteed winning outs': '成牌机会不等于保证获胜的补牌。',
    'Minimum raise increment is assumed; supply min_raise and hero_bet for exact betting limits': '未填写完整下注限制，最小加注增量采用假设值。',
    'Multiway raise EV approximates one caller and excludes side pots; compare equity cautiously': '多人加注 EV 简化为一个跟注者，不包含边池；请谨慎比较。',
    'SPR is undefined for an empty pot; displayed as 0': '空底池的 SPR 未定义，界面以 0 表示。'
};
