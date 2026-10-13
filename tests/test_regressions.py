"""Counterexamples from the project review, rather than implementation snapshots."""
import pytest
from backend.core.evaluator import Card, HandEvaluator
from backend.core.calculator import EquityCalculator, Range
from backend.core.engine import DecisionEngine, GameState, Position, Street, FactorEngine
from backend.api.app import app


def cards(s):
    return [Card.from_string(c) for c in s.split()]


def state(hero='3s 3h', board='Ks Kd Kh Kc 2s', **kwargs):
    values = dict(hero_cards=cards(hero), board=cards(board), pot_size=100,
                  to_call=80, hero_stack=500, villain_stack=500,
                  hero_position=Position.BTN, street=Street.RIVER,
                  villain_range=Range('AA'))
    values.update(kwargs)
    return GameState(**values)


def test_board_quads_do_not_override_zero_equity_and_negative_ev():
    d = DecisionEngine().make_decision(state())
    assert d.action.value == 'fold'
    assert d.expected_value == 0
    assert max(d.action_distribution, key=d.action_distribution.get) == 'fold'
    assert d.break_even_equity == pytest.approx(80 / 180)


def test_every_reported_raise_ev_uses_its_actual_amount():
    engine = DecisionEngine()
    s = state(hero='As Ah', board='Ad 2c 7h 8s 9c', villain_range=None)
    d = engine.make_decision(s)
    for c in d.candidates:
        if c['action'] in ('raise', 'all_in'):
            assert c['expected_value'] == pytest.approx(engine._calculate_raise_ev(s, engine.last_factors, c['amount']))
    selected = next(c for c in d.candidates if c['action'] == d.action.value and c['amount'] == d.amount)
    assert d.expected_value == selected['expected_value']
    assert d.action_distribution[d.action.value] == max(d.action_distribution.values())


@pytest.mark.parametrize('changes', [{'villain_stack': 0}, {'can_raise': False}, {'hero_stack': 80}])
def test_no_raise_against_allin_or_without_raise_rights(changes):
    d = DecisionEngine().make_decision(state(**changes))
    assert not any(c['action'] in ('raise', 'all_in') for c in d.candidates)


def test_exact_minimum_raise_and_incomplete_hero_allin():
    d = DecisionEngine().make_decision(state(hero_stack=100, hero_bet=20, min_raise=80))
    raises = [c for c in d.candidates if c['action'] in ('raise', 'all_in')]
    assert raises and all(c['action'] == 'all_in' and c['amount'] == 100 and c['raise_to'] == 120 for c in raises)


def test_kicker_improvements_do_not_become_47_outs():
    s = state(hero='As Kh', board='2c 7d 9h', street=Street.FLOP, villain_range=None)
    f = FactorEngine().calculate_factors(s)
    assert f.outs == 0
    assert f.draw_probability == 0
    assert sum(HandEvaluator().get_outs(s.hero_cards, s.board).values()) < 47


def test_combo_draw_counts_each_card_once():
    s = state(hero='As Ks', board='Qs Js 2h', street=Street.FLOP, villain_range=None)
    f = FactorEngine().calculate_factors(s)
    assert f.outs == 12  # 9 spades + 3 non-spade tens, including the royal completion.
    assert f.draw_probability == pytest.approx(1 - 35 / 47 * 34 / 46)


def test_impossible_ranges_are_errors():
    c = EquityCalculator()
    with pytest.raises(ValueError, match='no legal hands'):
        c.calculate_equity(cards('As Ah'), Range('AA'), cards('Ad Ac 2s 3s 4s'), iterations=100)
    with pytest.raises(ValueError, match='legal joint deal'):
        c.calculate_equity(cards('Ks Kh'), Range('AA'), cards('2c 3d 7h 8s 9c'), num_opponents=3, iterations=100)


def test_constant_three_way_split_has_zero_sampling_variance():
    estimate = EquityCalculator().calculate_equity_stats(cards('2c 3d'), board=cards('As Ks Qs Js Ts'), num_opponents=2, iterations=100)
    assert estimate.equity == pytest.approx(1 / 3)
    assert estimate.samples == 100
    assert estimate.standard_error == 0


def test_invalid_ranges_are_http_400_and_empty_pot_is_valid_json():
    with app.test_client() as client:
        response = client.post('/api/get_equity', json={'hero_cards': ['As', 'Ah'], 'board': ['Ad', 'Ac', '2s', '3s', '4s'], 'villain_range': 'AA', 'iterations': 100})
        assert response.status_code == 400
        response = client.post('/api/get_recommendation', json={'hero_cards': ['As', 'Kh'], 'pot_size': 0})
        assert response.status_code == 200
        assert b'Infinity' not in response.data and b'NaN' not in response.data
        assert response.json['amount'] != 0 or response.json['action'] not in ('raise', 'all_in')


def test_bet_can_cover_short_opponent_without_pricing_uncalled_chips_as_loss():
    s=state(hero='As Ah',board='Ad 2c 7h 8s 9c',villain_range=None,to_call=0,villain_stack=5,min_raise=10)
    engine=DecisionEngine();d=engine.make_decision(s)
    raises=[c for c in d.candidates if c['action'] in ('raise','all_in')]
    assert raises and all(c['amount']>=10 for c in raises)
    assert all(c['expected_value']==pytest.approx(raises[0]['expected_value']) for c in raises)
