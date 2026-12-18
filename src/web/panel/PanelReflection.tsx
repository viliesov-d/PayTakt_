import {useEffect,useRef} from 'react'
import {panelOffset} from './optics'
import {paintStrip} from './strip'

export {panelMap} from './optics'

// Precompute pixel lookups only when the panel changes size. The middle stays
// transparent, leaving the normal backdrop and user-selected blur untouched.
function projection(width:number,height:number,scale:number) {
  const frame = new ImageData(width*scale,height*scale)
  const output = new Uint32Array(frame.data.buffer)
  const source = new Int32Array(output.length).fill(-1)
  const weight = new Float32Array(output.length)
  for (let i=0;i<source.length;i++) {
    const x = i%frame.width
    const y = Math.floor(i/frame.width)
    const offset = panelOffset((x+.5)/scale,(y+.5)/scale,width,height)
    if (!offset.weight) continue
    source[i] = Math.round(y+offset.y*scale)*frame.width+Math.round(x+offset.x*scale)
    weight[i] = offset.weight
  }
  return (pixels:ImageData)=>{
    const input = new Uint32Array(pixels.data.buffer)
    for (let i=0;i<source.length;i++) {
      if (source[i]<0) continue
      output[i] = input[source[i]]
      frame.data[4*i+3] *= weight[i]
    }
    return frame
  }
}

export function PanelReflection() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas = ref.current!
    const nav = canvas.closest<HTMLElement>('.b13-dock')
    const main = nav?.closest('.app-shell')?.querySelector<HTMLElement>('.main-content')
    const ctx = canvas.getContext('2d')
    const strip = document.createElement('canvas')
    const brush = strip.getContext('2d',{willReadFrequently:true})
    if (!nav || !main || !ctx || !brush?.roundRect || typeof Path2D==='undefined') return
    const media = matchMedia('(max-width:880px) and (prefers-contrast:no-preference) and (forced-colors:none)')
    const solid = matchMedia('(prefers-reduced-transparency:reduce)')
    const scale = devicePixelRatio>1 ? 2 : 1
    let project:ReturnType<typeof projection>
    let frame = 0
    const paint = ()=>{
      frame = 0
      if (document.hidden || !media.matches || solid.matches) {
        ctx.clearRect(0,0,canvas.width,canvas.height)
        return
      }
      const box = nav.getBoundingClientRect()
      const width = nav.clientWidth, height = nav.clientHeight
      if (!width || !height) return
      if (!project || canvas.width!==width*scale || canvas.height!==height*scale) {
        canvas.width = strip.width = width*scale
        canvas.height = strip.height = height*scale
        project = projection(width,height,scale)
      }
      paintStrip(brush,main,box,scale)
      ctx.putImageData(project(brush.getImageData(0,0,strip.width,strip.height)),0,0)
    }
    const schedule = ()=>{ if (!frame) frame = requestAnimationFrame(paint) }
    const resize = new ResizeObserver(schedule)
    resize.observe(nav)
    resize.observe(main)
    const changes = new MutationObserver(schedule)
    changes.observe(main,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','open']})
    changes.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
    const events = new AbortController()
    const options = {passive:true,signal:events.signal}
    window.addEventListener('scroll',schedule,options)
    window.addEventListener('resize',schedule,options)
    window.visualViewport?.addEventListener('resize',schedule,options)
    document.addEventListener('visibilitychange',schedule,options)
    main.addEventListener('animationend',schedule,options)
    main.addEventListener('transitionend',schedule,options)
    media.addEventListener('change',schedule,options)
    solid.addEventListener('change',schedule,options)
    schedule()
    return ()=>{
      events.abort()
      changes.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
    }
  },[])
  return <canvas ref={ref} className="b17-reflection" aria-hidden="true"/>
}
