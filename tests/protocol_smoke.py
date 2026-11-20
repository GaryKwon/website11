from pathlib import Path
from playwright.sync_api import sync_playwright
import mimetypes
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-gpu'])
 ctx=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
 def route(r):
  path=r.request.url.split('motion-lab.test',1)[-1].split('?',1)[0].lstrip('/')
  file=root/path
  if not path or path=='':file=root/'index.html'
  if file.is_file() and str(file.resolve()).startswith(str(root.resolve())):
   r.fulfill(status=200,content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream',body=file.read_bytes())
  else:r.fulfill(status=404,body='not found')
 ctx.route('https://motion-lab.test/**',route)
 page=ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto('https://motion-lab.test/',wait_until='load',timeout=15000)
 print('URL',page.url,'idb?',page.evaluate('!!window.indexedDB'),'ls?',page.evaluate('localStorage.getItem("ml_theme")'))
 page.locator('.gallery-card[data-open-engine="posters"]').click()
 page.wait_for_timeout(950)
 page.on('dialog',lambda d:d.accept('QA PROJECT'))
 page.locator('#saveBtn').click()
 page.wait_for_timeout(350)
 print('toast',page.locator('#toast').inner_text())
 page.locator('#libraryBtn').click()
 page.wait_for_timeout(350)
 print('library',page.locator('#libraryList').inner_text()[:500])
 print('errors',errs)
 b.close()
