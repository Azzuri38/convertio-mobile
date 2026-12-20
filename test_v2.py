from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
from tempfile import TemporaryDirectory
import fitz, os

with TemporaryDirectory() as tmp, sync_playwright() as pw:
 os.chdir(tmp)
 a=Image.new('RGB',(800,400),'red')
 ImageDraw.Draw(a).rectangle((0,0,399,399),'blue')
 a.save('a.png')
 Image.effect_noise((1600,1200),80).convert('RGB').save('noise.jpg',quality=95)
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(5000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8080/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.context.set_offline(True)
 p.reload()
 p.click('[data-tool="images"]')
 p.click('#options')
 p.click('#update')
 p.wait_for_selector('#notice:has-text("Hors ligne.")')
 p.fill('#target','0,1')
 p.click('#save')
 p.set_input_files('#photos',['a.png','noise.jpg'])
 p.wait_for_selector('.row')
 c=p.context.new_cdp_session(p)
 def drag(selector,dx,dy):
  rect=p.locator(selector).first.bounding_box()
  x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
  for i in range(12):
   c.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchEnd' if i==11 else 'touchMove',touchPoints=[] if i==11 else [dict(x=x+i*dx/10,y=y+i*dy/10)]))
   p.wait_for_timeout(30)
 drag('.grip',0,95)
 p.click('#preview')
 p.click('#next')
 p.click('#trim')
 p.wait_for_function('()=>document.querySelector("#original").naturalWidth===800')
 drag('[aria-label="Coin haut gauche"]',p.locator('#original').bounding_box()['width']*.52,0)
 p.click('#apply')
 p.click('#spin')
 p.wait_for_function('()=>document.querySelector("#sheet").width===400')
 assert p.evaluate('document.querySelector("#sheet").getContext("2d").getImageData(200,40,1,1).data[0]')>230
 p.click('#viewer form button')
 for w in [320,375,430,390]:
  p.set_viewport_size(dict(width=w,height=844))
  assert p.evaluate('document.documentElement.scrollWidth')==w
 p.click('#create')
 with p.expect_download() as dl:p.click('#download')
 dl.value.save_as('result.pdf')
 size=os.stat('result.pdf').st_size
 print('PDF bytes',size)
 assert size<=100000
 d=fitz.open('result.pdf')
 assert len(d)==2
 pix=d[1].get_pixmap()
 assert pix.pixel(297,200)[0]>230 and pix.pixel(297,200)[2]<20
 print('ok')
 p.click('dialog[open] form button')
 p.click('#compress')
 p.fill('#target','0.01')
 p.click('#save')
 p.set_input_files('#photos',['noise.jpg']*4)
 p.wait_for_selector('[title="Retirer la page 6"]')
 p.click('#create')
 p.wait_for_selector('text=Limite dépassée')
 print('unreachable target reported')
