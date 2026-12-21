import os,random,fitz
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 os.chdir(tmp)
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True)
 p.set_default_timeout(12000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8080/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.context.set_offline(True)
 p.reload()
 p.click('[data-tool=shrink]')
 def save(name):
  with p.expect_download() as dl:p.click('#download')
  dl.value.save_as(name)
  p.click('dialog[open] form button')
  return fitz.open(name)
 for color in [True,False]:
  doc=fitz.open()
  page=doc.new_page(width=600,height=800)
  page.insert_text((50,40),'Forma 4.82 MB',fontsize=20)
  raw=random.Random(44).randbytes(4800000)
  pix=fitz.Pixmap(fitz.csRGB if color else fitz.csGRAY,1000 if color else 2000,1600 if color else 2400,raw,False)
  page.insert_image(fitz.Rect(20,70,580,780),pixmap=pix)
  page.set_rotation(90)
  data=doc.tobytes(deflate=True)
  assert len(data)<=4820000
  with open('test.pdf','wb') as f:f.write(data.ljust(4820000))
  p.set_input_files('#pdfInput','test.pdf')
  p.fill('#maxMB','4,00')
  p.click('#run')
  p.wait_for_selector('dialog[open]')
  if not color:
   assert p.is_visible('#fallback')
   p.check('#gray')
   p.click('#maximum')
  result=save('normal.pdf' if color else 'flat.pdf')
  size=os.stat(result.name).st_size
  print(color,size)
  assert size<=4000000
  assert result[0].rect==fitz.Rect(0,0,800,600)
  assert ('Forma' in result[0].get_text())==color
  assert min(result[0].get_pixmap().samples)<80
 p.fill('#maxMB','0,01')
 p.click('#run')
 p.click('#maximum')
 p.wait_for_selector('#fallback[open]')
 p.click('#keepBest')
 assert len(save('best.pdf'))==1
 print('ok')
