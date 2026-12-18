import {segmentHours, type Shift} from '../lib/calendar.ts'

export const turn = 12 * 60

type Arc = {start:number, length:number, ring:number, worked:boolean, extra:boolean}

// Keep each arc at the saved start and end. A break has a
// duration, but no timestamp, so only the total in the centre deducts it.
export function clockArcs(day:Shift):Arc[] {
  const arcs:Arc[] = []
  if ((day.dayType ?? 'work') !== 'work') return arcs
  for (const part of [day, ...(day.additionalShifts ?? []), day.overtimeExtra]) {
    if (!part) continue
    const [h,m] = part.start.split(':').map(Number)
    const start = (h * 60 + m) % turn
    const span = Math.round(segmentHours({...part, breakMinutes:0}) * 60)
    for (let elapsed=0; elapsed<span; elapsed+=turn) {
      const length = Math.min(turn, span-elapsed)
      // A second lap or an AM/PM overlap should never paint over another interval.
      let ring = 0
      while (arcs.some(a=>a.ring===ring &&
        ((start-a.start+turn)%turn < a.length || (a.start-start+turn)%turn < length))) ring++
      arcs.push({start, length, ring, worked:part.status==='worked', extra:part===day.overtimeExtra})
    }
  }
  return arcs
}
