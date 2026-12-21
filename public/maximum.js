import {documentPDF} from './pdf.js'

async function fitPage(source,budget){
  const canvas=document.createElement('canvas')
  let best
  try {
    let edge=Math.max(source.width,source.height)
    for(let pass=0;pass<6;pass++){
      const factor=edge/Math.max(source.width,source.height)
      canvas.width=Math.max(1,Math.round(source.width*factor))
      canvas.height=Math.max(1,Math.round(source.height*factor))
      canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
      let low=.34, high=.94, fit
      for(let step=0;step<6;step++){
        const quality=step===0?high:step===1?low:(low+high)/2
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
        if(blob?.type!=='image/jpeg') throw Error()
        const page={blob,width:canvas.width,height:canvas.height}
        if(!best || best.blob.size>blob.size) best=page
        if(blob.size<=budget){
          fit=page
          low=quality
          if(step===0) return fit
        } else {
          high=quality
          if(step===1) break
        }
      }
      if(fit) return fit
      if(edge<=480) break
      edge=Math.max(480,edge*Math.min(.85,Math.sqrt(budget/best.blob.size)*.98))
    }
    return best
  } finally {canvas.width=canvas.height=0}
}

export async function flatten(file,name,ceiling,gray,progress){
  const pdf=await import('./reader.js')
  pdf.GlobalWorkerOptions.workerSrc=new URL('./reader-worker.js',import.meta.url).href
  const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true,stopAtErrors:true})
  const canvas=document.createElement('canvas')
  try {
    const doc=await task.promise
    const result=documentPDF(doc.numPages)
    let remaining=ceiling-500-750*doc.numPages
    for(let i=0;i<doc.numPages;i++){
      const page=await doc.getPage(i+1)
      const {width,height}=page.getViewport({scale:1})
      const viewport=page.getViewport({scale:Math.min(3,2600/Math.max(width,height))})
      canvas.width=Math.ceil(viewport.width)
      canvas.height=Math.ceil(viewport.height)
      const ctx=canvas.getContext('2d',{alpha:false})
      await page.render({canvasContext:ctx,viewport,background:'white'}).promise
      page.cleanup()
      if(gray){
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
        const d=pixels.data
        for(let j=0;j<d.length;j+=4) d[j]=d[j+1]=d[j+2]=.299*d[j]+.587*d[j+1]+.114*d[j+2]
        ctx.putImageData(pixels,0,0)
      }
      const pageImage=await fitPage(canvas,Math.max(1,remaining/(doc.numPages-i)))
      remaining-=pageImage.blob.size
      result.add(i,pageImage,width,height)
      canvas.width=canvas.height=0
      progress(98*(i+1)/doc.numPages)
    }
    return result.finish(name)
  } finally {
    canvas.width=canvas.height=0
    await task.destroy()
  }
}
