import {useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react'
import {OpticalGlass} from '../../../src/components/OpticalGlass'
import {navigationKeyIndex, navigationPosition} from '../../../src/lib/navigationSlider'
import {dockFrostBlurPx, dockOverlayAlpha} from '../../../src/lib/uiPreferences'

type Item<T> = {id:T, label:string, icon:ReactNode}
type Props<T> = {items:Item<T>[], activeId:T, appearanceStyle:string, dockTransparency:number, dockBlur:number, onSelect:(id:T)=>void}
type Gesture = {id:number, start:number, dragging:boolean}

// Keep one physical highlight mounted across routes. The desktop tabs have
// unequal widths. During a drag interpolate between the measured button edges.
function align(thumb:HTMLSpanElement, index:number) {
  const tabs = thumb.parentElement!.querySelectorAll('button')
  const start = tabs[Math.floor(index)]
  if (!start || !start.offsetWidth) return
  const end = tabs[Math.ceil(index)] || start
  const progress = index % 1
  const left = start.offsetLeft + (end.offsetLeft-start.offsetLeft)*progress
  const width = start.offsetWidth + (end.offsetWidth-start.offsetWidth)*progress
  thumb.style.width = width+'px'
  thumb.style.transform = 'translate3d('+left+'px,0,0)'
}

export function Indicator({index,count,glass=false,drag=false}:{index:number,count:number,glass?:boolean,drag?:boolean}) {
  const ref = useRef<HTMLSpanElement>(null)
  const current = useRef(index)
  useLayoutEffect(()=>{
    const thumb = ref.current!
    const previous = current.current
    current.current = index
    align(thumb,index)
    const surface = thumb.firstElementChild!
    if (drag || previous===index || previous<0 || index<0 || !surface.animate ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Translation stays on the outer element. Retargeting a CSS transition
    // starts at its current on-screen position even during a rapid reversal.
    const stretch = Math.abs(previous-index)>1 ? 1.14 : 1.085
    const settle = surface.animate([
      {transform:'scale(1)'},
      {transform:'scale('+stretch+',.956)',offset:.37},
      {transform:'scale(.985,1.014)',offset:.79},
      {transform:'scale(1)'}
    ],{duration:385,easing:'ease-in-out'})
    return ()=>settle.cancel()
  },[index,drag])
  useLayoutEffect(()=>{
    const thumb = ref.current!
    const measure = ()=>align(thumb,current.current)
    const observer = typeof ResizeObserver==='undefined' ? null : new ResizeObserver(measure)
    observer?.observe(thumb.parentElement!)
    thumb.parentElement!.querySelectorAll('button').forEach(button=>observer?.observe(button))
    window.addEventListener('resize',measure)
    return ()=>{observer?.disconnect();window.removeEventListener('resize',measure)}
  },[count])
  return <span className="b12-indicator" ref={ref} hidden={index<0} aria-hidden="true">
    <span className="b12-surface">{glass && <OpticalGlass radius={31} strength={12} dock/>}</span>
  </span>
}

export function MobileTabs<T extends string>({items,activeId,appearanceStyle,dockTransparency,dockBlur,onSelect}:Props<T>) {
  const host = useRef<HTMLElement>(null)
  const gesture = useRef<Gesture|null>(null)
  const skipClick = useRef(false)
  const [drag,setDrag] = useState<number|null>(null)
  const glass = appearanceStyle==='glass'
  const active = items.findIndex(t=>t.id===activeId)
  const index = drag ?? active
  function position(x:number) {
    const buttons = host.current!.querySelectorAll('button')
    const center = (button:HTMLButtonElement)=>{
      const rect = button.getBoundingClientRect()
      return rect.left+rect.width/2
    }
    return navigationPosition(x,center(buttons[0]),center(buttons[buttons.length-1]),buttons.length)
  }
  function down(e:PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button!==0 || gesture.current) return
    skipClick.current = false
    gesture.current = {id:e.pointerId,start:e.clientX,dragging:false}
    try {e.currentTarget.setPointerCapture(e.pointerId)} catch { /* implicit touch capture */ }
  }
  function move(e:PointerEvent<HTMLElement>) {
    const g = gesture.current
    if (!g || g.id!==e.pointerId) return
    if (!g.dragging && Math.abs(e.clientX-g.start)<9) return
    g.dragging = true
    const next = position(e.clientX)
    if (glass && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      e.currentTarget.style.setProperty('--pt-glint-x',((next+.5)/items.length*100)+'%')
    }
    setDrag(next)
  }
  function end(e:PointerEvent<HTMLElement>) {
    const g = gesture.current
    if (!g || g.id!==e.pointerId) return
    gesture.current = null
    e.currentTarget.style.removeProperty('--pt-glint-x')
    setDrag(null)
    if (!g.dragging || e.type!=='pointerup') return
    // Only consume the synthetic click from this drag. The next pointerdown
    // immediately re-enables taps, and keyboard activation never waits.
    skipClick.current = true
    onSelect(items[Math.round(position(e.clientX))].id)
  }
  return <nav ref={host} className="pt-web-slider b12-dock" aria-label="Навігація PayTakt"
    data-dragging={drag!==null} onPointerMove={move} onPointerUp={end}
    onPointerCancel={end} onLostPointerCapture={e=>{if (e.target instanceof HTMLButtonElement) end(e)}}
    style={{'--lens-alpha':dockOverlayAlpha(dockTransparency),'--lens-frost':dockFrostBlurPx(dockBlur,true)+'px'} as CSSProperties}>
    {glass && <OpticalGlass radius={38} strength={22} dock reflectiveRim/>}
    <Indicator index={index} count={items.length} glass={glass} drag={drag!==null}/>
    {items.map(({id,label,icon},i)=><button key={id} type="button" className={Math.round(index)===i?'active':''}
      aria-current={active===i?'page':undefined}
      onPointerDown={down}
      onClick={e=>{if (!skipClick.current || e.detail===0) onSelect(id)}}
      onKeyDown={e=>{
        const next = navigationKeyIndex(e.key,i,items.length)
        if (next===null) return
        e.preventDefault()
        host.current!.querySelectorAll('button')[next].focus()
        onSelect(items[next].id)
      }}>
      {icon}<span>{label}</span>
    </button>)}
  </nav>
}
