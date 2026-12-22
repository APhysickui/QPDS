"""Read DPoker v1 exports without using showdown/future information."""
import json
from .evaluator import Card

BOARD_SIZE = {'PREFLOP': 0, 'FLOP': 3, 'TURN': 4, 'RIVER': 5}
POSITIONS = {'BTN', 'SB', 'BB', 'UTG', 'UTG1', 'UTG2', 'MP1', 'MP2', 'MP3', 'LJ', 'HJ', 'CO'}


def parse_dpoker_history(text):
    if not isinstance(text, str) or len(text.encode('utf-8')) > 1_000_000:
        raise ValueError('Hand history must be JSON text under 1 MB')
    try:
        data = json.loads(text)
    except (ValueError, RecursionError) as exc:
        raise ValueError('Invalid hand history JSON') from exc
    if not isinstance(data, dict) or data.get('format') != 'dpoker.hand' or type(data.get('schemaVersion')) is not int or data['schemaVersion'] != 1:
        raise ValueError('Only DPoker hand export version 1 is supported')
    viewer = data.get('viewer')
    if not isinstance(viewer, str) or not viewer.strip():
        raise ValueError('Hand record is missing the private viewer identity')
    decisions = data.get('decisions')
    if not isinstance(decisions, list) or len(decisions) > 128:
        raise ValueError('Expected at most 128 recorded decisions')
    result = []
    for index, decision in enumerate(decisions):
        if not isinstance(decision, dict):
            raise ValueError('Invalid decision record')
        if decision.get('actor') != viewer:
            continue
        raw = decision.get('situation')
        if not isinstance(raw, dict):
            raise ValueError('Missing decision-time situation')
        hero, board = raw.get('hero_cards'), raw.get('board')
        street = raw.get('street')
        if not isinstance(hero, list) or len(hero) != 2 or not isinstance(board, list) or not isinstance(street, str) or street not in BOARD_SIZE or len(board) != BOARD_SIZE[street]:
            raise ValueError('Invalid decision-time cards or street')
        known = [Card.from_string(c) for c in hero + board]
        if len(set(known)) != len(known):
            raise ValueError('Duplicate decision-time cards')
        payload = {'hero_cards': [str(c) for c in known[:2]], 'board': [str(c) for c in known[2:]], 'street': street}
        for key in ('pot_size', 'to_call', 'hero_stack', 'villain_stack', 'hero_bet', 'min_raise', 'hero_invested'):
            value = raw.get(key)
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 1e9 or 0 < value < 1e-9:
                raise ValueError(f'Invalid decision-time {key}')
            payload[key] = value
        if payload['to_call'] > payload['hero_stack'] or payload['min_raise'] < 0.01:
            raise ValueError('Invalid decision-time betting limits')
        n = raw.get('num_opponents')
        if type(n) is not int or not 1 <= n <= 8 or not isinstance(raw.get('position'), str) or raw['position'] not in POSITIONS:
            raise ValueError('Invalid opponents or position')
        if not isinstance(raw.get('can_raise'), bool) or not isinstance(raw.get('side_pot'), bool):
            raise ValueError('Missing decision-time action rights or side-pot flag')
        payload.update(num_opponents=n, position=raw['position'], can_raise=raw['can_raise'], side_pot=raw['side_pot'])
        # Ignore all other fields, particularly final board, opponent cards,
        # showdown, precomputed recommendations and supplied range claims.
        action = decision.get('action', '')
        if not isinstance(action, str) or action not in ('', 'fold', 'call', 'check', 'bet', 'raise', 'allin', 'all-in', 'all_in'):
            action = ''
        result.append({'index': index, 'action': action,
                       'payload': payload, 'analysis_supported': not raw['side_pot'],
                       'reason': 'Side-pot EV is not supported; equity-only analysis remains available' if raw['side_pot'] else ''})
    if not result:
        raise ValueError('No decisions with your known hole cards in this record')
    return {'format': 'qpds.replay', 'schema_version': 1,
            'hand': data.get('hand') if type(data.get('hand')) is int and 0 <= data['hand'] <= 2**53 - 1 else 0,
            'truncated': bool(data.get('truncated')), 'decisions': result}
