import {webRevision} from './design'
import {useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent} from 'react'
import {OpticalGlass} from '../components/OpticalGlass'
import {makeGlassDisplacementMap, type GlassMap} from '../lib/glassOptics'
import {navigationKeyIndex, navigationPosition} from '../lib/navigationSlider'
import {dockOverlayAlpha, dockOpticalBlurPx} from '../lib/uiPreferences'
import {MobileTabs} from './Navigation'
import {dockMotion} from './motion'
import {LensFilters,lensVectors} from './Lens'
import {Prism} from './Prism'
import {needsPhoneLens} from './phone'
import {panelMap,PanelReflection} from './panel/PanelReflection'

type Props<T extends string> = ComponentProps<typeof MobileTabs<T>>
type Gesture = {id:number, start:number, index:number, dragging:boolean, first:number, last:number, tracking?:AbortController}
const b15 = webRevision>=15
const b14 = webRevision>=14
const phone = b15 && typeof window!=='undefined' && needsPhoneLens()
const panelOptics = webRevision>=17 ? {map:panelMap,fallback:<PanelReflection/>} : undefined

export function BrowserTabs<T extends string>(props:Props<T>) {
  return props.appearanceStyle==='glass' ? <LiquidTabs {...props}/> : <MobileTabs {...props}/>
}

// SVG filters on the glyphs work independently of support for SVG backdrop
// filters. Only the curved rim separates the colours. The centre stays sharp.
function Refraction({name}:{name:string}) {
  const ref = useRef<SVGSVGElement>(null)
  const [map,setMap] = useState<GlassMap|null>(null)
  useLayoutEffect(()=>{
    const lens = ref.current!.parentElement!
    const observer = new ResizeObserver(()=>{
      const w = lens.clientWidth, h = lens.clientHeight
      if (!w || !h) return
      if (b14) {
        setMap(lensVectors(w,h))
        return
      }
      // With 3 samples per CSS pixel the 26-sample bezel affects just 8.7 px.
      const vectors = makeGlassDisplacementMap(w*3,h*3,h*1.5,undefined,true)
      if (vectors) setMap({...vectors,width:w,height:h})
    })
    observer.observe(lens)
    return ()=>observer.disconnect()
  },[])
  return <svg ref={ref} className="pt-optical-defs" width="0" height="0" focusable="false">
    {map && b14 && <LensFilters name={name} map={map}/>}
    {map && !b14 && <defs>
      <filter id={name+'-back'} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage href={map.dataUrl} width={map.width} height={map.height} result="vectors"/>
        <feDisplacementMap in="SourceGraphic" in2="vectors" scale="-26" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id={name} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage href={map.dataUrl} width={map.width} height={map.height} result="vectors"/>
        <feDisplacementMap in="SourceGraphic" in2="vectors" scale="-14" xChannelSelector="R" yChannelSelector="G" result="near"/>
        <feFlood floodColor="#28dfff" floodOpacity=".74"/>
        <feComposite in2="near" operator="in" result="aqua"/>
        <feDisplacementMap in="SourceGraphic" in2="vectors" scale="-5" xChannelSelector="R" yChannelSelector="G" result="far"/>
        <feFlood floodColor="#a042ff" floodOpacity=".62"/>
        <feComposite in2="far" operator="in" result="violet"/>
        <feDisplacementMap in="SourceGraphic" in2="vectors" scale="-10" xChannelSelector="R" yChannelSelector="G" result="core"/>
        <feMerge><feMergeNode in="aqua"/><feMergeNode in="violet"/><feMergeNode in="core"/></feMerge>
        <feGaussianBlur stdDeviation=".26"/>
      </filter>
    </defs>}
  </svg>
}

function LiquidTabs<T extends string>({items,activeId,dockTransparency,dockBlur,onSelect}:Props<T>) {
  const host = useRef<HTMLElement>(null)
  const motion = useRef<ReturnType<typeof dockMotion>|null>(null)
  const gesture = useRef<Gesture|null>(null)
  const filterId = 'pt-rim-'+useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const active = items.findIndex(t=>t.id===activeId)
  const count = items.length
  const selected = useRef(active)
  useLayoutEffect(()=>{
    const controller = dockMotion(host.current!,count,selected.current)
    motion.current = controller
    let viewportWidth = window.innerWidth
    const cancel = ()=>{
      if (!gesture.current) return
      gesture.current.tracking?.abort()
      gesture.current = null
      controller.settle(selected.current,'cancel')
    }
    const resize = ()=>{
      // Mobile browser chrome can change height during a drag without moving the tabs horizontally.
      if (!b14 || viewportWidth!==window.innerWidth) cancel()
      viewportWidth = window.innerWidth
    }
    window.addEventListener('blur',cancel)
    window.addEventListener('resize',resize)
    window.addEventListener('pagehide',cancel)
    return ()=>{
      gesture.current?.tracking?.abort()
      gesture.current = null
      window.removeEventListener('blur',cancel)
      window.removeEventListener('resize',resize)
      window.removeEventListener('pagehide',cancel)
      controller.dispose()
    }
  },[count])
  useLayoutEffect(()=>{
    selected.current = active
    if (!gesture.current) motion.current?.settle(active)
  },[active])

  function down(e:PointerEvent<HTMLButtonElement>,index:number) {
    if (!e.isPrimary || e.button!==0 || gesture.current) return
    const buttons = host.current!.querySelectorAll('button')
    const center = (button:HTMLButtonElement)=>{
      const r = button.getBoundingClientRect()
      return r.left+r.width/2
    }
    gesture.current = {id:e.pointerId,start:e.clientX,index,dragging:false,first:center(buttons[0]),last:center(buttons[count-1])}
    if (b14) {
      // Capture can be lost while the finger is still down. Track this one
      // pointer across the page, including releases outside the dock.
      const tracking = new AbortController()
      gesture.current.tracking = tracking
      const options = {capture:true,passive:true,signal:tracking.signal}
      window.addEventListener('pointermove',move,options)
      window.addEventListener('pointerup',end,options)
      window.addEventListener('pointercancel',end,options)
    }
    try {e.currentTarget.setPointerCapture(e.pointerId)} catch { /* implicit capture on touch screens */ }
    motion.current?.press(index)
  }
  function move(e:Pick<PointerEvent,'clientX'|'pointerId'>) {
    const g = gesture.current
    if (!g || g.id!==e.pointerId) return
    const dx = e.clientX-g.start
    if (!g.dragging && Math.abs(dx)<7) return
    g.dragging = true
    // Blend away the initial finger offset so grabbing the far edge of the
    // capsule never makes it jump to the touch point.
    const grab = g.start - (g.first + (g.last-g.first)*g.index/Math.max(1,count-1))
    const x = e.clientX-grab*Math.max(0,1-Math.abs(dx)/64)
    motion.current?.move(navigationPosition(x,g.first,g.last,count))
  }
  function end(e:Pick<PointerEvent,'clientX'|'pointerId'|'type'>) {
    const g = gesture.current
    if (!g || g.id!==e.pointerId) return
    g.tracking?.abort()
    gesture.current = null
    if (e.type!=='pointerup') {
      motion.current?.settle(active,'cancel')
      return
    }
    const next = g.dragging ? Math.round(navigationPosition(e.clientX,g.first,g.last,count)) : g.index
    motion.current?.settle(next,next===active ? 'align' : 'change')
    // A touch after a swipe can end without a compatibility click. Commit
    // both kinds of pointer gesture here. Keyboard/AT clicks have detail 0.
    onSelect(items[next].id)
  }
  const ink = <span className="b13-ink">{items.map(({id,label,icon})=>
    <span key={id} className="b13-item">{icon}<span>{label}</span></span>)}</span>
  return <nav ref={host} className="pt-web-slider b13-dock" aria-label="Навігація PayTakt"
    {...(!b14 && {onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end})}
    onContextMenu={e=>e.preventDefault()}
    style={{'--tint':dockOverlayAlpha(dockTransparency),'--frost':dockOpticalBlurPx(dockBlur)+'px',
      '--rim':`url("#${filterId}")`,'--refraction':`url("#${filterId}-back")`,
      '--rail':b14 ? `url("#${filterId}-rail")` : undefined,
      '--rim-dark-filter':b15 ? `url("#${filterId}-dark")` : undefined} as CSSProperties}>
    <span className="b13-surface" aria-hidden="true">
      <span className="b13-bar"><OpticalGlass dock reflectiveRim radius={32} strength={30} optics={panelOptics}/></span>
      <span className="b13-plain">{b14 && <span className="b14-rail"/>}{ink}</span>
      <span className="b13-lens">
        {b15 ? <Prism name={filterId}/> : <Refraction name={filterId}/>}
        <span className="b13-crystal"/>
        {b14 && <span className="b14-reflection"><span className="b14-rail"/></span>}
        {phone && <canvas className="b15-projection"/>}
        <span className="b13-image">{ink}</span>
      </span>
    </span>
    {items.map(({id,label},i)=><button key={id} type="button" aria-label={label}
      aria-current={active===i?'page':undefined} onPointerDown={e=>down(e,i)}
      onClick={e=>{if (e.detail===0) onSelect(id)}}
      onKeyDown={e=>{
        const next = navigationKeyIndex(e.key,i,count)
        if (next===null) return
        e.preventDefault()
        host.current!.querySelectorAll('button')[next].focus()
        onSelect(items[next].id)
      }}/>)}
  </nav>
}
