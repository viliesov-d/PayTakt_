// Distance along the inward normal of a capsule, in CSS pixels. The first
// 7–8 px see the same letters in reverse as the shoulder immediately below.
// Round the turn at the fold so a thin stroke doesn't break into two lines.
export function panelOffset(x:number,y:number,width:number,height:number) {
  const radius = height/2
  const dx = x-Math.max(radius,Math.min(x,width-radius))
  const dy = y-radius
  const distance = Math.hypot(dx,dy)
  const depth = radius-distance
  if (depth<=0 || depth>=24 || !distance) return {x:0,y:0,weight:0}

  const lower = Math.max(0,dy/distance)
  const mirror = 14.8-3.2*lower-2.69*depth
  const t = Math.max(0,(depth-10)/14)
  const shoulder = -6.6*(1-.2*lower)*(1-t*t*(3-2*t))
  const knee = Math.max(0,2-Math.abs(mirror-shoulder))
  const shift = Math.max(mirror,shoulder)+knee*knee/8
  const weight = Math.min(1,(24-depth)/9)
  return {x:-dx*shift/distance,y:-dy*shift/distance,weight:weight*weight*(3-2*weight)}
}

// The existing SVG feDisplacementMap uses CSS pixels and 0.5 as neutral.
// This PNG contains vectors only. The browser samples the live backdrop.
export function panelMap(width:number,height:number,scale:number) {
  const canvas = document.createElement('canvas')
  canvas.width = width*2
  canvas.height = height*2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const pixels = ctx.createImageData(canvas.width,canvas.height)
  const {data} = pixels
  for (let i=0;i<data.length;i+=4) {
    const x = (i/4%canvas.width+.5)/2
    const y = (Math.floor(i/4/canvas.width)+.5)/2
    const offset = panelOffset(x,y,width,height)
    data[i] = 255*(.5+offset.x/scale)
    data[i+1] = 255*(.5+offset.y/scale)
    data[i+3] = 255
  }
  ctx.putImageData(pixels,0,0)
  return {width,height,dataUrl:canvas.toDataURL()}
}
