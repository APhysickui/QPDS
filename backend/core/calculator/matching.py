"""Uniform non-colliding deals for small, heavily blocked multiway ranges."""
from bisect import bisect_right
from functools import lru_cache


def small_range_sampler(hands, opponents):
    """Return a sampler for a uniform matching, or None for broad ranges.

    Rejection sampling becomes impractical when most cards in a range must
    be dealt. With a shared range and an order-independent showdown every
    unordered matching corresponds to exactly opponents! ordered deals.
    """
    pool = 0
    for hand in hands:
        pool |= hand
    size = bin(pool).count('1')
    if size < opponents * 2:
        raise ValueError('Opponent ranges cannot form a legal joint deal')
    if size > 18 or opponents < 2:
        return None

    # Branch on the lowest available card: skip it or use one incident
    # holding. Branch weights count all possible completions, not just edges.
    edges = {}
    for hand in hands:
        edges.setdefault(hand & -hand, []).append(hand)

    @lru_cache(maxsize=None)
    def branches(remaining, need):
        first = remaining & -remaining
        options, weights = [], []
        total = 0
        if bin(remaining).count('1') < need * 2:
            return options, weights, total
        for hand in [0, *edges.get(first, ())]:
            if hand & remaining != hand:
                continue
            rest = remaining ^ (hand or first)
            left = need - bool(hand)
            ways = branches(rest, left)[2] if left else 1
            if ways:
                total += ways
                options.append((hand, rest, left))
                weights.append(total)
        return options, weights, total

    if not branches(pool, opponents)[2]:
        raise ValueError('Opponent ranges cannot form a legal joint deal')

    def sample(rng):
        remaining, need = pool, opponents
        chosen = []
        while need:
            options, weights, total = branches(remaining, need)
            hand, remaining, need = options[bisect_right(weights, rng.randrange(total))]
            if hand:
                chosen.append(hand)
        return chosen

    return sample
