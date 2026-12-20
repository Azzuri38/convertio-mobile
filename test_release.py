import tempfile,shutil,threading,os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 shutil.copytree('public',tmp,dirs_exist_ok=True)
 os.chdir(tmp)
 srv=ThreadingHTTPServer(('localhost',0),Handler)
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(7000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:%d/'%srv.server_port)
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.reload()
 assert p.locator("#splash").count()==0
 assert p.locator("#home h1").evaluate("el=>getComputedStyle(el).animationName")=="none"
 p.emulate_media(color_scheme='dark')
 p.wait_for_selector('html[data-theme=dark]')
 def instant():
  assert p.evaluate("""() => document.getAnimations().length === 0 &&
    [...document.querySelectorAll('*')].every(el => {
      const css = getComputedStyle(el)
      return css.animationName === 'none' && css.transitionDuration === '0s'
    })""")
 instant()
 for tool in ('images','sign','merge','shrink'):
  p.click('[data-tool='+tool+']')
  instant()
  p.click('#back')
  instant()
 p.click('#options')
 instant()
 p.select_option('#theme','light')
 p.click('#save')
 p.reload()
 assert p.locator("#splash").count()==0
 assert p.locator("#home h1").evaluate("el=>getComputedStyle(el).animationName")=="none"
 p.wait_for_selector('html[data-theme=light]')
 assert not p.is_visible('#toolbar') and not p.is_visible('#meter')
 for w in [320,375,430]:
  p.set_viewport_size(dict(width=w,height=810))
  assert p.evaluate('document.documentElement.scrollWidth')==w
 p.click('[data-tool=images]')
 p.set_input_files('#photos','forma-192.png')
 p.wait_for_selector('.row')
 p.wait_for_selector('#meter span:has-text("100")',state='attached')
 p.click('#back')
 p.click('[data-tool=merge]')
 p.once('dialog',lambda d:d.accept())
 p.click('#restart')
 p.click('#back')
 p.click('[data-tool=images]')
 assert p.locator('.row').count()==1
 p.once('dialog',lambda d:d.accept())
 p.click('#restart')
 assert not p.locator('.row').count()
 p.click('#back')
 Path('sw.js').write_text(Path('sw.js').read_text().replace('forma-v','forma-test-v'))
 Path('index.html').write_text(Path('index.html').read_text().replace('<body>','<body data-test="updated">'))
 p.evaluate("window.dispatchEvent(new Event('online'))")
 p.wait_for_selector('#upgrade')
 p.click('#upgrade')
 p.wait_for_selector('body[data-test=updated]')
 print('themes, progress, reset, auto update ok')
