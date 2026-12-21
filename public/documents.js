// Dedicated worker. PDF bytes never leave the device.
importScripts('./pdf-lib.min.js')
const {PDFDocument,PDFName,PDFRawStream} = PDFLib
const key = PDFName.of

const report = n=>postMessage({progress:Math.floor(n)})
async function optimize(doc,level,onStep){
  const [limit,quality] = [[3200,.94],[2700,.9],[2400,.86],[1600,.7],[1100,.52],[820,.43],[580,.35],[360,.29]][level]
  const streams = doc.context.enumerateIndirectObjects().filter(([,obj])=>obj instanceof PDFRawStream)
  for(const [index,[ref,obj]] of streams.entries()){
    if(index%20===0) onStep(index/streams.length)
    const dict = obj.dict
    const get = name=>dict.lookup(key(name))
    const bytes = obj.contents
    if(bytes.length<1024) continue
    let bitmap, canvas
    try {
      if(get('Subtype')===key('Image') && get('BitsPerComponent')?.asNumber()===8 &&
          get('Filter')===key('FlateDecode') && isRGB(get('ColorSpace')) &&
          (!get('DecodeParms') || get('DecodeParms').keys().length===0) && !['Mask','SMask','Decode','ImageMask'].some(get)){
        bitmap = await decodeRGB(bytes,get('Width').asNumber(),get('Height').asNumber())
      } else if(!get('Filter') && !get('DecodeParms') && self.CompressionStream){
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
        const encoded = new Uint8Array(await new Response(stream).arrayBuffer())
        if(encoded.length+40<bytes.length){
          const copy = dict.clone()
          copy.set(key('Filter'),key('FlateDecode'))
          doc.context.assign(ref,PDFRawStream.of(copy,encoded))
        }
      } else if(get('Filter')===key('DCTDecode') && get('Subtype')===key('Image') &&
          isRGB(get('ColorSpace')) && (!get('DecodeParms') || get('DecodeParms').keys().length===0) && !['Mask','SMask','Decode','ImageMask'].some(get)){
        bitmap = await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}),{imageOrientation:'none'})
      }
      if(bitmap){
        if(bitmap.width!==get('Width').asNumber() || bitmap.height!==get('Height').asNumber()) continue
        const scale = Math.min(1,limit/Math.max(bitmap.width,bitmap.height))
        canvas = new OffscreenCanvas(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)))
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
        const jpeg = await canvas.convertToBlob({type:'image/jpeg',quality})
        if(jpeg.type==='image/jpeg' && jpeg.size<bytes.length){
          const copy = dict.clone()
          copy.set(key('Filter'),key('DCTDecode'))
          copy.delete(key('DecodeParms'))
          copy.set(key('Width'),doc.context.obj(canvas.width))
          copy.set(key('Height'),doc.context.obj(canvas.height))
          doc.context.assign(ref,PDFRawStream.of(copy,new Uint8Array(await jpeg.arrayBuffer())))
        }
      }
    } catch { /* Unsupported codecs keep the original stream. */ }
    finally {
      bitmap?.close()
      if(canvas) canvas.width = canvas.height = 0
    }
  }
}

self.onmessage = async ({data:{files,merge,level,plan,ceiling}})=>{
  let name = ''
  try {
    let output = merge ? await PDFDocument.create() : null
    for(const [i,file] of files.entries()){
      name = file.name
      report(3+85*i/files.length)
      const doc = await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false})
      if(!doc.getPageCount()) throw Error()
      if(doc.catalog.has(key('AcroForm')) || doc.catalog.has(key('Perms'))){
        postMessage({error:name+' contient un formulaire ou une signature. Utilisez une copie aplatie.'})
        return
      }
      if(plan){
        output = await PDFDocument.create()
        const pages = await output.copyPages(doc,plan.map(row=>row.num-1))
        for(const [index,page] of pages.entries()){
          if(index%5===0) report(20+68*index/pages.length)
          const {mark} = plan[index]
          if(mark){
            const {src,angle,...dimensions} = mark
            page.drawImage(await output.embedPng(src),{...dimensions,rotate:PDFLib.degrees(angle)})
          }
          output.addPage(page)
        }
      } else if(merge){
        const pages = await output.copyPages(doc,doc.getPageIndices())
        for(const page of pages) output.addPage(page)
      } else {
        // Each pass starts from the original to avoid repeated JPEG degradation.
        let best
        const start=ceiling ? 0 : level+2
        const passes=ceiling ? 8 : 1
        for(let pass=0;pass<passes;pass++){
          const candidate=pass===0 ? doc : await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false})
          const step=f=>report(6+90*(pass+f)/passes)
          step(0)
          await optimize(candidate,start+pass,f=>step(.85*f))
          step(.9)
          const bytes=await candidate.save({useObjectStreams:true})
          if(!best || bytes.length<best.length) best=bytes
          if(!ceiling || best.length<=ceiling) break
        }
        postMessage({bytes:best,pages:doc.getPageCount()},[best.buffer])
        return
      }
    }
    report(95)
    const bytes = await output.save({useObjectStreams:true})
    postMessage({bytes,pages:output.getPageCount()},[bytes.buffer])
  } catch(e){
    postMessage({error:name+(e.name==='EncryptedPDFError'||/encrypted/i.test(e.message)?' est protégé. Choisissez un PDF non chiffré.':' est illisible ou trop volumineux. Essayez un autre PDF.')})
  }
}

function isRGB(space){
  if(space===key('DeviceRGB')) return true
  if(!(space instanceof PDFLib.PDFArray) || space.lookup(0)!==key('ICCBased')) return false
  return space.lookup(1)?.dict?.lookup(key('N'))?.asNumber()===3
}

// Limit expansion to the declared dimensions. Predictors and masks are excluded.
async function decodeRGB(bytes,w,h){
  if(!(w>0 && h>0 && w*h<=8000000)) throw Error()
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  const pixels=new ImageData(w,h)
  let offset=0
  try {
    while(true){
      const {value,done}=await reader.read()
      if(done) break
      if(value.length>3*w*h-offset) throw Error()
      for(const component of value){
        const i=offset+Math.floor(offset/3)
        pixels.data[i]=component
        if(++offset%3===0) pixels.data[i+1]=255
      }
    }
  } finally {await reader.cancel()}
  if(offset!==3*w*h) throw Error()
  return createImageBitmap(pixels)
}
