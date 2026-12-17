// Inward samples stretch the glyphs towards the silhouette. The rail is
// sampled outwards, so its white border bows into the glass. All distances
// are CSS pixels. These profiles are independent of device pixel density.
export const dispersion = [3.1,5.6,8.1] as const
export const railShift = 6

function profile(depth:number) {
  const t = Math.min(1,Math.max(0,(depth-3)/13))
  const fade = 1-t*t*(3-2*t)
  return {
    ink:(1-Math.exp(-depth/1.75))*fade,
    rail:.154*depth*Math.max(0,1-depth/22)**1.2,
    fade,
  }
}

export function prismMaps(width:number,height:number) {
  const canvas = document.createElement('canvas')
  canvas.width = width*3
  canvas.height = height*3
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const ink = ctx.createImageData(canvas.width,canvas.height)
  const rail = ctx.createImageData(canvas.width,canvas.height)
  const r = height/2
  for (let i=0;i<ink.data.length;i+=4) {
    const x = (i/4%canvas.width+.5)/3
    const y = (Math.floor(i/4/canvas.width)+.5)/3
    const dx = x-Math.max(r,Math.min(width-r,x))
    const dy = y-r
    const distance = Math.hypot(dx,dy)
    const d = Math.max(0,r-distance)
    const normal = 127/Math.max(.001,distance)
    const bend = profile(d)
    // The curved ends have the strongest dispersion. Keep the horizontal
    // strokes of the labels sharp near the straight parts of the rail.
    const side = .38+.62*Math.abs(dx)/Math.max(.001,distance)
    const a = normal*bend.ink*side
    const b = normal*bend.rail*(1-.28*((x-width/2)/(width/2))**2)
    ink.data[i] = 128+dx*a
    ink.data[i+1] = 128+dy*a
    ink.data[i+2] = 255*Math.min(1,bend.fade*2.4)*Math.min(1,side*1.35)
    ink.data[i+3] = 255
    rail.data[i] = 128+dx*b
    rail.data[i+1] = 128+dy*b
    rail.data[i+3] = 255
  }
  const image = (data:ImageData)=>{
    ctx.putImageData(data,0,0)
    return canvas.toDataURL()
  }
  return {width,height,ink:image(ink),rail:image(rail)}
}
