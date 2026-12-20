from tempfile import TemporaryDirectory
import os,fitz
from playwright.sync_api import sync_playwright
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 os.chdir(tmp)
 doc=fitz.open()
 for i in range(4):
  page=doc.new_page(width=600,height=800)
  page.insert_text((90,120),'Page '+str(i+1))
  page.set_cropbox(fitz.Rect(30,40,570,760))
  page.set_rotation(i*90)
 doc.save('pages.pdf')
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(5000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8080/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.context.set_offline(True)
 p.reload()
 p.screenshot(path='/tmp/v22.png')
 def open_tool(mode):
  if p.is_visible('#back'):p.click('#back')
  p.click('[data-tool='+mode+']')
  if not p.is_visible('#work'):p.set_input_files('#sourceDoc','pages.pdf')
  p.wait_for_selector('#operations:enabled #pageCanvas')
 def export(name):
  p.click('#exportPages')
  with p.expect_download() as dl:p.click('#download')
  dl.value.save_as(name)
  p.click('dialog[open] form button')
  return fitz.open(name)
 open_tool('sign')
 assert p.evaluate("Array.from(document.querySelector('#pageCanvas').getContext('2d').getImageData(0,0,500,500).data).some(x=>x<100)")
 for i in range(4):
  if i:p.click('#newer')
  p.click('#write')
  p.wait_for_timeout(350)
  r=p.locator('#ink').bounding_box()
  x,y=r['x']+r['width']*.15,r['y']+r['height']*.5
  p.mouse.move(x,y)
  p.mouse.down()
  p.mouse.move(x+r['width']*.7,y,steps=15)
  p.mouse.up()
  p.click('#placeInk')
  p.locator('#scaleInk').fill('45')
  p.locator('#stamp').scroll_into_view_if_needed()
  m=p.locator('#stamp').bounding_box()
  x,y=m['x']+5,m['y']+5
  p.mouse.move(x,y)
  p.mouse.down()
  p.mouse.move(x-40,y-35,steps=10)
  p.mouse.up()
  if not i:points=[]
  m=p.locator('#stamp').bounding_box()
  r=p.locator('#surface').bounding_box()
  points.append(((m['x']+m['width']/2-r['x'])/r['width'],(m['y']+m['height']/2-r['y'])/r['height']))
 signed=export('signed.pdf')
 for page,(x,y) in zip(signed,points):
  pix=page.get_pixmap()
  assert min(pix.pixel(round(x*pix.width),round(y*pix.height)+dy)[0] for dy in range(-2,3))<120
 print('sign ok')
 open_tool('edit')
 p.click('#later')
 p.click('#clockwise')
 p.click('#discard')
 p.click('#undoPage')
 p.click('#newer')
 p.click('#discard')
 edited=export('edit.pdf')
 assert [page.get_text().strip() for page in edited]==['Page 2','Page 1','Page 4']
 assert edited[1].rotation==90
 print('edit ok')
 open_tool('extract')
 p.click('#include')
 p.select_option('#jump','2')
 p.click('#include')
 extracted=export('extract.pdf')
 assert [page.get_text().strip() for page in extracted]==['Page 1','Page 3']
 print('extract ok')
 p.once('dialog',lambda dialog:dialog.accept())
 p.click('#closeSource')
 assert not p.is_visible('#work')
