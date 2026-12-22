"""Exact and reproducible simulated equity with conditional next-card results."""
import math
import random
from collections import OrderedDict
from dataclasses import dataclass
from itertools import combinations
from threading import Lock
from typing import List, Optional, Tuple

from ..evaluator import Card, HandEvaluator
from ..evaluator.ranking import SUITS
from .matching import small_range_sampler
from .ranges import Range

# On the flop there are at most C(47, 2) * C(45, 2) heads-up showdowns.
# Allow that work on explicit request. Automatic mode keeps common requests cheap.
AUTO_LIMIT = 100_000
DEFAULT_ITERATIONS = 10_000
METHODS = ('auto', 'exact', 'monte_carlo')


@dataclass(frozen=True)
class NextCard:
    card: str
    equity: float
    probability: float
    cases: int

    def to_dict(self):
        return dict(card=self.card, equity=self.equity,
                    probability=self.probability, cases=self.cases)


@dataclass(frozen=True)
class EquityEstimate:
    equity: float
    samples: int
    standard_error: float
    method: str
    wins: int
    ties: int
    losses: int
    legal_combos: int
    next_cards: Tuple[NextCard, ...] = ()

    def to_dict(self):
        margin = 1.96 * self.standard_error
        interval = [max(0.0, self.equity - margin), min(1.0, self.equity + margin)]
        interval_kind = 'exact' if self.method == 'exact' else 'normal'
        if self.method == 'monte_carlo' and self.standard_error == 0:
            # Observing only one pot share does not prove it is certain.
            # Bound the mass of unseen outcomes, whose shares lie in [0, 1].
            lower_mass = 0.025 ** (1 / self.samples)
            interval = [self.equity * lower_mass, 1 - (1 - self.equity) * lower_mass]
            interval_kind = 'constant_sample_bound'
        return {
            'equity': self.equity,
            'iterations': self.samples,
            'standard_error': self.standard_error,
            'method': self.method,
            'confidence_interval_95': interval,
            'interval_kind': interval_kind,
            'outcomes': dict(win=self.wins, tie=self.ties, loss=self.losses),
            'legal_combos': self.legal_combos,
            'next_cards': [entry.to_dict() for entry in self.next_cards],
        }


def _mean(counts):
    """Index 0 means a loss. Index k>0 means receiving 1/k of the pot."""
    # 2520 is the least common multiple of 1..9. Count whole units until
    # the last division, so a constant split has exactly zero variance.
    units = sum(n * (2520 // k) for k, n in enumerate(counts) if k)
    return units / (sum(counts) * 2520)


class _Showdowns:
    """Accumulate integer share histograms, including fractional multiway ties."""

    def __init__(self, available, cards_needed, opponents):
        self.total = [0] * (opponents + 2)
        self.cards_needed = cards_needed
        self.by_card = {}
        if cards_needed in (1, 2):
            self.by_card = {card.mask: [0] * len(self.total) for card in available}

    def finish(self, method, available, legal_combos):
        trials = sum(self.total)
        if method == 'monte_carlo' and trials < 2:
            raise ValueError('Opponent ranges have no sufficiently sampled legal joint deal; widen the range')
        equity = _mean(self.total)
        se = 0.0
        if method == 'monte_carlo':
            squared_errors = math.fsum(
                n * ((1 / k if k else 0) - equity) ** 2 for k, n in enumerate(self.total)
            )
            se = math.sqrt(squared_errors / (trials - 1) / trials)
        next_cards = []
        for card in available:
            counts = self.by_card.get(card.mask)
            if counts and sum(counts):
                count = sum(counts)
                # On a flop, both orders of an unordered runout are equally
                # likely. Each member can be the turn, with half the mass.
                probability = count / (trials * self.cards_needed)
                next_cards.append(NextCard(str(card), _mean(counts), probability, count))
        return EquityEstimate(equity, trials, se, method, self.total[1],
                              sum(self.total[2:]), self.total[0], legal_combos, tuple(next_cards))


class EquityCalculator:
    """The API uses auto. Direct callers retain simulation as their default."""

    def __init__(self, evaluator: Optional[HandEvaluator] = None, cache_size: int = 256):
        self.evaluator = evaluator or HandEvaluator()
        self.cache = OrderedDict()
        self.cache_size = max(0, cache_size)
        self._cache_lock = Lock()
        self.deck = [Card(rank, suit) for rank in range(2, 15) for suit in SUITS]

    def calculate_equity(self, hero_cards, villain_range=None, board=None,
                         num_opponents=1, iterations=DEFAULT_ITERATIONS, method='monte_carlo') -> float:
        return self.calculate_equity_stats(
            hero_cards, villain_range, board, num_opponents, iterations, method
        ).equity

    def calculate_equity_stats(
        self, hero_cards: List[Card], villain_range: Optional[Range] = None,
        board: Optional[List[Card]] = None, num_opponents: int = 1,
        iterations: int = DEFAULT_ITERATIONS, method: str = 'monte_carlo',
    ) -> EquityEstimate:
        """Return pot share, win/tie/loss counts, and next-card conditional equity."""
        board = board or []
        if type(iterations) is not int or iterations < 1:
            raise ValueError('Iterations must be positive')
        if type(num_opponents) is not int or not 1 <= num_opponents <= 8:
            raise ValueError('Expected 1 to 8 opponents')
        if len(hero_cards) != 2 or len(board) not in (0, 3, 4, 5):
            raise ValueError('Expected two hole cards and 0, 3, 4 or 5 board cards')
        if len(set(hero_cards + board)) != len(hero_cards + board):
            raise ValueError('Duplicate cards detected in input')
        if method not in METHODS:
            raise ValueError('Unknown equity method')
        if method == 'exact' and (num_opponents != 1 or not board):
            raise ValueError('Exact enumeration requires one opponent and a flop, turn or river')

        hero = sum(c.mask for c in hero_cards)
        community = sum(c.mask for c in board)
        known = hero | community
        available = [c for c in self.deck if not known & c.mask]
        hands = None
        legal_combos = math.comb(len(available), 2)
        if villain_range is not None:
            hands = tuple(sorted(a.mask | b.mask for a, b in villain_range.get_hands()
                                 if not known & (a.mask | b.mask)))
            if not hands:
                raise ValueError('Opponent range has no legal hands after card removal')
            legal_combos = len(hands)
            # A full range and an empty range input denote the same distribution.
            if legal_combos == math.comb(len(available), 2):
                hands = None

        needed = 5 - len(board)
        if method == 'auto':
            showdowns = legal_combos * math.comb(len(available) - 2, needed)
            method = ('exact' if num_opponents == 1 and board and showdowns <= AUTO_LIMIT
                      else 'monte_carlo')

        # Ordering of input cards or range tokens never affects a cache key or
        # simulation. Independent workers reproduce the same scenario on a miss.
        situation = (hero, community, hands, num_opponents)
        key = (situation, method, iterations if method == 'monte_carlo' else None)
        if self.cache_size:
            with self._cache_lock:
                if key in self.cache:
                    self.cache.move_to_end(key)
                    return self.cache[key]

        deck = [c.mask for c in available]
        results = _Showdowns(available, needed, num_opponents)
        if method == 'exact':
            self._enumerate(results, hero, community, deck, hands)
        else:
            self._simulate(results, hero, community, deck, hands, num_opponents,
                           iterations, random.Random(repr(situation)))
        estimate = results.finish(method, available, legal_combos)
        if self.cache_size:
            with self._cache_lock:
                self.cache[key] = estimate
                self.cache.move_to_end(key)
                while len(self.cache) > self.cache_size:
                    self.cache.popitem(last=False)
        return estimate

    def _enumerate(self, results, hero, board, deck, hands):
        """Enumerate the board first so the hero is scored once per runout."""
        if hands is None:
            hands = [a | b for a, b in combinations(deck, 2)]
        score = self.evaluator.score_mask
        for runout in combinations(deck, results.cards_needed):
            extra = sum(runout)
            final_board = board | extra
            hero_score = score(hero | final_board)
            counts = [0, 0, 0]
            for opponent in hands:
                if extra & opponent:
                    continue
                other = score(opponent | final_board)
                counts[1 if hero_score > other else 2 if hero_score == other else 0] += 1
            for i, n in enumerate(counts):
                results.total[i] += n
                for card in runout:
                    results.by_card[card][i] += n

    def _simulate(self, results, hero, board, deck, hands, opponents, iterations, rng):
        score = self.evaluator.score_mask
        needed = results.cards_needed
        matching = small_range_sampler(hands, opponents) if hands and opponents > 1 else None

        accepted = 0
        # Reject a colliding *whole* deal. Sequentially filtering the range
        # after each opponent would change the joint distribution.
        budget = iterations if hands is None or opponents == 1 else min(1_000_000, 50 * iterations)
        for _ in range(budget):
            if hands is None:
                draw = rng.sample(deck, needed + 2 * opponents)
                runout = draw[:needed]
                opponents_draw = [draw[i] | draw[i + 1] for i in range(needed, len(draw), 2)]
            elif matching:
                opponents_draw = matching(rng)
                used = sum(opponents_draw)
                runout = rng.sample([c for c in deck if not used & c], needed) if needed else []
            else:
                used = 0
                opponents_draw = []
                for _ in range(opponents):
                    hand = rng.choice(hands)
                    if used & hand:
                        break
                    opponents_draw.append(hand)
                    used |= hand
                if len(opponents_draw) != opponents:
                    continue
                runout = rng.sample([c for c in deck if not used & c], needed) if needed else []

            final_board = board | sum(runout)
            hero_score = score(hero | final_board)
            split = 1
            for hand in opponents_draw:
                other = score(hand | final_board)
                if other > hero_score:
                    split = 0
                    break
                if other == hero_score:
                    split += 1
            results.total[split] += 1
            if results.by_card:
                for card in runout:
                    results.by_card[card][split] += 1
            accepted += 1
            if accepted == iterations:
                break
        if accepted < min(iterations, 100):
            raise ValueError('Opponent ranges have no sufficiently sampled legal joint deal; widen the range')

    def calculate_pot_odds(self, pot_size: float, bet_size: float) -> float:
        """Required pot share to call when the pot already includes the bet."""
        return bet_size / (pot_size + bet_size) if pot_size + bet_size else 0.0

    def calculate_implied_odds(self, pot_size: float, bet_size: float,
                               future_bets: float, probability_of_hitting: float) -> float:
        """Adjusted required equity given a heuristic estimate of future bets."""
        return self.calculate_pot_odds(pot_size + future_bets * probability_of_hitting, bet_size)
