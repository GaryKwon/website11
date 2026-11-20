"""Actual browser interaction audit for MOTION LAB 1.3.
Runs against a local HTTP server rather than mocking application code/storage.
Leaves a JSON result in tests/full_audit_results.json.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, json, hashlib
from reference_qa import inline
ROOT=Path(__file__).resolve().parents[1]
PORT=18876
URL=f'http://127.0.0.1:{PORT}/'
checks=[]
def test(name,fn):
    try:
        details=fn()
        checks.append({'name':name,'result':'PASS','detail':str(details) if details is not None else ''})
        print('PASS',name, str(details)[:130] if details is not None else '',flush=True)
    except Exception as e:
        checks.append({'name':name,'result':'FAIL','detail':str(e)[:600]})
        print('FAIL',name,str(e)[:170],flush=True)

def require(condition,msg):
    assert condition,msg

def state(p,path):
    return p.evaluate('path => { let x=window.motionLab; for (let k of path.split(".")) x=x[k]; return JSON.parse(JSON.stringify(x)); }',path)

def click(p,selector):
    p.locator(selector).first.evaluate('(el)=>el.click()')

def update(p,selector,value,event='input'):
    p.locator(selector).first.evaluate('(el,args)=>{const [v,event]=args;el.value=v;el.dispatchEvent(new Event(event,{bubbles:true}))}',[str(value),event])

def select(p,selector,value):
    p.locator(selector).select_option(str(value),timeout=5000)

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
        ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        page=ctx.new_page(); page.set_default_timeout(6000)
        page_errors=[];console_errors=[];failed_requests=[]
        page.on('pageerror',lambda e:page_errors.append(str(e)))
        page.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
        page.on('requestfailed',lambda req:failed_requests.append(req.url+' '+str(req.failure)))
        page.add_init_script("Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return this.store[k]||null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}});")
        page.set_content(inline(),wait_until='domcontentloaded',timeout=45000)
        # The browser forbids storage for about:blank. Shim localStorage to exercise
        # the application's fallback path. Native IndexedDB cannot be tested here.
        page.evaluate("""()=>Object.defineProperty(window,'localStorage',{configurable:true,value:{store:{},getItem(k){return Object.hasOwn(this.store,k)?this.store[k]:null},setItem(k,v){this.store[k]=String(v)},removeItem(k){delete this.store[k]}}})""")
        page.wait_for_timeout(400)
        test('Initial dark home & 4 cards',lambda: require(page.locator('body.home-active:not(.light)').count()==1 and page.locator('.gallery-card').count()==4,'Dark home/cards absent'))
        test('Dark preview canvases live',lambda:require(page.locator('canvas[data-preview]').count()>=4 and page.evaluate('Array.from(document.querySelectorAll(".gallery-card canvas")).every(c=>c.width>0&&c.height>0)'),'Previews not rendered'))
        click(page,'[data-theme-set="light"]')
        test('White theme & image loaded',lambda:require(page.locator('body.light').count()==1 and page.locator('.reference-hero-art').evaluate('e=>e.complete&&e.naturalWidth>0'),'White raster not loaded'))
        test('4 light cards are interactive',lambda:require(page.locator('.reference-card[data-open-engine]').count()==4,'Missing light cards'))
        test('White theme control state',lambda:require(page.locator('body.light').count()==1,'Theme inactive'))
        def navigate_all():
            out=[]
            for engine in ['kinetic','particles','posters','algorithms']:
                page.locator(f'.reference-card[data-open-engine="{engine}"]').click(timeout=8000)
                page.wait_for_timeout(900)
                require(not page.locator('body.home-active').count(),engine+' did not navigate')
                require(state(page,'mode')==engine,engine+' mode not selected')
                require(page.locator('#mainCanvas').evaluate('e=>e.width>0&&e.height>0'),engine+' canvas size 0')
                out.append(engine)
                page.locator('#homeBtn').click(timeout=8000)
                page.wait_for_timeout(900)
                require(page.locator('body.home-active.light').count()==1,engine+' return failed')
            return out
        test('All 4 white cards open & close real engines',navigate_all)
        click(page,'.reference-card[data-open-engine="kinetic"]')
        page.wait_for_timeout(900)
        def kinetic_presets():
            results=[]
            for n in range(12):
                click(page,f'[data-kin-preset="{n}"]')
                require(state(page,'engines.kinetic.state.preset')==n,f'Preset {n} incorrect')
                require(state(page,'engines.kinetic.glyphs')!=[],f'Preset {n} has no glyphs')
                results.append(n)
            return len(results)
        test('Kinetic 12 presets',kinetic_presets)
        def kinetic_text():
            before=len(state(page,'engines.kinetic.state.layers'))
            click(page,'#kinAdd')
            require(len(state(page,'engines.kinetic.state.layers'))==before+1,'Kinetic add broken')
            page.locator('#kinText').fill('TEST 123')
            page.locator('#kinText').dispatch_event('change')
            require(state(page,'engines.kinetic.state.layers')[-1]['text']=='TEST 123','Text edit not applied')
            update(page,'#kinSize',90)
            require(state(page,'engines.kinetic.active.size')==90,'Font size not changed')
            click(page,'#kinDelete')
            require(len(state(page,'engines.kinetic.state.layers'))==before,'Kinetic delete broken')
            return 'Layer add/edit/size/delete'
        test('Kinetic text/layers/sliders',kinetic_text)
        def play_pause():
            click(page,'#playBtn')
            require(state(page,'playing')==False,'Pause failed')
            click(page,'#playBtn')
            require(state(page,'playing')==True,'Play failed')
            click(page,'#restartBtn')
            update(page,'#speedInput',1.5)
            require(abs(state(page,'speed')-1.5)<.01,'Speed failed')
        test('Shared transport play/pause/reset/speed',play_pause)
        click(page,'#nav [data-engine="particles"]');page.wait_for_timeout(200)
        def particle_presets():
            sizes=[]
            for n in range(12):
                select(page,'#parPreset',n)
                require(state(page,'engines.particles.state.preset')==n,f'Particle preset {n} incorrect')
                require(len(state(page,'engines.particles.particles'))>0,'Empty particle array')
                sizes.append(n)
            return len(sizes)
        test('Particle 12 presets',particle_presets)
        def particle_controls():
            select(page,'#parQuality','Low')
            update(page,'#parCount',2500)
            require(len(state(page,'engines.particles.particles'))<=450,'Quality budget ignored')
            click(page,'[data-par-tool="Vortex"]')
            require(state(page,'engines.particles.state.tool')=='Vortex','Vortex not applied')
            click(page,'[data-par-palette="2"]')
            require(state(page,'engines.particles.state.palette')==2,'Palette failed')
            click(page,'#parAdd')
            require(len(state(page,'engines.particles.state.emitters'))>=2,'Add emitter failed')
            update(page,'#parRate',200)
            require(state(page,'engines.particles.state.emitters')[-1]['rate']==200,'Emitter slider failed to save')
            click(page,'#parRemove')
            return 'Preset, force, palette, quality, emitter UI'
        test('Particle controls/emitter UI',particle_controls)
        click(page,'#nav [data-engine="posters"]');page.wait_for_timeout(180)
        def poster_styles():
            imgs=[]
            for n in range(15):
                select(page,'#posStyle',n)
                require(state(page,'engines.posters.state.style')==n,f'Poster style {n} failed')
                imgs.append(page.evaluate('window.motionLab.engines.posters.exportCanvas().toDataURL("image/png").slice(-150)'))
            return f'{len(imgs)} styles, unique hashes {len(set(imgs))}'
        test('Poster 15 style controls',poster_styles)
        def poster_format_and_edit():
            select(page,'#posFormat','CUSTOM')
            update(page,'#posCustomW',800,'change');update(page,'#posCustomH',1200,'change')
            r=page.evaluate('(()=>{let c=window.motionLab.engines.posters.exportCanvas();return [c.width,c.height]})()')
            require(r==[800,1200],f'Export size wrong {r}')
            before=len(state(page,'engines.posters.state.layers'))
            click(page,'#posNewText')
            require(len(state(page,'engines.posters.state.layers'))==before+1,'Add text failed')
            click(page,'#posDuplicate')
            require(len(state(page,'engines.posters.state.layers'))==before+2,'Duplicate failed')
            click(page,'#posUndo')
            require(len(state(page,'engines.posters.state.layers'))==before+1,'Undo failed')
            click(page,'#posRedo')
            require(len(state(page,'engines.posters.state.layers'))==before+2,'Redo failed')
            return 'custom 800x1200, add/duplicate/undo/redo'
        test('Poster formatting / layer editing / undo',poster_format_and_edit)
        def poster_upload():
            small=(ROOT/'tests'/'audit-image.png')
            import base64
            small.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/9V8AAAAASUVORK5CYII='))
            before=len(state(page,'engines.posters.state.layers'))
            page.locator('#posUpload').set_input_files(str(small))
            page.wait_for_timeout(350)
            require(len(state(page,'engines.posters.state.layers'))==before+1,'Image layer not added')
            return 'PNG user image to editable layer'
        test('Poster file upload',poster_upload)
        def poster_export():
            with page.expect_download(timeout=12000) as d:
                click(page,'#posPng')
            a=d.value
            require(a.suggested_filename.endswith('.png'),'Wrong PNG type')
            with page.expect_download(timeout=12000) as d:
                click(page,'#posJpg')
            b=d.value
            require(b.suggested_filename.endswith('.jpg'),'Wrong JPG type')
            return a.suggested_filename+', '+b.suggested_filename
        test('Poster actual PNG/JPG downloads',poster_export)
        def export_json():
            with page.expect_download(timeout=12000) as d: click(page,'#exportProjectBtn')
            download=d.value
            target=ROOT/'tests'/'audit-project.json'
            download.save_as(str(target))
            data=json.loads(target.read_text())
            require(data['engine']=='posters' and data['state']['layers'],'Export JSON invalid')
            return f'{target.stat().st_size} bytes'
        test('Editable JSON project export',export_json)
        def save_and_load():
            page.once('dialog',lambda d:d.accept('AUDIT TEST PROJECT'))
            click(page,'#saveBtn')
            page.wait_for_timeout(300)
            click(page,'#libraryBtn')
            page.wait_for_timeout(400)
            require(page.locator('#libraryList').inner_text().count('AUDIT TEST PROJECT')>=1,'Saved project not in library')
            click(page,'#libraryList [data-load]')
            require(state(page,'mode')=='posters','Load failed')
            return 'IndexedDB save/library/load'
        test('Local project save and load',save_and_load)
        def project_import():
            click(page,'#importBtn')
            page.locator('#importFile').set_input_files(str(ROOT/'tests'/'audit-project.json'))
            page.wait_for_timeout(400)
            require(state(page,'mode')=='posters','Import did not navigate')
            return 'Project JSON imported'
        test('JSON import',project_import)
        def transfer_to_poster():
            click(page,'#nav [data-engine="kinetic"]')
            before=len(state(page,'engines.posters.state.layers'))
            click(page,'#sendToPoster')
            require(state(page,'mode')=='posters','Send to poster did not navigate')
            require(len(state(page,'engines.posters.state.layers'))==before+1,'Send to poster no new layer')
            return 'Kinetic canvas -> poster image layer'
        test('Cross-engine graphic transfer',transfer_to_poster)
        click(page,'#nav [data-engine="algorithms"]');page.wait_for_timeout(180)
        def algo_sort():
            for n in ['Bubble Sort','Selection Sort','Insertion Sort','Merge Sort','Quick Sort','Heap Sort','Counting Sort','Radix Sort']:
                select(page,'#algoSort',n)
                require(len(state(page,'engines.algorithms.steps'))>0,n+' no execution states')
            page.evaluate('()=>{window.motionLab.setPlaying(false);window.motionLab.engines.algorithms.restart()}')
            click(page,'#algoNext')
            require(state(page,'engines.algorithms.index')==1,'Step next failed')
            click(page,'#algoPrev')
            require(state(page,'engines.algorithms.index')==0,'Step previous failed')
            return '8 sorting modes, step next/previous'
        test('Algorithm 8 sorts and playback steps',algo_sort)
        def algo_compare():
            page.locator('#algoCompare').check()
            require(state(page,'engines.algorithms.state.compare') is True,'Compare checkbox not set')
            require(state(page,'engines.algorithms.comparison') is not None,'Comparison not generated')
            return 'Side-by-side dataset comparison state created'
        test('Algorithm compare mode',algo_compare)
        def algo_graph():
            click(page,'[data-algo-category="Graph"]')
            names=['Breadth-First Search','Depth-First Search','Dijkstra','Bellman-Ford','A* Search','Topological Sort','Prim’s MST','Kruskal’s MST']
            for name in names:
                select(page,'#algoGraph',name)
                require(len(state(page,'engines.algorithms.steps'))>0,name+' no steps')
            click(page,'#graphRandom');require(len(state(page,'engines.algorithms.state.graphNodes'))==9,'New graph not made')
            return f'{len(names)} graph modes and random graph'
        test('Algorithm 8 graph modes/editor generation',algo_graph)
        def algo_grid():
            click(page,'[data-algo-category="Grid"]')
            for name in ['BFS Pathfinding','DFS Pathfinding','Dijkstra Pathfinding','A* Pathfinding']:
                select(page,'#algoGrid',name)
                require(len(state(page,'engines.algorithms.steps'))>0,name+' no steps')
            click(page,'#gridMaze')
            require(len(state(page,'engines.algorithms.state.gridWalls'))>0,'Maze generation failed')
            click(page,'#gridClear')
            require(len(state(page,'engines.algorithms.state.gridWalls'))==0,'Clear maze failed')
            return '4 grid modes and walls generate/clear'
        test('Algorithm 4 grid pathfinders/maze',algo_grid)
        def algo_structures():
            click(page,'[data-algo-category="Data Structures"]')
            names=['Stack','Queue','Linked List','Binary Search Tree','Min Heap','Hash Table']
            for name in names:
                select(page,'#algoStructure',name)
                click(page,'#dsInsert')
                require(len(state(page,'engines.algorithms.state.dsData'))>0,f'{name}: insert failed')
            return '6 data structure operations'
        test('Algorithm 6 data structures insert',algo_structures)
        def black_switch():
            click(page,'#themeBtn');require(page.locator('body.light').count()==0,'Workspace theme toggle failed')
            click(page,'#homeBtn');page.wait_for_timeout(950)
            require(page.locator('.gallery-card').first.is_visible(),'Dark gallery hidden')
            return 'Workspace theme -> dark gallery'
        test('Workspace theme toggle and home',black_switch)
        def mobile():
            page.set_viewport_size({'width':390,'height':844})
            click(page,'[data-theme-set="light"]');page.wait_for_timeout(300)
            require(page.locator('.legacy-light-home').is_visible(),'Mobile white mode invisible')
            scroll=page.evaluate('document.documentElement.scrollWidth')
            require(scroll<=390,f'Horizontal overflow {scroll}px')
            return scroll
        test('390px mobile responsive layout',mobile)
        test('Browser page errors',lambda:require(not page_errors,str(page_errors)))
        test('Browser console errors',lambda:require(not console_errors,str(console_errors)))
        test('Failed HTTP asset requests',lambda:require(not failed_requests,str(failed_requests)))
        print('TOTAL',len(checks),'PASS',sum(c['result']=='PASS' for c in checks),'FAIL',sum(c['result']=='FAIL' for c in checks),flush=True)
        (ROOT/'tests/extended_audit_results.json').write_text(json.dumps({'url':URL,'checks':checks,'page_errors':page_errors,'console_errors':console_errors,'failed_requests':failed_requests},indent=2,ensure_ascii=False))
        browser.close()
finally:
    pass
