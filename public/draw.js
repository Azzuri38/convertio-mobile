export function draw(canvas,img,sourceWidth,sourceHeight,turn,limit,[left,top,right,bottom]=[0,0,1,1]){
    const x = left*sourceWidth, y = top*sourceHeight
    sourceWidth *= right-left
    sourceHeight *= bottom-top
    const scale = Math.min(1,limit/Math.max(sourceWidth,sourceHeight))
    const w = Math.max(1,Math.round(sourceWidth*scale))
    const h = Math.max(1,Math.round(sourceHeight*scale))
    canvas.width = turn%2?h:w
    canvas.height = turn%2?w:h
    const {width,height} = canvas
    const ctx = canvas.getContext('2d',{alpha:false})
    ctx.fillStyle = 'white'
    ctx.fillRect(0,0,width,height)
    ctx.translate(width/2,height/2)
    ctx.rotate(turn*Math.PI/2)
    ctx.drawImage(img,x,y,sourceWidth,sourceHeight,-w/2,-h/2,w,h)
    return {width,height}
}

// Reuse the decoded original for each attempt, including the Safari fallback.
export async function encode(canvas,img,{turn,crop,limit,quality,budget}){
  let best
  for(let pass=0; pass<7; pass++){
    const dims = draw(canvas,img,img.naturalWidth||img.width,img.naturalHeight||img.height,turn,limit,crop)
    const blob = canvas.convertToBlob
      ? await canvas.convertToBlob({type:'image/jpeg',quality})
      : await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
    if(blob?.type!=='image/jpeg') throw Error()
    if(!best || blob.size<best.blob.size) best = {...dims,blob}
    if(!budget || blob.size<=budget || Math.max(dims.width,dims.height)<=160) break
    quality = Math.max(.38,quality-.09)
    limit = Math.max(160,Math.max(dims.width,dims.height)*Math.min(.9,Math.sqrt(budget/blob.size)*1.08))
  }
  return best
}
