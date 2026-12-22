"""Non-mutating release checks against the real HTTP service, using synthetic hands."""
import argparse
import json
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ORIGIN = 'https://aphysickui.github.io'


def check_api(url, revision=None, wait=0):
    def request(path, payload=None, expected_status=200):
        data = None if payload is None else json.dumps(payload).encode()
        req = Request(url.rstrip('/') + path, data=data, headers={
            'Content-Type': 'application/json', 'Origin': ORIGIN, 'Cache-Control': 'no-cache',
        })
        try:
            response = urlopen(req, timeout=30)
        except HTTPError as exc:
            if exc.code != expected_status:
                raise
            response = exc
        with response:
            if response.status != expected_status:
                raise RuntimeError(f'{path}: expected {expected_status}, received {response.status}')
            if response.headers.get('Access-Control-Allow-Origin') not in (ORIGIN, '*'):
                raise RuntimeError(f'{path}: missing Pages CORS permission')
            return json.load(response)

    deadline = time.monotonic() + wait
    while True:
        try:
            health = request('/health')
            if health.get('status') == 'healthy' and (not revision or health.get('revision') == revision):
                break
            reason = 'waiting for the expected backend revision'
        except (OSError, URLError, ValueError, RuntimeError) as exc:
            reason = str(exc)
        if time.monotonic() >= deadline:
            raise RuntimeError(f'Backend did not become ready: {reason}')
        print('Not ready yet:', reason, flush=True)
        time.sleep(10)
    print('Healthy revision:', health.get('revision'), flush=True)

    flop = dict(hero_cards=['As', 'Ks'], board=['Qs', 'Js', '2h'], street='FLOP',
                villain_range='QQ,JJ,AQ,KQ', pot_size=100, to_call=20)
    estimate = request('/api/get_equity', flop)
    if estimate.get('method') != 'exact' or estimate.get('outcomes') != {
        'win': 11626, 'tie': 160, 'loss': 11974
    }:
        raise RuntimeError('Unexpected exact showdown distribution')
    runouts = estimate['next_cards']
    if len(runouts) != 47 or abs(sum(c['equity'] * c['probability'] for c in runouts) - estimate['equity']) > 1e-12:
        raise RuntimeError('Next-card probabilities disagree with overall equity')
    decision = request('/api/get_recommendation', dict(flop, continuing_range='QQ,JJ'))
    if decision['all_factors']['equity'] != estimate['equity'] or decision['continuing_stats']['legal_combos'] != 6:
        raise RuntimeError('Decision and equity estimates disagree')
    quads = dict(hero_cards=['3s', '3h'], board=['Ks', 'Kd', 'Kh', 'Kc', '2s'],
                 street='RIVER', villain_range='AA', pot_size=100, to_call=80)
    if request('/api/get_recommendation', quads)['action'] != 'fold':
        raise RuntimeError('Board quads regression')
    request('/api/get_equity', dict(quads, villain_range='KK'), expected_status=400)
    request('/api/get_recommendation', dict(flop, side_pot=True), expected_status=400)
    print('PASS: CORS, exact outcomes, next cards, continuing range, quads, blockers and side pots')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--revision')
    parser.add_argument('--wait', type=int, default=0, help='Seconds to wait for the expected revision')
    args = parser.parse_args()
    check_api(args.url, args.revision, args.wait)
