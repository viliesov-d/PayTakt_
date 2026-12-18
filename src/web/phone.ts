import {density,dispersion,prismFields,railShift} from './maps'

// A CSS filter URL can resolve successfully without WebKit painting the
// displacement on a transformed HTML layer. Use the same fields directly.
export function needsPhoneLens() {
  const mode = new URLSearchParams(location.search).get('lens')
  const apple = CSS.supports('-webkit-touch-callout','none') || /iPhone|iPad|iPod/.test(navigator.userAgent)
  const touch = navigator.maxTouchPoints>0 && matchMedia('(pointer: coarse)').matches
  return (mode ? mode==='canvas' : apple || touch) && typeof Path2D!=='undefined' && 'roundRect' in Path2D.prototype
}

const D = density
const solid = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

// Make two small source textures from the actual tabs. No page capture or
// remote images. Repaint only on a layout, label or appearance change.
function artwork(nav:HTMLElement,width:number,height:number,dark:boolean,tint:number) {
  const sheet = document.createElement('canvas')
  sheet.width = width*D
  sheet.height = height*D
  const ctx = sheet.getContext('2d',{willReadFrequently:true})
  if (!ctx || !ctx.roundRect) return
  ctx.scale(D,D)
  const radius = height/2
  const wash = dark ? '29,33,40' : '255,255,255'
  ctx.beginPath()
  ctx.roundRect(0,0,width,height,radius)
  ctx.fillStyle = 'rgba('+wash+','+(.42+.78*tint)+')'
  ctx.fill()
  const gradient = ctx.createLinearGradient(0,0,width,0)
  for (const pos of [0,.17,.83,1]) {
    gradient.addColorStop(pos,'rgba('+wash+','+(pos===0 || pos===1 ? 0 : .6)+')')
  }
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = dark ? '#ffffffb5' : '#fff'
  ctx.lineWidth = 2.5
  ctx.stroke()
  const rail = ctx.getImageData(0,0,sheet.width,sheet.height).data
  ctx.clearRect(0,0,width,height)

  const items = nav.querySelectorAll<HTMLElement>('.b13-plain .b13-item')
  const style = getComputedStyle(items[0])
  const size = parseFloat(style.lineHeight)
  ctx.font = style.fontWeight+' '+style.fontSize+' '+style.fontFamily
  ctx.letterSpacing = style.letterSpacing
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = ctx.strokeStyle = 'black'
  ctx.lineJoin = ctx.lineCap = 'round'
  items.forEach((item,index)=>{
    const svg = item.querySelector('svg')!
    const x = 6+(index+.5)*(width-12)/items.length
    ctx.fillText(item.textContent || '',x,radius+15)
    ctx.save()
    ctx.translate(x-14,radius-15-size/2)
    ctx.scale(28/24,28/24)
    ctx.lineWidth = parseFloat(getComputedStyle(svg).strokeWidth)
    for (const node of svg.children) {
      const n = (key:string)=>Number(node.getAttribute(key))
      const path = new Path2D(node.getAttribute('d') || '')
      if (node.localName==='circle') path.arc(n('cx'),n('cy'),n('r'),0,2*Math.PI)
      if (node.localName==='rect') path.roundRect(n('x'),n('y'),n('width'),n('height'),n('rx'))
      ctx.stroke(path)
    }
    ctx.restore()
  })
  const mask = ctx.getImageData(0,0,sheet.width,sheet.height).data
  return {rail,mask,accent:dark ? [98,173,255] : [0,122,255]}
}

export function phoneLens(canvas:HTMLCanvasElement,nav:HTMLElement) {
  const ctx = canvas.getContext('2d')
  const simple = matchMedia(solid)
  const labels = nav.querySelector('.b13-plain .b13-ink')!
  let key = ''
  let source:ReturnType<typeof artwork>
  let field:ReturnType<typeof prismFields>, frame:ImageData
  const [red,green,blue] = dispersion

  return (width:number,height:number,lensWidth:number,left:number,top:number,sx:number,sy:number,
    zoom:number,lift:number,crossing:boolean)=>{
    if (!ctx || lift<=.1 || simple.matches) return false
    const dark = document.documentElement.dataset.theme==='dark'
    const tint = Number(nav.style.getPropertyValue('--tint'))
    const next = [width,height,dark,tint,labels.textContent].join('/')
    if (key!==next) {
      key = next
      source = artwork(nav,width,height,dark,tint)
      field = prismFields(lensWidth,height+8)
      canvas.width = field.ink.width
      canvas.height = field.ink.height
      frame = ctx.createImageData(canvas.width,canvas.height)
    }
    if (!source) return false
    const {rail,mask,accent} = source
    const ink = field.ink.data, panel = field.rail.data, out = frame.data
    const stride = width*D, pitch = (stride-12*D)/labels.childElementCount
    const mid = height*D/2
    const unit = 2*D/255
    // Transform from the moving lens back into the stationary rail. The
    // three samples below are alpha values of the same monochrome glyph.
    const alpha = (x:number,y:number)=>mask[4*(Math.floor(y)*stride+Math.floor(x))+3]/255 || 0
    for (let y=0,i=0;y<frame.height;y++) {
      const v = top*D+(y+.5)*sy
      const gy = mid+(v-mid)/zoom
      for (let x=0;x<frame.width;x++,i+=4) {
        const u = left*D+(x+.5)*sx
        const px = Math.floor(u+(panel[i]-127.5)*unit*railShift*sx)
        const py = Math.floor(v+(panel[i+1]-127.5)*unit*railShift*sy)
        const p = 4*(py*stride+px)
        const base = px<0 || px>=stride ? 0 : (rail[p+3] || 0)/255*(1-.28*lift)
        if (!crossing) {
          out[i] = rail[p]
          out[i+1] = rail[p+1]
          out[i+2] = rail[p+2]
          out[i+3] = 255*base
          continue
        }
        const tab = 6*D+(Math.floor((u-6*D)/pitch)+.5)*pitch
        const gx = tab+(u-tab)/zoom
        const dx = (ink[i]-127.5)*unit*sx/zoom, dy = (ink[i+1]-127.5)*unit*sy/zoom
        const r = alpha(gx-red*dx,gy-red*dy)
        const g = alpha(gx-green*dx,gy-green*dy)
        const b = alpha(gx-blue*dx,gy-blue*dy)
        const edge = ink[i+2]/255
        const center = (1-edge)*alpha(gx,gy)
        const clear = (1-r)*(1-g)*(1-b)
        const coverage = center+edge*(1-clear)
        const behind = base*(1-coverage)
        const opacity = coverage+behind
        out[i+3] = 255*opacity
        if (!opacity) continue
        // Premultiplied equivalents of Prism's multiply / screen blends.
        for (let c=0;c<3;c++) {
          const color = accent[c]/255
          const amount = c===0 ? r : c===1 ? g : b
          const second = c===0 ? g : r, third = c===2 ? g : b
          const split = dark
            ? 1-(1-(.67+.24*color)*amount)*(1-.09*second)*(1-.09*third)
            : (1-(.905-.24*color)*amount)*(1-.1*second)*(1-.1*third)-clear
          out[i+c] = (255*(center*color+edge*split)+behind*(rail[p+c] || 0))/opacity
        }
      }
    }
    ctx.putImageData(frame,0,0)
    return true
  }
}
