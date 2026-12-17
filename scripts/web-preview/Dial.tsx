import {segmentHours, type Shift} from '../../src/lib/calendar'

// A 24-hour dial. Each tick represents half an hour. The printed times are the accessible equivalent.
export function Dial({entry, label}: {entry: Shift, label: string}) {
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
