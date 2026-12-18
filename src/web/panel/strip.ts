// WebKit cannot displace a live HTML backdrop. Draw just the visible lines,
// card surfaces and local Lucide paths crossing the dock. Never clone the page
// or read fields, images, hidden entries or the navigation itself.
type Brush = CanvasRenderingContext2D

function drawIcon(ctx:Brush,svg:SVGSVGElement,box:DOMRect,style:CSSStyleDeclaration) {
  const view = svg.viewBox.baseVal
  if (!svg.classList.contains('lucide') || !view.width || !view.height) return
  ctx.save()
  ctx.translate(box.x,box.y)
  ctx.scale(box.width/view.width,box.height/view.height)
  ctx.translate(-view.x,-view.y)
  ctx.lineWidth = parseFloat(style.strokeWidth)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = style.color
  for (const node of svg.children) {
    const n = (key:string)=>Number(node.getAttribute(key))
    const path = new Path2D(node.getAttribute('d') || '')
    if (node.localName==='circle') path.arc(n('cx'),n('cy'),n('r'),0,2*Math.PI)
    if (node.localName==='rect') path.roundRect(n('x'),n('y'),n('width'),n('height'),n('rx'))
    if (node.localName==='line') {
      path.moveTo(n('x1'),n('y1'))
      path.lineTo(n('x2'),n('y2'))
    }
    ctx.stroke(path)
  }
  ctx.restore()
}

export function paintStrip(ctx:Brush,main:HTMLElement,box:DOMRect,scale:number) {
  ctx.setTransform(scale,0,0,scale,-box.left*scale,-box.top*scale)
  ctx.clearRect(box.left,box.top,box.width,box.height)
  const visible = (r:DOMRect)=>r.width>0 && r.height>0 && r.bottom>box.top &&
    r.top<box.bottom && r.left<box.right && r.right>box.left
  const range = document.createRange()

  function line(text:Text,style:CSSStyleDeclaration) {
    if (!text.data.trim()) return
    range.selectNodeContents(text)
    const rect = range.getBoundingClientRect()
    if (!visible(rect)) return
    ctx.font = style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    ctx.fillStyle = style.color
    ctx.letterSpacing = style.letterSpacing==='normal' ? '0px' : style.letterSpacing
    ctx.textBaseline = 'middle'
    const draw = (word:string,r:DOMRect)=>{
      if (visible(r)) ctx.fillText(word,r.x,r.y+r.height/2,r.width+.5)
    }
    if (range.getClientRects().length===1) return draw(text.data.trim(),rect)
    // Use the browser's existing line breaks for wrapped descriptions.
    for (const word of text.data.matchAll(/\S+/g)) {
      range.setStart(text,word.index!)
      range.setEnd(text,word.index!+word[0].length)
      draw(word[0],range.getBoundingClientRect())
    }
  }

  function visit(node:Element) {
    if (node.matches('input,textarea,select,dialog,[contenteditable],[hidden],canvas,img,video,iframe')) return
    const r = node.getBoundingClientRect()
    if (!visible(r)) return
    const style = getComputedStyle(node)
    if (style.visibility!=='visible' || style.opacity==='0' || style.clipPath!=='none') return
    if (node instanceof SVGSVGElement) return drawIcon(ctx,node,r,style)
    if (style.backgroundColor!=='rgba(0, 0, 0, 0)') {
      ctx.beginPath()
      ctx.roundRect(r.x,r.y,r.width,r.height,parseFloat(style.borderRadius)||0)
      ctx.fillStyle = style.backgroundColor
      ctx.fill()
    }
    for (const child of node.childNodes) {
      if (child instanceof Text) line(child,style)
      else if (child instanceof Element) visit(child)
    }
  }
  visit(main)
  range.detach()
}
