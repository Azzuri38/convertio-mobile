export function draw(canvas,img,sourceWidth,sourceHeight,turn,limit){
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
    ctx.drawImage(img,-w/2,-h/2,w,h)
    return {width,height}
}
