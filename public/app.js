import {draw} from './draw.js'
import {documentPDF} from './pdf.js'
const $ = s=>document.querySelector(s)
const icons = {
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
async function raster({file,turn},[limit,quality]){
  if(window.OffscreenCanvas && window.createImageBitmap && window.Worker){
    try {
      worker ??= new Worker('./worker.js',{type:'module'})
      const result = await new Promise((resolve,reject)=>{
        worker.onmessage = e=>resolve(e.data)
        worker.onerror = reject
        worker.postMessage({file,turn,limit,quality})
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
    const {width,height} = draw(canvas,img,img.naturalWidth,img.naturalHeight,turn,limit)
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
    if(!blob || blob.type!=='image/jpeg') throw Error()
    return {blob,width,height}
  } finally {
    release(img.src)
    img.removeAttribute('src')
    canvas.width = canvas.height = 0
  }
}

function render(){
  const pages = $('#pages')
  pages.replaceChildren()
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
    row.innerHTML = '<b>'+(i+1)+'</b><img alt="">'
    const img = row.querySelector('img')
    img.src = item.thumb
    img.alt = item.file.name
    if(item.turn) img.style.transform = 'rotate('+item.turn*90+'deg)'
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
    action('rotate','Pivoter',()=>item.turn=(item.turn+1)%4)
    action('remove','Retirer',()=>{release(item.thumb);items.splice(i,1)})
    pages.append(row)
  })
}

async function batch(list,process){
  $('#editor').disabled = $('#create').disabled = true
  const failures = []
  try {
    for(const [i,item] of list.entries()){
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
document.querySelectorAll('input[type=file]').forEach(input=>{
  input.onchange = ()=>{
    const list = Array.from(input.files,file=>({file,turn:0}))
    input.value = ''
    batch(list,async item=>{
      item.thumb = url((await raster(item,[180,.8])).blob)
      items.push(item)
    })
  }
})
$('#create').onclick = async ()=>{
  const pdf = documentPDF(items.length)
  const quality = qualities[$(':checked').value]
  if(!await batch(items,async (item,i)=>pdf.add(i,await raster(item,quality)))) return
  const name = $('#filename').value.trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'-').trim() || 'Document'
  const file = pdf.finish(name+'.pdf')
  const download = $('#download'), dialog = $('dialog'), share = $('#share')
  download.href = url(file)
  download.download = file.name
  $('#result').textContent = file.name+' · '+(file.size/1e6).toLocaleString('fr',{maximumFractionDigits:2})+' Mo'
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
  if(items.length || $('#editor').disabled || $('#filename').value !== 'Document' || !$('[value="1"]').checked){
    notice.textContent = 'Mise à jour prête. Terminez votre PDF puis fermez et rouvrez Convertio.'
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
    if(initialController && sw.controller !== initialController && !update.disabled) applyUpdate()
  })
  const registration = sw.register('./sw.js',{updateViaCache:'none'}).catch(()=>{
    notice.textContent = 'Installation impossible. Vérifiez votre connexion et rechargez la page.'
  })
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
        notice.textContent = 'Convertio est à jour.'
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
