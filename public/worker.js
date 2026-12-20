import {draw} from './draw.js'

self.onmessage = async ({data:{file,turn,limit,quality}})=>{
  let img,canvas
  try {
    img = await createImageBitmap(file,{imageOrientation:'from-image'})
    canvas = new OffscreenCanvas(1,1)
    const dimensions = draw(canvas,img,img.width,img.height,turn,limit)
    const blob = await canvas.convertToBlob({type:'image/jpeg',quality})
    postMessage(blob.type==='image/jpeg'?{blob,...dimensions}:null)
  } catch {
    postMessage(null)
  } finally {
    img?.close()
    if(canvas) canvas.width = canvas.height = 0
  }
}
