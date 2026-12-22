"""Expand unweighted Hold'em range notation into unique physical holdings."""
import re
from itertools import combinations, product
from typing import List, Optional, Set, Tuple

from ..evaluator import Card
from ..evaluator.ranking import SUITS

RANKS = '23456789TJQKA'
_TOKEN = re.compile(r'([2-9TJQKA])([2-9TJQKA])([SO]?)')
_COMBO = re.compile(r'(?:[2-9TJQKA][SHDC]){2}')


def _class(token):
    match = _TOKEN.fullmatch(token)
    if not match:
        raise ValueError
    a, b, suffix = match.groups()
    high, low = sorted((RANKS.index(a) + 2, RANKS.index(b) + 2), reverse=True)
    if high == low and suffix:
        raise ValueError
    return high, low, suffix


def _classes(token):
    """Expand a pair ladder, fixed-high kicker interval, or diagonal."""
    if token.endswith('+'):
        high, low, suffix = _class(token[:-1])
        if high == low:
            return [(rank, rank, '') for rank in range(high, 15)]
        return [(high, rank, suffix) for rank in range(low, high)]
    if '-' not in token:
        return [_class(token)]
    start, end = token.split('-')
    high, low, suffix = _class(start)
    high2, low2, suffix2 = _class(end)
    if suffix != suffix2 or (high == low) != (high2 == low2):
        raise ValueError
    if high == high2:
        return [(high, rank, suffix) for rank in range(min(low, low2), max(low, low2) + 1)]
    if high - low != high2 - low2:
        raise ValueError
    return [(rank, rank - (high - low), suffix)
            for rank in range(min(high, high2), max(high, high2) + 1)]


class Range:
    """Set of equally likely, unordered two-card hands."""

    def __init__(self, range_str: Optional[str] = None):
        self.hands: Set[Tuple[Card, Card]] = set()
        if range_str:
            self._parse_range(range_str)

    def _parse_range(self, text):
        if not isinstance(text, str):
            raise ValueError('Range must be text')
        # Preserve spaces in previously accepted notation, e.g. "77 - 99".
        text = re.sub(r'\s*-\s*', '-', text.strip()).upper()
        text = re.sub(r'\s+\+', '+', text)
        for token in set(re.split(r'[,;\s]+', text)):
            if not token:
                continue
            try:
                if _COMBO.fullmatch(token):
                    first, second = Card.from_string(token[:2]), Card.from_string(token[2:])
                    if first == second:
                        raise ValueError
                    self._add_hand(first, second)
                    continue
                for high, low, suffix in _classes(token):
                    suits = combinations(SUITS, 2) if high == low else product(SUITS, repeat=2)
                    for a, b in suits:
                        if (suffix == 'S' and a != b) or (suffix == 'O' and a == b):
                            continue
                        self._add_hand(Card(high, a), Card(low, b))
            except ValueError as exc:
                raise ValueError(f'Invalid range token: {token[:32]}') from exc

    def _add_hand(self, a: Card, b: Card):
        # Canonicalize explicit combos as well as shorthand, including pairs.
        self.hands.add((a, b) if (a.rank, -a.mask) > (b.rank, -b.mask) else (b, a))

    def get_hands(self) -> Set[Tuple[Card, Card]]:
        return self.hands

    def remove_conflicting_cards(self, cards: List[Card]):
        blocked = set(cards)
        self.hands = {hand for hand in self.hands if blocked.isdisjoint(hand)}
