import type {GlassMap} from '../../../src/lib/glassOptics'

// A rounded capsule has two semicircular ends and a straight central section.
// Its normals are analytic. Keep the centre neutral, with a single smooth bend
// and a narrow returning reflection near the edge. No page pixels are read.
export function lensVectors(width:number,height:number):GlassMap|null {
  const canvas = document.createElement('canvas')
  canvas.width = width*3
  canvas.height = height*3
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const pixels = ctx.createImageData(canvas.width,canvas.height)
  const r = height/2
  for (let i=0;i<pixels.data.length;i+=4) {
    const x = (i/4%canvas.width+.5)/3
    const dx = x-Math.max(r,Math.min(width-r,x))
    const dy = (Math.floor(i/4/canvas.width)+.5)/3-r
    const distance = Math.hypot(dx,dy)
    const depth = r-distance
    let slope = 0
    if (depth>=0 && depth<17) {
      // The bend tapers to zero at the silhouette. Its derivative stays
      // below one so adjacent samples of the rail never reverse order.
      const bend = .82*depth*(1-depth/17)**2
      const bow = 1-.4*((2*x-width)/width)**2
      slope = bend*bow/distance
    }
    pixels.data[i] = 128+dx*slope*12
    pixels.data[i+1] = 128+dy*slope*12
    pixels.data[i+2] = 128
    pixels.data[i+3] = 255
  }
  ctx.putImageData(pixels,0,0)
  return {width,height,dataUrl:canvas.toDataURL()}
}

// The live panel and its labels have different apparent depths. Filtering
// the panel itself keeps the curved ends visible even in mobile WebKit,
// where SVG filters on a backdrop cannot be relied upon.
export function LensFilters({name,map}:{name:string,map:GlassMap}) {
  const field = <feImage href={map.dataUrl} width={map.width} height={map.height} result="field"/>
  const bounds = {x:'0',y:'0',width:'100%',height:'100%',colorInterpolationFilters:'sRGB'} as const
  const bend = (scale:number,result:string)=><feDisplacementMap in="SourceGraphic" in2="field"
    xChannelSelector="R" yChannelSelector="G" scale={scale} result={result}/>
  return <defs>
    <filter id={name+'-back'} {...bounds}>{field}{bend(-37,'page')}</filter>
    <filter id={name+'-rail'} {...bounds}>{field}{bend(22,'rail')}<feGaussianBlur stdDeviation=".55"/></filter>
    <filter id={name} {...bounds}>
      {field}
      {bend(-30,'cool')}
      <feFlood floodColor="#29dfff" floodOpacity=".68"/>
      <feComposite in2="cool" operator="in" result="cyan"/>
      {bend(-6,'warm')}
      <feFlood floodColor="#a969ff" floodOpacity=".52"/>
      <feComposite in2="warm" operator="in" result="violet"/>
      {bend(-17,'ink')}
      <feMerge><feMergeNode in="cyan"/><feMergeNode in="violet"/><feMergeNode in="ink"/></feMerge>
      <feGaussianBlur stdDeviation=".3"/>
    </filter>
  </defs>
}
