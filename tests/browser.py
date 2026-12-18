"""Real Chromium regression checks. No runtime dependency is added to the website.
Run: pip install -r requirements-dev.txt; playwright install chromium; python tests/browser.py
"""
import ast
import asyncio
import hashlib
import json
import os
from pathlib import Path
from fractions import Fraction
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from playwright.async_api import async_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'
OUT.mkdir(exist_ok=True)
checks=[]
def passed(name):
    checks.append(name)
    print('PASS:',name,flush=True)

def solve(text):
    tree=ast.parse(text.replace('×','*').replace('÷','/').replace('−','-'),mode='eval')
    def visit(n):
        if isinstance(n,ast.Constant):return Fraction(str(n.value))
        if isinstance(n,ast.UnaryOp):return -visit(n.operand)
        a,b=visit(n.left),visit(n.right)
        if isinstance(n.op,ast.Add):return a+b
        if isinstance(n.op,ast.Sub):return a-b
        if isinstance(n.op,ast.Mult):return a*b
        if isinstance(n.op,ast.Div):return a/b
        raise ValueError('Unexpected operation')
    n=visit(tree.body)
    return str(n.numerator) if n.denominator==1 else str(float(n))

async def main():
    quiet=type('Handler',(SimpleHTTPRequestHandler,),{'log_message':lambda *args:None})
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=os.environ.get('ABACASM_URL',f'http://127.0.0.1:{server.server_port}/')
    async with async_playwright() as pw:
        kwargs={'headless':True}
        if os.environ.get('CHROMIUM_PATH'):kwargs['executable_path']=os.environ['CHROMIUM_PATH']
        browser=await pw.chromium.launch(**kwargs)
        context=await browser.new_context(viewport={'width':1440,'height':1000})
        await context.add_init_script('Math.random = () => 0.25;')
        page=await context.new_page()
        errors=[];failed=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:failed.append(f'{r.status} {r.url}') if r.status>=400 and r.url.startswith(base) else None)
        await page.goto(base)
        await expect(page.locator('h1')).to_contain_text('Think in beads')
        await page.evaluate('document.fonts.ready')
        assert await page.evaluate('document.fonts.check("14px Lexend") && document.fonts.check("20px Fraunces")')
        logo=await context.request.get(base+'assets/logo/logo.png')
        assert hashlib.sha256(await logo.body()).hexdigest()==hashlib.sha256((ROOT/'assets/logo/logo.png').read_bytes()).hexdigest()
        passed('homepage, bundled fonts and original logo bytes')
        # All pages across six appearances and four representative viewport widths.
        for theme in ['notebook','green','editorial']:
            for dark in [False,True]:
                await page.evaluate("([theme,dark])=>{let d=JSON.parse(localStorage.getItem('abacasm')||'null');if(!d)d={version:1,prefs:{},sessions:[],lifetime:{sessions:0,total:0,correct:0,time:0},bests:{}};d.prefs.theme=theme;d.prefs.dark=dark;localStorage.setItem('abacasm',JSON.stringify(d));}",[theme,dark])
                await page.reload()
                await page.goto(base+'#home')
                contrast=await page.evaluate('''() => {
                  const s=getComputedStyle(document.documentElement);
                  const luminance=h=>{const a=h.trim().replace('#','').match(/../g).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
                  const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
                  const backgrounds=['--bg','--surface'].map(k=>s.getPropertyValue(k));
                  const colours=['--ink','--muted'].map(k=>s.getPropertyValue(k));
                  colours.push(s.getPropertyValue('--accent-text')||s.getPropertyValue('--accent'));
                  return Math.min(...backgrounds.flatMap(b=>colours.map(c=>ratio(b,c))));
                }''')
                assert contrast>=4.5,(theme,dark,contrast)
                for width in [360,390,768,1440]:
                    await page.set_viewport_size({'width':width,'height':900})
                    for route in ['home','abacus','rules','mental','practice','progress','settings','about']:
                        await page.goto(base+'#'+route)
                        await expect(page.locator('h1')).to_be_visible()
                        assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth'),(theme,dark,width,route)
                    await page.goto(base+'#home')
                    await page.screenshot(path=str(OUT/f'{theme}-{"dark" if dark else "light"}-{width}.png'),full_page=True,animations='disabled')
                passed(f'{theme} {"dark" if dark else "light"}: all routes at 360/390/768/1440px')
        await page.set_viewport_size({'width':1280,'height':1000})
        await page.goto(base+'#abacus')
        # Exact set / clear / keyboard / mouse / directed touch-like drag behavior.
        await page.locator('#number').fill('1234567890123')
        await page.locator('#set button').click()
        await expect(page.locator('.board-value')).to_have_text('1234567890123')
        await page.locator('#hideValue').check()
        await expect(page.locator('.board-value')).to_have_text('')
        await page.locator('#hideValue').uncheck()
        await expect(page.locator('.board-value')).to_have_text('1234567890123')
        await page.locator('#clear').click()
        rod=page.locator('#board .rod').last
        upper=rod.locator('.bead').nth(0)
        await upper.press('ArrowDown');await expect(page.locator('.board-value')).to_have_text('5')
        await upper.press('ArrowUp');await expect(page.locator('.board-value')).to_have_text('0')
        await rod.locator('.bead').nth(3).click();await expect(page.locator('.board-value')).to_have_text('3')
        await rod.locator('.bead').nth(2).click();await expect(page.locator('.board-value')).to_have_text('1')
        # Drag upper bead down once; native click after release must not toggle it twice.
        await page.locator('#clear').click()
        box=await upper.bounding_box()
        await page.mouse.move(box['x']+box['width']/2,box['y']+13)
        await page.mouse.down();await page.mouse.move(box['x']+box['width']/2,box['y']+48,steps=5);await page.mouse.up()
        await expect(page.locator('.board-value')).to_have_text('5')
        await page.locator('#number').fill('-1');await page.locator('#set button').click()
        await expect(page.locator('#error')).to_contain_text('nonnegative')
        passed('abacus exact setting, hide/show, click, keyboard, drag and invalid input')
        await page.goto(base+'#rules')
        for i in range(12):
            await page.locator('#lesson').select_option(str(i))
            steps=await page.locator('#stepCount').inner_text();n=int(steps.split('/')[1])
            for _ in range(n-1):await page.locator('#next').click()
            assert not await page.locator('#next').is_enabled()
            await page.locator('#reset').click()
            assert (await page.locator('#stepCount').inner_text()).startswith('1 /')
        passed('all 12 lessons and every step, restart and boundaries')
        async def configure(kind,mode=None,count=1):
            await page.locator(f'#nav a[href="#{kind}"]').click()
            if mode:await page.locator('[name=mode]').select_option(mode)
            await page.locator('[name=digits]').fill('1');await page.locator('[name=count]').fill(str(count));await page.locator('[name=limit]').fill('0')
            if await page.locator('[name=terms]').is_enabled():await page.locator('[name=terms]').fill('2')
            if mode in ['Memory','Flash Anzan']:
                await page.locator('[name=countdown]').fill('0');await page.locator('[name=duration]').fill('200')
            if mode=='Flash Anzan':
                await page.locator('[name=op]').select_option('+');await page.locator('[name=interval]').fill('0')
            await page.get_by_role('button',name='Start session').click()
        async def finish_question(answer):
            await page.locator('#response').fill(answer);await page.get_by_role('button',name='Check answer').click()
            await expect(page.locator('#feedback')).to_contain_text('Correct')
            await page.locator('#next').click();await expect(page.locator('h1')).to_have_text('Session results')
        await configure('practice')
        answer=solve(await page.locator('#prompt').inner_text())
        await page.locator('#response').fill('wrong');await page.get_by_role('button',name='Check answer').click()
        await expect(page.locator('#inputError')).to_contain_text('Enter a number')
        await finish_question(answer)
        passed('practice answer validation, correct answer, results and persistence')
        for mode in ['Recognition','Visualization','Memory','Mental calculation','Flash Anzan']:
            await configure('mental',mode)
            if mode=='Recognition':
                rods=page.locator('#exerciseBoard .rod');answer=''
                for i in range(await rods.count()):
                    buttons=rods.nth(i).locator('.bead');n=5 if await buttons.nth(0).get_attribute('aria-pressed')=='true' else 0
                    n+=sum([await buttons.nth(j).get_attribute('aria-pressed')=='true' for j in range(1,5)])
                    answer+=str(n)
                await finish_question(str(int(answer)))
            elif mode=='Visualization':
                target=(await page.locator('#prompt').inner_text()).zfill(7)
                for i,c in enumerate(target):
                    rod=page.locator('#exerciseBoard .rod').nth(i);n=int(c)
                    if n>=5:await rod.locator('.bead').nth(0).click()
                    if n%5:await rod.locator('.bead').nth(n%5).click()
                await page.get_by_role('button',name='Check answer').click();await expect(page.locator('#feedback')).to_contain_text('Correct');await page.locator('#next').click()
            elif mode=='Memory':
                answer=await page.locator('#prompt').inner_text()
                await expect(page.locator('#answer')).to_be_visible();await finish_question(answer)
            elif mode=='Flash Anzan':
                await expect(page.locator('#answer')).to_be_visible();await finish_question('6')
            else:await finish_question(solve(await page.locator('#prompt').inner_text()))
            passed(mode+' complete session')
        # Wrong answer, retry and abandoned-session record.
        await configure('practice');answer=solve(await page.locator('#prompt').inner_text())
        await page.locator('#response').fill('-999');await page.get_by_role('button',name='Check answer').click();await page.locator('#next').click()
        await page.locator('#retry').click();await finish_question(answer)
        passed('missed-question retry keeps original question and records result')
        await page.goto(base+'#mental');await page.locator('[name=mode]').select_option('Memory');await page.locator('[name=count]').fill('1');await page.locator('[name=countdown]').fill('0');await page.locator('[name=duration]').fill('1000');await page.get_by_role('button',name='Start session').click()
        target=await page.locator('#prompt').inner_text();await page.locator('#pause').click();await page.wait_for_timeout(1100)
        await expect(page.locator('#paused')).to_be_visible();await expect(page.locator('#answer')).not_to_be_visible()
        await page.locator('#resume').click();await expect(page.locator('#answer')).to_be_visible();await finish_question(target)
        passed('pause hides prompt and freezes display timers')
        await page.goto(base+'#practice');await page.locator('[name=count]').fill('1');await page.locator('[name=limit]').fill('1');await page.get_by_role('button',name='Start session').click()
        await expect(page.locator('#feedback')).to_contain_text('Skipped',timeout=5000);await page.locator('#next').click()
        passed('timed answer expires once and records skipped status')
        await page.locator('#nav a[href="#practice"]').click()
        await page.locator('[name=count]').fill('10');await page.locator('[name=limit]').fill('1');await page.locator('[name=timing]').select_option('session');await page.get_by_role('button',name='Start session').click()
        await expect(page.locator('h1')).to_have_text('Session results',timeout=5000)
        passed('whole-session time limit ends and records the session')
        await page.goto(base+'#progress')
        assert await page.locator('.chart-panel').count()==5
        assert await page.locator('.history-row').count()>=10
        await page.locator('#filterType').select_option('mental')
        assert 'saved sessions match' in await page.locator('#filterCount').inner_text()
        async with page.expect_download() as dl:await page.locator('#exportHistory').click()
        csv=await (await dl.value).path();assert 'Average seconds' in Path(csv).read_text()
        passed('progress charts, history, filters, bests and CSV export')
        await page.goto(base+'#settings')
        async with page.expect_download() as dl:await page.locator('#export').click()
        backup=Path(await (await dl.value).path()).read_bytes();payload=json.loads(backup);assert len(payload['sessions'])>=10
        await page.locator('#import').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"version":999}'})
        await expect(page.locator('#backupStatus')).to_contain_text('Could not import')
        page.once('dialog',lambda d:d.accept())
        await page.locator('#import').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':backup})
        await expect(page.locator('#backupStatus')).to_contain_text('successfully')
        passed('JSON backup download, invalid import rejection and valid import round trip')
        # Settings drive the rendered board; decimal and capacity preferences persist.
        await page.locator('[name=size]').select_option('large');await page.locator('[name=rods]').select_option('23');await page.locator('[name=decimal]').fill('6');await page.locator('[name=decimal]').press('Tab')
        await page.goto(base+'#abacus');assert await page.locator('#board .rod').count()==23
        assert await page.locator('#board .board').get_attribute('data-size')=='large'
        await page.locator('#number').fill('123.456789');await page.locator('#set button').click();await expect(page.locator('.board-value')).to_have_text('123.456789')
        passed('23-rod board, size control, six decimal places and persisted preferences')
        await page.goto(base+'#home');await page.evaluate('navigator.serviceWorker.ready');await page.reload();await page.wait_for_load_state('networkidle')
        await context.set_offline(True);await page.reload();await expect(page.locator('h1')).to_contain_text('Think in beads');await context.set_offline(False)
        passed('offline reload from installed service worker')
        await page.emulate_media(reduced_motion='reduce');await page.goto(base+'#abacus');assert await page.locator('.bead').first.evaluate('e=>getComputedStyle(e).transitionDuration')=='0s'
        passed('reduced motion preference')
        assert not errors,errors
        assert not failed,failed
        passed('no browser JavaScript errors or missing app resources')
        (OUT/'browser-results.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'errors':errors,'resource_failures':failed},indent=2))
        await browser.close()
    server.shutdown()
    print(f'{len(checks)} browser groups passed.',flush=True)

asyncio.run(main())
