"""
Hand Evaluator Module
Provides fast poker hand evaluation and ranking
"""

from typing import List, Tuple, Dict
from dataclasses import dataclass, field
from enum import Enum
from .ranking import CATEGORY_SHIFT, SUITS, score_mask


class Rank(Enum):
    """Card ranks"""
    TWO = 2
    THREE = 3
    FOUR = 4
    FIVE = 5
    SIX = 6
    SEVEN = 7
    EIGHT = 8
    NINE = 9
    TEN = 10
    JACK = 11
    QUEEN = 12
    KING = 13
    ACE = 14


class Suit(Enum):
    """Card suits"""
    SPADES = 's'
    HEARTS = 'h'
    DIAMONDS = 'd'
    CLUBS = 'c'


class HandRank(Enum):
    """Poker hand rankings"""
    HIGH_CARD = 1
    ONE_PAIR = 2
    TWO_PAIR = 3
    THREE_OF_A_KIND = 4
    STRAIGHT = 5
    FLUSH = 6
    FULL_HOUSE = 7
    FOUR_OF_A_KIND = 8
    STRAIGHT_FLUSH = 9
    ROYAL_FLUSH = 10


@dataclass(frozen=True)
class Card:
    """A card and its fixed bit position in a standard deck."""

    rank: int
    suit: str
    mask: int = field(init=False, repr=False, compare=False)

    RANK_SYMBOLS = {
        2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
        8: '8', 9: '9', 10: 'T', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
    }

    def __post_init__(self):
        if type(self.rank) is not int or self.rank not in range(2, 15):
            raise ValueError(f"Invalid card rank: {self.rank}")
        if not isinstance(self.suit, str) or len(self.suit) != 1 or self.suit.lower() not in SUITS:
            raise ValueError(f"Invalid card suit: {self.suit}")
        object.__setattr__(self, 'suit', self.suit.lower())
        object.__setattr__(self, 'mask', 1 << (13 * SUITS.index(self.suit) + self.rank - 2))

    @classmethod
    def from_string(cls, card_str: str) -> 'Card':
        """
        Create a card from string representation
        Args:
            card_str: String like 'As', 'Kh', '2d', 'Tc'
        """
        if not isinstance(card_str, str) or len(card_str) != 2:
            raise ValueError(f"Invalid card format: {card_str!r}")

        rank_char = card_str[0]
        suit_char = card_str[1].lower()

        rank_map = {
            '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
            '8': 8, '9': 9, 'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
        }

        try:
            rank = rank_map[rank_char.upper()]
        except KeyError as exc:
            raise ValueError(f"Invalid card rank: {rank_char}") from exc
        return cls(rank, suit_char)

    def __str__(self):
        return f"{self.RANK_SYMBOLS[self.rank]}{self.suit}"

    def __repr__(self):
        return self.__str__()

    def __eq__(self, other):
        return isinstance(other, Card) and self.mask == other.mask

    def __hash__(self):
        return hash(self.mask)


class HandEvaluator:
    """Fast poker hand evaluator"""

    score_mask = staticmethod(score_mask)

    def _score(self, cards: List[Card]) -> int:
        if not 5 <= len(cards) <= 7:
            raise ValueError("Need 5 to 7 cards to evaluate")
        mask = 0
        for card in cards:
            if mask & card.mask:
                raise ValueError("Duplicate cards detected in input")
            mask |= card.mask
        return self.score_mask(mask)

    def evaluate(self, cards: List[Card]) -> Tuple[HandRank, List[int]]:
        """Return the best five-card category and its ordered tiebreakers."""
        score = self._score(cards)
        values = [(score >> shift) & 15 for shift in (16, 12, 8, 4, 0)]
        return HandRank(score >> CATEGORY_SHIFT), [v for v in values if v]

    def get_hand_strength(self, cards: List[Card]) -> float:
        """Order-preserving category score, not a probability of winning."""
        rank, values = self.evaluate(cards)
        # Preserve the original category scale. Base 16 prevents lower
        # kickers from outweighing a change to a more significant rank.
        tiebreak = sum(v / (16 ** i) for i, v in enumerate(values))
        return min(1.0, rank.value / 10 + tiebreak / 1000)

    def compare_hands(self, hand1: List[Card], hand2: List[Card]) -> int:
        left, right = self._score(hand1), self._score(hand2)
        return (left > right) - (left < right)

    def get_outs(self, hole_cards: List[Card], board: List[Card]) -> Dict[str, int]:
        """
        Calculate outs for various draws
        Args:
            hole_cards: Player's hole cards
            board: Community cards
        Returns:
            Dictionary of draw types and number of outs
        """
        all_cards = hole_cards + board
        outs = {
            'flush_draw': 0,
            'straight_draw': 0,
            'two_pair': 0,
            'trips': 0,
            'other': 0,
        }

        if len(hole_cards) != 2 or len(board) not in (3, 4):
            return outs

        current_rank, current_values = self.evaluate(all_cards)
        known = set(all_cards)
        deck = (
            Card(rank, suit)
            for rank in range(2, 15)
            for suit in ('s', 'h', 'd', 'c')
        )

        # Each unseen card is counted once and only when it improves the
        # hero's best five-card hand. This avoids double-counting combo draws
        # and reporting draw outs for an already-made straight or flush.
        for candidate in deck:
            if candidate in known:
                continue
            new_rank, new_values = self.evaluate(all_cards + [candidate])
            improved = (
                new_rank.value > current_rank.value
                or (new_rank == current_rank and new_values > current_values)
            )
            if not improved:
                continue

            if new_rank == HandRank.FLUSH and current_rank.value < HandRank.FLUSH.value:
                outs['flush_draw'] += 1
            elif (
                new_rank in (HandRank.STRAIGHT, HandRank.STRAIGHT_FLUSH, HandRank.ROYAL_FLUSH)
                and current_rank.value < HandRank.STRAIGHT.value
            ):
                outs['straight_draw'] += 1
            elif new_rank == HandRank.THREE_OF_A_KIND and any(candidate.rank == c.rank for c in hole_cards):
                outs['trips'] += 1
            elif new_rank == HandRank.TWO_PAIR and any(candidate.rank == c.rank for c in hole_cards):
                outs['two_pair'] += 1
            else:
                # Kicker improvements and generic made-hand changes are not draw outs.
                pass

        return outs
