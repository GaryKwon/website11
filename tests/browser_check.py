"""Browser smoke test through a fully inlined document for restricted network environments.
Uses source HTML/CSS and the identical generated offline JS bundle.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
def make_html():
    s=(ROOT/'index.html').read_text()
    s=s.replace('<link rel="stylesheet" href="./styles.css" />','<style>'+(ROOT/'styles.css').read_text()+'</style>')
    s=s.replace('<script src="./js/app.bundle.js"></script>','<script>'+(ROOT/'js/app.bundle.js').read_text()+'</script>')
    return s

def main():
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-gpu'])
        page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
        page.add_init_script("""Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});""")
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(make_html(),wait_until='load',timeout=15000)
        page.wait_for_timeout(700)
        page.locator('[data-open-engine=kinetic]').click()
        page.wait_for_timeout(750)
        print('APP',page.title(),'nav=',page.locator('[data-engine]').count(),'canvas=',page.locator('canvas').count())
        for name in ['kinetic','particles','posters','algorithms']:
            page.locator(f'[data-engine="{name}"]').click()
            page.wait_for_timeout(400)
            print('ENGINE',name,'heading=',page.locator('#pageTitle').inner_text(),'inspector=',len(page.locator('#inspectorControls').inner_text()),'errors=',errors[-2:])
            page.screenshot(path=str(ROOT/f'tests/{name}-1440.png'),full_page=True)
            if name=='kinetic':
                page.locator('[data-kin-preset="6"]').click();page.locator('#kinSize').fill('100');page.wait_for_timeout(160)
            if name=='particles':
                page.locator('#parPreset').select_option('1');page.wait_for_timeout(160)
            if name=='posters':
                page.locator('#posGenerate').click();page.locator('#posStyle').select_option('14');page.wait_for_timeout(160)
            if name=='algorithms':
                page.locator('#algoNext').click();page.locator('[data-algo-category="Graph"]').click();page.locator('#algoGraph').select_option('Dijkstra');page.locator('[data-algo-category="Grid"]').click();page.locator('#gridMaze').click();page.locator('[data-algo-category="Data Structures"]').click();page.locator('#dsInsert').click()
        # Verify a full inter-engine graphics transfer and a real downloadable PNG.
        page.locator('[data-engine="kinetic"]').click()
        page.wait_for_timeout(170)
        page.locator('#sendToPoster').click()
        assert page.locator('#pageTitle').inner_text()=='POSTER MACHINE'
        assert page.locator('#posLayer option').count()>=4, 'Transferred image layer missing'
        print('TRANSFER confirmed: Kinetic Type → Poster Machine')
        with page.expect_download(timeout=15000) as info:
            page.locator('#exportBtn').click()
        d=info.value
        assert d.suggested_filename.endswith('.png'),d.suggested_filename
        print('PNG EXPORT confirmed:',d.suggested_filename)
        with page.expect_download(timeout=15000) as jpg_info:
            page.locator('#posJpg').click()
        assert jpg_info.value.suggested_filename.endswith('.jpg')
        print('JPG EXPORT confirmed:',jpg_info.value.suggested_filename)
        for idx in range(24):
            page.locator(f'[data-engine="{["kinetic","particles","posters","algorithms"][idx%4]}"]').click()
        page.wait_for_timeout(320)
        assert not errors,'Runtime exceptions during engine switching'
        print('STRESS TEST: 24 engine switches without page errors')
        print('ERRORS',json.dumps(errors,indent=2))
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(500)
        page.screenshot(path=str(ROOT/'tests/mobile-390.png'),full_page=True)
        print('MOBILE width:',page.evaluate('document.documentElement.scrollWidth'),'viewport:',page.evaluate('window.innerWidth'))
        browser.close()
        if errors:raise SystemExit('JS errors: '+str(errors))
if __name__=='__main__':main()
