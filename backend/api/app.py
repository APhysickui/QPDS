"""
Flask API for QPDS
Main application entry point with REST endpoints
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from typing import Any, Dict, List
import math
import logging
import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core import (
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
app = Flask(__name__)
CORS(app)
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
    data = request.get_json(silent=True)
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
        value = float(data.get(key, default))
    except (TypeError, ValueError) as exc:
        raise InvalidRequestError(f"{key} must be numeric") from exc
    if not math.isfinite(value) or value < minimum:
        raise InvalidRequestError(f"{key} must be at least {minimum}")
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
    except (TypeError, ValueError) as exc:
        raise InvalidRequestError(f"{key} must be an integer") from exc
    if isinstance(raw, float) and not raw.is_integer():
        raise InvalidRequestError(f"{key} must be an integer")
    if value < minimum or value > maximum:
        raise InvalidRequestError(
            f"{key} must be between {minimum} and {maximum}"
        )
    return value


def parse_range(data: Dict[str, Any]) -> Range:
    """Parse an optional opponent range with a practical size limit."""
    raw = data.get('villain_range')
    if raw in (None, ''):
        return None
    if not isinstance(raw, str) or len(raw) > 2048:
        raise InvalidRequestError("villain_range must be a short range string")
    try:
        parsed = Range(raw)
    except ValueError as exc:
        raise InvalidRequestError(str(exc)) from exc
    if not parsed.get_hands():
        raise InvalidRequestError("villain_range contains no valid hands")
    return parsed


def parse_opponent_stats(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate normalized opponent-model inputs."""
    stats = data.get('opponent_stats')
    if stats is None:
        return None
    if not isinstance(stats, dict):
        raise InvalidRequestError("opponent_stats must be an object")

    normalized = dict(stats)
    for key in (
        'aggression', 'tightness', 'bluff_frequency', 'tilt',
        'confidence', 'volatility',
    ):
        if key in normalized:
            normalized[key] = parse_number(
                normalized, key, 0.0, minimum=0.0, maximum=1.0
            )
    if 'recent_bet_pct' in normalized:
        normalized['recent_bet_pct'] = parse_number(
            normalized,
            'recent_bet_pct',
            0.0,
            minimum=0.0,
            maximum=400.0,
        )
    observations = normalized.get('observations')
    if observations is not None and not isinstance(observations, list):
        raise InvalidRequestError("opponent_stats.observations must be a list")
    return normalized


def parse_boolean(data, key, default):
    value = data.get(key, default)
    if not isinstance(value, bool):
        raise InvalidRequestError(f"{key} must be a boolean")
    return value


def parse_previous_actions(data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Validate the optional action history container."""
    actions = data.get('previous_actions')
    if actions is None:
        return None
    if not isinstance(actions, list) or not all(
        isinstance(action, dict) for action in actions
    ):
        raise InvalidRequestError("previous_actions must be a list of objects")
    if len(actions) > 200:
        raise InvalidRequestError("previous_actions cannot exceed 200 entries")
    return actions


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


def parse_position(position_str: str) -> Position:
    """Parse position string into Position enum"""
    position_map = {
        'BTN': Position.BTN,
        'CO': Position.CO,
        'HJ': Position.HJ,
        'LJ': Position.LJ,
        'MP3': Position.MP3,
        'MP2': Position.MP2,
        'MP1': Position.MP1,
        'UTG2': Position.UTG2,
        'UTG1': Position.UTG1,
        'UTG': Position.UTG,
        'SB': Position.SB,
        'BB': Position.BB
    }
    if not isinstance(position_str, str) or position_str.upper() not in position_map:
        raise InvalidRequestError(f"Unknown position: {position_str}")
    return position_map[position_str.upper()]


def parse_street(street_str: str) -> Street:
    """Parse street string into Street enum"""
    street_map = {
        'PREFLOP': Street.PREFLOP,
        'FLOP': Street.FLOP,
        'TURN': Street.TURN,
        'RIVER': Street.RIVER
    }
    if not isinstance(street_str, str) or street_str.upper() not in street_map:
        raise InvalidRequestError(f"Unknown street: {street_str}")
    return street_map[street_str.upper()]


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'service': 'QPDS API',
                    'revision': os.environ.get('RENDER_GIT_COMMIT', 'local')}), 200


@app.route('/api/evaluate_hand', methods=['POST'])
def evaluate_hand():
    """
    Evaluate poker hand strength

    Request body:
    {
        "cards": ["As", "Kh", "Qd", "Jc", "Ts"]  // 5-7 cards
    }
    """
    try:
        data = get_json_payload()
        card_strings = data.get('cards', [])

        if len(card_strings) < 5:
            return jsonify({'error': 'Need at least 5 cards'}), 400
        if len(card_strings) > 7:
            raise InvalidCardError("Poker hands cannot exceed seven cards")

        cards = parse_cards(card_strings)
        validate_unique_cards(cards)

        # Evaluate hand
        hand_rank, values = hand_evaluator.evaluate(cards)
        strength = hand_evaluator.get_hand_strength(cards)

        return jsonify({
            'hand_rank': hand_rank.name,
            'rank_value': hand_rank.value,
            'strength': strength,
            'tiebreakers': values[:5]
        }), 200

    except (ValueError, TypeError) as exc:
        return jsonify({'error': str(exc)}), 400
    except Exception as e:
        logger.error(f"Error evaluating hand: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/get_equity', methods=['POST'])
def get_equity():
    """
    Calculate equity against opponent range

    Request body:
    {
        "hero_cards": ["As", "Kh"],
        "board": ["Qd", "Jc", "Ts"],  // Optional
        "villain_range": "AA,KK,QQ,AKs",  // Optional, defaults to random
        "num_opponents": 1,
        "iterations": 10000
    }
    """
    try:
        data = get_json_payload()

        hero_card_strings = data.get('hero_cards', [])
        board_strings = data.get('board', [])

        if len(hero_card_strings) != 2:
            raise InvalidCardError("Texas Hold'em requires exactly two hero cards")
        if len(board_strings) > 5:
            raise InvalidCardError("Community cards cannot exceed five")
        if len(board_strings) not in (0, 3, 4, 5):
            raise InvalidCardError("Community cards must contain 0, 3, 4, or 5 cards")

        hero_cards = parse_cards(hero_card_strings)
        board = parse_cards(board_strings)

        validate_unique_cards(hero_cards + board)
        num_opponents = parse_integer(
            data, 'num_opponents', 1, minimum=1, maximum=8
        )
        iterations = parse_integer(
            data, 'iterations', 10000, minimum=100, maximum=100000
        )

        # Parse villain range
        villain_range = parse_range(data)

        # Return uncertainty from the actual sampled pot shares.
        estimate = equity_calculator.calculate_equity_stats(
            hero_cards=hero_cards,
            villain_range=villain_range,
            board=board,
            num_opponents=num_opponents,
            iterations=iterations
        )

        return jsonify({
            **estimate.to_dict(),
            'requested_iterations': iterations,
            'win_percentage': estimate.equity * 100,
            'hero_cards': [str(c) for c in hero_cards],
            'board': [str(c) for c in board]
        }), 200

    except (ValueError, TypeError) as exc:
        return jsonify({'error': str(exc)}), 400
    except Exception as e:
        logger.error(f"Error calculating equity: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/get_factors', methods=['POST'])
def get_factors():
    """
    Calculate all decision factors

    Request body:
    {
        "hero_cards": ["As", "Kh"],
        "board": ["Qd", "Jc", "Ts"],
        "pot_size": 100,
        "to_call": 20,
        "hero_stack": 500,
        "villain_stack": 450,
        "position": "BTN",
        "street": "FLOP",
        "villain_range": "AA,KK,QQ,AKs",  // Optional
        "opponent_stats": {  // Optional
            "aggression": 0.7,
            "tightness": 0.3
        }
    }
    """
    try:
        data = get_json_payload()

        # Parse core inputs
        hero_card_strings = data.get('hero_cards', [])
        board_strings = data.get('board', [])
        position = parse_position(data.get('position', 'BTN'))
        street = parse_street(data.get('street', 'PREFLOP'))

        if len(hero_card_strings) != 2:
            raise InvalidCardError("Texas Hold'em requires exactly two hero cards")
        if len(board_strings) > 5:
            raise InvalidCardError("Community cards cannot exceed five")

        validate_board_for_street(len(board_strings), street)

        hero_cards = parse_cards(hero_card_strings)
        board = parse_cards(board_strings)

        validate_unique_cards(hero_cards + board)

        villain_range = parse_range(data)

        pot_size = parse_number(data, 'pot_size', 0.0)
        to_call = parse_number(data, 'to_call', 0.0)
        hero_stack = parse_number(data, 'hero_stack', 1000.0)
        villain_stack = parse_number(data, 'villain_stack', 1000.0)
        if to_call > hero_stack:
            raise InvalidRequestError("to_call cannot exceed hero_stack")

        game_state = GameState(
            hero_cards=hero_cards,
            board=board,
            pot_size=pot_size,
            to_call=to_call,
            hero_stack=hero_stack,
            villain_stack=villain_stack,
            hero_position=position,
            street=street,
            num_opponents=parse_integer(
                data, 'num_opponents', 1, minimum=1, maximum=8
            ),
            villain_range=villain_range,
            previous_actions=parse_previous_actions(data),
            hero_invested=parse_number(data, 'hero_invested', 0.0),
            villain_invested=parse_number(data, 'villain_invested', 0.0),
            hero_bet=parse_number(data, 'hero_bet', 0.0),
            min_raise=parse_number(data, 'min_raise', 1.0, minimum=0.01) if 'min_raise' in data else None,
            can_raise=parse_boolean(data, 'can_raise', True),
        )

        opponent_stats = parse_opponent_stats(data)

        # Calculate factors
        request_factor_engine = FactorEngine(hand_evaluator, equity_calculator)
        factors = request_factor_engine.calculate_factors(game_state, opponent_stats)
        opponent_profile = request_factor_engine.get_latest_opponent_profile()

        payload = factors.to_dict()
        if opponent_profile:
            payload['opponent_profile'] = opponent_profile.to_dict()

        return jsonify(payload), 200

    except (ValueError, TypeError) as exc:
        return jsonify({'error': str(exc)}), 400
    except Exception as e:
        logger.error(f"Error calculating factors: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/get_recommendation', methods=['POST'])
def get_recommendation():
    """
    Get action recommendation

    Request body:
    {
        "hero_cards": ["As", "Kh"],
        "board": ["Qd", "Jc", "Ts"],
        "pot_size": 100,
        "to_call": 20,
        "hero_stack": 500,
        "villain_stack": 450,
        "position": "BTN",
        "street": "FLOP",
        "risk_preference": 5,  // 0-10
        "villain_range": "AA,KK,QQ,AKs",  // Optional
        "opponent_stats": {  // Optional
            "aggression": 0.7,
            "tightness": 0.3
        }
    }
    """
    try:
        data = get_json_payload()
        if parse_boolean(data, 'side_pot', False):
            raise InvalidRequestError('Side-pot EV is not supported; use equity-only analysis')

        # Parse inputs with validation
        hero_card_strings = data.get('hero_cards', [])
        board_strings = data.get('board', [])
        position = parse_position(data.get('position', 'BTN'))
        street = parse_street(data.get('street', 'PREFLOP'))

        if len(hero_card_strings) != 2:
            raise InvalidCardError("Texas Hold'em requires exactly two hero cards")
        if len(board_strings) > 5:
            raise InvalidCardError("Community cards cannot exceed five")

        validate_board_for_street(len(board_strings), street)

        hero_cards = parse_cards(hero_card_strings)
        board = parse_cards(board_strings)

        validate_unique_cards(hero_cards + board)

        villain_range = parse_range(data)

        pot_size = parse_number(data, 'pot_size', 0.0)
        to_call = parse_number(data, 'to_call', 0.0)
        hero_stack = parse_number(data, 'hero_stack', 1000.0)
        villain_stack = parse_number(data, 'villain_stack', 1000.0)
        if to_call > hero_stack:
            raise InvalidRequestError("to_call cannot exceed hero_stack")

        game_state = GameState(
            hero_cards=hero_cards,
            board=board,
            pot_size=pot_size,
            to_call=to_call,
            hero_stack=hero_stack,
            villain_stack=villain_stack,
            hero_position=position,
            street=street,
            num_opponents=parse_integer(
                data, 'num_opponents', 1, minimum=1, maximum=8
            ),
            villain_range=villain_range,
            previous_actions=parse_previous_actions(data),
            hero_invested=parse_number(data, 'hero_invested', 0.0),
            villain_invested=parse_number(data, 'villain_invested', 0.0),
            hero_bet=parse_number(data, 'hero_bet', 0.0),
            min_raise=parse_number(data, 'min_raise', 1.0, minimum=0.01) if 'min_raise' in data else None,
            can_raise=parse_boolean(data, 'can_raise', True),
        )

        risk_pref = parse_number(
            data, 'risk_preference', 5.0, minimum=0.0, maximum=10.0
        )

        opponent_stats = parse_opponent_stats(data)

        # Get decision
        request_factor_engine = FactorEngine(hand_evaluator, equity_calculator)
        request_decision_engine = DecisionEngine(request_factor_engine, risk_pref)
        decision = request_decision_engine.make_decision(game_state, opponent_stats)
        factors = request_decision_engine.last_factors

        response = {
            'action': decision.action.value,
            'raise_to': decision.raise_to,
            'candidates': decision.candidates,
            'amount': decision.amount,
            'confidence': decision.confidence,
            'expected_value': decision.expected_value,
            'explanation': decision.explanation,
            'factors_used': decision.factors_used,
            'all_factors': factors.to_dict(),
            'action_distribution': decision.action_distribution,
            'break_even_equity': decision.break_even_equity,
            'strategy_mode': decision.strategy_mode,
            'confidence_kind': decision.confidence_kind,
            'assumptions': decision.assumptions,
        }

        if decision.opponent_profile:
            response['opponent_profile'] = decision.opponent_profile

        opponent_profile = request_factor_engine.get_latest_opponent_profile()
        if opponent_profile and not decision.opponent_profile:
            response['opponent_profile'] = opponent_profile.to_dict()

        return jsonify(response), 200

    except (ValueError, TypeError) as exc:
        return jsonify({'error': str(exc)}), 400
    except Exception as e:
        logger.error(f"Error getting recommendation: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/parse_hand_history', methods=['POST'])
def parse_hand_history():
    """
    Parse hand history text

    Request body:
    {
        "history_text": "..."
    }
    """
    try:
        data = get_json_payload()
        return jsonify(parse_dpoker_history(data.get('history_text'))), 200
    except (ValueError, TypeError) as exc:
        return jsonify({'error': str(exc)}), 400


FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'frontend'))


@app.route('/')
def frontend_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/<path:asset>')
def frontend_asset(asset):
    if asset.startswith('assets/fonts/') and asset.endswith('.woff2'):
        return send_from_directory(FRONTEND_DIR, asset)
    if asset not in ('design.js', 'app.js', 'translations.js', 'workbench.js', 'style.css', 'workbench.css'):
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
    app.run(host='0.0.0.0', port=port, debug=debug)


if __name__ == '__main__':
    main()
