from pathlib import Path
import base64,sys,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'tests'/'masthead-captures';OUT.mkdir(exist_ok=True)
sys.path.insert(0,str(ROOT/'tests'))
from reference_qa import inline
html=inline()
for directory in ['assets/dark','assets/header']:
 for img in (ROOT/directory).glob('*'):
  if img.suffix not in ['.webp','.png']:continue
  mt='image/webp' if img.suffix=='.webp' else 'image/png'
  html=html.replace('./'+directory+'/'+img.name,f'data:{mt};base64,'+base64.b64encode(img.read_bytes()).decode())
errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
 page=browser.new_page(viewport={'width':1448,'height':1086},device_scale_factor=1,accept_downloads=True)
 page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html,wait_until='domcontentloaded',timeout=50000)
 page.wait_for_timeout(700)
 assert page.evaluate('!!window.motionLab')
 assert 'MOTION' in page.locator('.gallery-header').inner_text() and 'LAB' in page.locator('.gallery-header').inner_text()
 assert page.locator('.gallery-header-right').count()==0
 assert page.locator('.home-theme-switch').is_visible()
 page.screenshot(path=str(OUT/'01-black-home.png'),full_page=True,timeout=30000,animations='disabled')
 print('Black home screenshot OK',flush=True)
 page.locator('[data-theme-set="light"]').first.click()
 page.wait_for_function('document.body.classList.contains("light") && document.querySelectorAll(".theme-morph-card").length===0',timeout=12000)
 page.wait_for_timeout(250)
 assert page.locator('.reference-navbar').count()==0
 assert page.locator('.reference-get-started').count()==0
 assert page.locator('.reference-clean-navigation').is_visible()
 assert page.locator('.home-theme-switch').is_visible()
 assert not page.locator('.reference-theme-button').count()
 page.screenshot(path=str(OUT/'02-white-home.png'),full_page=True,timeout=30000,animations='disabled')
 print('White home screenshot OK',flush=True)
 for mode,filename,title in [('kinetic','03-kinetic-type.png','KINETIC TYPE'),('particles','04-particle-world.png','PARTICLE WORLD'),('posters','05-poster-machine.png','POSTER MACHINE'),('algorithms','06-algorithm-arena.png','ALGORITHM ARENA')]:
  card=page.locator(f'.reference-card[data-open-engine="{mode}"]')
  card.evaluate('(el)=>el.click()')
  page.wait_for_timeout(930)
  assert page.locator('#pageTitle').inner_text()==title
  if mode=='posters':
   with page.expect_download(timeout=15000) as download:
    page.locator('#exportBtn').click()
   print('PNG export',download.value.suggested_filename,flush=True)
  page.screenshot(path=str(OUT/filename),full_page=False,timeout=30000,animations='disabled')
  page.locator('#homeBtn').click()
  page.wait_for_timeout(1010)
  assert page.locator('body.home-active').count()==1
  print(mode+' screenshot OK',flush=True)
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(460)
 assert page.evaluate('document.documentElement.scrollWidth')<=390
 page.screenshot(path=str(OUT/'07-white-mobile.png'),full_page=True,timeout=30000,animations='disabled')
 page.locator('[data-theme-set="dark"]').first.evaluate('(el)=>el.click()')
 page.wait_for_function('!document.body.classList.contains("light") && document.querySelectorAll(".theme-morph-card").length===0',timeout=12000)
 page.wait_for_timeout(260)
 assert page.evaluate('document.documentElement.scrollWidth')<=390
 page.screenshot(path=str(OUT/'08-black-mobile.png'),full_page=True,timeout=30000,animations='disabled')
 print('Mobile both themes OK',flush=True)
 print('JS ERRORS',json.dumps(errors),flush=True)
 assert not errors
 browser.close()
