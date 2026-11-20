"""Real-browser test of material twins, spring interactions, theme morph and editor links."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from reference_qa import inline
import base64
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'tests'/'interactive-v16'; OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    page=browser.new_page(viewport={'width':1448,'height':1086},device_scale_factor=1,accept_downloads=True)
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    markup=inline()
    for asset in (ROOT/'assets/dark').glob('*.webp'):
        uri='data:image/webp;base64,'+base64.b64encode(asset.read_bytes()).decode()
        markup=markup.replace('./assets/dark/'+asset.name,uri)
    page.set_content(markup,wait_until='domcontentloaded',timeout=50000)
    page.set_default_timeout(8000)
    page.wait_for_timeout(650)
    print('loaded',flush=True)
    assert page.locator('.gallery-card .dark-material-icon').count()==4; print('icons nodes',flush=True)
    assert page.locator('.gallery-card .dark-material-icon').evaluate_all('(imgs)=>imgs.every(i=>i.complete&&i.naturalWidth>0)'), 'material assets missing'
    assert page.locator('.gallery-card .card-art canvas').first.is_hidden(),'old dark icons still visible'
    page.screenshot(path=str(OUT/'black-new-icons.png'),full_page=True);print('screenshot dark',flush=True)
    card=page.locator('.gallery-card').first
    bounds=card.bounding_box();page.mouse.move(bounds['x']+bounds['width']*.45,bounds['y']+bounds['height']*.30);page.wait_for_timeout(400)
    icon=card.locator('.dark-material-icon')
    tilt=icon.evaluate('(img)=>getComputedStyle(img).transform')
    assert tilt!='none','icon tilt missing'
    page.mouse.click(720,148)
    page.wait_for_timeout(100)
    assert page.locator('.gallery-pointer-wave').count()>=1,'ambient ripple not found'
    page.locator('#localStatusBtn').click()
    assert page.locator('#referenceInfo').evaluate('(el)=>el.open')
    page.locator('#referenceInfoClose').click()
    page.locator('#galleryBrand').evaluate('(el)=>el.click()');page.wait_for_timeout(120)
    page.keyboard.press('t');page.wait_for_timeout(170);print('transition started',flush=True)
    assert page.locator('body.light').count()==1
    assert page.locator('.theme-morph-card').count()==4
    faces=page.locator('.theme-morph-card .dark-material-icon')
    assert faces.count()==4, 'transition missing black material icons'
    page.wait_for_function('document.querySelectorAll(".theme-morph-card").length===0',timeout=10000)
    assert page.locator('.reference-card').count()==4
    page.screenshot(path=str(OUT/'white-reference.png'),full_page=True)
    page.locator('[data-ref-action="how"]').click()
    assert page.locator('#referenceInfo').evaluate('(el)=>el.open')
    page.locator('#referenceInfoClose').click()
    page.locator('[data-ref-action="products"]').evaluate('(el)=>el.click()')
    assert page.locator('.reference-card.attention').count()==4
    page.locator('.reference-card[data-open-engine="posters"]').evaluate('(el)=>el.click()')
    page.wait_for_timeout(1000)
    assert page.locator('#pageTitle').inner_text()=='POSTER MACHINE'
    section=page.locator('#inspectorControls .section').first
    section.locator('.section-title').click()
    assert section.evaluate('(el)=>el.classList.contains("is-collapsed")')
    section.locator('.section-title').click()
    assert section.locator('.section-title').get_attribute('aria-expanded')=='true'
    with page.expect_download(timeout=15000) as info:page.locator('#exportBtn').click()
    assert info.value.suggested_filename.endswith('.png')
    page.keyboard.press('Escape');page.wait_for_timeout(1000)
    assert page.locator('body.home-active').count()==1
    page.keyboard.press('t');page.wait_for_function('!document.body.classList.contains("light")',timeout=5000)
    page.wait_for_function('document.querySelectorAll(".theme-morph-card").length===0',timeout=12000)
    page.keyboard.press('2');page.wait_for_timeout(1000)
    assert page.locator('#pageTitle').inner_text()=='PARTICLE WORLD'
    page.keyboard.press('Escape');page.wait_for_timeout(1000)
    assert page.locator('body.home-active').count()==1
    for key,title in [('1','KINETIC TYPE'),('3','POSTER MACHINE'),('4','ALGORITHM ARENA')]:
        page.keyboard.press(key);page.wait_for_timeout(900)
        assert page.locator('#pageTitle').inner_text()==title
        assert page.locator('#inspectorControls .section-title').count()>0
        page.keyboard.press('Escape');page.wait_for_timeout(950)
        assert page.locator('body.home-active').count()==1
    print('All four engines accessible by keyboard',flush=True)
    print('DESKTOP OK, black icons, hover, ripple, modal, material morph, poster export, keyboard',flush=True)
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(400)
    page.screenshot(path=str(OUT/'black-mobile.png'),full_page=True)
    page.locator('[data-theme-set="light"]').first.evaluate('(el)=>el.click()')
    page.wait_for_function('document.querySelectorAll(".theme-morph-card").length===0',timeout=12000)
    page.screenshot(path=str(OUT/'white-mobile.png'),full_page=True)
    assert page.evaluate('document.documentElement.scrollWidth')<=390
    assert not errors,errors
    print('MOBILE OK; errors',json.dumps(errors),flush=True)
    browser.close()
