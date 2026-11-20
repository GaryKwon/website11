from pathlib import Path
import base64
from playwright.sync_api import sync_playwright
from PIL import Image,ImageOps,ImageDraw
from reference_qa import inline
ROOT=Path(__file__).resolve().parents[1]
OUT=Path('/mnt/data')
html=inline()
for asset in (ROOT/'assets/dark').glob('*.webp'):
    html=html.replace('./assets/dark/'+asset.name,'data:image/webp;base64,'+base64.b64encode(asset.read_bytes()).decode())
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    page=browser.new_page(viewport={'width':1200,'height':900},device_scale_factor=1)
    page.set_content(html,wait_until='domcontentloaded',timeout=50000)
    page.wait_for_timeout(650)
    path=OUT/'MOTION_LAB_1_6_BLACK_PREVIEW.png'
    page.screenshot(path=str(path))
    frames=[Image.open(path).convert('RGB')]
    page.locator('[data-theme-set="light"]').first.evaluate('(el)=>el.click()')
    for wait in [170,190,220,280,600]:
        page.wait_for_timeout(wait)
        buf=page.screenshot()
        from io import BytesIO
        frames.append(Image.open(BytesIO(buf)).convert('RGB'))
    page.wait_for_function('document.querySelectorAll(".theme-morph-card").length===0',timeout=12000)
    path=OUT/'MOTION_LAB_1_6_WHITE_PREVIEW.png'
    page.screenshot(path=str(path))
    frames.append(Image.open(path).convert('RGB'))
    browser.close()
small=[]
for im in frames:
    im=im.resize((800,600),Image.Resampling.LANCZOS)
    small.append(im.quantize(colors=128,method=Image.Quantize.FASTOCTREE))
small[0].save(OUT/'MOTION_LAB_1_6_THEME_TRANSITION.gif',save_all=True,append_images=small[1:],duration=[900,220,230,250,250,260,1400],loop=0,optimize=True,disposal=2)
print('Wrote previews and GIF:',len(frames))
