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
    if page.locator('#deckGrid').is_visible():
        missed = page.locator(
            '#deckGrid .corner:not(.bottom), #suitSwitch button, .masthead nav button, '
            '.table-area button:visible, .action-area button:visible, .hand-tools button:visible'
        ).evaluate_all('''items => items.filter(item => {
            const r = item.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
                hit?.closest("button") !== item.closest("button");
        }).map(item => item.id || item.closest("button").outerHTML.slice(0, 125))''')
        assert not missed, (page.viewport_size, missed)


def wait_for_prints(page):
    """Decode each visible suit once, including its low-bandwidth preview."""
    sizes = page.locator('.paper:visible').evaluate_all(r'''async faces => {
        const prints = new Set(faces.map(face => getComputedStyle(face).backgroundImage));
        const dimensions = await Promise.all([...prints].map(async layers => {
            const urls = [...layers.matchAll(/url\("([^"]+)"\)/g)];
            return Promise.all(urls.map(async ([, url]) => {
                const image = new Image();
                image.src = url;
                await image.decode();
                return image.naturalWidth;
            }));
        }));
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return dimensions;
    }''')
    assert sizes and all(len(pair) == 2 and pair[0] > 1000 and 0 < pair[1] < 500 for pair in sizes), sizes


def check_deck(page, expect):
    """Each printed rank is a physical target, with a working keyboard equivalent."""
    at = page.locator
    for code in 'shdcs':
        suit(page, code)
        expect(at('#deckGrid')).to_have_attribute('data-suit', code)
        wait_for_prints(page)
        check_layout(page)
    at('[data-card="As"]').focus()
    page.keyboard.press('End')
    expect(at('[data-card="2s"]')).to_be_focused()
    page.keyboard.press('Home')
    page.keyboard.press('Space')
    expect(at('[data-card="Ks"]')).to_be_focused()
    page.keyboard.press('ArrowDown')
    expect(at('[data-card="Kh"]')).to_be_focused()
    page.keyboard.press('Enter')
    expect(at('#heroSlots button').last).to_have_attribute('data-suit', 'h')
    page.keyboard.press('Backspace')
    expect(at('#heroSlots button')).to_have_count(1)
    at('#resetButton').click()
    expect(at('#heroSlots button')).to_have_count(0)
    print('PASS: all four prints loaded, 52 rank hit targets and keyboard entry', flush=True)


def check_opening_deal(page, expect):
    # Stop the opening animation partway through. The finger should keep
    # the pressed card even if the fan finishes opening before release.
    page.add_init_script("""document.addEventListener('pointerdown', event => {
        window.pressedCard = event.target.closest('[data-card]')?.dataset.card;
    }, true);""")
    page.emulate_media(reduced_motion='no-preference')
    page.reload(wait_until='domcontentloaded')
    point = page.evaluate("""() => {
        const leaves = [...document.querySelectorAll('.leaf')];
        for (const leaf of leaves) {
            for (const animation of leaf.getAnimations()) {
                animation.pause();
                animation.currentTime = 180;
            }
        }
        const rect = leaves[2].querySelector('.corner').getBoundingClientRect();
        return [rect.x + rect.width/2, rect.y + rect.height/2];
    }""")
    page.mouse.click(*point, delay=60)
    pressed = page.evaluate('window.pressedCard')
    assert pressed
    expect(page.locator('#heroSlots button')).to_have_attribute('data-rank', pressed[0])
    page.emulate_media(reduced_motion='reduce')
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#deckGrid button')).to_have_count(13)
    assert not page.locator('.leaf').evaluate_all("leaves => leaves.some(el => el.getAnimations().length)")


def check_rotation(page, expect):
    """All ranks must stay reachable as two phone rows become a single arc."""
    original = page.viewport_size
    portrait = {'width': 390, 'height': 844}
    landscape = {'width': 844, 'height': 390}
    page.mouse.move(1, 1)
    page.set_viewport_size(portrait)
    check_layout(page)
    page.emulate_media(reduced_motion='no-preference')
    expect(page.locator('html')).to_have_attribute('data-motion', 'on')
    for size in (landscape, portrait):
        page.set_viewport_size(size)
        # Sample the beginning of any transition, before Playwright's normal
        # stability checks would hide overlapping or offscreen ranks.
        page.locator('.leaf').evaluate_all("""leaves => {
            for (const leaf of leaves) {
                for (const animation of leaf.getAnimations()) {
                    animation.pause();
                    animation.currentTime = 30;
                }
            }
        }""")
        check_layout(page)
        page.evaluate('document.getAnimations().forEach(animation => animation.finish())')
    page.emulate_media(reduced_motion='reduce')
    expect(page.locator('html')).to_have_attribute('data-motion', 'off')
    page.set_viewport_size(original)
    print('PASS: all ranks accessible on rotation in both directions with motion on', flush=True)


def suit(page, code):
    page.locator(f'#suitSwitch [data-suit="{code}"]').click()


def pick(page, code):
    if page.locator('#deckGrid').get_attribute('data-suit') != code[1]:
        suit(page, code[1])
    page.locator(f'[data-card="{code}"]').click()


def library(page):
    page.locator('#libraryButton').click()


def example(page, index):
    library(page)
    page.locator(f'[data-example="{index}"]').click()


def check_picker(page, expect, posts):
    at = page.locator
    assert not posts
    expect(at('input:visible, select:visible')).to_have_count(0)
    expect(at('#suitSwitch button:visible')).to_have_count(4)
    expect(at('#deckGrid button:visible')).to_have_count(13)
    expect(at('#equityButton')).to_be_disabled()
    pick(page, 'As')
    expect(at('[data-card="As"]')).to_be_disabled()
    pick(page, 'Ks')
    expect(at('#equityButton')).to_be_enabled()
    assert not posts, 'Cards must stay local until the user requests analysis'
    at('#equityButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=75000)
    assert len(posts) == 1 and posts[0]['hero_cards'] == ['AS', 'KS']
    assert posts[0]['board'] == [] and posts[0]['num_opponents'] == 1
    assert 'pot_size' not in posts[0]
    equity = at('#actionValue').inner_text()

    # Editing is tentative until a card changes. Returning keeps the same sample.
    at('#heroSlots button').first.click()
    expect(at('#resultBanner')).to_be_hidden()
    page.keyboard.press('Escape')
    expect(at('#resultBanner')).to_be_visible()
    at('#editCards').click()
    at('#cancelEdit').click()
    at('#addBoard').click()
    at('#undoCard').click()
    expect(at('#actionValue')).to_have_text(equity)
    assert len(posts) == 1

    # Tentative stake or opponent changes must not silently change a result.
    at('#wagerButton').click()
    expect(at('#price input:visible')).to_have_count(2)
    at('#potInput').fill('512.25')
    page.keyboard.press('Escape')
    expect(at('#potInput')).to_have_value('100')
    expect(at('#actionValue')).to_have_text(equity)
    at('#conditionsButton').click()
    at('#more').click()
    at('#rangeInput').fill('TT+,AQs+')
    page.keyboard.press('Escape')
    expect(at('#numOpponentsInput')).to_have_value('1')
    expect(at('#rangeInput')).to_have_value('')
    expect(at('#actionValue')).to_have_text(equity)
    at('#wagerButton').click()
    at('#toCallInput').fill('501')
    at('#recommendButton').click()
    expect(at('#price .drawer-error')).to_be_visible()
    at('#onlyEquity').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    expect(at('#toCallInput')).to_have_value('10')
    assert 'to_call' not in posts[-1]
    expect(at('#actionValue')).to_have_text(equity)

    # Adding cards advances the street without ever asking for a street.
    at('#addBoard').click()
    for n, card in enumerate(['Qs','Js','2h','9d','8c'], 1):
        pick(page, card)
        expect(at('#boardSlots button')).to_have_count(n)
        if n < 3:
            expect(at('#equityButton')).to_be_disabled()
        else:
            expect(at('#equityButton')).to_be_enabled()
        if n == 3:
            expect(at('#stageValue')).to_have_text('翻牌')
        if n == 4:
            expect(at('#stageValue')).to_have_text('转牌')
    expect(at('#stageValue')).to_have_text('河牌')
    expect(at('#deckGrid button:enabled')).to_have_count(0)
    at('#boardSlots button').first.click()
    expect(at('#equityButton')).to_be_disabled()
    pick(page,'Th')
    expect(at('#boardSlots button').first).to_have_attribute('data-rank', 'T')
    at('#undoCard').click()
    expect(at('#boardSlots button').first).to_have_attribute('data-rank', 'Q')
    for slot in at('#heroSlots button, #boardSlots button').all():
        slot.click()
        expect(slot).to_have_attribute('data-selected', 'true')
        expect(at('#equityButton')).to_be_disabled()
        at('#undoCard').click()
        expect(at('#equityButton')).to_be_enabled()
    at('#heroSlots button').first.click()
    expect(at('[data-card="Qs"]')).to_be_disabled()
    at('#undoCard').click()
    at('#wagerButton').click()
    at('#potInput').fill('74.25')
    at('#toCallInput').fill('12.25')
    at('#recommendButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    assert posts[-1]['street'] == 'RIVER' and posts[-1]['to_call'] == 12.25
    assert posts[-1]['board'] == ['QS','JS','2H','9D','8C']
    at('#newHand').click()
    expect(at('#heroSlots [data-filled=true]')).to_have_count(0)
    expect(at('#potInput')).to_have_value('100')
    print('PASS: first equity in three clicks, draft rollback, automatic streets, swap and undo', flush=True)


def check_studio(page, expect, posts):
    at = page.locator
    at('#heroExample').click()
    expect(at('#resultBanner')).to_be_visible(timeout=75000)
    expect(at('#candidateTable')).to_be_hidden()
    at('#fullReport > summary').click()
    expect(at('#candidateTable')).to_be_visible()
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
    expect(at('.runout-selected')).to_have_text('10♠')
    at('#heroSlots button').first.click()
    at('#cancelEdit').click()
    expect(at('#runoutReport')).to_be_visible()
    expect(at('[data-runout="Ts"]')).to_have_attribute('aria-pressed', 'true')
    at('[data-runout="Ts"]').focus()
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
    at('#equityButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    assert posts[-1]['previous_actions'][0]['amount'] == 25
    assert 'PRIVATE-NOTE' not in json.dumps(posts)
    library(page)
    at('#saveSituation').click()
    at('[data-example="3"]').click()
    expect(at('#continuingCount')).to_contain_text('continue')
    at('#equityButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    at('#fullReport > summary').click()
    expect(at('.sensitivity-body')).to_contain_text('continuing range')
    library(page)
    at('#loadSituation').click()
    at('#conditionsButton').click()
    at('#responseSetup > summary').click()
    at('#opponentInlineBtn').click()
    expect(at('#opNotesInput')).to_have_value('PRIVATE-NOTE')
    expect(at('#opActionAmount')).to_have_value('25')
    page.keyboard.press('Escape')
    expect(at('#conditionsButton')).to_be_focused()
    library(page)
    at('#deleteSituation').click()
    page.keyboard.press('Escape')
    at('#conditionsButton').click()
    at('details:has(> .calculation-settings) > summary').click()
    at('#methodSelect').select_option('monte_carlo')
    at('#iterationSelect').select_option('2000')
    at('#applyConditions').click()
    at('#wagerButton').click()
    at('#onlyEquity').click()
    expect(at('#equityReport')).to_contain_text('2,000', timeout=65000)
    expect(at('#equityReport')).to_contain_text('95%')
    expect(at('#candidateTable')).to_have_count(0)
    expect(at('#reportTabs')).to_be_hidden()
    at('#conditionsButton').click()
    at('#rangeInput').fill('AA,KK,AAs')
    at('#applyConditions').click()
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
    at('#applyConditions').click()
    at('#langToggle').click()
    print('PASS: exact and simulated reports, conditional equity, EV controls, keyboard, saved situations', flush=True)


def check_replay(page, expect, posts):
    at = page.locator
    before = len(posts)
    library(page)
    at('#historyFile').set_input_files(HAND)
    expect(at('#replayStep option')).to_have_count(4)
    expect(at('#library')).to_be_hidden()
    expect(at('#boardSlots [data-filled=true]')).to_have_count(0)
    assert len(posts) == before, 'Raw file was posted'
    at('#replayNext').click()
    expect(at('#boardSlots [data-filled=true]')).to_have_count(3)
    at('#equityButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    assert posts[-1]['board'] == ['9S', '8S', '7S']
    assert not {'viewer', 'room', 'players', 'history_text', 'payouts'}.intersection(posts[-1])
    at('#replayPrev').click()
    at('#wagerButton').click()
    at('#potInput').fill('77')
    at('#recommendButton').click()
    expect(at('#resultBanner')).to_be_visible(timeout=65000)
    expect(at('#replayNote')).to_contain_text('手动练习')
    at('#replayRestore').click()
    expect(at('#potInput')).to_have_value('15')
    expect(at('#heroBetInput')).to_have_value('5')
    raw = json.loads(HAND.read_text())
    raw['decisions'][0]['situation']['side_pot'] = True
    library(page)
    at('#historyFile').set_input_files({
        'name': 'side.json', 'mimeType': 'application/json', 'buffer': json.dumps(raw).encode()
    })
    expect(at('#recommendButton')).to_be_disabled()
    expect(at('#wagerButton')).to_be_hidden()
    at('#heroSlots button').first.click()
    at('#cancelEdit').click()
    expect(at('.review-head')).to_be_visible()
    expect(at('#recommendButton')).to_be_disabled()
    expect(at('#heroBetInput')).to_have_value('5')
    library(page)
    at('#saveSituation').click()
    at('[data-example="2"]').click()
    expect(at('#recommendButton')).to_be_enabled()
    library(page)
    at('#loadSituation').click()
    expect(at('#recommendButton')).to_be_disabled()
    example(page, 4)
    at('#equityButton').click()
    expect(at('#actionValue')).to_have_text('33.33%', timeout=65000)
    expect(at('.outcomes > div').nth(1)).to_contain_text('100.00%')
    example(page, 2)
    at('#equityButton').click()
    expect(at('#actionValue')).to_have_text('弃牌', timeout=65000)
    at('#fullReport > summary').click()
    expect(at('#candidateTable')).to_be_visible()
    print('PASS: local-only DPoker replay, no future cards, restored side-pot limits, split and fold cases', flush=True)


def check_stale(page, expect):
    held = []
    page.route('**/api/get_recommendation', lambda route: held.append(route))
    page.locator('#wagerButton').click()
    with page.expect_request('**/api/get_recommendation'):
        page.locator('#recommendButton').click()
    expect(page.locator('#loading')).to_be_visible()
    page.locator('#heroSlots button').first.click()
    pick(page, 'As')
    assert len(held) == 1
    held[0].fulfill(status=200, json={'action': 'raise', 'amount': 999, 'expected_value': 999,
                                     'action_distribution': {'raise': 1}})
    page.unroute('**/api/get_recommendation')
    expect(page.locator('#resultBanner')).to_be_hidden()
    expect(page.locator('#loading')).to_be_hidden()
    expect(page.locator('#equityReport')).to_be_hidden()
    page.locator('#equityButton').click()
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
            page.set_default_timeout(12000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('request', lambda req: posts.append(req.post_data_json) if req.method == 'POST' else None)
            if no_storage:
                page.add_init_script("""Object.defineProperty(window, 'localStorage', {
                    get() { throw new DOMException('Blocked', 'SecurityError'); }
                })""")
            page.goto(url, wait_until='domcontentloaded', timeout=75000)
            expect(page.locator('#deckGrid button')).to_have_count(13, timeout=20000)
            page.evaluate('document.fonts.ready')
            check_layout(page)
            return page

        try:
            page = open_page(1440)
            check_opening_deal(page, expect)
            check_rotation(page, expect)
            check_deck(page, expect)
            # A URL hint must never silently persist a different API.
            prompts = []

            def decline(dialog):
                prompts.append(dialog.message)
                dialog.dismiss()

            page.on('dialog', decline)
            page.goto(url.rstrip('/') + '/?api=https%3A%2F%2Fexample.invalid', wait_until='domcontentloaded')
            expect(page.locator('#deckGrid button')).to_have_count(13)
            assert len(prompts) == 1 and 'example.invalid' in prompts[0]
            assert 'api=' not in page.url
            assert page.evaluate("localStorage.getItem('qpds.apiBaseUrl')") is None
            page.locator('#settingsButton').click()
            expect(page.locator('#motionToggle')).to_have_attribute('aria-checked', 'false')
            page.locator('#motionToggle').click()
            expect(page.locator('html')).to_have_attribute('data-motion', 'on')
            page.locator('#motionToggle').click()
            expect(page.locator('html')).to_have_attribute('data-motion', 'off')
            page.keyboard.press('Escape')
            check_picker(page, expect, posts)
            check_studio(page, expect, posts)
            check_replay(page, expect, posts)
            check_stale(page, expect)
            page.close()
            for width, height in ((320, 568), (390, 844), (568, 320), (768, 1024),
                                  (844, 390), (1024, 768), (1440, 900)):
                page = open_page(width, no_storage=width == 320)
                page.set_viewport_size({'width': width, 'height': height})
                if width in (320, 768):
                    page.locator('#langToggle').click()
                check_layout(page)
                if screenshots:
                    wait_for_prints(page)
                    page.screenshot(path=screenshots / f'entry-{width}.png', full_page=True)
                    if width == 1440:
                        for lang in ('zh', 'en'):
                            if lang == 'en':
                                page.locator('#langToggle').click()
                            page.evaluate('document.fonts.ready')
                            page.screenshot(path=screenshots / f'picker-{lang}.png', full_page=True)
                        page.locator('#langToggle').click()
                pick(page, 'As')
                pick(page, 'Ks')
                check_layout(page)
                expect(page.locator('#equityButton')).to_be_in_viewport(ratio=1)
                page.locator('#equityButton').click()
                expect(page.locator('#resultBanner')).to_be_visible(timeout=65000)
                check_layout(page)
                page.locator('#newHand').click()
                page.locator('#heroExample').click()
                expect(page.locator('#resultBanner')).to_be_visible(timeout=65000)
                check_layout(page)
                if screenshots:
                    wait_for_prints(page)
                    page.screenshot(path=screenshots / f'actions-{width}.png', full_page=True)
                    if width == 1440:
                        for lang in ('zh', 'en'):
                            if lang == 'en':
                                page.locator('#langToggle').click()
                            page.evaluate('document.fonts.ready')
                            page.screenshot(path=screenshots / f'workspace-{lang}.png', full_page=True)
                page.locator('#fullReport > summary').click()
                expect(page.locator('#candidateTable')).to_be_visible()
                page.locator('#runoutTab').click()
                expect(page.locator('.runout-detail')).to_be_visible()
                check_layout(page)
                if screenshots:
                    page.screenshot(path=screenshots / f'runouts-{width}.png')
                page.locator('#newHand').click()
                expect(page.locator('#resultBanner')).to_be_hidden()
                expect(page.locator('#heroSlots [data-filled=true]')).to_have_count(0)
                for card in ('As', 'Ks', 'Qs'):
                    pick(page, card)
                expect(page.locator('#equityButton')).to_be_disabled()
                page.locator('#undoCard').click()
                expect(page.locator('[data-card="Qs"]')).to_be_enabled()
                expect(page.locator('#equityButton')).to_be_enabled()
                page.close()
            assert not errors, errors
            print('PASS: seven responsive layouts, storage denied, card selection and reset, no page errors')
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
