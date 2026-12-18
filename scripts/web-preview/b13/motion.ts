import {phoneLens} from '../b15/phone'

// Values are in tab intervals, so changing orientation preserves the target.
type Spring = {position:number, velocity:number}
function advance(s:Spring, goal:number, frequency:number, damping:number, dt:number) {
  // Small steps keep the spring stable at both 60 and 120 Hz and after a slow paint.
  for (let time=dt;time>0;time-=1/240) {
    const step = Math.min(time,1/240)
    const acceleration = frequency*frequency*(goal-s.position) - 2*damping*frequency*s.velocity
    s.velocity += acceleration*step
    s.position += s.velocity*step
  }
  if (Math.abs(s.velocity)<.012 && Math.abs(goal-s.position)<.0005) {
    s.velocity = 0
    s.position = goal
    return false
  }
  return true
}

export function dockMotion(nav:HTMLElement, count:number, initial:number) {
  const surface = nav.querySelector<HTMLElement>('.b13-surface')!
  const plain = nav.querySelector<HTMLElement>('.b13-plain')!
  const lens = nav.querySelector<HTMLElement>('.b13-lens')!
  const ink = lens.querySelector<HTMLElement>('.b13-ink')!
  const rail = lens.querySelector<HTMLElement>('.b14-rail')
  const canvas = lens.querySelector<HTMLCanvasElement>('.b15-projection')
  const project = canvas && phoneLens(canvas,nav)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const slide = {position:Math.max(0,initial),velocity:0}
  const lift = {position:0,velocity:0}
  let rebound:Animation|undefined
  let target = initial, pressed = false, dragging = false, holdUntil = 0
  let lastTime = 0, frame = 0, width = 0, height = 0, pitch = 0, lensWidth = 0

  function draw() {
    if (!width) return
    const up = lift.position
    const x = width/2 + (slide.position-(count-1)/2)*pitch
    const speed = Math.tanh(slide.velocity/6)
    const stretch = Math.abs(speed)*up
    const w = pitch + (lensWidth-pitch)*up + 10*stretch
    const h = height-10 + 18*up - 3*stretch
    const l = x-w/2, t = (height-h)/2
    const sx = w/lensWidth, sy = h/(height+8)
    surface.style.transform = up ? `scale(${1+up*.04},${1+up*.032})` : 'none'
    lens.style.transform = `translate3d(${l}px,${t}px,0) scale(${sx},${sy})`
    lens.style.setProperty('--lift',String(Math.min(1,Math.max(0,up))))
    lens.style.setProperty('--glint', (48+speed*36+(x/width-.5)*38)+'%')
    // Undo lens travel on its contents. Each glyph stays above its own button.
    ink.style.transform = `scale(${1/sx},${1/sy}) translate3d(${-l}px,${-t}px,0)`
    const crossing = up>.15 && Math.abs(slide.position-Math.round(slide.position))>.045
    if (rail) {
      // Keep the copied panel locked to the real track. Reduce magnification
      // where the edge crosses a label so the two halves meet more closely.
      rail.style.transform = ink.style.transform
      const zoom = 1+up*(.155-.117*Math.sin(slide.position*Math.PI)**2)
      lens.style.setProperty('--zoom',String(zoom))
      lens.toggleAttribute('data-raised',up>.1)
      if (project) lens.toggleAttribute('data-projected',project(width,height,lensWidth,l,t,sx,sy,zoom,up,crossing))
    }
    // A complementary hole keeps the black ink out of the magnified blue copy.
    // These two arcs follow the rounded ends even when the lens stretches.
    const rx = (height+8)*sx/2, ry = h/2
    const left = l+rx, right = l+w-rx
    const outline = `M${left} ${t} H${right} A${rx} ${ry} 0 0 1 ${right} ${t+h} H${left} A${rx} ${ry} 0 0 1 ${left} ${t} Z`
    plain.style.clipPath = target<0 ? 'none' : `path(evenodd, "M-40 -40 H${width+40} V${height+40} H-40 Z ${outline}")`
    lens.hidden = target<0
    lens.toggleAttribute('data-crossing',crossing)
  }

  function tick(now:number) {
    frame = 0
    const dt = Math.min(.064,Math.max(.001,(now-lastTime)/1000))
    lastTime = now
    // Keep intermediate positions on a slow first page paint, but let live
    // drags catch up with the finger even after a missed frame.
    const moving = dragging
      ? advance(slide,Math.max(0,target),56,.94,dt)
      : advance(slide,Math.max(0,target),19,.8,Math.min(dt,1/30))
    const rising = advance(lift,pressed || now<holdUntil ? 1 : 0,pressed?39:27,.78,dt)
    draw()
    if (moving || rising || now<holdUntil) frame = requestAnimationFrame(tick)
  }

  function update() {
    if (!width || reduced.matches) {
      rebound?.cancel()
      cancelAnimationFrame(frame)
      frame = 0
      holdUntil = 0
      slide.position = Math.max(0,target)
      slide.velocity = lift.velocity = 0
      // Direct finger tracking needs no animated lift or settling spring.
      lift.position = project && pressed && dragging ? 1 : 0
      draw()
    } else if (!frame) {
      lastTime = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  function measure() {
    width = nav.clientWidth
    height = nav.clientHeight
    if (!width) return
    pitch = (width-12)/count
    // Both optical maps keep a constant size throughout a gesture.
    lensWidth = Math.round(pitch*1.165)
    lens.style.width = lensWidth+'px'
    ink.style.width = width+'px'
    ink.style.height = height+'px'
    if (rail) {
      rail.style.width = width+'px'
      rail.style.height = height+'px'
    }
    draw()
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(nav)
  reduced.addEventListener('change',update)
  return {
    press(index:number) {
      rebound?.cancel()
      target = index
      pressed = true
      holdUntil = performance.now()+140
      update()
    },
    move(index:number) {
      dragging = true
      // A very slight pull towards the nearest button, continuous at midpoints.
      target = index-.042*Math.sin(2*Math.PI*index)
      update()
    },
    settle(index:number,reason:'align'|'cancel'|'change'='align') {
      // Finish the gesture with the icon's own compress-and-return motion.
      // After a tap, wait for the travelling lens to reach the destination.
      if (reason==='change' && !reduced.matches) {
        const icon = ink.children[index]?.querySelector('svg')
        rebound = icon?.animate?.([
          {transform:'scale(1)'},
          {transform:'scale(.62)',offset:.29},
          {transform:'scale(.62)',offset:.42},
          {transform:'scale(1.06)',offset:.85},
          {transform:'scale(1)'}
        ],{duration:460,delay:dragging ? 0 : 135,easing:'ease-in-out'})
      }
      pressed = dragging = false
      if (reason==='cancel') holdUntil = 0
      target = index
      update()
    },
    dispose() {
      rebound?.cancel()
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change',update)
    }
  }
}
