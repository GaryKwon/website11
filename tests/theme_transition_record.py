from pathlib import Path
from playwright.sync_api import sync_playwright
from reference_qa import inline
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'tests'/'theme-transition'/'video'; FOLDER.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    context=browser.new_context(viewport={'width':1024,'height':768},device_scale_factor=1,record_video_dir=str(FOLDER),record_video_size={'width':1024,'height':768})
    page=context.new_page()
    page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
    page.set_content(inline(),wait_until='domcontentloaded',timeout=50000)
    page.wait_for_timeout(650)
    page.evaluate("document.querySelector('[data-theme-set=light]').click()")
    page.wait_for_timeout(2400)
    page.evaluate("document.querySelector('.reference-theme-button').click()")
    page.wait_for_timeout(2400)
    page.close()
    context.close()
    browser.close()
    print('recorded',flush=True)
