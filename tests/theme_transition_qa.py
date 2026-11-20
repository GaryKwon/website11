"""Playwright verification of black ↔ white card morphing and app regressions."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from reference_qa import inline
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'tests'/'theme-transition'
OUT.mkdir(parents=True,exist_ok=True)

def run():
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
        page=browser.new_page(viewport={'width':1448,'height':1086}, device_scale_factor=1, accept_downloads=True)
        page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
        errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
        page.set_content(inline(),wait_until='domcontentloaded',timeout=45000)
        page.wait_for_timeout(350)
        assert page.locator('body').evaluate('(e)=>e.classList.contains("home-active")')
        assert page.locator('.gallery-card').count()==4
        print('dark home: 4 cards',flush=True)
        page.screenshot(path=str(OUT/'01-black.png'))
        page.locator('[data-theme-set="light"]').first.click()
        page.wait_for_timeout(140)
        assert page.locator('.theme-morph-card').count()==4,'moving shared cards missing'
        initial=page.locator('.theme-morph-card').first.bounding_box()
        assert initial and initial['y']>0
        print('dark->light: 4 animated shared elements',initial,flush=True)
        # Avoid screencapture while expensive canvas compositing is in flight
        page.wait_for_timeout(350)
        mid=page.locator('.theme-morph-card').first.bounding_box()
        print('mid card y=',mid['y'],'initial=',initial['y'],flush=True)
        assert mid['y']>initial['y']+65,'cards did not spring downward'
        translucent=page.locator('.theme-morph-card').first.locator('.morph-card-face-light').evaluate('(e)=>+getComputedStyle(e).opacity')
        assert translucent>.005,f'light material never appeared {translucent}'
        # Mid-transition checked through live positions/opacities, not a static image
        page.wait_for_function("document.querySelectorAll('.theme-morph-card').length===0",timeout=9000)
        assert page.locator('.theme-morph-card').count()==0,'transition leftovers'
        assert page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        assert page.locator('.reference-card').count()==4
        assert page.locator('.reference-hero-art').evaluate('(e)=>e.complete&&e.naturalWidth===1448')
        page.screenshot(path=str(OUT/'04-white.png'))
        print('dark->light complete',flush=True)
        # reverse direction tests move upward and fade to dark canvas art
        page.locator('.reference-theme-button').click()
        page.wait_for_timeout(140)
        assert page.locator('.theme-morph-card').count()==4
        y1=page.locator('.theme-morph-card').first.bounding_box()['y']
        page.wait_for_timeout(360)
        y2=page.locator('.theme-morph-card').first.bounding_box()['y']
        assert y2<y1-65,f'reverse transition did not rise: {y1} {y2}'
        # Mid-transition checked through live positions
        page.wait_for_function("document.querySelectorAll('.theme-morph-card').length===0",timeout=9000)
        assert page.locator('.theme-morph-card').count()==0
        assert not page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        page.screenshot(path=str(OUT/'06-back-to-black.png'))
        # All core engines still navigable and the exit route still works.
        for engine in ['kinetic','particles','posters','algorithms']:
            page.locator('.gallery-card[data-open-engine="'+engine+'"]').click()
            page.wait_for_timeout(1020)
            assert page.evaluate('window.motionLab.mode')==engine
            assert not page.locator('body').evaluate('(e)=>e.classList.contains("home-active")')
            page.locator('#homeBtn').click()
            page.wait_for_timeout(1020)
            assert page.locator('body').evaluate('(e)=>e.classList.contains("home-active")')
        print('all four engines preserved',flush=True)
        # Test tablet/mobile both directions without overflow.
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(140)
        page.locator('[data-theme-set="light"]').first.click()
        page.wait_for_timeout(140)
        assert page.locator('.theme-morph-card').count()==4
        page.wait_for_function("document.querySelectorAll('.theme-morph-card').length===0",timeout=9000)
        assert page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        assert page.locator('.legacy-light-home').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth')<=390
        page.screenshot(path=str(OUT/'07-mobile-white.png'),full_page=True)
        page.locator('.light-header-btn[data-theme-set="dark"]').click()
        page.wait_for_function("document.querySelectorAll('.theme-morph-card').length===0",timeout=9000)
        assert not page.locator('body').evaluate('(e)=>e.classList.contains("light")')
        assert page.evaluate('document.documentElement.scrollWidth')<=390
        page.screenshot(path=str(OUT/'08-mobile-black.png'),full_page=True)
        assert not errs, errs
        print('mobile both themes and JS errors',len(errs),flush=True)
        browser.close()

if __name__=='__main__':run()
