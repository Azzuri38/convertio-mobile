const $ = id=>document.getElementById(id)
const modes = {
  sign:['Signer un PDF','Dessinez puis déplacez votre signature sur la page.','Enregistrer le PDF signé','signé'],
  edit:['Modifier un PDF','Déplacez, pivotez ou retirez la page affichée.','Enregistrer les modifications','modifié'],
  extract:['Extraire des pages','Sélectionnez les pages à copier dans un nouveau PDF.','Extraire','extrait']
}
const clamp = (x,max)=>Math.min(max,Math.max(0,x))

export function workshop(offer){
  let mode, source, doc, rows=[], pos=0, history=[], viewport, busy=false
  const sessions=new Map()
  const screen=$('pageCanvas'), stage=$('surface'), stamp=$('stamp'), status=$('workStatus')
  const go=$('exportPages'), jump=$('jump'), pad=$('pad'), ink=$('ink')
  const ctx=ink.getContext('2d')
  const current=()=>rows[pos]
  function lock(value){
    busy=value
    $('operations').disabled=$('back').disabled=go.disabled=value
  }
  function controls(){
    $('older').disabled=pos===0
    $('newer').disabled=pos===rows.length-1
    $('earlier').disabled=pos===0
    $('later').disabled=pos===rows.length-1
    $('discard').disabled=rows.length===1
    $('undoPage').disabled=!history.length
    const selected=rows.filter(r=>r.selected)
    const signed=rows.filter(r=>r.mark)
    $('include').textContent=current()?.selected?'✓ Retirer':'Sélectionner'
    $('include').setAttribute('aria-pressed',String(!!current()?.selected))
    $('allPages').textContent=selected.length===rows.length?'Tout retirer':'Tout choisir'
    $('chosen').textContent=selected.length?'Pages retenues · '+selected.map(r=>r.num).join(', '):'Aucune page sélectionnée'
    $('erase').disabled=!current()?.mark
    $('resizeInk').hidden=!current()?.mark
    $('write').textContent=current()?.mark?'Refaire la signature':'Dessiner ma signature'
    go.textContent=modes[mode][2]+(mode==='extract'?' ('+selected.length+')':'')
    go.disabled=busy || !doc || (mode==='extract'&&!selected.length) || (mode==='sign'&&!signed.length)
    jump.replaceChildren(...rows.map((r,i)=>new Option('Page '+(i+1)+' / '+rows.length+
      (mode==='edit'?' · orig. '+r.num:r.selected||r.mark?' ✓':''),i)))
    jump.value=pos
  }

  async function display(){
    lock(true)
    status.textContent='Chargement…'
    stamp.hidden=true
    stage.hidden=true
    try {
      const row=current()
      const page=await doc.getPage(row.num)
      const rotation=(page.rotate+row.turn)%360
      const base=page.getViewport({scale:1,rotation})
      viewport=page.getViewport({scale:1400/Math.max(base.width,base.height),rotation})
      screen.width=Math.round(viewport.width)
      screen.height=Math.round(viewport.height)
      stage.style.width='min(100%, '+(52*viewport.width/viewport.height)+'dvh)'
      await page.render({canvasContext:screen.getContext('2d'),viewport}).promise
      page.cleanup()
      stage.hidden=false
      status.textContent=''
      lock(false)
      position()
    } catch {
      lock(false)
      status.textContent='Aperçu impossible pour cette page. Essayez un autre PDF.'
    }
    controls()
    if(stage.hidden) go.disabled=$('write').disabled=true
    else $('write').disabled=false
  }

  function releaseSource(){
    doc?.destroy()
    doc=source=null
    sessions.clear()
    rows=[]
    history=[]
    viewport=null
    pos=0
    clear()
    stamp.removeAttribute('src')
    stamp.onpointermove=null
    screen.width=screen.height=0
    $('work').hidden=true
    $('chooseDoc').textContent='Choisir un PDF'
    $('docName').value=status.textContent=''
    controls()
  }
  $('closeSource').onclick=()=>{
    if(confirm('Fermer ce PDF dans les trois outils et effacer les modifications non exportées ?')) releaseSource()
  }
  $('chooseDoc').onclick=()=>$('sourceDoc').click()
  $('sourceDoc').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file || (doc && !confirm('Remplacer le PDF et abandonner les modifications en cours ?'))) return
    lock(true)
    status.textContent='Ouverture du PDF…'
    let task
    try {
      const pdf=await import('./reader.js')
      pdf.GlobalWorkerOptions.workerSrc=new URL('./reader-worker.js',import.meta.url).href
      task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
      const next=await task.promise
      if(!next.numPages || await next.getFieldObjects()) throw Error()
      releaseSource()
      doc=next
      source=file
      rows=Array.from({length:doc.numPages},(_,i)=>({num:i+1,turn:0}))
      history=[]
      pos=0
      $('work').hidden=false
      $('chooseDoc').textContent=file.name+' · Changer'
      $('docName').value=file.name.replace(/\.pdf$/i,'')+' - '+modes[mode][3]
      await display()
    } catch {
      task?.destroy()
      lock(false)
      controls()
      status.textContent='Ouverture impossible. Choisissez un PDF lisible, sans mot de passe ni formulaire.'
    }
  }
  function move(i){pos=i;display()}
  jump.onchange=()=>move(Number(jump.value))
  $('older').onclick=()=>move(pos-1)
  $('newer').onclick=()=>move(pos+1)
  function change(action){
    history.push({rows:rows.slice(),pos})
    if(history.length>50) history.shift()
    action()
    display()
  }
  function reorder(to){
    change(()=>{
      const [row]=rows.splice(pos,1)
      rows.splice(to,0,row)
      pos=to
    })
  }
  $('earlier').onclick=()=>reorder(pos-1)
  $('later').onclick=()=>reorder(pos+1)
  $('clockwise').onclick=()=>change(()=>rows[pos]={...current(),turn:(current().turn+90)%360})
  $('discard').onclick=()=>change(()=>{
    rows.splice(pos,1)
    pos=Math.min(pos,rows.length-1)
  })
  $('undoPage').onclick=()=>{
    const old=history.pop()
    rows=old.rows
    pos=old.pos
    display()
  }
  $('include').onclick=()=>{current().selected=!current().selected;controls()}
  $('allPages').onclick=()=>{
    const select=rows.some(r=>!r.selected)
    rows.forEach(r=>r.selected=select)
    controls()
  }

  function clear(){
    ctx.clearRect(0,0,ink.width,ink.height)
    $('placeInk').disabled=true
  }
  $('write').onclick=()=>{clear();pad.showModal()}
  $('clearInk').onclick=clear
  function point(e){
    const b=ink.getBoundingClientRect()
    return [(e.clientX-b.left)*ink.width/b.width,(e.clientY-b.top)*ink.height/b.height]
  }
  ink.onpointerdown=e=>{
    if(!e.isPrimary) return
    ink.setPointerCapture(e.pointerId)
    ctx.lineWidth=7
    ctx.strokeStyle='#10192b'
    ctx.lineCap=ctx.lineJoin='round'
    ctx.beginPath()
    ctx.moveTo(...point(e))
  }
  ink.onpointermove=e=>{
    if(!ink.hasPointerCapture(e.pointerId)) return
    ctx.lineTo(...point(e))
    ctx.stroke()
    $('placeInk').disabled=false
  }
  function position(){
    const m=current().mark
    stamp.hidden=!m
    if(!m) return
    m.width=Math.min(m.scale/100,.98*viewport.height/viewport.width*ink.width/ink.height)
    m.height=m.width*viewport.width/viewport.height*ink.height/ink.width
    m.x=clamp(m.x,1-m.width)
    m.y=clamp(m.y,1-m.height)
    $('scaleInk').value=m.scale
    if(stamp.src!==m.src) stamp.src=m.src
    for(const [key,n] of Object.entries({left:m.x,top:m.y,width:m.width,height:m.height}))
      stamp.style[key]=100*n+'%'
    // Map the visible lower-left corner and axes back through CropBox and /Rotate.
    const pdfPoint=(x,y)=>viewport.convertToPdfPoint(x*viewport.width,y*viewport.height)
    const [x,y]=pdfPoint(m.x,m.y+m.height)
    const length=([a,b])=>Math.hypot(a-x,b-y)
    m.draw={x,y,width:length(pdfPoint(m.x+m.width,m.y+m.height)),height:length(pdfPoint(m.x,m.y)),angle:viewport.rotation}
  }
  $('placeInk').onclick=()=>{
    current().mark={src:ink.toDataURL(),x:.33,y:.72,scale:34}
    pad.close()
    position()
    controls()
  }
  $('erase').onclick=()=>{delete current().mark;position();controls()}
  $('scaleInk').oninput=e=>{current().mark.scale=Number(e.target.value);position()}
  stamp.onpointerdown=e=>{
    if(!e.isPrimary) return
    const bounds=stage.getBoundingClientRect()
    const m=current().mark,{x,y}=m
    stamp.setPointerCapture(e.pointerId)
    stamp.onpointermove=p=>{
      if(!stamp.hasPointerCapture(p.pointerId)) return
      m.x=x+(p.clientX-e.clientX)/bounds.width
      m.y=y+(p.clientY-e.clientY)/bounds.height
      position()
    }
  }

  go.onclick=()=>{
    lock(true)
    go.textContent='Création du PDF…'
    const plan=rows.filter(r=>mode!=='extract'||r.selected).map(({num,turn,mark})=>({num,turn,mark:mark&&{src:mark.src,...mark.draw}}))
    let worker
    function finish(message){
      worker?.terminate()
      lock(false)
      controls()
      status.textContent=message
    }
    const fail=()=>finish('Export impossible. Essayez un PDF plus petit.')
    try {
      worker=new Worker('./documents.js')
      worker.onerror=worker.onmessageerror=fail
      worker.onmessage=({data})=>{
        if(data.progress) return
        if(data.error) return finish(data.error)
        const name=$('docName').value.trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'-')||'Document'
        finish('')
        offer(new File([data.bytes],name+'.pdf',{type:'application/pdf'}))
      }
      worker.postMessage({files:[source],plan})
    } catch {fail()}
  }

  return {
    active:()=>busy||!!source,
    open(next){
      $('workshop').hidden=!modes[next]
      if(!modes[next]) return
      if(doc) sessions.set(mode,{rows,pos,history,name:$('docName').value})
      mode=next
      $('pageTool').textContent=modes[mode][0]
      $('pageHelp').textContent=modes[mode][1]
      $('inkTools').hidden=mode!=='sign'
      $('selectionTools').hidden=mode!=='extract'
      $('pageActions').hidden=mode!=='edit'
      if(doc){
        const saved=sessions.get(mode)
        rows=saved?.rows ?? Array.from({length:doc.numPages},(_,i)=>({num:i+1,turn:0}))
        pos=saved?.pos ?? 0
        history=saved?.history ?? []
        $('docName').value=saved?.name ?? source.name.replace(/\.pdf$/i,'')+' - '+modes[mode][3]
        display()
      } else controls()
    }
  }
}
