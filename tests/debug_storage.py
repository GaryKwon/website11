from playwright.sync_api import sync_playwright
from reference_qa import inline
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
 pg=b.new_page(viewport={'width':1440,'height':900});pg.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
 pg.set_content(inline(),wait_until='domcontentloaded',timeout=35000)
 pg.locator('.gallery-card[data-open-engine="posters"]').evaluate('e=>e.click()')
 pg.wait_for_timeout(400)
 print('env',pg.evaluate("()=>({uuid:typeof crypto.randomUUID,idb:typeof indexedDB,origin:location.origin,secure:isSecureContext})"))
 pg.on('dialog',lambda d:d.accept('QA PROJECT'))
 pg.locator('#saveBtn').evaluate('e=>e.click()');pg.wait_for_timeout(500)
 print('toast',pg.locator('#toast').inner_text())
 print('local keys',pg.evaluate('()=>localStorage.store'))
 pg.locator('#libraryBtn').evaluate('e=>e.click()');pg.wait_for_timeout(500)
 print('lib',pg.locator('#libraryList').inner_text()[:500]);print('toast',pg.locator('#toast').inner_text())
 b.close()
