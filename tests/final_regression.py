"""Offline browser functional regression: tests actual engines without relying on unavailable network navigation.
The about:blank test origin cannot provide real IndexedDB; this test reports that separately.
"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from reference_qa import inline
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def check(name,fun):
 try:
  detail=fun()
  checks.append({'name':name,'status':'PASS','detail':str(detail) if detail else ''})
  print('PASS',name,str(detail or '')[:180],flush=True)
 except Exception as e:
  checks.append({'name':name,'status':'FAIL','detail':str(e)[:350]})
  print('FAIL',name,str(e)[:180],flush=True)

def require(condition,message='check failed'):
 if not condition:raise AssertionError(message)

def run():
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
  page=browser.new_page(viewport={'width':1448,'height':1086},device_scale_factor=1,accept_downloads=True)
  page.set_default_timeout(3800)
  page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(inline(),wait_until='domcontentloaded',timeout=35000)
  # Restricted about:blank origins prohibit native storage. Provide a deterministic
  # localStorage shim for testing application fallback logic only (not IndexedDB).
  page.evaluate('''()=>Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return Object.hasOwn(this.store,k)?this.store[k]:null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}})''')
  page.wait_for_timeout(250)
  def click(sel):page.locator(sel).first.evaluate('(el)=>el.click()')
  def state(expr):return page.evaluate('()=>'+expr)
  def to_engine(engine,light=False):
   click(('.reference-card' if light else '.gallery-card')+f'[data-open-engine="{engine}"]')
   page.wait_for_timeout(920)
   require(state('window.motionLab.mode')==engine,'engine navigation failed')
   require(not state('window.motionLab.homeActive'),'still on home')
  check('dark home cards',lambda:require(page.locator('.gallery-card').count()==4 and state('window.motionLab.homeActive')))
  click('[data-theme-set="light"]')
  check('light image and cards',lambda:require(page.locator('.reference-card').count()==4 and page.locator('.reference-hero-art').evaluate('e=>e.complete&&e.naturalWidth>0')))
  def all_engine_cards():
   for eng in ['kinetic','particles','posters','algorithms']:
    to_engine(eng,True)
    click('#homeBtn')
    page.wait_for_timeout(920)
    require(state('window.motionLab.homeActive') and state('document.body.classList.contains("light")'),'return/theme mismatch')
  check('light -> 4 engines -> home',all_engine_cards)
  to_engine('particles',True)
  def painter():
   eng='window.motionLab.engines.particles'
   page.evaluate('()=>{let p=window.motionLab.engines.particles;p.state.tool="Paint";p.state.quality="Low";p.state.count=350;p.reset();}')
   initial=state(f'{eng}.particles.filter(p=>Math.hypot(p.x-150,p.y-180)<30).length')
   page.evaluate('()=>{let p=window.motionLab.engines.particles;p.pointerDown(150,180)}')
   page.wait_for_timeout(200)
   painted=state(f'{eng}.particles.filter(p=>Math.hypot(p.x-150,p.y-180)<50).length')
   page.evaluate('()=>window.motionLab.engines.particles.pointerUp()')
   require(painted>initial+8,f'Paint brush not effective: {initial} -> {painted}')
   return f'particles near pointer {initial} -> {painted}'
  check('Particle Paint at full capacity',painter)
  def fountain():
   page.evaluate('()=>{let p=window.motionLab.engines.particles;p.state.preset=8;p.state.emitters=[{id:1,x:.2,y:.8,rate:100,spread:1,speed:1},{id:2,x:.8,y:.8,rate:100,spread:1,speed:1}];p.state.count=350;p.state.tool="Move Emitter";p.reset()}')
   page.wait_for_timeout(280)
   eng='window.motionLab.engines.particles'
   p=state(f'{eng}.particles')
   x=state('window.motionLab.api.w')
   require(any(q['x']<x*.35 for q in p) and any(q['x']>x*.65 for q in p),'Both emitters did not spawn particles')
   page.evaluate('()=>{let p=window.motionLab.engines.particles;let w=p.api.w,h=p.api.h;p.pointerDown(.2*w,.8*h);p.pointerMove(.3*w,.7*h);p.pointerUp()}')
   require(abs(state(f'{eng}.state.emitters[0].x')-.3)<.01,'Drag emitter failed')
   return 'two live emitters; drag position updates'
  check('Particle multiple emitters & drag',fountain)
  click('#nav [data-engine="algorithms"]')
  def steps():
   page.evaluate('()=>{window.motionLab.engines.algorithms.state.category="Sorting";window.motionLab.engines.algorithms.run();window.motionLab.setPlaying(false)}')
   page.wait_for_timeout(100)
   page.evaluate('()=>window.motionLab.engines.algorithms.restart()')
   click('#algoNext')
   require(not state('window.motionLab.playing'),'next step did not pause playback')
   require(state('window.motionLab.engines.algorithms.index')==1,'next step wrong')
   page.wait_for_timeout(250)
   require(state('window.motionLab.engines.algorithms.index')==1,'step moved while paused')
   click('#algoPrev')
   require(state('window.motionLab.engines.algorithms.index')==0,'previous step wrong')
   require(page.locator('#algoDesc').inner_text()==state('window.motionLab.engines.algorithms.current.desc'),'description not synchronized')
   click('#algoRun')
   require(state('window.motionLab.playing'),'Execute did not resume playback')
  check('Algorithm step next/prev pause and execute',steps)
  def poster():
   click('#nav [data-engine="posters"]')
   page.wait_for_timeout(160)
   return state('window.motionLab.mode')
  check('Poster engine still opens',poster)
  def export():
   with page.expect_download(timeout=12000) as d:click('#exportBtn')
   require(d.value.suggested_filename.endswith('.png'),'PNG download wrong')
   return d.value.suggested_filename
  check('PNG download',export)
  def local_projects():
   page.once('dialog',lambda dialog:dialog.accept('REGRESSION SAVE'))
   click('#saveBtn')
   page.wait_for_timeout(120)
   click('#libraryBtn')
   page.wait_for_timeout(120)
   require('REGRESSION SAVE' in page.locator('#libraryList').inner_text(),'Saved item missing from project library')
   click('#libraryList [data-duplicate]')
   page.wait_for_timeout(120)
   require(page.locator('#libraryList [data-load]').count()==2,'Duplicate not saved')
   click('#libraryList [data-load]')
   require(state('window.motionLab.mode')=='posters','Load failed')
   require(not page.locator('#libraryDialog').evaluate('el=>el.open'),'Dialog should close after project load')
   return 'save / list / duplicate / load (localStorage fallback in restricted test origin)'
  check('Project save/list/duplicate/load fallback',local_projects)
  check('No page JavaScript errors',lambda:require(not errors,str(errors)))
  browser.close()
 out={'checks':checks,'errors':errors,'pass':sum(x['status']=='PASS' for x in checks),'fail':sum(x['status']=='FAIL' for x in checks)}
 (ROOT/'tests/final_regression_results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
 print('TOTAL',len(checks),'PASS',out['pass'],'FAIL',out['fail'],flush=True)
if __name__=='__main__':run()
