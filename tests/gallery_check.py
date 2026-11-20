"""Browser QA for the dark gallery and native spring transitions."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_check import make_html
import json
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1,accept_downloads=True)
    page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(make_html(),wait_until='load',timeout=15000)
    page.wait_for_timeout(1000)
    assert page.locator('body').evaluate('(el)=>el.classList.contains("home-active")')
    assert page.locator('.gallery-card').count()==4
    print('HOME visible',page.locator('#gallery').is_visible(),'cards',page.locator('.gallery-card').count())
    print('HOME artwork pixels',page.locator('[data-preview=kinetic]').evaluate('(c)=>{let d=c.getContext("2d").getImageData(0,0,c.width,c.height).data; return Array.from(d).filter((v,i)=>i%4===3&&v>0).length}'))
    page.screenshot(path=str(ROOT/'tests/gallery-1440.png'),full_page=True)
    card=page.locator('[data-open-engine="kinetic"]')
    card.hover()
    page.wait_for_timeout(500)
    print('CARD HOVER transform',card.evaluate('(el)=>getComputedStyle(el).transform'))
    card.click()
    page.wait_for_timeout(100)
    assert page.locator('.card-portal').count()==1, 'Spring morph overlay did not appear'
    page.wait_for_timeout(850)
    assert page.locator('#workspace').is_visible()
    assert page.locator('body').evaluate('(el)=>!el.classList.contains("home-active")')
    assert page.locator('#pageTitle').inner_text()=='KINETIC TYPE'
    assert page.locator('.card-portal').count()==0
    print('CARD -> KINETIC',page.url)
    for name in ['particles','posters','algorithms']:
        page.locator(f'#nav [data-engine="{name}"]').click()
        page.wait_for_timeout(110)
        assert page.locator('#workspace').is_visible()
        print('ENGINE',name,page.locator('#pageTitle').inner_text(),'controls',page.locator('#inspectorControls button').count())
    page.locator('#homeBtn').click()
    page.wait_for_timeout(1000)
    assert page.locator('#gallery').is_visible()
    assert page.locator('.card-portal').count()==0
    assert page.locator('.gallery-card.is-active').count()==1, 'Last active card was not highlighted'
    print('BACK -> HOME success, active card highlighted')
    page.locator('[data-open-engine="posters"]').click()
    page.wait_for_timeout(940)
    with page.expect_download(timeout=10000) as info:page.locator('#exportBtn').click()
    print('EXPORT',info.value.suggested_filename)
    page.locator('#homeBtn').click();page.wait_for_timeout(950)
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(500)
    page.screenshot(path=str(ROOT/'tests/gallery-mobile-390.png'),full_page=True)
    scroll=page.evaluate('document.documentElement.scrollWidth');print('MOBILE scrollWidth',scroll,'viewport',390)
    assert scroll<=390,scroll
    print('ERRORS',json.dumps(errors,ensure_ascii=False))
    assert not errors
    browser.close()
