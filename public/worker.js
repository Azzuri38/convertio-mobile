import {encode} from './draw.js'

self.onmessage = async ({data})=>{
  let img,canvas
  try {
    img = await createImageBitmap(data.file,{imageOrientation:'from-image'})
    canvas = new OffscreenCanvas(1,1)
    postMessage(await encode(canvas,img,data))
  } catch {
    postMessage(null)
  } finally {
    img?.close()
    if(canvas) canvas.width = canvas.height = 0
  }
}
