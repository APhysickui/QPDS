import { translations } from './translations.js';
import { initWorkbench } from './workbench.js';
import { initDesign } from './design.js';
import { byId as $, callPrice, cardLabel, copy, formatChips, gridNavigation, readStorage, writeStorage } from './controls.js';
import { describeEstimate, renderEquity, renderCandidates, initResultTabs } from './equity.js';

let analysisRun = 0;
let activeRequest;
let healthRequest;
let workbench;
let syncDeck;
const API_STORAGE_KEY = 'qpds.apiBaseUrl';

function sanitizeApiUrl(url) {
    if (!url) return null;
    try {
        const parsed = new URL(url);
        if (parsed.username || parsed.password || !['http:', 'https:'].includes(parsed.protocol)) return null;
        if (location.protocol === 'https:' && parsed.protocol === 'http:' &&
            !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)) return null;
        return parsed.origin;
    } catch {
        return null;
    }
}

function defaultApiUrl() {
    if (location.hostname.endsWith('.github.io')) return 'https://qpds-backend.onrender.com';
    return sanitizeApiUrl(window.API_BASE_URL) || location.origin;
}

function resolveApiUrl() {
    // A shared link must not silently redirect the next hand to a third party.
    const url = new URL(location.href);
    const suggested = sanitizeApiUrl(url.searchParams.get('api'));
    if (url.searchParams.has('api')) {
        url.searchParams.delete('api');
        history.replaceState({}, '', url);
    }
    const saved = sanitizeApiUrl(readStorage(API_STORAGE_KEY)) || defaultApiUrl();
    if (!suggested || suggested === saved) return saved;
    const message = readStorage('qpds.language') === 'en'
        ? `Use ${suggested} for analysis? Only confirm if you trust this server with your cards and inputs.`
        : `要切换到 ${suggested} 吗？分析时会向该服务器发送你的牌面和参数，请仅在信任该地址时确认。`;
    if (!window.confirm(message)) return saved;
    writeStorage(API_STORAGE_KEY, suggested);
    return suggested;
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
        all_in: 'All-in', allin: 'All-in', 'all-in': 'All-in', bet: 'Bet'
    },
    zh: {
        fold: '弃牌',
        check: '过牌',
        call: '跟注',
        raise: '加注',
        all_in: '全下', allin: '全下', 'all-in': '全下', bet: '下注'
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
    language: readStorage('qpds.language') === 'en' ? 'en' : 'zh',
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
    const hasVisited = readStorage('qpds_visited');
    if (hasVisited) {
        beginnerTip.classList.add('hidden');
    }
    // 新手提示关闭事件
    dismissTip.addEventListener('click', () => {
        beginnerTip.classList.add('hidden');
        writeStorage('qpds_visited', 'true');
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
        if (analysisSummaryModal?.classList.contains('show')) {
            closeAnalysisSummary();
        }
        if (analysisStrategyModal?.classList.contains('show')) {
            closeAnalysisStrategy();
        }
        if (analysisOpponentModal?.classList.contains('show')) {
            closeAnalysisOpponent();
        }
        if (opponentModal?.classList.contains('show')) {
            opponentModal.classList.remove('show');
            opponentDraft = null;
        }
    });
    $('analysisOpponentConfigBtn').addEventListener('click', () => {
        closeAnalysisOpponent();
        queueMicrotask(openOpponentConfig);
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
                const invalid = opponentModal.querySelector('input:invalid');
                if (invalid) { invalid.reportValidity(); return; }
                state.opponent = cloneOpponentState(opponentDraft);
                clearResult();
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
    for (const element of document.querySelectorAll('[data-i18n-aria]')) {
        element.setAttribute('aria-label', t(element.dataset.i18nAria));
    }
    const paused = $('motionToggle').getAttribute('aria-pressed') === 'true';
    $('motionToggle').setAttribute('aria-label', paused ? copy('播放装饰动画', 'Play animation') : copy('暂停装饰动画', 'Pause animation'));
    for (const button of deckGrid.querySelectorAll('[data-card]')) {
        button.setAttribute('aria-label', cardLabel(button.dataset.card));
    }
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
    workbench?.translate();
    syncMethod();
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
    const statusCopy = getStatusCopy();
    const status = statusOverride || state.apiStatus;
    let suffix = '';
    if (status === 'checking') {
        suffix = statusCopy.checking;
    }
    else if (status === 'ok') {
        suffix = statusCopy.connected;
    }
    else if (status === 'error') {
        suffix = statusCopy.failed;
    }
    const parts = [`${statusCopy.apiLabel}: ${API_URL}`];
    if (suffix) {
        parts.push(`(${suffix})`);
    }
    apiStatusLabel.textContent = parts.join(' ');
}
function getBackendUnavailableMessage() {
    if (state.language === 'zh') {
        return `无法连接后端服务：${API_URL}。请启动本地 Flask 后端，或点击“连接设置”设置已部署的地址。`;
    }
    return `Cannot reach backend service at ${API_URL}. Start the local Flask backend or use Connection to point to your deployed service.`;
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
            writeStorage(API_STORAGE_KEY, null);
            API_URL = defaultApiUrl();
            clearResult();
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
        writeStorage(API_STORAGE_KEY, API_URL);
        clearResult();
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
            button.type = 'button';
            button.textContent = `${rank}${suit.symbol}`;
            button.addEventListener('click', () => onDeckCardSelected(cardCode));
            row.appendChild(button);
        });
        deckGrid.appendChild(row);
    });
    syncDeck = gridNavigation(deckGrid, [...deckGrid.querySelectorAll('button')]);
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
    const visiblePosition = (type === 'hero' ? 'P' : 'B') + (index + 1);
    const labelText = type === 'hero' ? copy('底牌', 'Hole card') : copy('公共牌', 'Board card');
    const description = cardCode ? cardLabel(cardCode) + copy('，点击移除', ', remove') : copy('空位', 'empty');
    const visibleCard = cardCode ? cardCode[0].toUpperCase() + suits.find(item => item.code === cardCode[1]).symbol : '';
    slot.setAttribute('aria-label', [visibleCard + visiblePosition, `${labelText} ${index + 1}`, description].join(' · '));
    if (disabled) {
        return slot;
    }
    const label = document.createElement('span');
    label.className = 'card-label';
    label.setAttribute('aria-hidden', 'true');
    label.textContent = visiblePosition;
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
    const active = document.activeElement;
    const returnFocus = active?.matches('.card-slot') ? active.dataset : null;
    heroSlots.innerHTML = '';
    state.heroCards.forEach((card, index) => {
        heroSlots.appendChild(createSlotElement('hero', index, card));
    });
    boardSlots.innerHTML = '';
    state.board.forEach((card, index) => {
        boardSlots.appendChild(createSlotElement('board', index, card));
    });
    if (returnFocus) {
        const slot = document.querySelector(`.card-slot[data-type="${returnFocus.type}"][data-index="${returnFocus.index}"]`);
        slot?.focus({preventScroll: true});
    }
    workbench?.syncRanges();
    syncMethod();
    refreshSummary();
}
function onSlotClick(type, index) {
    const disabled = type === 'board' && index >= streetBoardCounts[state.street];
    if (disabled) {
        return;
    }
    const currentCard = type === 'hero' ? state.heroCards[index] : state.board[index];
    if (currentCard) {
        clearBettingContext();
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
    clearBettingContext();
    clearResult();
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
    const buttons = [...deckGrid.querySelectorAll('.card-button')];
    const index = buttons.indexOf(document.activeElement);
    for (const button of buttons) {
        button.disabled = used.has(button.dataset.card.toLowerCase());
        button.dataset.used = String(button.disabled);
    }
    if (index >= 0 && buttons[index].disabled) {
        const next = [...buttons.slice(index + 1), ...buttons.slice(0, index)].find(b => !b.disabled);
        next?.focus({ preventScroll: true });
    }
    syncDeck?.();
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
    updateDeckAvailability();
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
    state.opponent = structuredClone(defaultOpponent);
    opponentDraft = cloneOpponentState(state.opponent);
    syncOpponentControls();
    refreshSummary();
}
function buildOpponentObservationPayload() {
    const { action } = state.opponent;
    if (!action?.street || !action.type) {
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
function getOpponentStatsPayload(includeNotes) {
    const stats = {
        aggression: state.opponent.aggression,
        tightness: state.opponent.tightness,
        bluff_frequency: state.opponent.bluff,
        recent_bet_pct: state.opponent.betPct,
        confidence: state.opponent.confidence,
        tilt: state.opponent.tilt
    };
    if (includeNotes && state.opponent.notes?.trim()) {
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
function gatherGameState(includeNotes = false) {
    const opponentStats = getOpponentStatsPayload(includeNotes);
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
        villain_range: $('rangeInput').value.trim() || null,
        continuing_range: $('continuingRange').disabled ? null : $('continuingRange').value.trim() || null,
        method: $('methodSelect').value,
        iterations: Number($('iterationSelect').value),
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
    $('analysisPanel').setAttribute('aria-busy', 'true');
    loadingIndicator.classList.add('active');
    resultBanner.style.display = 'none';
    strategySnapshot.classList.remove('active');
    explanationBox.style.display = 'none';
    factorsGrid.innerHTML = '';
}
function hideLoading() {
    $('analysisPanel').setAttribute('aria-busy', 'false');
    loadingIndicator.classList.remove('active');
}
function clearResult() {
    analysisRun++;
    activeRequest?.abort();
    activeRequest = null;
    showError('');
    renderEquity(null);
    $('analysisPanel').removeAttribute('data-kind');
    $('analysisNotice').textContent = '';
    $('candidateTable')?.remove();
    strategySnapshot.querySelector('.sensitivity')?.remove();
    analysisStrategyBtn.disabled = analysisOpponentBtn.disabled = true;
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
const profileEnglish = {
    '平衡型': 'Balanced',
    '跟注站（Calling Station）': 'Calling station',
    '被动松型': 'Loose-passive',
    '紧凶型（TAG）': 'Tight-aggressive (TAG)',
    '松凶型（LAG）': 'Loose-aggressive (LAG)',
    '紧弱型（Nit）': 'Tight-passive (Nit)',
    '近期下注尺度偏大，面对施压需准备反击或缩短范围。': 'Large recent bets increase pressure. Reconsider the range that can continue.',
    '下注尺度偏保守，可适度加大诈唬频率。': 'Small bet sizes suggest exploring how more bluffs would perform.',
    '诈唬倾向高，适合轻度跟注扩大摊牌频率。': 'A high bluff estimate can make lighter calls more attractive.',
    '诈唬频率低，重视价值下注。': 'The profile suggests few bluffs. Look for value bets.',
    '筹码与气势优势在对手侧，谨慎制定对抗计划。': 'Stack pressure favors the opponent. Check your exposure.',
    '对手压力较大，可增加持续下注。': 'The opponent may be under pressure. Compare continuation bets.',
    '公共牌对对手更有利，警惕强力组合。': 'This board may favor the opponent. Check their strongest combinations.',
    '公共牌更利于我们，可增添攻击频率。': 'This board may favor you. Compare more aggressive lines.',
    '暂无明显倾向，保持平衡策略。': 'No clear tendency based on these inputs.'
};

function profileText(value) {
    if (!value || state.language !== 'en') return value || '';
    return value.split(' | ').map(part => profileEnglish[part] || part
        .replace('常见动作：', 'Frequent action: ')
        .replace('当前街：', 'Street: ')).join(' · ');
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
        opponentArchetype.textContent = profileText(resolved.classification);
    }
    if (opponentSummary) {
        opponentSummary.textContent = profileText(resolved.summary);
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
            [...new Set(notes)].slice(0, 4).forEach(note => {
                const item = document.createElement('div');
                item.className = 'insight-note';
                item.textContent = profileText(note);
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

function showCallPrice() {
    const preview = $('potPreview');
    const pot = $('potInput').valueAsNumber, cost = $('toCallInput').valueAsNumber;
    const stack = $('heroStackInput').valueAsNumber;
    if (state.analysisBlocked || ![pot, cost, stack].every(value => Number.isFinite(value) && value >= 0)) {
        preview.textContent = '';
        return;
    }
    const {after, threshold} = callPrice(pot, cost);
    const amount = formatChips(after);
    const price = formatPercent(threshold, 2);
    if (cost > stack) preview.textContent = t('studio.call');
    else if (cost === 0) preview.textContent = copy('无需跟注，可过牌。', 'No chips to call. Checking is free.');
    else preview.textContent = copy(
        `底池含对手本次下注。跟注后共 ${amount}，盈亏平衡权益 ${price}。`,
        `Include the current bet in the pot. After calling: ${amount} chips · Break-even: ${price}.`);
}
function refreshSummary() {
    showCallPrice();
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
function candidateAction(action) {
    if (action === 'raise' && state.street !== 'PREFLOP' && !getNumericValue('toCallInput') && !getNumericValue('heroBetInput')) {
        return translateAction('bet');
    }
    return translateAction(action);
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
        label.textContent = candidateAction(action);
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
        ? formatPercent(data.break_even_equity, 2)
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
    $('analysisPanel').dataset.kind = 'recommendation';
    $('resultLabel').textContent = t('result.action');
    analysisStrategyBtn.disabled = false;
    analysisOpponentBtn.disabled = !data.opponent_profile;
    const actionText = candidateAction(data.action);
    actionValue.textContent = actionText;
    if (data.amount > 0 && ['raise', 'all_in'].includes(data.action)) {
        const opening = data.action === 'raise' && actionText === translateAction('bet');
        const join = data.raise_to != null && !opening ? copy('至 ', ' to ') : ' ';
        actionValue.textContent = actionText + join + formatChips(data.raise_to ?? data.amount);
    }
    if (typeof data.confidence === 'number') {
        confidenceValue.textContent = `${(data.confidence * 100).toFixed(1)}%`;
    }
    else {
        confidenceValue.textContent = '-';
    }
    if (typeof data.expected_value === 'number') {
        evValue.textContent = data.expected_value.toFixed(2);
    }
    else {
        evValue.textContent = '-';
    }
    resultBanner.style.display = 'grid';
    if (data.explanation) {
        const equity = formatPercent(data.all_factors?.equity, 2);
        const cost = formatChips(data.amount);
        const summary = copy(`建议${actionValue.textContent}，新增投入 ${cost}，权益 ${equity}。`,
            `${actionValue.textContent} · Invest ${cost} now · Equity ${equity}. `);
        const price = formatPercent(data.break_even_equity, 2);
        const threshold = data.break_even_equity ? copy(`跟注门槛 ${price}。`, `Call threshold ${price}.`) : '';
        explanationBox.textContent = summary + threshold;
        explanationBox.style.display = 'block';
    }
    else {
        explanationBox.style.display = 'none';
    }
    displayFactors(data.all_factors || data.factors_used);
    renderStrategySummary(data);
    renderEquity(data.equity_stats, state.street, data.break_even_equity);
    renderCandidates(data, gatherGameState(), candidateAction);
    renderOpponentInsights(data.opponent_profile, data.all_factors);
    refreshSummary();
}
function showEquityOnly(data) {
    state.lastResult = { kind: 'equity', data };
    $('analysisPanel').dataset.kind = 'equity';
    $('resultLabel').textContent = t('factors.names.equity');
    const percent = typeof data.equity === 'number' ? data.equity * 100 : data.win_percentage;
    actionValue.textContent = `${percent.toFixed(2)}%`;
    confidenceValue.textContent = evValue.textContent = '–';
    resultBanner.style.display = 'grid';
    renderEquity(data, state.street);
    const interval = data.method !== 'exact' && Array.isArray(data.confidence_interval_95)
        ? data.confidence_interval_95.map(value => formatPercent(value, 2)).join(' – ') : null;
    explanationBox.textContent = describeEstimate(data) + (interval ? ` · 95% ${interval}` : '');
    strategySnapshot.classList.remove('active');
    renderOpponentInsights(null, null);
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
function syncMethod() {
    const method = $('methodSelect');
    const eligible = state.street !== 'PREFLOP' && state.numOpponents === 1;
    method.querySelector('[value="exact"]').disabled = !eligible;
    if (!eligible && method.value === 'exact') method.value = 'auto';
    $('iterationSelect').disabled = method.value === 'exact';
    const hint = method.value === 'exact' ? 'exactHint' :
        method.value === 'monte_carlo' ? 'sampleHint' : eligible ? 'autoHint' : 'sampleOnly';
    $('methodHint').textContent = t(`studio.${hint}`);
    $('sidePotNotice').hidden = !state.analysisBlocked;
    $('recommendButton').disabled = state.analysisBlocked;
}

function validateBeforeRequest(equityOnly = false, saving = false) {
    function problem(message, field) {
        showError(message);
        if (field) {
            const details = field.closest('details');
            if (details) details.open = true;
            field.focus();
        }
        return false;
    }
    if (state.heroCards.filter(Boolean).length !== 2) {
        return problem(t('errors.missingCards'), heroSlots.querySelector('[data-filled=false]'));
    }
    if (state.board.filter(Boolean).length !== streetBoardCounts[state.street]) {
        return problem(t('errors.boardRequirement'), boardSlots.querySelector('[data-filled=false]'));
    }
    if (!$('rangeInput').checkValidity()) return problem($('rangeCount').textContent, $('rangeInput'));
    if (!equityOnly) {
        if (!saving && state.analysisBlocked) return problem(t('review.sidePot'));
        if (!$('continuingRange').checkValidity()) return problem($('continuingCount').textContent, $('continuingRange'));
        const invalid = $('statePanel').querySelector('input[type=number]:invalid');
        if (invalid) return problem(t('studio.chips'), invalid);
        if (getNumericValue('toCallInput') > getNumericValue('heroStackInput')) {
            return problem(t('studio.call'), $('toCallInput'));
        }
        if (!saving && getNumericValue('heroStackInput') === 0) return problem(t('studio.empty'), $('heroStackInput'));
    }
    showError('');
    return true;
}

async function request(endpoint, payload, controller) {
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
        const response = await fetch(API_URL + endpoint, {
            method: 'POST',
            signal: controller.signal,
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
            redirect: 'error'
        });
        const data = await response.json().catch(() => null);
        if (controller.signal.aborted) throw new Error(t('studio.timeout'));
        state.apiStatus = response.status >= 500 || !data ? 'error' : 'ok';
        updateApiStatusLabel();
        if (!response.ok || !data) throw new Error(data?.error || t('studio.error'));
        return data;
    } catch (error) {
        if (controller.signal.aborted) throw new Error(t('studio.timeout'));
        if (error instanceof TypeError) {
            state.apiStatus = 'error';
            updateApiStatusLabel();
            throw new Error(getBackendUnavailableMessage());
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}
function localizeBackendMessage(message) {
    if (state.language === 'zh') {
        if (message.includes('joint deal')) return '对手范围无法组成足够的多人牌局，请扩大范围或减少对手人数。';
        if (message.includes('no legal hands')) return '已知牌阻断了所有对手组合，请调整范围。';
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
    clearResult();
    if (!validateBeforeRequest(equityOnly)) return;
    const run = analysisRun;
    const payload = gatherGameState();
    const fingerprint = JSON.stringify(payload);
    healthRequest?.abort();
    activeRequest = new AbortController();
    showLoading();
    const trigger = document.activeElement;
    try {
        const data = await request(equityOnly ? '/api/get_equity' : '/api/get_recommendation', equityOnly ? {
            hero_cards: payload.hero_cards, board: payload.board, villain_range: payload.villain_range,
            num_opponents: payload.num_opponents, iterations: payload.iterations, method: payload.method
        } : payload, activeRequest);
        if (run !== analysisRun || fingerprint !== JSON.stringify(gatherGameState())) return;
        if (equityOnly) showEquityOnly(data);
        else showRecommendation(data);
        $('analysisNotice').textContent = `${$('resultLabel').textContent} ${actionValue.textContent}`;
        const panel = $('analysisPanel');
        const rect = panel.getBoundingClientRect();
        if (trigger === document.activeElement && (rect.top < 0 || rect.top > innerHeight - 240)) {
            panel.scrollIntoView({block: 'start'});
        }
    } catch (error) {
        if (run === analysisRun) {
            clearResult();
            showError(localizeBackendMessage(error.message));
        }
    } finally {
        if (run === analysisRun) {
            activeRequest = null;
            hideLoading();
        }
    }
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
                workbench.syncRanges();
                syncMethod();
            }
            refreshSummary();
        });
    });
}
function initLanguageToggle() {
    langToggle.addEventListener('click', () => {
        state.language = state.language === 'en' ? 'zh' : 'en';
        writeStorage('qpds.language', state.language);
        showError('');
        translatePage();
        renderSlots();
    });
}
function initButtons() {
    const analysisInputs = new Set(['rangeInput', 'continuingRange', 'potInput', 'toCallInput',
        'heroStackInput', 'villainStackInput', 'numOpponentsInput', 'positionSelect', 'riskSlider',
        'heroBetInput', 'minRaiseInput', 'canRaiseInput', 'methodSelect', 'iterationSelect']);
    document.addEventListener('input', event => {
        if (analysisInputs.has(event.target.id)) clearResult();
        if (event.target.id === 'methodSelect') syncMethod();
    });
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
async function initHealthCheck({ silent = false } = {}) {
    healthRequest?.abort();
    const controller = new AbortController();
    healthRequest = controller;
    state.apiStatus = 'checking';
    updateApiStatusLabel();
    const timer = setTimeout(() => controller.abort('timeout'), 60000);
    try {
        const response = await fetch(`${API_URL}/health`, {signal: controller.signal, cache: 'no-store'});
        if (!response.ok || (await response.json()).status !== 'healthy') throw new Error('Health check failed');
        if (!controller.signal.aborted) state.apiStatus = 'ok';
    } catch {
        if (controller.signal.aborted && controller.signal.reason !== 'timeout') return;
        state.apiStatus = 'error';
        if (!silent) showError(getBackendUnavailableMessage());
    } finally {
        clearTimeout(timer);
        if (healthRequest === controller) updateApiStatusLabel();
    }
}
function initAccessibleModals() {
    document.querySelectorAll('.modal-overlay[role="dialog"]').forEach(modal => {
        let returnFocus = null;
        modal.setAttribute('aria-hidden', 'true');
        const syncState = () => {
            const isOpen = modal.classList.contains('show');
            if (isOpen) {
                returnFocus = document.activeElement;
                modal.setAttribute('aria-hidden', 'false');
                modal.querySelector('.modal-content').scrollTop = 0;
                document.querySelector('.app').inert = true;
                const first = modal.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
                first?.focus();
            }
            else {
                document.querySelector('.app').inert = Boolean(document.querySelector('.modal-overlay.show'));
                if (returnFocus && document.contains(returnFocus)) returnFocus.focus({preventScroll: true});
                returnFocus = null;
                modal.setAttribute('aria-hidden', 'true');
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
    initResultTabs();
    initAccessibleModals();
    initApiConfig();
    initStreetOptions();
    initPositionSelect();
    initDeckAndSlots();
    workbench = initWorkbench({
        gather: () => gatherGameState(true), apply: applySituation, onError: showError,
        getState: () => state, analyze, validate: validateBeforeRequest, translateAction, t
    });
    initButtons();
    initNumericInputs();
    initRiskSlider();
    initOpponentControls();
    initLanguageToggle();
    translatePage();
    clearResult();
    initHealthCheck();
}
function clearBettingContext() {
    workbench?.detach();
    if (state.bettingContext) {
        state.bettingContext = null;
        state.analysisBlocked = false;
        document.getElementById('minRaiseInput').value = '';
        document.getElementById('heroBetInput').value = '0';
        document.getElementById('canRaiseInput').checked = true;
        renderPositionSelect();
        syncMethod();
    }
}
function applySituation(payload) {
    state.selectedSlot = null;
    const normalized = payload.hero_cards.concat(payload.board);
    state.heroCards = normalized.slice(0, 2).map(c => c.toLowerCase());
    state.board = Array.from({ length: 5 }, (_, i) => normalized[i + 2]?.toLowerCase() || null);
    state.street = payload.street;
    state.numOpponents = payload.num_opponents;
    state.bettingContext = { ...payload };
    state.analysisBlocked = payload.side_pot === true;
    for (const [id, key] of Object.entries({ potInput: 'pot_size', toCallInput: 'to_call', heroStackInput: 'hero_stack', villainStackInput: 'villain_stack', numOpponentsInput: 'num_opponents', heroBetInput: 'hero_bet', minRaiseInput: 'min_raise' }))
        document.getElementById(id).value = payload[key] ?? '';
    document.getElementById('canRaiseInput').checked = payload.can_raise !== false;
    $('rangeInput').value = payload.villain_range || '';
    $('continuingRange').value = payload.continuing_range || '';
    $('methodSelect').value = ['exact', 'monte_carlo'].includes(payload.method) ? payload.method : 'auto';
    $('iterationSelect').value = [2000, 10000, 50000, 100000].includes(payload.iterations) ? payload.iterations : 10000;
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
        if (typeof stats.notes === 'string') state.opponent.notes = stats.notes;
    }
    const action = payload.previous_actions?.[0];
    if (action && Number.isFinite(action.amount) && Number.isFinite(action.pot)) {
        state.opponent.action = {street: action.street, type: action.action, amount: action.amount, pot: action.pot};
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

const assumptionTranslations = {
    'The same continuing range applies to every size; other legal holdings fold': '每档加注使用同一跟注范围，其余可用组合按弃牌处理。',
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
