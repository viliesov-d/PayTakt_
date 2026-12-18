import {useLayoutEffect,useRef,useState} from 'react'
import {dispersion,prismMaps,railShift} from './maps'

const bounds = {x:'0',y:'0',width:'100%',height:'100%',colorInterpolationFilters:'sRGB'} as const
const channels = ['red','green','blue']

// Each colour samples a different point of the same live artwork. On a
// light surface multiply subtractive separations. On a dark one add light.
function spectrum(light:boolean,backdrop=false) {
  const mode = light ? 'multiply' : 'screen'
  return <>
    {dispersion.map((shift,i)=><feDisplacementMap key={i} in="SourceGraphic" in2="field"
      xChannelSelector="R" yChannelSelector="G" scale={-2*shift} result={channels[i]+'-sample'}/>)}
    {channels.map((channel,i)=>{
      const rows = channels.map((_,j)=>{
        const row = [0,0,0,0,backdrop ? 0 : light ? .90 : .09]
        if (i===j) {
          row[j] = backdrop ? 1 : .24
          row[4] = backdrop ? 0 : light ? .095 : .67
        }
        return row.join(' ')
      })
      return <feColorMatrix key={channel} in={channel+'-sample'} result={channel}
        values={rows.join(' ')+' 0 0 0 1 0'}/>
    })}
    <feBlend mode={mode} in="red" in2="green" result="rg"/>
    <feBlend mode={mode} in="rg" in2="blue" result="split"/>
  </>
}

export function Prism({name}:{name:string}) {
  const ref = useRef<SVGSVGElement>(null)
  const [maps,setMaps] = useState<ReturnType<typeof prismMaps>>(null)
  useLayoutEffect(()=>{
    const lens = ref.current!.parentElement!
    // CSS transforms move the lens without resizing the map on every frame.
    const observer = new ResizeObserver(()=>{
      if (lens.clientWidth && lens.clientHeight) setMaps(prismMaps(lens.clientWidth,lens.clientHeight))
    })
    observer.observe(lens)
    return ()=>observer.disconnect()
  },[])
  const field = maps && <feImage href={maps.ink} width={maps.width} height={maps.height} result="field"/>
  return <svg ref={ref} className="pt-optical-defs" width="0" height="0" focusable="false">
    {maps && <defs>
      <filter id={name+'-back'} {...bounds}>{field}{spectrum(false,true)}</filter>
      <filter id={name+'-rail'} {...bounds}>
        <feImage href={maps.rail} width={maps.width} height={maps.height} result="rail"/>
        <feDisplacementMap in="SourceGraphic" in2="rail" xChannelSelector="R" yChannelSelector="G" scale={2*railShift}/>
        <feGaussianBlur stdDeviation=".5"/>
      </filter>
      {[true,false].map(light=><filter key={String(light)} id={light ? name : name+'-dark'} {...bounds}>
        {field}
        {spectrum(light)}
        {/* Blue in the vector texture is the rim mask. Only soften the
            displaced samples. Keep the original artwork sharp in the core. */}
        <feColorMatrix in="field" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="edge"/>
        <feGaussianBlur in="split" stdDeviation=".44" result="soft"/>
        <feComposite in="soft" in2="edge" operator="in" result="rim"/>
        <feComposite in="SourceGraphic" in2="edge" operator="out" result="center"/>
        <feComposite in="center" in2="rim" operator="arithmetic" k2="1" k3="1"/>
      </filter>)}
    </defs>}
  </svg>
}
