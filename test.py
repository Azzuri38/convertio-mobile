from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import fitz
a=Image.new('RGB',(800,400),'red')
ImageDraw.Draw(a).rectangle((0,0,399,399),'blue')
a.save('/tmp/a.png')
exif=Image.Exif()
exif[274]=6
a.save('/tmp/exif.jpg',exif=exif)
Image.new('RGB',(4000,3000),'green').save('/tmp/b.jpg')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True)
 p=c.new_page()
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8080/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 c.set_offline(True)
 p.reload()
 p.click('[data-tool="images"]')
 p.screenshot(path='/tmp/ui.png')
 p.set_input_files('#files','/tmp/iphone.heic')
 p.wait_for_selector('#error:not(:empty)')
 print(p.inner_text('#error'))
 assert 'HEIC illisible' in p.inner_text('#error')
 p.set_input_files('#photos',['/tmp/a.png','/tmp/b.jpg','/tmp/exif.jpg','/tmp/b.jpg'])
 p.click('[title="Retirer la page 4"]')
 p.click('[title="Descendre la page 1"]')
 p.click('[title="Pivoter la page 2"]')
 p.fill('#filename','Essai.pdf')
 def export():
  p.click('#create')
  with p.expect_download() as dl:p.click('#download')
  assert dl.value.suggested_filename=='Essai.pdf'
  dl.value.save_as('/tmp/demo.pdf')
  p.click('dialog[open] form button')
  return fitz.open('/tmp/demo.pdf')
 d=export()
 assert len(d)==3
 for i,page in enumerate(d):
  assert abs(page.rect.width-595.28)<.01 and abs(page.rect.height-841.89)<.01
  pix=page.get_pixmap()
  print(i,pix.pixel(297,250),pix.pixel(297,610))
  if i==0:assert pix.pixel(297,420)[1]>110
  else:assert pix.pixel(297,250)[2]>230 and pix.pixel(297,610)[0]>230
 p.set_input_files('#files',['/tmp/b.jpg']*12)
 p.wait_for_selector('[title="Retirer la page 15"]')
 p.click('text=Haute')
 assert len(export())==15
 print('ok')
