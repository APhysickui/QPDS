"""
Equity Calculator Module
Calculates win probability using Monte Carlo simulation and exact enumeration
"""

import random
import re
from collections import OrderedDict
from typing import List, Tuple, Optional, Set
from itertools import combinations, product
import hashlib
import math
from dataclasses import dataclass

from ..evaluator import HandEvaluator, Card


@dataclass(frozen=True)
class EquityEstimate:
    equity: float
    samples: int
    standard_error: float
    method: str

    def to_dict(self):
        margin = 1.96 * self.standard_error
        return {
            'equity': self.equity,
            'iterations': self.samples,
            'standard_error': self.standard_error,
            'method': self.method,
            'confidence_interval_95': [max(0.0, self.equity - margin), min(1.0, self.equity + margin)],
        }


class Range:
    """Represents a range of hands for an opponent"""

    def __init__(self, range_str: Optional[str] = None):
        """
        Initialize a range
        Args:
            range_str: String representation of range (e.g., "AA,KK,QQ,AKs")
        """
        self.hands = set()
        if range_str:
            self._parse_range(range_str)

    def _parse_range(self, range_str: str):
        """Parse range string into specific hands"""
        parts = range_str.replace(" ", "").split(",")

        for part in parts:
            if not part:
                continue

            normalized = part.upper()
            # Handle pocket pairs (e.g., "AA", "KK", "22+", "77-99")
            if re.fullmatch(r"([2-9TJQKA])\1", normalized):
                self._add_pocket_pair(part)
            elif re.fullmatch(r"([2-9TJQKA])\1\+", normalized):
                self._add_pocket_pairs_plus(part)
            elif re.fullmatch(
                r"([2-9TJQKA])\1-([2-9TJQKA])\2", normalized
            ):
                self._add_pocket_pairs_range(part)
            elif re.fullmatch(r"[2-9TJQKA]{2}[SO]?", normalized):
                self._add_non_pair(part)
            else:
                raise ValueError(f"Invalid range token: {part}")

    def _add_pocket_pair(self, pair_str: str):
        """Add a specific pocket pair"""
        rank = self._rank_from_char(pair_str[0])
        suits = ['s', 'h', 'd', 'c']
        for s1, s2 in combinations(suits, 2):
            self.hands.add((Card(rank, s1), Card(rank, s2)))

    def _add_pocket_pairs_plus(self, range_str: str):
        """Add pocket pairs from specified rank and higher"""
        start_rank = self._rank_from_char(range_str[0])
        for rank in range(start_rank, 15):
            rank_char = self._char_from_rank(rank)
            self._add_pocket_pair(rank_char + rank_char)

    def _add_pocket_pairs_range(self, range_str: str):
        """Add pocket pairs in a range (e.g., '77-99')"""
        parts = range_str.split('-')
        start_rank = self._rank_from_char(parts[0][0])
        end_rank = self._rank_from_char(parts[1][0])

        for rank in range(min(start_rank, end_rank), max(start_rank, end_rank) + 1):
            rank_char = self._char_from_rank(rank)
            self._add_pocket_pair(rank_char + rank_char)

    def _add_non_pair(self, hand_str: str):
        """Add non-pair hands (suited/offsuit)"""
        rank1 = self._rank_from_char(hand_str[0])
        rank2 = self._rank_from_char(hand_str[1])

        if rank1 < rank2:
            rank1, rank2 = rank2, rank1
        if rank1 == rank2:
            return  # Skip pairs

        suffix = hand_str[2].lower() if len(hand_str) > 2 else ''
        is_suited = suffix == 's'
        is_offsuit = suffix == 'o'

        suits = ['s', 'h', 'd', 'c']

        if is_suited or (not is_offsuit and len(hand_str) == 2):
            # Add suited combinations
            for suit in suits:
                self.hands.add((Card(rank1, suit), Card(rank2, suit)))

        if is_offsuit or len(hand_str) == 2:
            # Add offsuit combinations
            for s1, s2 in product(suits, repeat=2):
                if s1 != s2:
                    self.hands.add((Card(rank1, s1), Card(rank2, s2)))

    def _rank_from_char(self, char: str) -> int:
        """Convert character to rank"""
        rank_map = {
            '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
            '8': 8, '9': 9, 'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
        }
        return rank_map.get(char.upper(), 0)

    def _char_from_rank(self, rank: int) -> str:
        """Convert rank to character"""
        char_map = {
            2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
            8: '8', 9: '9', 10: 'T', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
        }
        return char_map.get(rank, '')

    def get_hands(self) -> Set[Tuple[Card, Card]]:
        """Get all hands in the range"""
        return self.hands

    def remove_conflicting_cards(self, cards: List[Card]):
        """Remove hands that conflict with given cards"""
        filtered_hands = set()
        for hand in self.hands:
            if not any(card in hand for card in cards):
                filtered_hands.add(hand)
        self.hands = filtered_hands


class EquityCalculator:
    """Calculates win equity using various methods"""

    def __init__(
        self,
        evaluator: Optional[HandEvaluator] = None,
        cache_size: int = 2048,
    ):
        """
        Initialize the calculator
        Args:
            evaluator: HandEvaluator instance (creates new if not provided)
        """
        self.evaluator = evaluator or HandEvaluator()
        self.cache = OrderedDict()
        self.cache_size = max(0, cache_size)
        self.deck = self._create_deck()

    def _create_deck(self) -> List[Card]:
        """Create a standard 52-card deck"""
        deck = []
        for rank in range(2, 15):
            for suit in ['s', 'h', 'd', 'c']:
                deck.append(Card(rank, suit))
        return deck

    def calculate_equity(self, hero_cards, villain_range=None, board=None,
                         num_opponents=1, iterations=10000, method='monte_carlo') -> float:
        return self.calculate_equity_stats(
            hero_cards, villain_range, board, num_opponents, iterations, method
        ).equity

    def calculate_equity_stats(
        self,
        hero_cards: List[Card],
        villain_range: Optional[Range] = None,
        board: Optional[List[Card]] = None,
        num_opponents: int = 1,
        iterations: int = 10000,
        method: str = 'monte_carlo'
    ) -> float:
        """
        Calculate hero's equity against opponent range

        Args:
            hero_cards: Hero's hole cards
            villain_range: Opponent's range (if None, assumes random)
            board: Community cards (can be empty)
            num_opponents: Number of opponents
            iterations: Number of Monte Carlo iterations
            method: 'monte_carlo' or 'exact'

        Returns:
            Win probability (0-1)
        """
        if board is None:
            board = []
        if iterations < 1:
            raise ValueError("Iterations must be positive")
        if num_opponents < 1:
            raise ValueError("At least one opponent is required")

        if len(hero_cards) != 2 or len(board) not in (0, 3, 4, 5):
            raise ValueError("Expected two hole cards and 0, 3, 4 or 5 board cards")
        if len(set(hero_cards + board)) != len(hero_cards + board):
            raise ValueError("Duplicate cards detected in input")
        if num_opponents > 8:
            raise ValueError("At most eight opponents are supported")
        if method not in ('monte_carlo', 'exact'):
            raise ValueError("Unknown equity method")

        # Create cache key
        cache_key = self._create_cache_key(
            hero_cards,
            villain_range,
            board,
            num_opponents,
            iterations,
            method,
        )
        if cache_key in self.cache:
            self.cache.move_to_end(cache_key)
            return self.cache[cache_key]

        # Remove known cards from deck
        known_cards = set(hero_cards + board)
        available_deck = [card for card in self.deck if card not in known_cards]

        if method == 'exact' and self._can_use_exact(villain_range, len(board), num_opponents):
            value = self._calculate_exact_equity(
                hero_cards, villain_range, board, available_deck
            )
            equity = EquityEstimate(value, 0, 0.0, 'exact')
        else:
            equity = self._calculate_monte_carlo_equity(
                hero_cards, villain_range, board, available_deck,
                num_opponents, iterations
            )

        # Cache the result
        if self.cache_size:
            self.cache[cache_key] = equity
            self.cache.move_to_end(cache_key)
            while len(self.cache) > self.cache_size:
                self.cache.popitem(last=False)
        return equity

    def _can_use_exact(self, villain_range: Optional[Range], board_size: int, num_opponents: int) -> bool:
        """Check if exact calculation is feasible"""
        # Only use exact for single opponent with small range and complete board
        if num_opponents != 1 or board_size < 3:
            return False

        if villain_range is None:
            return False

        return len(villain_range.get_hands()) < 100

    def _calculate_exact_equity(
        self,
        hero_cards: List[Card],
        villain_range: Range,
        board: List[Card],
        available_deck: List[Card]
    ) -> float:
        """Calculate exact equity by enumerating all possibilities"""
        known_cards = set(hero_cards + board)
        villain_hands = [
            hand for hand in villain_range.get_hands()
            if not any(card in known_cards for card in hand)
        ]

        if not villain_hands:
            raise ValueError("Opponent range has no legal hands after card removal")

        wins = 0
        ties = 0
        total = 0

        cards_needed = 5 - len(board)

        if cards_needed == 0:
            # Board is complete, just compare hands
            hero_hand = hero_cards + board
            for villain_hand in villain_hands:
                villain_full = list(villain_hand) + board
                result = self.evaluator.compare_hands(hero_hand, villain_full)

                if result > 0:
                    wins += 1
                elif result == 0:
                    ties += 1
                total += 1
        else:
            # Need to enumerate possible boards
            for villain_hand in villain_hands:
                villain_cards = list(villain_hand)

                # Get remaining cards
                used_cards = set(hero_cards + villain_cards + board)
                remaining = [c for c in available_deck if c not in used_cards]

                for board_completion in combinations(remaining, cards_needed):
                    full_board = board + list(board_completion)
                    hero_full = hero_cards + full_board
                    villain_full = villain_cards + full_board

                    result = self.evaluator.compare_hands(hero_full, villain_full)

                    if result > 0:
                        wins += 1
                    elif result == 0:
                        ties += 1
                    total += 1

        if total == 0:
            return 0.5

        return (wins + ties * 0.5) / total

    def _calculate_monte_carlo_equity(
        self,
        hero_cards: List[Card],
        villain_range: Optional[Range],
        board: List[Card],
        available_deck: List[Card],
        num_opponents: int,
        iterations: int
    ) -> float:
        """Calculate equity using Monte Carlo simulation"""
        mean = 0.0
        m2 = 0.0
        trials = 0

        precomputed_range = None
        if villain_range:
            known_cards = set(hero_cards + board)
            precomputed_range = [
                hand for hand in villain_range.get_hands()
                if not any(card in known_cards for card in hand)
            ]
            if not precomputed_range:
                raise ValueError("Opponent range has no legal hands after card removal")

        if precomputed_range is not None and len({c for h in precomputed_range for c in h}) < num_opponents * 2:
            raise ValueError("Opponent ranges cannot form a legal joint deal")

        # Sample independent ranges, then reject the entire colliding deal.
        # Sequentially choosing from the remaining range biases joint holdings.
        attempts = 0
        while trials < iterations and attempts < max(1000, iterations * 50):
            attempts += 1
            if precomputed_range is not None:
                chosen = [random.choice(precomputed_range) for _ in range(num_opponents)]
                used_cards = {card for hand in chosen for card in hand}
                if len(used_cards) != num_opponents * 2:
                    continue
                villain_hands_only = [list(hand) for hand in chosen]
                sim_deck = [card for card in available_deck if card not in used_cards]
                random.shuffle(sim_deck)
            else:
                sim_deck = available_deck.copy()
                random.shuffle(sim_deck)
                sampled = sim_deck[:num_opponents * 2]
                villain_hands_only = [sampled[i * 2:(i + 1) * 2] for i in range(num_opponents)]
                sim_deck = sim_deck[num_opponents * 2:]

            cards_needed = 5 - len(board)
            if len(sim_deck) < cards_needed:
                continue

            board_completion = sim_deck[:cards_needed]
            full_board = board + board_completion

            hero_hand = hero_cards + full_board
            villain_hands_sim = [hand + full_board for hand in villain_hands_only]

            trials += 1

            tied_opponents = 0
            hero_lost = False

            for villain_hand in villain_hands_sim:
                result = self.evaluator.compare_hands(hero_hand, villain_hand)
                if result < 0:
                    hero_lost = True
                    break
                elif result == 0:
                    tied_opponents += 1

            share = 0.0 if hero_lost else 1.0 / (tied_opponents + 1)
            delta = share - mean
            mean += delta / trials
            m2 += delta * (share - mean)

        if trials < 2:
            raise ValueError("Opponent ranges have no sufficiently sampled legal joint deal; widen the range")
        standard_error = math.sqrt(max(0.0, m2 / (trials - 1) / trials))
        return EquityEstimate(mean, trials, standard_error, 'monte_carlo')

    def _create_cache_key(
        self,
        hero_cards: List[Card],
        villain_range: Optional[Range],
        board: List[Card],
        num_opponents: int,
        iterations: int,
        method: str,
    ) -> str:
        """Create a cache key for the equity calculation"""
        hero_str = ''.join(sorted(str(c) for c in hero_cards))
        board_str = ''.join(sorted(str(c) for c in board))

        if villain_range:
            range_strings = sorted(
                ''.join(sorted(str(card) for card in hand))
                for hand in villain_range.get_hands()
            )
            range_str = '|'.join(range_strings)
        else:
            range_str = "random"

        key_str = (
            f"{hero_str}|{board_str}|{range_str}|{num_opponents}"
            f"|{iterations}|{method}"
        )
        return hashlib.md5(key_str.encode()).hexdigest()

    def calculate_pot_odds(self, pot_size: float, bet_size: float) -> float:
        """
        Calculate pot odds
        Args:
            pot_size: Current pot size
            bet_size: Size of bet to call
        Returns:
            Required equity to call (0-1)
        """
        if pot_size + bet_size == 0:
            return 0
        return bet_size / (pot_size + bet_size)

    def calculate_implied_odds(
        self,
        pot_size: float,
        bet_size: float,
        future_bets: float,
        probability_of_hitting: float
    ) -> float:
        """
        Calculate implied odds
        Args:
            pot_size: Current pot size
            bet_size: Size of bet to call
            future_bets: Expected future bets if we hit
            probability_of_hitting: Probability of hitting our draw
        Returns:
            Adjusted required equity considering future bets
        """
        effective_pot = pot_size + future_bets * probability_of_hitting
        return bet_size / (effective_pot + bet_size)
