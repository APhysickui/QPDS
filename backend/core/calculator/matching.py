"""Uniform non-colliding deals for constrained multiway ranges."""
from bisect import bisect_right
from functools import lru_cache


class _BudgetExceeded(Exception):
    """Fall back to whole-deal rejection for expensive graphs."""


def _card_order(hands):
    """Group connected cards, then process the most constrained ones first.

    E.g. a pair-only range consists of disconnected four-card components.
    Completing one rank at a time lets all its possible assignments share
    the same cached work on the other ranks.
    """
    neighbors = {}
    for hand in hands:
        a = hand & -hand
        b = hand ^ a
        neighbors.setdefault(a, set()).add(b)
        neighbors.setdefault(b, set()).add(a)

    order = []
    unseen = set(neighbors)
    while unseen:
        component = {min(unseen)}
        frontier = list(component)
        while frontier:
            added = neighbors[frontier.pop()] - component
            component.update(added)
            frontier.extend(added)
        unseen.difference_update(component)
        order.extend(sorted(component, key=lambda bit: (len(neighbors[bit]), bit)))
    return order


def small_range_sampler(hands, opponents):
    """Return a sampler for a uniform matching, or None for broad ranges.

    With a shared range and an order-independent showdown every unordered
    matching corresponds to exactly opponents! ordered deals.
    """
    if opponents < 2:
        return None
    pool = 0
    for hand in hands:
        pool |= hand
    size = bin(pool).count('1')
    if size < opponents * 2:
        raise ValueError('Opponent ranges cannot form a legal joint deal')
    # With few opponents or broad ranges, direct rejection is usually
    # cheaper. Still try connected-component counting on top-heavy ranges.
    if size > 18 and (opponents <= 3 or len(hands) > 440):
        return None

    order = _card_order(hands)
    # Each edge only needs to appear at its first endpoint.
    edges = {bit: [] for bit in order}
    for hand in hands:
        first = next(bit for bit in order if bit & hand)
        edges[first].append(hand)

    # Bound memory and setup time independently of the number of samples.
    # All transitions used by sample() have been visited before it is returned.
    remaining_work = 120_000

    @lru_cache(maxsize=None)
    def branches(remaining, need):
        nonlocal remaining_work
        options, weights = [], []
        total = 0
        if bin(remaining).count('1') < need * 2:
            return options, weights, total
        first = next(bit for bit in order if bit & remaining)
        # Skip this card or use one incident holding. Weights count all
        # completions, so branches with few legal continuations are rarer.
        for hand in [0, *edges[first]]:
            remaining_work -= 1
            if remaining_work < 0:
                raise _BudgetExceeded
            if hand & remaining != hand:
                continue
            rest = remaining ^ (hand or first)
            left = need - bool(hand)
            child = branches(rest, left) if left else None
            ways = child[2] if child else 1
            if ways:
                total += ways
                options.append((hand, child))
                weights.append(total)
        return options, weights, total

    try:
        root = branches(pool, opponents)
        if not root[2]:
            raise ValueError('Opponent ranges cannot form a legal joint deal')
    except _BudgetExceeded:
        return None
    finally:
        # Reachable branches stay linked from root. Drop the memo table now.
        branches.cache_clear()

    def sample(rng):
        node = root
        chosen = []
        while node:
            options, weights, total = node
            hand, node = options[bisect_right(weights, rng.randrange(total))]
            if hand:
                chosen.append(hand)
        return chosen

    return sample
