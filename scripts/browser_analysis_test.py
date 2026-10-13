"""Local QPDS browser regression: stale responses must not describe a new hand.
Requires the API/frontend on localhost:8080 and Playwright with Chromium.
"""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
    page=browser.new_page(viewport={'width':1280,'height':1000})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://localhost:8080/');page.wait_for_load_state('networkidle')
    page.locator('.practice > summary').click();page.locator('#practiceExample').select_option('2')
    held=[]
    page.route('**/api/get_recommendation',lambda route:held.append(route))
    page.locator('#recommendButton').click()
    page.wait_for_timeout(100)
    assert len(held)==1
    page.locator('#potInput').fill('200')
    held[0].fulfill(status=200,json={'action':'raise','amount':999,'expected_value':999,'action_distribution':{'raise':1}})
    page.wait_for_timeout(100)
    expect(page.locator('#resultBanner')).to_be_hidden()
    page.unroute('**/api/get_recommendation')
    page.locator('#practiceExample').select_option('2')
    page.locator('#recommendButton').click()
    expect(page.locator('#actionValue')).to_have_text('弃牌',timeout=60000)
    expect(page.locator('#candidateTable')).to_be_visible()
    assert not errors,errors
    print('PASS: changed input invalidates pending analysis; fresh numeric regression remains correct')
    browser.close()
