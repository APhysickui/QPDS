"""Independent references and cross-endpoint checks for the equity studio."""
import json
import random
from concurrent.futures import ThreadPoolExecutor
from itertools import combinations
from pathlib import Path

import pytest

from backend.api.app import app
from backend.core import Card, EquityCalculator, FactorEngine, HandEvaluator, Range
from backend.core.calculator.matching import small_range_sampler
from scripts.verify_ranking import reference_score

RANGES = json.loads((Path(__file__).parent / 'fixtures/ranges.json').read_text())
FLOP = dict(hero_cards=['As', 'Ks'], board=['Qs', 'Js', '2h'], street='FLOP',
            villain_range='QQ,JJ,AQ,KQ', pot_size=100, to_call=20)


def cards(text):
    return [Card.from_string(value) for value in text.split()]


@pytest.mark.parametrize('text,count', RANGES['valid'])
def test_range_notation(text, count):
    assert len(Range(text).get_hands()) == count


@pytest.mark.parametrize('text', RANGES['invalid'])
def test_invalid_range_notation(text):
    with app.test_client() as client:
        assert client.post('/api/get_equity', json={**FLOP, 'villain_range': text}).status_code == 400


def test_direct_evaluator_matches_independent_best_five():
    rng = random.Random(41)
    deck = EquityCalculator().deck
    evaluator = HandEvaluator()
    special = ['As Ah Ad Ks Kh Kc 2d', 'As Ac 2s 2h 3s 3h Ks',
               'As 2s 3s 4s 5s 6s 7s', 'As Ad Ah Ac Kc Kd Kh']
    for hand in [cards(text) for text in special] + [rng.sample(deck, n) for n in (5, 6, 7) for _ in range(500)]:
        rank, values = evaluator.evaluate(hand)
        assert (rank.value, tuple(values)) == reference_score(hand)


def test_random_river_uses_all_990_combos_including_splits():
    calc = EquityCalculator()
    hero, board = cards('As Ks'), cards('Qs Js 2h 9d 9h')
    result = calc.calculate_equity_stats(hero, board=board, method='auto')
    score = reference_score(hero + board)
    others = [reference_score(list(hand) + board) for hand in combinations(
        [c for c in calc.deck if c not in hero + board], 2)]
    assert result.method == 'exact'
    assert result.samples == result.legal_combos == 990
    assert result.wins == sum(score > other for other in others)
    assert result.ties == others.count(score)
    assert result.equity == (result.wins + 0.5 * result.ties) / 990
    assert not result.next_cards and result.standard_error == 0


@pytest.mark.parametrize('board,range_text,cases', [
    ('Qs Js 2h', 'QQ,JJ,AQ,KQ', 24 * 990),
    ('Qs Js 2h 9d', None, 1035 * 44),
    ('Qs Js 2h 9d', 'AdAh', 44),
])
def test_each_exact_runout_agrees_with_recalculation(board, range_text, cases):
    calc = EquityCalculator()
    hero, known = cards('As Ks'), cards(board)
    opponent = Range(range_text) if range_text else None
    estimate = calc.calculate_equity_stats(hero, opponent, known, method='auto')
    assert estimate.method == 'exact'
    assert estimate.samples == cases == estimate.wins + estimate.ties + estimate.losses
    assert sum(card.probability for card in estimate.next_cards) == pytest.approx(1)
    assert sum(c.equity * c.probability for c in estimate.next_cards) == pytest.approx(estimate.equity)
    assert len(estimate.next_cards) == (44 if range_text == 'AdAh' else 50 - len(known))
    for runout in estimate.next_cards:
        after = calc.calculate_equity_stats(hero, opponent, known + cards(runout.card), method='exact')
        assert runout.equity == pytest.approx(after.equity)
        assert runout.cases == after.samples


def test_blockers_change_the_probability_of_the_next_card():
    estimate = EquityCalculator().calculate_equity_stats(
        cards('As Ks'), Range('QQ'), cards('Qs Js 2h'), method='auto')
    chances = {c.card: c.probability for c in estimate.next_cards}
    assert chances['Qh'] == pytest.approx(chances['Ts'] / 3)
    assert 'As' not in chances
    assert next(c for c in estimate.next_cards if c.card == 'Ts').equity == 1


def test_simulations_reproduce_across_order_process_cache_and_threads():
    calc = EquityCalculator(cache_size=2)
    def simulate(i):
        return calc.calculate_equity_stats(cards('As Ks' if i % 2 else 'Ks As'),
                                           Range('TT+,AK' if i % 2 else 'KA,TT+'),
                                           cards('Qs Js 2h'), 2, 1000 + (i % 3))
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(simulate, range(24)))
    assert len(calc.cache) == 2
    assert len(set(results)) == 3
    for estimate in results[:3]:
        assert sum(c.cases for c in estimate.next_cards) == estimate.samples * 2
        assert sum(c.equity * c.probability for c in estimate.next_cards) == pytest.approx(estimate.equity)
        assert 0 < estimate.standard_error < 0.02


def test_narrow_multiway_deals_are_uniform_without_rejection():
    # Three possible disjoint pairs of edges. Two out of three use
    # the lowest card, so sampling branches uniformly would be biased.
    hands = (0b00011, 0b00110, 0b01100, 0b11000)
    sample = small_range_sampler(hands, 2)
    rng = random.Random(2)
    observed = [tuple(sorted(sample(rng))) for _ in range(9000)]
    assert len(set(observed)) == 3
    assert all(abs(observed.count(pair) - 3000) < 180 for pair in set(observed))


def test_eight_opponents_with_sixteen_available_cards():
    result = EquityCalculator().calculate_equity_stats(
        cards('2d 3h'), Range('JJ+'), num_opponents=8, iterations=500)
    assert result.samples == 500


def test_impossible_joint_deal_even_with_enough_distinct_cards():
    calc = EquityCalculator()
    with pytest.raises(ValueError, match='legal joint deal'):
        calc.calculate_equity_stats(cards('2c 3c'), Range('AsKs AsQs AsJs'), num_opponents=2)


def test_exact_requested_explicitly_for_broad_flop():
    calc = EquityCalculator()
    args = dict(hero_cards=cards('As Ks'), board=cards('Qs Js 2h'))
    assert calc.calculate_equity_stats(**args, method='auto').method == 'monte_carlo'
    exact = calc.calculate_equity_stats(**args, method='exact')
    assert exact.method == 'exact' and exact.samples == 1_070_190
    assert calc.calculate_equity_stats(**args, method='exact', iterations=100) == exact


def test_monte_carlo_does_not_claim_certainty_for_constant_sample():
    result = EquityCalculator().calculate_equity_stats(
        cards('2s 3d'), board=cards('As Ks Qs Js Ts'), num_opponents=2, iterations=100)
    assert result.equity == 1 / 3 and result.ties == 100
    low, high = result.to_dict()['confidence_interval_95']
    assert low < result.equity < high


def test_ace_low_straight_texture():
    assert FactorEngine()._analyze_board_texture(cards('As 3s 5c'))['straight_possible']


@pytest.mark.parametrize('method', ['auto', 'exact', 'monte_carlo'])
def test_all_endpoints_share_the_same_estimate(method):
    with app.test_client() as client:
        payload = dict(FLOP, method=method, iterations=2500)
        eq, factors, rec = [client.post('/api/get_' + route, json=payload).get_json()
                            for route in ('equity', 'factors', 'recommendation')]
    assert rec['equity_stats'] == factors['equity_stats']
    for key, value in rec['equity_stats'].items():
        assert eq[key] == value
    assert rec['all_factors']['equity'] == factors['equity'] == eq['equity']
    assert eq['iterations'] == (2500 if method == 'monte_carlo' else 23760)
    assert eq['requested_iterations'] == 2500


def test_continuing_range_reprices_only_raises_including_blockers():
    payload = dict(FLOP, villain_range='AdAh KhKc 7d7c AsKs', continuing_range='AdAh AsKs',
                   villain_stack=5, hero_stack=200, risk_preference=10)
    with app.test_client() as client:
        report = client.post('/api/get_recommendation', json=payload).get_json()
    assert report['equity_stats']['legal_combos'] == 3
    assert report['continuing_stats']['legal_combos'] == 1
    assert report['all_factors']['fold_equity'] == pytest.approx(2 / 3)
    for row in report['candidates']:
        if row['action'] == 'call':
            assert row['expected_value'] == pytest.approx(report['equity_stats']['equity'] * 120 - 20)
        if row['action'] in ('raise', 'all_in'):
            assert row['effective_investment'] == 25
            assert row['opponent_call'] == 5
            called = report['continuing_stats']['equity'] * 130 - 25
            assert row['expected_value'] == pytest.approx((200 + called) / 3)
            assert row['utility'] == pytest.approx(row['expected_value'] + 1.25)


@pytest.mark.parametrize('changes', [
    dict(method='random'), dict(method='exact', board=[], street='PREFLOP'),
    dict(method='exact', num_opponents=2), dict(method=[]), dict(iterations=True),
    dict(pot_size=True), dict(to_call=10 ** 500), dict(positions=[], position={}),
    dict(hero_cards=None), dict(board=False), dict(hero_stack=0, to_call=0),
    dict(opponent_stats={'observations': [15]}), dict(opponent_stats={'observations': [{}] * 201}),
    dict(opponent_stats={'observations': [{'amount': -1}]}),
    dict(previous_actions=[{'actor': ['hero']}]),
    dict(previous_actions=[{'actor': 'villain', 'action': False}]),
    dict(previous_actions=[{'amount': 'Infinity'}]),
    dict(continuing_range='AA'), dict(continuing_range='AsKs'),
    dict(continuing_range='QQ', num_opponents=2),
])
def test_bad_decision_inputs_are_client_errors(changes):
    with app.test_client() as client:
        response = client.post('/api/get_recommendation', json={**FLOP, **changes})
        assert response.status_code == 400 and response.is_json
        assert response.json['error']


def test_payload_limits_and_method_errors_keep_http_status():
    with app.test_client() as client:
        large = client.post('/api/get_equity', data=b'x' * (2 * 1024 * 1024 + 1), content_type='application/json')
        assert large.status_code == 413 and large.is_json
        assert large.headers['Cache-Control'] == 'no-store'
        method = client.put('/api/get_recommendation')
        assert method.status_code == 405 and 'POST' in method.headers['Allow']
        nested = client.post('/api/parse_hand_history', json={'history_text': '[' * 1500 + ']' * 1500})
        assert nested.status_code == 400


def test_supplied_actions_reach_the_opponent_model():
    with app.test_client() as client:
        response = client.post('/api/get_factors', json=dict(FLOP, previous_actions=[
            dict(actor='villain', street='FLOP', action='raise', amount=100, pot=50)
        ]))
        assert response.json['betting_pressure'] == 1
        assert 'raise' in response.json['opponent_profile']['summary']


def test_hand_history_validation_and_side_pot_survive_round_trip():
    raw = json.loads((Path(__file__).parent / 'fixtures/dpoker-hand-v1.json').read_text())
    situation = raw['decisions'][0]['situation']
    situation['side_pot'] = True
    with app.test_client() as client:
        def parse(record):
            return client.post('/api/parse_hand_history', json={'history_text': json.dumps(record)})
        payload = parse(raw).json['decisions'][0]['payload']
        assert payload['side_pot'] is True
        assert client.post('/api/get_recommendation', json=payload).status_code == 400
        assert parse(dict(raw, schemaVersion=True)).status_code == 400
        for key, value in [('position', []), ('street', {}), ('pot_size', 10 ** 500)]:
            before = situation[key]
            situation[key] = value
            assert parse(raw).status_code == 400
            situation[key] = before


@pytest.mark.parametrize('text', ['TT+,AQo+,AKs', 'T9s-QJs,AA', 'A2+,K2+', '22+'])
def test_constrained_eight_player_ranges_return_all_samples(text):
    result = EquityCalculator().calculate_equity_stats(
        cards('2s 2h'), Range(text), num_opponents=8, iterations=10_000)
    assert result.samples == 10_000


def test_full_suit_ladder_cannot_supply_five_aces():
    with pytest.raises(ValueError, match='legal joint deal'):
        EquityCalculator().calculate_equity_stats(
            cards('2s 2h'), Range('A2+'), num_opponents=5, iterations=1000)


def test_counted_sampler_matches_independent_small_deal_enumeration():
    # Across varied graphs, every feasible deal should be reachable with the
    # same weight. Exhaust possible random choices and multiply conditional
    # probabilities as exact fractions instead of relying on a random tolerance.
    from collections import defaultdict
    from fractions import Fraction

    class NextChoice(Exception):
        pass

    class Prefix:
        def __init__(self, values):
            self.values = iter(values)

        def randrange(self, total):
            try:
                return next(self.values)
            except StopIteration:
                raise NextChoice(total)

    def distribution(sampler, choices, prob, observed):
        try:
            deal = tuple(sorted(sampler(Prefix(choices))))
        except NextChoice as choice:
            total = choice.args[0]
            for value in range(total):
                distribution(sampler, choices + [value], prob / total, observed)
        else:
            observed[deal] += prob

    rng = random.Random(71)
    deck = [1 << i for i in range(8)]
    all_hands = [a | b for a, b in combinations(deck, 2)]
    for n in (2, 3):
        for _ in range(18):
            hands = sorted(rng.sample(all_hands, 7))
            expected = [combo for combo in combinations(hands, n)
                        if all(not a & b for a, b in combinations(combo, 2))]
            if not expected:
                with pytest.raises(ValueError, match='legal joint deal'):
                    small_range_sampler(hands, n)
                continue
            observed = defaultdict(Fraction)
            distribution(small_range_sampler(hands, n), [], Fraction(1), observed)
            assert observed == {deal: Fraction(1, len(expected)) for deal in expected}


def test_opponent_model_preserves_free_action_as_zero():
    from backend.core.engine.opponent_model import OpponentModel
    profile = OpponentModel()._collect_observations(None, [
        dict(actor='opponent', action='check', amount=0, pot=50)
    ])
    assert profile[0]['bet_ratio'] == 0
