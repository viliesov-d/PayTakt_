import {buildMonthAnalytics, payoutsInMonth} from '../../../src/lib/analytics'
import type {Shift} from '../../../src/lib/calendar'
import {defaultPerformanceSettings} from '../../../src/lib/performance'
import {defaultPaySettings} from '../../../src/lib/salary'

// Fixed review scenario. Changes exist only for the lifetime of this tab.
export const exampleDay = '2026-12-16'
export const sampleMonth = exampleDay.slice(0, 7)
export const overtime = {start: '17:00', end: '19:00', status: 'worked', breakMinutes: 0, basisPoints: 12000} as const
export const regular = {start: '09:00', end: '17:00', breakMinutes: 0, note: '', status: 'planned'} as const
export type Entry = Shift & {wage?: number}
export type Days = Record<string, Entry | undefined>
const pay = {...defaultPaySettings, hourlyRate: 10000, overtimeEnabled: true, overtimeEntryMode: 'marked' as const}
const performance = {...defaultPerformanceSettings, manualDailyPay: true}
export const initialDays: Days = {}
for (const day of [7, 8, 9, 15, 16, 17, 18, 21, 22, 23, 28, 29, 30]) {
  const date = sampleMonth + '-' + String(day).padStart(2, '0')
  const entry: Entry = {date, id: date, ...regular}
  if (day < 10) entry.dayType = 'vacation'
  if (day === 15) Object.assign(entry, {status: 'worked', wage: 30000})
  if (day === 16) Object.assign(entry, {status: 'worked', wage: 40000, overtimeExtra: overtime})
  if (day === 21 || day === 22) Object.assign(entry, {start: '12:00', end: '20:00'})
  initialDays[date] = entry
}

export function summary(days: Days, month: string) {
  const entries = Object.values(days).filter((day): day is Entry => !!day)
  const wages: Record<string, number> = {}
  for (const day of entries) if (day.wage !== undefined) wages[day.date] = day.wage
  const metrics = buildMonthAnalytics(entries, month, pay, 0, 0, performance, 0, 0, wages)
  const payouts = payoutsInMonth(entries, month, pay, {}, {}, performance, {}, {}, wages)
  return {...metrics, payouts: payouts.filter(row => row.amount !== null && row.amount > 0)}
}

export type Metrics = ReturnType<typeof summary>
const number = new Intl.NumberFormat('uk-UA', {maximumFractionDigits: 2})
export const money = (amount?: number | null) => amount == null ? '—' : number.format(amount / 100) + ' ₴'
export const hours = (value: number) => number.format(value) + ' год'
export const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date + 'T12:00:00').toLocaleDateString('uk-UA', options)
export const dayName = (date: string) => format(date, {day: 'numeric', month: 'long'})
export const monthName = (month: string) => format(month + '-01', {month: 'long'})
export const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
export function monthCells(month: string) {
  const start = new Date(month + '-01T00:00:00Z')
  const offset = (start.getUTCDay() + 6) % 7
  const total = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()
  return Array.from({length: Math.ceil((offset + total) / 7) * 7}, (_, i) =>
    new Date(start.getTime() + (i - offset) * 86400000).toISOString().slice(0, 10))
}
