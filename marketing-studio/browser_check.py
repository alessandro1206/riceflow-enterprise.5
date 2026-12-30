import tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import webserver as s

with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
    s.studio.OUT=Path(d)
    s.cloud_ai.configured=lambda:True
    s.cloud_ai.generate=lambda brief:'NASKAH '+brief['judul']
    http=s.make_server(s.HOST,s.PORT,s.app,threaded=True)
    threading.Thread(target=http.serve_forever,daemon=True).start()
    browser=p.chromium.launch()
    try:
        for width in (1440,820,390):
            page=browser.new_page(viewport={'width':width,'height':910})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('dialog',lambda x:x.accept())
            page.goto(s.URL)
            expect(page.locator('#board')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.screenshot(path=f'dashboard-{width}.png',full_page=True)
            page.locator('[data-idea="1"]').click()
            expect(page.locator('#gaya')).to_have_value('Lucu')
            expect(page.locator('#mode')).to_have_value('online')
            page.wait_for_function("document.querySelector('#picture').naturalWidth>0")
            page.locator('#generate').click()
            expect(page.locator('#text')).to_have_value('NASKAH Tim sambal atau kecap?')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.locator('#poster').click()
            expect(page.locator('#links a').first).to_be_visible()
            page.locator('#library').click()
            expect(page.locator('article').first).to_be_visible()
            page.locator('#home').click()
            expect(page.locator('#posters')).not_to_have_text('0')
            assert not errors,errors
            page.close()
    finally:
        browser.close()
        http.shutdown()
