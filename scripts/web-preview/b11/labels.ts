import {getPresentation, locale, tr} from '../../../src/lib/presentation'

export function label(uk: string, en: string, ru: string) {
  return {uk, en, ru}[getPresentation().language]
}
export function filterLabel(id: 'all'|'worked'|'overtime') {
  if (id==='all') return label('Усі дні','All days','Все дни')
  if (id==='worked') return label('Відпрацьовані','Worked','Отработанные')
  return tr('Понаднормові')
}
export function hours(value: number) {
  return value.toLocaleString(locale(), {maximumFractionDigits: 2}) + ' ' + label('год','h','ч')
}
export function dateLabel(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date + 'T12:00').toLocaleDateString(locale(), options)
}
export function lineTitle(code: string, fallback: string) {
  if (code === 'manual-day') return label('Заробіток за днями','Daily earnings','Заработок по дням')
  if (code === 'added-overtime') return tr('Понаднормові')
  if (code === 'base' && fallback==='Погодинна оплата') return label(fallback,'Hourly pay','Почасовая оплата')
  return tr(fallback)
}
export function payoutTitle(title: string) {
  if (title==='Аванс за першу половину') return label(title,'First-half advance','Аванс за первую половину')
  if (title==='Залишок зарплати') return label(title,'Remaining salary','Остаток зарплаты')
  return title
}
