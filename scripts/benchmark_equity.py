"""Time real calls without cache hits. Run from the repository root as a module."""
import argparse
import platform
import random
import statistics
from time import perf_counter

from backend.core import Card, EquityCalculator, Range


def cards(text):
    return [Card.from_string(code) for code in text.split()]


SCENARIOS = [
    ('Preflop AA vs KK', 'As Ah', '', 'KK', 1),
    ('Flop combo draw', 'As Ks', 'Qs Js 2h', 'QQ,JJ,AQ,KQ', 1),
    ('Turn vs random', 'As Ks', 'Qs Js 2h 9d', None, 1),
    ('River vs random', 'As Ks', 'Qs Js 2h 9d 9h', None, 1),
    ('Four-player flop', 'As Ks', 'Qs Js 2h', None, 3),
]


def benchmark(method, repeats, iterations):
    print(f'{platform.python_implementation()} {platform.python_version()}, {platform.machine()}')
    print(f'{method}, {iterations:,} requested, median of {repeats} calls, cache disabled')
    calc = EquityCalculator(cache_size=0)
    for name, hero, board, text, opponents in SCENARIOS:
        args = (cards(hero), Range(text) if text else None, cards(board), opponents, iterations, method)
        durations = []
        for i in range(repeats):
            random.seed(i)
            start = perf_counter()
            estimate = calc.calculate_equity_stats(*args)
            durations.append(1000 * (perf_counter() - start))
        print(f'{name:20} {estimate.method:12} {estimate.samples:8,} cases '
              f'{statistics.median(durations):9.2f} ms', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--method', choices=['auto', 'monte_carlo'], default='auto')
    parser.add_argument('--repeats', default=5, type=int)
    parser.add_argument('--iterations', default=10_000, type=int)
    benchmark(**vars(parser.parse_args()))
