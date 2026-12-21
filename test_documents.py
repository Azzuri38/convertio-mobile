from tempfile import TemporaryDirectory
import os,fitz
from PIL import Image
from playwright.sync_api import sync_playwright
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 os.chdir(tmp)
 Image.effect_noise((1800,1200),80).convert('RGB').save('scan.jpg',quality=97)
 for i in [1,2]:
  doc=fitz.open()
  page=doc.new_page(width=600,height=800)
  page.insert_text((40,60),'Texte '+str(i))
  if i==1: page.insert_image(fitz.Rect(0,100,600,500),filename='scan.jpg')
  else: page.set_rotation(90)
  doc.save(str(i)+'.pdf')
  if i==2:doc.save('locked.pdf',encryption=fitz.PDF_ENCRYPT_AES_256,user_pw='test',owner_pw='owner')
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True)
 p.set_default_timeout(7000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8080/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.context.set_offline(True)
 p.reload()
 p.screenshot(path='/tmp/home21.png')
 def export(name):
  p.click('#run')
  p.wait_for_selector('dialog[open], #pdfError:not(:empty)')
  assert not p.inner_text('#pdfError'),p.inner_text('#pdfError')
  with p.expect_download() as dl:p.click('#download')
  dl.value.save_as(name)
  p.click('dialog[open] form button')
  return fitz.open(name)
 p.click('[data-tool=merge]')
 p.set_input_files('#pdfInput',['1.pdf','2.pdf'])
 p.click('[aria-label="Monter le PDF 2"]')
 merged=export('fusion.pdf')
 assert [page.get_text().strip() for page in merged]==['Texte 2','Texte 1']
 assert merged[0].rotation==90
 p.click('#back')
 p.click('[data-tool=shrink]')
 p.set_input_files('#pdfInput','1.pdf')
 compact=export('out.pdf')
 print(os.stat('1.pdf').st_size,os.stat('out.pdf').st_size)
 assert os.stat('out.pdf').st_size<os.stat('1.pdf').st_size*.8
 assert compact[0].get_text().strip()=='Texte 1'
 assert len(set(compact[0].get_pixmap().samples))>128
 p.fill('#maxMB','0,3')
 small=export('small.pdf')
 assert os.stat('small.pdf').st_size<=300000
 assert small[0].get_text().strip()=='Texte 1'
 print('target',os.stat('small.pdf').st_size)
 p.fill('#maxMB','0.01')
 p.click('#run')
 p.wait_for_selector('#fallback[open]')
 p.click('#fallback form button')
 p.once('dialog',lambda dialog:dialog.accept())
 p.click('#restart')
 assert not p.input_value('#maxMB') and p.is_disabled('#run')
 p.set_input_files('#pdfInput','locked.pdf')
 p.click('#run')
 p.wait_for_selector('#pdfError:not(:empty)')
 assert 'protégé' in p.inner_text('#pdfError')
 print('ok')
