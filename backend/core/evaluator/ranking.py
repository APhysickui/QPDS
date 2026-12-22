"""Direct best-five evaluation for a 52-bit Hold'em hand (five to seven cards).

Each suit occupies 13 bits, deuce first. Scores compare as integers: the
category is followed by five four-bit ranks in poker tie-break order.
"""

SUITS = 'shdc'
SUIT_MASK = (1 << 13) - 1
CATEGORY_SHIFT = 20
TOP_SHIFT = 16


def _rank_tables():
    # Only 8,192 distinct rank sets, regardless of suits. Build once per process.
    kickers, straights, flushes, highest = [], [], [], []
    for mask in range(1 << 13):
        ranks = [r for r in range(14, 1, -1) if mask & (1 << (r - 2))]
        top = sum(r << (TOP_SHIFT - 4 * i) for i, r in enumerate(ranks[:5]))
        kickers.append(top)
        highest.append(1 << (ranks[0] - 2) if ranks else 0)
        straight = 0
        for high in range(14, 5, -1):
            run = 0b11111 << (high - 6)
            if mask & run == run:
                straight = high
                break
        if not straight and mask & 0x100F == 0x100F:  # A-2-3-4-5
            straight = 5
        straights.append(straight)
        if straight:
            category = 10 if straight == 14 else 9
            flushes.append((category << CATEGORY_SHIFT) | (straight << TOP_SHIFT))
        else:
            flushes.append((6 << CATEGORY_SHIFT) | top if len(ranks) >= 5 else 0)
    return tuple(kickers), tuple(straights), tuple(flushes), tuple(highest)


_KICKERS, _STRAIGHT, _FLUSH, _HIGH_BIT = _rank_tables()


def score_mask(mask: int) -> int:
    """Score a validated set of 5–7 distinct cards, with larger scores better."""
    spades = mask & SUIT_MASK
    hearts = (mask >> 13) & SUIT_MASK
    diamonds = (mask >> 26) & SUIT_MASK
    clubs = mask >> 39

    # A flush leaves at most two off-suit cards, ruling out quads/full houses.
    flush = _FLUSH[spades] or _FLUSH[hearts] or _FLUSH[diamonds] or _FLUSH[clubs]
    if flush:
        return flush

    left, right = spades | hearts, diamonds | clubs
    both_left, both_right = spades & hearts, diamonds & clubs
    ranks = left | right
    pairs = both_left | both_right | (left & right)
    trips = (both_left & right) | (both_right & left)
    if trips:
        quad = both_left & both_right
        if quad:
            return (8 << 20) | _KICKERS[quad] | ((_KICKERS[ranks ^ quad] >> 4) & 0xF000)
        three = _HIGH_BIT[trips]
        # A second triple can serve as the pair in a full house.
        if pairs ^ three:
            return (7 << 20) | _KICKERS[three] | ((_KICKERS[pairs ^ three] >> 4) & 0xF000)

    straight = _STRAIGHT[ranks]
    if straight:
        return (5 << 20) | (straight << 16)
    if trips:
        return (4 << 20) | _KICKERS[three] | ((_KICKERS[ranks ^ three] >> 4) & 0xFF00)
    if pairs:
        first = _HIGH_BIT[pairs]
        if pairs ^ first:
            second = _HIGH_BIT[pairs ^ first]
            kicker = _HIGH_BIT[ranks ^ first ^ second]
            return (3 << 20) | _KICKERS[first | second] | (_KICKERS[kicker] >> 8)
        return (2 << 20) | _KICKERS[first] | ((_KICKERS[ranks ^ first] >> 4) & 0xFFF0)
    return (1 << 20) | _KICKERS[ranks]
