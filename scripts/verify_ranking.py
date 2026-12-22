"""Independent best-five oracle. Run from the root with python -m scripts.verify_ranking."""
import argparse
from collections import Counter
from itertools import combinations
from random import Random

from backend.core.calculator import EquityCalculator
from backend.core.evaluator import HandEvaluator


def reference_five(cards):
    """Straightforward classification, deliberately independent of masks/tables."""
    counts = Counter(c.rank for c in cards)
    groups = sorted(((n, r) for r, n in counts.items()), reverse=True)
    ranks = tuple(r for n, r in groups)
    counts = tuple(n for n, r in groups)
    flush = len({c.suit for c in cards}) == 1
    straight = 0
    if len(ranks) == 5:
        if ranks[0] - ranks[-1] == 4:
            straight = ranks[0]
        elif ranks == (14, 5, 4, 3, 2):
            straight = 5
    if straight:
        if flush:
            return (10 if straight == 14 else 9), (straight,)
        return 5, (straight,)
    if flush:
        return 6, ranks
    category = {
        (4, 1): 8, (3, 2): 7, (3, 1, 1): 4, (2, 2, 1): 3,
        (2, 1, 1, 1): 2, (1, 1, 1, 1, 1): 1,
    }
    return category[counts], ranks


def reference_score(cards):
    return max(reference_five(hand) for hand in combinations(cards, 5))


def verify(exhaustive=False, samples=1000):
    evaluator = HandEvaluator()
    deck = EquityCalculator().deck
    rng = Random(20261222)
    for size in (5, 6, 7):
        hands = (combinations(deck, 5) if size == 5 and exhaustive else
                 (rng.sample(deck, size) for _ in range(samples)))
        totals = Counter()
        for cards in hands:
            reference = reference_score(cards)
            rank, values = evaluator.evaluate(cards)
            if (rank.value, tuple(values)) != reference:
                raise AssertionError((cards, reference, rank, values))
            totals[rank.value] += 1
        print(f'{size} cards: {sum(totals.values()):,} matched', dict(sorted(totals.items())), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exhaustive', action='store_true', help='Check all 2,598,960 five-card hands')
    parser.add_argument('--samples', type=int, default=1000, help='Hands per non-exhaustive size')
    verify(**vars(parser.parse_args()))
