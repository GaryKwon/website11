"""Offline, pixel-reference browser QA. Validates real controls over artwork, not a static mockup."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def inline():
    html=(ROOT/'index.html').read_text()
    html=html.replace('<link rel="stylesheet" href="./styles.css" />','<style>'+(ROOT/'styles.css').read_text()+'</style>')
    html=html.replace('<script src="./js/app.bundle.js"></script>','<script>'+(ROOT/'js/app.bundle.js').read_text()+'</script>')
    for path in (ROOT/'assets/reference').iterdir():
        if path.suffix.lower() not in ('.png','.webp'):continue
        kind=path.suffix[1:].lower()
        uri='data:image/'+kind+';base64,'+base64.b64encode(path.read_bytes()).decode()
        html=html.replace('./assets/reference/'+path.name,uri)
    return html

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
        page=browser.new_page(viewport={'width':1448,'height':1086},device_scale_factor=1,accept_downloads=True)
        page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)}}});")
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(inline(),wait_until='domcontentloaded',timeout=40000)
        assert page.locator('body').evaluate('(e)=>e.classList.contains("home-active")')
        assert page.locator('.gallery-card').count()==4
        page.locator('[data-theme-set="light"]').first.click()
        page.wait_for_timeout(400)
        assert page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        assert page.locator('.reference-hero-art').evaluate('(e)=>e.complete&&e.naturalWidth===1448')
        assert page.locator('.reference-card').count()==4
        page.screenshot(path=str(ROOT/'tests/reference-final-desktop.png'),full_page=True)
        # Real nav hotspot opens a real dialog.
        page.locator('[data-ref-action="how"]').click()
        assert page.locator('#referenceInfo').evaluate('(e)=>e.open')
        assert page.locator('#referenceInfoTitle').inner_text()=='HOW MOTION LAB WORKS'
        page.locator('#referenceInfoClose').click()
        assert not page.locator('#referenceInfo').evaluate('(e)=>e.open')
        page.locator('#referenceGetStarted').click()
        page.wait_for_timeout(250)
        # Click an actual sprite card. Its interactive origin remains distinct from the reference image.
        card=page.locator('.reference-card[data-open-engine="particles"]')
        card.hover()
        page.wait_for_timeout(350)
        assert card.evaluate('(e)=>getComputedStyle(e).transform')!='none'
        card.click()
        page.wait_for_timeout(960)
        assert page.locator('#pageTitle').inner_text()=='PARTICLE WORLD'
        assert not page.locator('body').evaluate('(e)=>e.classList.contains("home-active")')
        page.locator('#homeBtn').click()
        page.wait_for_timeout(960)
        assert page.locator('.reference-card.is-active').count()==1
        assert page.locator('#gallery').is_visible()
        # Ensure every one of the four modules is accessible from reference cards.
        for module,title in [('kinetic','KINETIC TYPE'),('particles','PARTICLE WORLD'),('posters','POSTER MACHINE'),('algorithms','ALGORITHM ARENA')]:
            page.locator('.reference-card[data-open-engine="'+module+'"]').click()
            page.wait_for_timeout(960)
            assert page.locator('#pageTitle').inner_text()==title,(module,page.locator('#pageTitle').inner_text())
            if module=='posters':
                with page.expect_download(timeout=15000) as info:
                    page.locator('#exportBtn').click()
                assert info.value.suggested_filename.endswith('.png')
            page.locator('#homeBtn').click()
            page.wait_for_timeout(960)
        page.locator('.reference-theme-button').click()
        page.wait_for_timeout(200)
        assert not page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        assert page.locator('.gallery-card').first.is_visible()
        # At mobile size the semantic HTML version is shown, not a distorted tiny screenshot.
        page.set_viewport_size({'width':390,'height':844})
        page.locator('[data-theme-set="light"]').first.click()
        page.wait_for_timeout(500)
        assert page.locator('.reference-stage').is_hidden()
        assert page.locator('.legacy-light-home').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth')<=390
        page.screenshot(path=str(ROOT/'tests/reference-final-mobile.png'),full_page=True)
        assert errors==[],errors
        print('PASS: reference scene, four card workspaces, spring hover, dialog, export, theme and mobile')
        print('PASS: browser JavaScript errors 0')
        browser.close()
