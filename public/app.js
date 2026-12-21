import {workshop} from './pages.js'
import {draw,encode} from './draw.js'
import {documentPDF} from './pdf.js'
const $ = s=>document.querySelector(s)
document.querySelector("#installed").textContent = document.querySelector("#version").textContent
const icons = {
  pen:'M4 16L17 3l4 4-13 13-5 1z M14 6l4 4 M13 21h8',
  merge:'M4 3h4v5l4 4 4-4V3h4 M12 12v9m-4-4 4 4 4-4',
  shrink:'M3 3l6 6M3 9h6V3m12 18-6-6m0 6v-6h6M3 21l6-6m-6 0h6v6M21 3l-6 6m6 0h-6V3',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  crop:'M6 2v16h16M2 6h16v16',
  grip:'M5 8h14M5 12h14M5 16h14',
  refresh:'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5 M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  quality:'M3 7h3m4 0h11M3 17h11m4 0h3 M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  done:'M5 12l5 5L20 6',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  photo:'M3 3h18v18H3z M3 17l5-5 4 4 5-6 4 5 M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  folder:'M2 5h8l2 3h10v12H2z M2 10h20',
  camera:'M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  doc:'M5 2h9l5 5v15H5z M14 2v6h5 M9 13h6 M9 17h4',
  up:'M6 14l6-6 6 6', down:'M6 10l6 6 6-6',
  rotate:'M20 10a8 8 0 1 0 0 5 M20 4v6h-6',
  remove:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7'
}
function icon(key){
  return '<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>'
}
document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const items = []
const qualities = [[1240,.65],[2000,.84],[3508,.94]]
const url = blob=>URL.createObjectURL(blob)
const release = src=>URL.revokeObjectURL(src)

// One outstanding request at a time. Safari can support more codecs via Image.
let worker
async function raster({file,turn,crop},[limit,quality],budget){
  const data = {file,turn,crop,limit,quality,budget}
  if(window.OffscreenCanvas && window.createImageBitmap && window.Worker){
    try {
      worker ??= new Worker('./worker.js',{type:'module'})
      const result = await new Promise((resolve,reject)=>{
        worker.onmessage = e=>resolve(e.data)
        worker.onerror = reject
        worker.postMessage(data)
      })
      if(result) return result
    } catch {
      worker?.terminate()
      worker = null
    }
  }
  const img = new Image(), canvas = document.createElement('canvas')
  img.src = url(file)
  try {
    await img.decode() // modern browsers apply EXIF orientation
    return await encode(canvas,img,data)
  } finally {
    release(img.src)
    img.removeAttribute('src')
    canvas.width = canvas.height = 0
  }
}

// Decode thumbnails only as rows approach the visible area.
const miniatures = new WeakMap()
const observer = new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting) continue
    const canvas = entry.target
    observer.unobserve(canvas)
    paint(canvas,miniatures.get(canvas),130)
  }
},{rootMargin:'240px'})

function render(){
  observer.disconnect()
  const pages = $('#pages')
  pages.replaceChildren()
  $('#preview').hidden = !items.length
  if(items.length){
    const heading = document.createElement('h2')
    heading.textContent = items.length + (items.length===1?' page':' pages')
    pages.append(heading)
  }
  $('#empty').hidden = !!items.length
  $('#create').disabled = !items.length
  items.forEach((item,i)=>{
    const row = document.createElement('div')
    row.className = 'row'
    row.innerHTML = '<button class="grip" aria-label="Glisser la page '+(i+1)+'">'+icon('grip')+'</button><b>'+(i+1)+'</b><button class="mini" aria-label="Aperçu page '+(i+1)+'"><canvas></canvas></button>'
    const mini = row.querySelector('canvas')
    miniatures.set(mini,item)
    observer.observe(mini)
    row.querySelector('.mini').onclick = ()=>view(i)
    draggable(row,i)
    function action(key,label,fn,disabled=false){
      const b = document.createElement('button')
      b.innerHTML = icon(key)
      b.ariaLabel = b.title = label+' la page '+(i+1)
      b.disabled = disabled
      b.onclick = ()=>{fn(); render()}
      row.append(b)
    }
    const move = j=>items.splice(j,0,...items.splice(i,1))
    action('up','Monter',()=>move(i-1),!i)
    action('down','Descendre',()=>move(i+1),i===items.length-1)
    action('crop','Recadrer',()=>cropPage(i))
    action('rotate','Pivoter',()=>item.turn=(item.turn+1)%4)
    action('remove','Retirer',()=>{release(item.thumb);items.splice(i,1)})
    pages.append(row)
  })
}

async function batch(list,process){
  progress(0)
  $('#editor').disabled = $('#create').disabled = true
  const failures = []
  try {
    for(const [i,item] of list.entries()){
      progress(i/list.length*100)
      $('#create span').textContent = 'Traitement '+(i+1)+' / '+list.length
      await new Promise(resolve=>setTimeout(resolve,12))
      try { await process(item,i) }
      catch {
        const f = item.file
        const heic = /\.hei[cf]$/i.test(f.name)||/hei[cf]/i.test(f.type)
        failures.push(f.name+' — '+(heic?'HEIC illisible dans ce navigateur. Exportez la photo en JPEG ou PNG.':'Image illisible ou trop volumineuse. Essayez un JPEG ou PNG plus petit.'))
      }
    }
  } finally {
    progress(failures.length?null:100)
    $('#error').textContent = failures.join(' ')
    $('#editor').disabled = false
    $('#create span').textContent = 'Créer le PDF'
    render()
    if(failures.length) $("#error").scrollIntoView({block:"center"})
  }
  return !failures.length
}
document.querySelectorAll('[data-source]').forEach(button=>{
  const input = $('#'+button.dataset.source)
  button.onclick = ()=>input.click()
})
document.querySelectorAll('#images input[type=file]').forEach(input=>{
  input.onchange = ()=>{
    const list = Array.from(input.files,file=>({file,turn:0}))
    input.value = ''
    batch(list,async item=>{
      item.thumb = url((await raster(item,[800,.85])).blob)
      items.push(item)
    })
  }
})
$('#create').onclick = async ()=>{
  const pdf = documentPDF(items.length)
  const quality = qualities[$(':checked').value]
  const maximum = Math.round(target*1e6)
  let remaining = maximum-500-items.length*700
  if(!await batch(items,async (item,i)=>{
    const budget = maximum ? Math.max(1,remaining/(items.length-i)) : 0
    const page = await raster(item,quality,budget)
    remaining -= page.blob.size
    pdf.add(i,page)
  })) return
  const name = $('#filename').value.trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'-').trim() || 'Document'
  const file = pdf.finish(name+'.pdf')
  offer(file,maximum)
}
function offer(file,maximum=0,summary=''){
  const download = $('#download'), dialog = $('dialog'), share = $('#share')
  download.href = url(file)
  download.download = file.name
  $('#result').textContent = file.name+' · '+sizeOf(file.size)+summary
  if(maximum && file.size>maximum) $('#result').textContent += ' · Limite dépassée. Augmentez le poids cible ou retirez des pages.'
  const data = {files:[file]}
  share.hidden = !(navigator.share && navigator.canShare?.(data))
  share.onclick = async ()=>{
    try { await navigator.share(data) }
    catch(e){ if(e.name!=='AbortError') $('#result').textContent = 'Partage indisponible. Téléchargez le PDF.' }
  }
  dialog.onclose = ()=>{
    release(download.href)
    share.onclick = null
  }
  dialog.showModal()
}

const update = $('#update')
const notice = $('#notice')
const sw = navigator.serviceWorker
const initialController = sw?.controller
let pendingReload = false

function applyUpdate(){
  pendingReload = true
  if($('#maxMB').value || pages.active() || jobs.merge.length || jobs.shrink.length || target || items.length || $('#editor').disabled || $('#filename').value !== 'Document' || !$('[value="1"]').checked){
    notice.textContent = 'Mise à jour prête. Terminez votre PDF puis fermez et rouvrez Forma.'
    return
  }
  location.reload()
}

function waitForActivation(worker){
  return new Promise((resolve,reject)=>{
    const timer = setTimeout(()=>finish(false),30000)
    function finish(ok){
      clearTimeout(timer)
      worker.removeEventListener('statechange',check)
      if(ok) resolve()
      else reject(new Error('Installation interrompue'))
    }
    function check(){
      if(worker.state==='installed') worker.postMessage('activate')
      if(worker.state==='activated') finish(true)
      if(worker.state==='redundant') finish(false)
    }
    worker.addEventListener('statechange',check)
    check()
  })
}

if(sw){
  sw.addEventListener('controllerchange',()=>{
    if(initialController && sw.controller !== initialController && !update.disabled){
      pendingReload=true
      $('#upgrade').hidden=false
    }
  })
  const registration = sw.register('./sw.js',{updateViaCache:'none'}).catch(()=>{
    notice.textContent = 'Installation impossible. Vérifiez votre connexion et rechargez la page.'
  })
  registration.then(reg=>{
    if(!reg) return
    function watch(worker){
      if(!worker || !reg.active) return
      function check(){
        if(worker.state==='installed') $('#upgrade').hidden=false
      }
      worker.addEventListener('statechange',check)
      check()
    }
    watch(reg.waiting || reg.installing)
    reg.addEventListener('updatefound',()=>watch(reg.installing))
    let last = Date.now()
    const check = ()=>{
      if(document.hidden || !navigator.onLine || Date.now()-last<60000) return
      last=Date.now()
      reg.update().catch(()=>{})
    }
    document.addEventListener('visibilitychange',check)
    window.addEventListener('online',()=>{last=0;check()})
    setInterval(check,3600000)
  })
  $('#upgrade').onclick=()=>{
    $('#options').click()
    update.click()
  }
  update.onclick = async ()=>{
    if(pendingReload) return applyUpdate()
    update.disabled = true
    notice.textContent = 'Recherche de mises à jour…'
    try {
      const reg = await registration
      if(!reg) throw Error()
      let worker = reg.waiting || reg.installing
      if(!worker){
        if(!navigator.onLine) throw Error()
        const previous = reg.active
        await reg.update()
        worker = reg.waiting || reg.installing || (reg.active !== previous && reg.active)
      }
      if(worker){
        await waitForActivation(worker)
        applyUpdate()
      } else {
        notice.textContent = 'Forma est à jour.'
      }
    } catch {
      notice.textContent = navigator.onLine ? 'Mise à jour impossible. Réessayez dans un instant.' : 'Hors ligne. Reconnectez-vous pour vérifier les mises à jour.'
    } finally {
      update.disabled = false
    }
  }
} else {
  update.hidden = true
  notice.textContent = 'Les mises à jour nécessitent un navigateur compatible et une connexion HTTPS.'
}

let target = 0
const prefs = $('#prefs'), field = $('#target')
$('#compress').onclick = $('#options').onclick = ()=>{
  field.value = target ? String(target).replace('.',',') : ''
  field.setCustomValidity('')
  $("#imagePrefs").hidden = tool!=="images"
  prefs.showModal()
}
field.oninput = ()=>field.setCustomValidity('')
$('#save').onclick = ()=>{
  const value = field.value.trim().replace(',','.')
  if(value && (!/^\d*\.?\d+$/.test(value) || +value<.01 || +value>1000)){
    field.setCustomValidity('Indiquez un nombre entre 0,01 et 1 000 Mo.')
    return field.reportValidity()
  }
  target = Number(value)
  $('#compress').textContent = target ? '≤ '+value.replace('.',',')+' Mo' : 'Poids cible'
  prefs.close()
}

function paint(canvas,item,limit){
  const img = new Image()
  const src = item.thumb
  canvas.dataset.src = src
  img.onload = ()=>{
    if(canvas.dataset.src!==src || !canvas.isConnected) return
    draw(canvas,img,img.naturalWidth,img.naturalHeight,item.turn,limit,item.crop)
  }
  img.src = src
}

const viewer = $('#viewer')
let current = 0
function view(index){
  current = index
  $('#pageTitle').textContent = 'Page '+(index+1)+' / '+items.length
  $('#prev').disabled = index===0
  $('#next').disabled = index===items.length-1
  if(!viewer.open) viewer.showModal()
  paint($('#sheet'),items[index],800)
}
$('#preview').onclick = ()=>view(0)
$('#prev').onclick = ()=>view(current-1)
$('#next').onclick = ()=>view(current+1)
$('#spin').onclick = ()=>{
  items[current].turn = (items[current].turn+1)%4
  view(current)
  render()
}
$('#trim').onclick = ()=>cropPage(current)

const cropper = $('#cropper'), box = $('#selection')
function cropPage(index){
  const item = items[index]
  const full = [0,0,1,1]
  let rect = [...(item.crop||full)]
  $('#original').src = item.thumb
  function redraw(){
    const [l,t,r,b] = rect
    $('#shade').style.clipPath = 'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+
      [[l,t],[r,t],[r,b],[l,b],[l,t]].map(([x,y])=>100*x+'% '+100*y+'%').join(',')+')'
    box.style.inset = [t,1-r,1-b,l].map(x=>(100*x)+'%').join(' ')
  }
  box.replaceChildren()
  for(const [x,y,label] of [[0,1,'haut gauche'],[2,1,'haut droit'],[0,3,'bas gauche'],[2,3,'bas droit']]){
    const corner = document.createElement('button')
    corner.setAttribute('aria-label','Coin '+label)
    corner.style.left = x?'100%':'0'
    corner.style.top = y===3?'100%':'0'
    box.append(corner)
    function move(a,b){
      rect[x] = x ? Math.min(1,Math.max(rect[0]+.12,a)) : Math.max(0,Math.min(rect[2]-.12,a))
      rect[y] = y===3 ? Math.min(1,Math.max(rect[1]+.12,b)) : Math.max(0,Math.min(rect[3]-.12,b))
      redraw()
    }
    corner.onkeydown = e=>{
      if(!e.key.startsWith('Arrow')) return
      e.preventDefault()
      move(rect[x]+.01*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),
           rect[y]+.01*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
    }
    corner.onpointerdown = e=>{
      const bounds = $('#original').getBoundingClientRect()
      const a = rect[x], b = rect[y]
      corner.setPointerCapture(e.pointerId)
      corner.onpointermove = p=>move(a+(p.clientX-e.clientX)/bounds.width,b+(p.clientY-e.clientY)/bounds.height)
      corner.onlostpointercapture = ()=>corner.onpointermove = null
    }
  }
  $('#reset').onclick = ()=>{rect = [...full];redraw()}
  $('#apply').onclick = ()=>{
    item.crop = rect
    cropper.close()
    render()
    if(viewer.open) view(index)
  }
  redraw()
  cropper.showModal()
}

function draggable(row,index){
  const grip = row.querySelector('.grip')
  grip.onpointerdown = e=>{
    if(!e.isPrimary || items.length<2) return
    grip.setPointerCapture(e.pointerId)
    const rows = [...document.querySelectorAll('.row')]
    const start = scrollY+e.clientY
    let dest = index, y = e.clientY, frame
    row.classList.add('moving')
    function tick(){
      const bottom = $('#create').getBoundingClientRect().top
      if(y<55) scrollBy(0,-8)
      else if(y<innerHeight && y>Math.min(innerHeight-55,bottom)) scrollBy(0,8)
      const delta = scrollY+y-start
      dest = Math.max(0,Math.min(rows.length-1,index+Math.round(delta/row.offsetHeight)))
      rows.forEach((other,i)=>{
        const shift = i===index ? delta : i>index && i<=dest ? -row.offsetHeight : i<index && i>=dest ? row.offsetHeight : 0
        other.style.transform = 'translateY('+shift+'px)'
      })
      frame = requestAnimationFrame(tick)
    }
    tick()
    grip.onpointermove = p=>{y=p.clientY}
    grip.onlostpointercapture = ()=>{
      cancelAnimationFrame(frame)
      row.classList.remove('moving')
      rows.forEach(el=>el.style.transform='')
      grip.onpointermove = null
    }
    grip.onpointerup = p=>{
      grip.onlostpointercapture()
      if(dest!==index){
        items.splice(dest,0,...items.splice(index,1))
        render()
      }
    }
  }
}

const jobs = {merge:[],shrink:[]}
const names = {merge:'Fusion',shrink:'Document compressé'}
const picker = $('#pdfInput'), run = $('#run'), output = $('#output')
let tool = 'home'
function sizeOf(bytes){
  if(bytes<1000) return bytes+' octets'
  const mb = bytes>=1e6
  return (bytes/(mb?1e6:1000)).toLocaleString('fr',{maximumFractionDigits:2})+(mb?' Mo':' Ko')
}
const pages = workshop(offer,progress)
function navigate(next){
  pages.open(next)
  tool = next
  $('#home').hidden = tool!=='home'
  $('#toolbar').hidden = tool==='home'
  $('#images').hidden = tool!=='images'
  $('#documents').hidden = !jobs[tool]
  if(jobs[tool]){
    const merge = tool==='merge'
    $('#toolTitle').textContent = merge?'Fusionner des PDF':'Compresser un PDF'
    $('#hint').textContent = merge?'Ajoutez au moins deux PDF dans l’ordre souhaité.':'Choisissez un PDF pour réduire sa taille.'
    $('#warning').textContent = merge?'Les signets et les liens internes peuvent être perdus.':'Les photos peuvent perdre en netteté.'
    $('#shrinkPrefs').hidden = merge
    picker.multiple = merge
    output.value = names[tool]
    showFiles()
  }
  scrollTo(0,0)
}
document.querySelectorAll('[data-tool]').forEach(button=>button.onclick = ()=>navigate(button.dataset.tool))
$('#back').onclick = ()=>navigate('home')
output.oninput = ()=>names[tool] = output.value
$('#pick').onclick = ()=>picker.click()
picker.onchange = ()=>{
  if(!picker.files.length) return
  if(tool==='shrink'){
    jobs.shrink = [picker.files[0]]
    output.value = names.shrink = picker.files[0].name.replace(/\.pdf$/i,'')+' - compressé'
  } else jobs.merge.push(...picker.files)
  picker.value = ''
  showFiles()
}
function showFiles(){
  const files = jobs[tool], merge = tool==='merge'
  const list = $('#pdfList')
  $('#pdfError').textContent = ''
  list.replaceChildren()
  files.forEach((file,i)=>{
    const row = document.createElement('div')
    row.className = 'pdfRow'
    const label = document.createElement('div')
    label.textContent = (i+1)+'. '+file.name
    const info = document.createElement('span')
    info.textContent = sizeOf(file.size)
    label.append(info)
    row.append(label)
    function control(symbol,title,to,disabled){
      const button = document.createElement('button')
      button.innerHTML = icon(symbol)
      button.setAttribute('aria-label',title+' le PDF '+(i+1))
      button.disabled = disabled
      button.onclick = ()=>{
        files.splice(i,1)
        if(to!==null) files.splice(to,0,file)
        showFiles()
      }
      row.append(button)
    }
    if(merge){
      control('up','Monter',i-1,i===0)
      control('down','Descendre',i+1,i===files.length-1)
    }
    control('remove','Retirer',null,false)
    list.append(row)
  })
  $('#pick span').textContent = merge?'Ajouter des PDF':files.length?'Changer de PDF':'Choisir un PDF'
  run.textContent = merge?'Fusionner les PDF':'Compresser le PDF'
  run.disabled = files.length<(merge?2:1)
}
run.onclick = ()=>{
  const files = jobs[tool], merge = tool==='merge'
  const max = $('#maxMB')
  const value = merge ? '' : max.value.trim().replace(',','.')
  if(value && (!/^\d*\.?\d+$/.test(value) || +value<.01 || +value>1000)){
    max.setCustomValidity('Indiquez un nombre entre 0,01 et 1 000 Mo.')
    return max.reportValidity()
  }
  const ceiling = Math.floor(Number(value)*1e6)
  if(ceiling && files[0].size<=ceiling){
    $('#pdfError').textContent = 'Votre PDF respecte déjà cette limite. Vous pouvez conserver l’original.'
    return
  }
  progress(0)
  const caption = run.textContent
  const error = $('#pdfError')
  error.textContent = ''
  run.disabled = $('#back').disabled = $('#pdfControls').disabled = true
  run.textContent = 'Préparation…'
  let task
  function finish(message=''){
    progress(message?null:100)
    task?.terminate()
    run.disabled = $('#back').disabled = $('#pdfControls').disabled = false
    run.textContent = caption
    error.textContent = message
    if(message) error.scrollIntoView({block:'center'})
  }
  const failure = ()=>finish('Traitement impossible. Essayez un fichier plus petit ou relancez Forma.')
  try {
    task = new Worker('./documents.js')
    task.onerror = task.onmessageerror = failure
    task.onmessage = ({data})=>{
      if(data.progress!=null){
        progress(data.progress)
        run.textContent = 'Traitement · '+data.progress+' %'
        return
      }
      if(data.error) return finish(data.error)
      const name = output.value.trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'-') || 'Document'
      const file = new File([data.bytes],name+'.pdf',{type:'application/pdf'})
      if(!merge && ((ceiling && file.size>ceiling) || file.size>=files[0].size)){
        finish()
        compressionOptions(files[0],file,ceiling)
        return
      }
      const summary = merge ? data.pages+' pages' : 'Original de '+sizeOf(files[0].size)+' · gain de '+sizeOf(files[0].size-file.size)
      finish()
      offer(file,0,' · '+summary)
    }
    task.postMessage({files,merge,ceiling,level:$('#level').selectedIndex})
  } catch { failure() }
}

const appearance = $('#theme'), systemDark = matchMedia('(prefers-color-scheme: dark)')
function setTheme(){
  const light=appearance.value==='auto' ? !systemDark.matches : appearance.value==='light'
  document.documentElement.dataset.theme=light?'light':'dark'
  $('meta[name=theme-color]').content=light?'#e7f1ff':'#0a0e16'
}
try {
  const saved=localStorage.getItem('convertio.appearance')
  if(['auto','light','dark'].includes(saved)) appearance.value=saved
} catch {}
appearance.onchange=()=>{
  setTheme()
  try {localStorage.setItem('convertio.appearance',appearance.value)} catch {}
}
systemDark.addEventListener('change',setTheme)
setTheme()
$('#maxMB').oninput=e=>e.target.setCustomValidity('')

let hideProgress
function progress(value){
  clearTimeout(hideProgress)
  const meter=$('#meter')
  const running=value!==null && value<100
  $('#restart').disabled=$('#back').disabled=running
  meter.hidden=value===null
  if(value===null) return
  const n=Math.min(100,Math.floor(value))
  $('#meter progress').value=n
  $('#meter span').textContent=n+' %'
  if(!running) hideProgress=setTimeout(()=>meter.hidden=true,650)
}
$('#restart').onclick=()=>{
  if(pages.busy() || !confirm('Recommencer cet outil et effacer sa sélection ? Les fichiers originaux restent intacts.')) return
  if(tool==='sign') pages.clear()
  else if(tool==='images'){
    for(const item of items) release(item.thumb)
    items.length=0
    target=0
    $('#compress').textContent='Poids cible'
    $('#filename').value='Document'
    $('input[name=q][value="1"]').checked=true
    $('#error').textContent=''
    render()
  } else {
    jobs[tool]=[]
    output.value=names[tool]=tool==='merge'?'Fusion':'Document compressé'
    if(tool==='shrink'){
      $('#maxMB').value=''
      $('#maxMB').setCustomValidity('')
      $('#level').selectedIndex=1
    }
    showFiles()
  }
  scrollTo(0,0)
}

function compressionOptions(original,candidate,ceiling,attempted=false,failed=false){
  const dialog=$('#fallback')
  const smaller=candidate.size<original.size
  const best=smaller?candidate:original
  const exact=file=>file.size.toLocaleString('fr')+' octets'
  $('#fallbackTitle').textContent=failed?'Conversion en images impossible':ceiling?'Limite non atteinte':'Aucun gain de taille'
  $('#bestSize').textContent=(smaller?'Meilleur résultat · ':'Original inchangé · ')+sizeOf(best.size)+' ('+exact(best)+')'+
    (ceiling?' pour une limite de '+sizeOf(ceiling):'')
  const keep=$('#keepBest')
  keep.textContent=smaller?'Récupérer le meilleur résultat':'Récupérer l’original'
  keep.onclick=()=>{
    dialog.close()
    offer(best,0,ceiling?' · Limite dépassée':' · Original')
  }
  const gray=$('#gray')
  if(!attempted) gray.checked=false
  $('#maximum').onclick=async ()=>{
    const grayscale=gray.checked
    dialog.close()
    const caption=run.textContent
    run.disabled=$('#pdfControls').disabled=true
    run.textContent='Compression maximale…'
    progress(0)
    let flat
    try {
      const {flatten}=await import('./maximum.js')
      flat=await flatten(original,candidate.name,ceiling||Math.floor(original.size*.65),grayscale,progress)
    } catch {
      compressionOptions(original,candidate,ceiling,true,true)
      return
    } finally {
      progress(flat?100:null)
      run.disabled=$('#pdfControls').disabled=false
      run.textContent=caption
    }
    if(flat.size<original.size && (!ceiling || flat.size<=ceiling)){
      offer(flat,0,' · Pages converties en images. Vérifiez la lisibilité avant enregistrement.')
    } else {
      compressionOptions(original,flat.size<candidate.size?flat:candidate,ceiling,true)
    }
  }
  dialog.onclose=()=>{
    keep.onclick=null
    $('#maximum').onclick=null
  }
  dialog.showModal()
}
