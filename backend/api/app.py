"""
Flask API for QPDS
Main application entry point with REST endpoints
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from typing import Any, Dict, List
import math
import logging
import os

from backend.core.calculator import DEFAULT_ITERATIONS, METHODS
from backend.core import (
    HandEvaluator, Card, EquityCalculator, Range,
    FactorEngine, GameState, Position, Street, DecisionEngine
)


from backend.core.hand_history import parse_dpoker_history


class InvalidCardError(ValueError):
    """Raised when provided cards violate Texas Hold'em rules"""


class InvalidRequestError(ValueError):
    """Raised when an API payload contains invalid game-state values."""


REQUIRED_BOARD_CARDS = {
    Street.PREFLOP: 0,
    Street.FLOP: 3,
    Street.TURN: 4,
    Street.RIVER: 5,
}

# Initialize Flask app
app = Flask(__name__, static_folder=None)
CORS(app, resources={r"/api/.*": {"origins": "*"}, r"/health": {"origins": "*"}})
app.config['MAX_CONTENT_LENGTH'] = 2 * 1024 * 1024

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize core components
hand_evaluator = HandEvaluator()
equity_calculator = EquityCalculator(hand_evaluator)


def get_json_payload() -> Dict[str, Any]:
    """Return a JSON object or raise a client-facing validation error."""
    try:
        data = request.get_json(silent=True)
    except RecursionError as exc:
        raise InvalidRequestError('JSON nesting is too deep') from exc
    if not isinstance(data, dict):
        raise InvalidRequestError("Request body must be a JSON object")
    return data


def parse_number(
    data: Dict[str, Any],
    key: str,
    default: float,
    *,
    minimum: float = 0.0,
    maximum: float = 1e9,
) -> float:
    """Parse a finite numeric field with inclusive bounds."""
    try:
        raw = data.get(key, default)
        if isinstance(raw, bool):
            raise ValueError
        value = float(raw)
    except (TypeError, ValueError, OverflowError) as exc:
        raise InvalidRequestError(f"{key} must be numeric") from exc
    if not math.isfinite(value) or value < minimum:
        raise InvalidRequestError(f"{key} must be at least {minimum}")
    if 0 < value < 1e-9:
        raise InvalidRequestError(f"{key} is too small")
    if maximum is not None and value > maximum:
        raise InvalidRequestError(f"{key} cannot exceed {maximum}")
    return value


def parse_integer(
    data: Dict[str, Any],
    key: str,
    default: int,
    *,
    minimum: int,
    maximum: int,
) -> int:
    """Parse an integer field with inclusive bounds."""
    raw = data.get(key, default)
    if isinstance(raw, bool):
        raise InvalidRequestError(f"{key} must be an integer")
    try:
        value = int(raw)
    except (TypeError, ValueError, OverflowError) as exc:
        raise InvalidRequestError(f"{key} must be an integer") from exc
    if isinstance(raw, float) and not raw.is_integer():
        raise InvalidRequestError(f"{key} must be an integer")
    if value < minimum or value > maximum:
        raise InvalidRequestError(
            f"{key} must be between {minimum} and {maximum}"
        )
    return value


def parse_range(data: Dict[str, Any], key='villain_range') -> Range:
    """Parse an optional opponent range with a practical size limit."""
    raw = data.get(key)
    if raw in (None, ''):
        return None
    if not isinstance(raw, str) or len(raw) > 2048:
        raise InvalidRequestError(f"{key} must be a short range string")
    try:
        parsed = Range(raw)
    except ValueError as exc:
        raise InvalidRequestError(f'{key}: {exc}') from exc
    if not parsed.get_hands():
        raise InvalidRequestError(f"{key} contains no valid hands")
    return parsed


def parse_opponent_stats(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate normalized opponent-model inputs."""
    stats = data.get('opponent_stats')
    if stats is None:
        return None
    if not isinstance(stats, dict):
        raise InvalidRequestError("opponent_stats must be an object")

    normalized = {}
    for key in (
        'aggression', 'tightness', 'bluff_frequency', 'tilt',
        'confidence', 'volatility',
    ):
        if key in stats:
            normalized[key] = parse_number(
                stats, key, 0.0, minimum=0.0, maximum=1.0
            )
    if 'recent_bet_pct' in stats:
        normalized['recent_bet_pct'] = parse_number(
            stats,
            'recent_bet_pct',
            0.0,
            minimum=0.0,
            maximum=400.0,
        )
    if stats.get('observations') is not None:
        normalized['observations'] = parse_actions(stats['observations'], 'opponent_stats.observations')
    return normalized


def parse_boolean(data, key, default):
    value = data.get(key, default)
    if not isinstance(value, bool):
        raise InvalidRequestError(f"{key} must be a boolean")
    return value


def parse_actions(actions, field):
    """Only forward recognized fields after validating nested observations."""
    if actions is None:
        return None
    if not isinstance(actions, list) or len(actions) > 200:
        raise InvalidRequestError(f'{field} must be a list of at most 200 objects')
    parsed = []
    for index, entry in enumerate(actions):
        if not isinstance(entry, dict):
            raise InvalidRequestError(f'{field}[{index}] must be an object')
        action = {}
        for key in ('actor', 'player', 'street', 'action', 'type'):
            if entry.get(key) is not None:
                if not isinstance(entry[key], str) or len(entry[key]) > 64:
                    raise InvalidRequestError(f'{field}[{index}].{key} must be short text')
                action[key] = entry[key]
        for key in ('pot', 'pot_before', 'amount', 'size'):
            if entry.get(key) is not None:
                action[key] = parse_number(entry, key, 0)
        parsed.append(action)
    return parsed


def parse_cards(card_strings: List[str]) -> List[Card]:
    """Parse card strings into Card objects"""
    if not isinstance(card_strings, list):
        raise InvalidCardError('Cards must be a list')
    cards = []
    for raw in card_strings:
        if not isinstance(raw, str):
            raise InvalidCardError('Cards must be strings')
        card_str = raw.strip()
        if len(card_str) < 2:
            raise InvalidCardError(f"Invalid card format: '{raw}'")

        try:
            card = Card.from_string(card_str)
        except (KeyError, IndexError, ValueError):
            raise InvalidCardError(f"Invalid card format: '{raw}'")

        cards.append(card)

    return cards


def validate_unique_cards(cards: List[Card]):
    """Ensure no duplicate cards are present"""
    if len(cards) != len(set(cards)):
        raise InvalidCardError("Duplicate cards detected in input")


def validate_board_for_street(board_size: int, street: Street):
    """Ensure community cards match the selected street"""
    required = REQUIRED_BOARD_CARDS.get(street, 0)
    if board_size != required:
        street_name = street.name.capitalize()
        raise InvalidCardError(
            f"{street_name} requires exactly {required} community cards, received {board_size}"
        )


def parse_enum(kind, value):
    if not isinstance(value, str) or value.upper() not in kind.__members__:
        raise InvalidRequestError(f'Unknown {kind.__name__.lower()}: {str(value)[:32]}')
    return kind[value.upper()]


def parse_equity_inputs(data, street=None):
    hero, board = data.get('hero_cards', []), data.get('board', [])
    if not isinstance(hero, list) or len(hero) != 2:
        raise InvalidCardError("Texas Hold'em requires exactly two hero cards")
    if not isinstance(board, list) or len(board) > 5:
        raise InvalidCardError('Community cards must be a list of at most five cards')
    if street is not None:
        validate_board_for_street(len(board), street)
    elif len(board) not in (0, 3, 4, 5):
        raise InvalidCardError('Community cards must contain 0, 3, 4, or 5 cards')
    hero_cards, board_cards = parse_cards(hero), parse_cards(board)
    validate_unique_cards(hero_cards + board_cards)
    method = data.get('method', 'auto')
    if method not in METHODS:
        raise InvalidRequestError('method must be auto, exact or monte_carlo')
    return dict(
        hero_cards=hero_cards, board=board_cards,
        num_opponents=parse_integer(data, 'num_opponents', 1, minimum=1, maximum=8),
        iterations=parse_integer(data, 'iterations', DEFAULT_ITERATIONS, minimum=100, maximum=100_000),
        method=method, villain_range=parse_range(data),
    )


def parse_game_state(data):
    street = parse_enum(Street, data.get('street', 'PREFLOP'))
    inputs = parse_equity_inputs(data, street)
    inputs['equity_method'] = inputs.pop('method')
    hero_stack = parse_number(data, 'hero_stack', 1000)
    to_call = parse_number(data, 'to_call', 0)
    if to_call > hero_stack:
        raise InvalidRequestError('to_call cannot exceed hero_stack')
    return GameState(
        **inputs, street=street, hero_position=parse_enum(Position, data.get('position', 'BTN')),
        pot_size=parse_number(data, 'pot_size', 0), to_call=to_call, hero_stack=hero_stack,
        villain_stack=parse_number(data, 'villain_stack', 1000),
        hero_invested=parse_number(data, 'hero_invested', 0),
        villain_invested=parse_number(data, 'villain_invested', 0),
        hero_bet=parse_number(data, 'hero_bet', 0),
        min_raise=parse_number(data, 'min_raise', 1, minimum=0.01) if 'min_raise' in data else None,
        can_raise=parse_boolean(data, 'can_raise', True),
        continuing_range=parse_range(data, 'continuing_range'),
        previous_actions=parse_actions(data.get('previous_actions'), 'previous_actions'),
    )


def equity_payload(estimate, requested):
    # Legacy win_percentage means share of the pot, including split pots.
    return {**estimate.to_dict(), 'requested_iterations': requested,
            'win_percentage': estimate.equity * 100}


def analysis_metadata(engine, state):
    payload = {'equity_stats': equity_payload(engine.last_equity_estimate, state.iterations)}
    if engine.last_continuing_estimate:
        payload['continuing_stats'] = equity_payload(engine.last_continuing_estimate, state.iterations)
    return payload


@app.after_request
def response_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    if request.path.startswith('/api/') or request.path == '/health':
        response.headers['Cache-Control'] = 'no-store'
    return response


@app.errorhandler(ValueError)
def invalid_input(error):
    return jsonify(error=str(error)[:256]), 400


@app.errorhandler(HTTPException)
def http_error(error):
    # Keep the status and protocol headers (e.g. Allow on a 405).
    response = error.get_response()
    response.data = app.json.dumps({'error': error.name})
    response.content_type = 'application/json'
    return response


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'service': 'QPDS API',
                    'revision': os.environ.get('RENDER_GIT_COMMIT', 'local')}), 200


@app.post('/api/evaluate_hand')
def evaluate_hand():
    raw = get_json_payload().get('cards', [])
    if not isinstance(raw, list) or len(raw) < 5:
        raise InvalidCardError('Need at least 5 cards')
    if len(raw) > 7:
        raise InvalidCardError('Poker hands cannot exceed seven cards')
    cards = parse_cards(raw)
    hand_rank, values = hand_evaluator.evaluate(cards)
    return jsonify(hand_rank=hand_rank.name, rank_value=hand_rank.value,
                   strength=hand_evaluator.get_hand_strength(cards), tiebreakers=values)


@app.post('/api/get_equity')
def get_equity():
    options = parse_equity_inputs(get_json_payload())
    estimate = equity_calculator.calculate_equity_stats(**options)
    return jsonify(**equity_payload(estimate, options['iterations']),
                   hero_cards=[str(c) for c in options['hero_cards']],
                   board=[str(c) for c in options['board']])


@app.post('/api/get_factors')
def get_factors():
    data = get_json_payload()
    state = parse_game_state(data)
    engine = FactorEngine(hand_evaluator, equity_calculator)
    factors = engine.calculate_factors(state, parse_opponent_stats(data))
    return jsonify(**factors.to_dict(), **analysis_metadata(engine, state),
                   opponent_profile=engine.get_latest_opponent_profile().to_dict())


@app.post('/api/get_recommendation')
def get_recommendation():
    data = get_json_payload()
    if parse_boolean(data, 'side_pot', False):
        raise InvalidRequestError('Side-pot EV is not supported; use equity-only analysis')
    state = parse_game_state(data)
    if state.hero_stack == 0:
        raise InvalidRequestError('No chips left to act; use equity-only analysis')
    risk = parse_number(data, 'risk_preference', 5, maximum=10)
    engine = FactorEngine(hand_evaluator, equity_calculator)
    decision_engine = DecisionEngine(engine, risk)
    decision = decision_engine.make_decision(state, parse_opponent_stats(data))
    return jsonify(
        action=decision.action.value, raise_to=decision.raise_to, candidates=decision.candidates,
        amount=decision.amount, confidence=decision.confidence, expected_value=decision.expected_value,
        explanation=decision.explanation, factors_used=decision.factors_used,
        all_factors=decision_engine.last_factors.to_dict(),
        action_distribution=decision.action_distribution, break_even_equity=decision.break_even_equity,
        strategy_mode=decision.strategy_mode, confidence_kind=decision.confidence_kind,
        assumptions=decision.assumptions, opponent_profile=decision.opponent_profile,
        **analysis_metadata(engine, state),
    )


@app.post('/api/parse_hand_history')
def parse_hand_history():
    return jsonify(parse_dpoker_history(get_json_payload().get('history_text')))


# A wheel packages the assets under backend/frontend. A source checkout
# keeps the two trees alongside each other.
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BACKEND_DIR, 'frontend')
if not os.path.isfile(os.path.join(FRONTEND_DIR, 'index.html')):
    FRONTEND_DIR = os.path.join(os.path.dirname(BACKEND_DIR), 'frontend')

TABLE_ASSETS = {'assets/table/grain.webp'} | {
    f'assets/table/{layer}-{suit}.webp' for layer in ('ink', 'preview') for suit in 'shdc'
}


@app.route('/')
def frontend_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/<path:asset>')
def frontend_asset(asset):
    if asset in TABLE_ASSETS:
        return send_from_directory(FRONTEND_DIR, asset, mimetype='image/webp')
    if asset.startswith('assets/fonts/') and asset.endswith(('.woff2', '-license.txt')):
        return send_from_directory(FRONTEND_DIR, asset)
    if asset not in ('design.js', 'app.js', 'translations.js', 'workbench.js', 'style.css',
                     'workbench.css', 'equity.js', 'ranges.js', 'replay.js', 'controls.js', 'studio.css'):
        return jsonify({'error': 'Not found'}), 404
    return send_from_directory(FRONTEND_DIR, asset)


@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({'error': 'Endpoint not found'}), 404


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    logger.error(f"Internal server error: {error}")
    return jsonify({'error': 'Internal server error'}), 500


def main():
    """Main entry point"""
    port = int(os.environ.get('PORT', 8080))
    debug = os.environ.get('DEBUG', 'false').lower() == 'true'

    logger.info(f"Starting QPDS API on port {port}")
    app.run(host=os.environ.get('HOST', '127.0.0.1'), port=port, debug=debug)


if __name__ == '__main__':
    main()
