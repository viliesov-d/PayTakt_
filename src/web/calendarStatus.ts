import type {Shift} from '../lib/calendar'

// Non-working records can retain a work status. Their day type takes priority.
export function calendarStatus(shift?:Shift) {
  if (!shift) return undefined
  if (shift.dayType && shift.dayType!=='work') return shift.dayType
  return shift.status==='worked' || shift.additionalShifts?.some(part=>part.status==='worked')
    ? 'worked' : 'planned'
}

export const statusTitles = {
  planned:'Заплановано', worked:'Відпрацьовано', off:'Вихідний',
  vacation:'Відпустка', sick:'Лікарняний', unpaid:'За свій рахунок',
} as const
