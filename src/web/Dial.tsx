import {segmentHours, type Shift} from '../lib/calendar'
import {clockArcs, turn} from './clock'
import {webRevision} from './design'

function ShiftClock({entry, label}: {entry:Shift, label:string}) {
  const arcs = clockArcs(entry)
  const rings = Math.max(0, ...arcs.map(a=>a.ring)) + 1
  const radius = (ring:number)=>47-ring*9
  return <div className="dial shift-clock">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      {Array.from({length:60}, (_,i)=><path key={i} transform={`rotate(${i*6} 60 60)`}
        d={i%5 ? 'M60 2v2' : 'M60 1v6'} stroke={i%5 ? '#ffffff66' : '#fff'}
        strokeWidth={i%5 ? 1.2 : 2} strokeLinecap="round"/>)}
      {Array.from({length:rings}, (_,i)=><circle key={i} cx="60" cy="60" r={radius(i)}
        fill="none" stroke="#ffffff23" strokeWidth="7"/>)}
      {arcs.map(({start,length,ring,worked,extra},i)=>{
        const r = radius(ring)
        const perimeter = 2*Math.PI*r
        const color = extra ? '#ffb567' : worked ? 'var(--lime)' : '#98ccff'
        return <g key={i} transform={`rotate(${start/turn*360} 60 60)`} opacity={worked ? 1 : .78}>
          <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="7"
            transform="rotate(-90 60 60)" strokeDasharray={`${perimeter*length/turn} ${perimeter}`}/>
          <circle cx="60" cy={60-r} r="3.5" fill={color}/>
          <circle cx="60" cy={60-r} r="3.5" fill={color} transform={`rotate(${length/turn*360} 60 60)`}/>
          <circle cx="60" cy={60-r} r="2" fill="#173044"/>
        </g>
      })}
    </svg>
    <strong className={label.length>6 ? 'long-duration' : undefined}>{label}</strong>
  </div>
}

export function Dial({entry, label}: {entry: Shift, label: string}) {
  if (webRevision>=18) return <ShiftClock entry={entry} label={label}/>
  // Earlier previews use the original 24-hour scale.
  function arc(shift: Pick<Shift, 'start'|'end'|'breakMinutes'>, color: string) {
    const [h, m] = shift.start.split(':').map(Number)
    return <circle cx="60" cy="60" r="48" fill="none" stroke={color} strokeWidth="7" pathLength="24"
      strokeDasharray={segmentHours(shift) + ' 24'} transform={'rotate(' + ((h + m / 60) * 15 - 90) + ' 60 60)'}/>
  }
  return <div className="dial">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="48" fill="none" stroke="#ffffff23" strokeWidth="7"/>
      {Array.from({length: 48}, (_, i) => <path key={i} transform={'rotate(' + i * 7.5 + ' 60 60)'}
        d={i % 6 ? 'M60 2v3' : 'M60 0v7'} stroke={i % 6 ? '#ffffff66' : '#fff'} strokeWidth="1.3"/>)}
      {arc(entry, 'var(--lime)')}
      {entry.additionalShifts?.map(part => <g key={part.id}>{arc(part, 'var(--lime)')}</g>)}
      {entry.overtimeExtra && arc(entry.overtimeExtra, '#ffb567')}
    </svg>
    <strong>{label}</strong>
  </div>
}
