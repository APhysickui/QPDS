"""Browser regression for the local studio or a deployed site (synthetic hands only).

Run python -m scripts.browser_analysis_test with Playwright and Chromium installed.
With no URL, start an isolated Flask server on an ephemeral loopback port.
"""
import argparse
import json
import os
from contextlib import contextmanager
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
HAND = ROOT / 'tests/fixtures/dpoker-hand-v1.json'


@contextmanager
def site(url, built=False):
    if url:
        yield url
        return
    import logging
    from backend.api.app import app
    from werkzeug.serving import make_server

    logging.getLogger('werkzeug').setLevel(logging.WARNING)
    if built:
        from flask import send_from_directory
        dist = ROOT / 'frontend/dist'
        if not (dist / 'index.html').exists():
            raise RuntimeError('Build frontend/dist before using --built')

        @app.get('/QPDS/')
        @app.get('/QPDS/<path:name>')
        def assets(name='index.html'):
            return send_from_directory(dist, name)
    server = make_server('127.0.0.1', 0, app, threaded=True)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        prefix = 'QPDS/' if built else ''
        yield f'http://127.0.0.1:{server.server_port}/{prefix}'
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def check_layout(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    assert page.locator('#deckGrid').evaluate('grid => grid.scrollWidth <= grid.clientWidth + 1')


def check_studio(page, expect, posts):
    at = page.locator
    at('#heroExample').click()
    expect(at('#candidateTable')).to_be_visible(timeout=75000)
    expect(at('#actionValue')).to_have_text('加注至 59.6')
    expect(at('#evValue')).to_have_text(at('#candidateTable .selected td').last.inner_text())
    expect(at('#equityReport')).to_contain_text('49.27%')
    expect(at('#equityReport')).to_contain_text('23,760')
    expect(at('#rangeCount')).to_contain_text('24 / 1081')
    expect(at('#potPreview')).to_contain_text('16.67%')
    expect(at('#breakEvenValue')).to_have_text('16.67%')
    at('#actionTab').focus()
    page.keyboard.press('ArrowRight')
    expect(at('#runoutTab')).to_be_focused()
    expect(at('.runout-grid button:enabled')).to_have_count(47)
    at('[data-runout="Ts"]').click()
    expect(at('.runout-detail')).to_contain_text('100.00%')
    page.keyboard.press('ArrowDown')
    expect(at('[data-runout="Th"]')).to_be_focused()
    at('#langToggle').click()
    expect(at('#runoutReport')).to_be_visible()
    expect(at('[data-runout="Th"]')).to_have_attribute('aria-pressed', 'true')
    at('#actionTab').click()
    original = at('#evValue').inner_text()
    at('.sensitivity > summary').click()
    at('.sensitivity input').first.fill('100')
    expect(at('.scenario-result')).to_contain_text('100.00')
    expect(at('#evValue')).to_have_text(original)
    at('.sensitivity button').click()
    expect(at('.scenario-result')).to_contain_text(original)
    at('#analysisOpponentBtn').click()
    expect(at('#opponentArchetype')).to_have_text('Balanced')
    at('#analysisOpponentConfigBtn').click()
    expect(at('#opponentModal')).to_be_visible()
    at('#opNotesInput').fill('PRIVATE-NOTE')
    at('#opActionAmount').fill('25')
    at('#opActionPot').fill('60')
    at('#opponentModalSave').click()
    expect(at('#resultBanner')).to_be_hidden()
    at('#recommendButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    assert posts[-1]['previous_actions'][0]['amount'] == 25
    assert 'PRIVATE-NOTE' not in json.dumps(posts)
    at('.practice > summary').click()
    at('#saveSituation').click()
    at('#practiceExample').select_option('3')
    expect(at('#continuingCount')).to_contain_text('continue')
    at('#recommendButton').click()
    expect(at('#candidateTable')).to_be_visible(timeout=65000)
    expect(at('.sensitivity-body')).to_contain_text('continuing range')
    at('#loadSituation').click()
    at('#opponentInlineBtn').click()
    expect(at('#opNotesInput')).to_have_value('PRIVATE-NOTE')
    expect(at('#opActionAmount')).to_have_value('25')
    page.keyboard.press('Escape')
    expect(at('#opponentInlineBtn')).to_be_focused()
    at('#deleteSituation').click()
    at('#methodSelect').select_option('monte_carlo')
    at('#iterationSelect').select_option('2000')
    at('#equityButton').click()
    expect(at('#equityReport')).to_contain_text('2,000', timeout=65000)
    expect(at('#equityReport')).to_contain_text('95%')
    expect(at('#candidateTable')).to_have_count(0)
    expect(at('#reportTabs')).to_be_hidden()
    at('#rangeInput').fill('AA,KK,AAs')
    at('#equityButton').click()
    expect(at('#rangeInput')).to_be_focused()
    expect(at('#rangeInput')).to_have_attribute('aria-invalid', 'true')
    at('#rangeInput').fill('AdKh,QQ+')
    at('.range-editor > summary').click()
    expect(at('[data-hand="AKo"]')).to_have_attribute('aria-pressed', 'mixed')
    at('[data-hand="AA"]').focus()
    page.keyboard.press('ArrowRight')
    expect(at('[data-hand="AKs"]')).to_be_focused()
    page.keyboard.press('Space')
    expect(at('[data-hand="AKs"]')).to_have_attribute('aria-pressed', 'true')
    at('.range-editor > summary').click()
    at('#langToggle').click()
    print('PASS: exact and simulated reports, conditional equity, EV controls, keyboard, saved situations', flush=True)


def check_replay(page, expect, posts):
    at = page.locator
    before = len(posts)
    at('#historyFile').set_input_files(HAND)
    expect(at('#replayStep option')).to_have_count(4)
    expect(at('#boardSlots [data-filled=true]')).to_have_count(0)
    assert len(posts) == before, 'Raw file was posted'
    at('#replayNext').click()
    expect(at('#boardSlots [data-filled=true]')).to_have_count(3)
    at('#equityButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    assert posts[-1]['board'] == ['9S', '8S', '7S']
    assert not {'viewer', 'room', 'players', 'history_text', 'payouts'}.intersection(posts[-1])
    at('#replayPrev').click()
    at('#potInput').fill('77')
    expect(at('#replayNote')).to_contain_text('手动练习')
    at('#replayRestore').click()
    expect(at('#potInput')).to_have_value('15')
    expect(at('#heroBetInput')).to_have_value('5')
    raw = json.loads(HAND.read_text())
    raw['decisions'][0]['situation']['side_pot'] = True
    at('#historyFile').set_input_files({
        'name': 'side.json', 'mimeType': 'application/json', 'buffer': json.dumps(raw).encode()
    })
    expect(at('#recommendButton')).to_be_disabled()
    at('#saveSituation').click()
    at('#practiceExample').select_option('2')
    expect(at('#recommendButton')).to_be_enabled()
    at('#loadSituation').click()
    expect(at('#recommendButton')).to_be_disabled()
    at('#practiceExample').select_option('4')
    at('#equityButton').click()
    expect(at('#actionValue')).to_have_text('33.33%', timeout=65000)
    expect(at('.outcomes > div').nth(1)).to_contain_text('100.00%')
    at('#practiceExample').select_option('2')
    at('#recommendButton').click()
    expect(at('#actionValue')).to_have_text('弃牌', timeout=65000)
    expect(at('#candidateTable')).to_be_visible()
    print('PASS: local-only DPoker replay, no future cards, restored side-pot limits, split and fold cases', flush=True)


def check_stale(page, expect):
    # A delayed response must never be visible after an input change.
    held = []
    page.route('**/api/get_recommendation', lambda route: held.append(route))
    with page.expect_request('**/api/get_recommendation'):
        page.locator('#recommendButton').click()
    expect(page.locator('#loading')).to_be_visible()
    page.locator('#potInput').fill('200')
    assert len(held) == 1
    held[0].fulfill(status=200, json={'action': 'raise', 'amount': 999, 'expected_value': 999,
                                     'action_distribution': {'raise': 1}})
    page.unroute('**/api/get_recommendation')
    expect(page.locator('#resultBanner')).to_be_hidden()
    expect(page.locator('#loading')).to_be_hidden()
    expect(page.locator('#equityReport')).to_be_hidden()
    page.locator('#recommendButton').click()
    expect(page.locator('#resultBanner')).to_be_visible(timeout=65000)
    expect(page.locator('#actionValue')).not_to_contain_text('999')
    print('PASS: changed inputs invalidate pending requests', flush=True)


def run(url, screenshots, proxy):
    from playwright.sync_api import expect, sync_playwright
    if screenshots:
        screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        settings = dict(headless=True, executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
        if proxy:
            settings['proxy'] = {'server': proxy, 'bypass': 'localhost,127.0.0.1,[::1]'}
        browser = playwright.chromium.launch(**settings)
        errors, posts = [], []

        def open_page(width, no_storage=False):
            page = browser.new_page(viewport={'width': width, 'height': 940}, reduced_motion='reduce')
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('request', lambda req: posts.append(req.post_data_json) if req.method == 'POST' else None)
            if no_storage:
                page.add_init_script("""Object.defineProperty(window, 'localStorage', {
                    get() { throw new DOMException('Blocked', 'SecurityError'); }
                })""")
            page.goto(url, wait_until='domcontentloaded', timeout=75000)
            expect(page.locator('#deckGrid button')).to_have_count(52, timeout=20000)
            page.evaluate('document.fonts.ready')
            check_layout(page)
            return page

        try:
            page = open_page(1440)
            # A URL hint must never silently persist a different API.
            prompts = []

            def decline(dialog):
                prompts.append(dialog.message)
                dialog.dismiss()

            page.on('dialog', decline)
            page.goto(url.rstrip('/') + '/?api=https%3A%2F%2Fexample.invalid', wait_until='domcontentloaded')
            expect(page.locator('#deckGrid button')).to_have_count(52)
            assert len(prompts) == 1 and 'example.invalid' in prompts[0]
            assert 'api=' not in page.url
            assert page.evaluate("localStorage.getItem('qpds.apiBaseUrl')") is None
            expect(page.locator('#motionToggle')).to_have_attribute('aria-pressed', 'true')
            page.locator('#motionToggle').click()
            expect(page.locator('html')).to_have_attribute('data-motion', 'on')
            page.locator('#motionToggle').click()
            expect(page.locator('html')).to_have_attribute('data-motion', 'off')
            check_studio(page, expect, posts)
            check_replay(page, expect, posts)
            check_stale(page, expect)
            page.close()
            for width in (320, 390, 768, 1024, 1440):
                page = open_page(width, no_storage=width == 320)
                if width == 768:
                    page.locator('#langToggle').click()
                page.locator('#heroExample').click()
                expect(page.locator('#candidateTable')).to_be_visible(timeout=65000)
                check_layout(page)
                if screenshots:
                    page.screenshot(path=screenshots / f'actions-{width}.png', full_page=True)
                page.locator('#runoutTab').click()
                expect(page.locator('.runout-detail')).to_be_visible()
                check_layout(page)
                if screenshots:
                    page.screenshot(path=screenshots / f'runouts-{width}.png', full_page=True)
                    if width == 1440:
                        for lang in ('zh', 'en'):
                            if lang == 'en':
                                page.locator('#langToggle').click()
                            expect(page.locator('.runout-grid')).to_be_visible()
                            page.locator('#mainContent').screenshot(path=screenshots / f'workspace-{lang}.png')
                page.locator('#resetButton').click()
                expect(page.locator('#resultBanner')).to_be_hidden()
                page.locator('[data-card="As"]').click()
                page.locator('[data-card="Ks"]').click()
                expect(page.locator('#heroSlots [data-filled=true]')).to_have_count(2)
                page.locator('[data-street="FLOP"]').click()
                page.locator('[data-card="Qs"]').click()
                page.locator('[data-street="PREFLOP"]').click()
                expect(page.locator('[data-card="Qs"]')).to_be_enabled()
                page.close()
            assert not errors, errors
            print('PASS: five responsive layouts, storage denied, card selection and reset, no page errors')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group()
    target.add_argument('--built', action='store_true', help='Serve frontend/dist from /QPDS/ like Pages')
    target.add_argument('--url', help='Existing studio URL, otherwise start a local server')
    parser.add_argument('--screenshots', type=Path)
    parser.add_argument('--proxy', help='Optional proxy for external requests only')
    args = parser.parse_args()
    with site(args.url, args.built) as studio_url:
        run(studio_url, args.screenshots, args.proxy)
