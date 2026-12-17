import {useLayoutEffect, useMemo, useRef, type KeyboardEvent, type ReactNode} from 'react'
import {ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, Clock3, PencilLine, Plus, Wallet, X} from 'lucide-react'
import {buildMonthAnalytics, type PayoutMarker} from '../../../src/lib/analytics'
import {segmentHours, shiftHours, workedHours, type Shift} from '../../../src/lib/calendar'
import type {PerformanceSettings} from '../../../src/lib/performance'
import {moneyUA, type PaySettings} from '../../../src/lib/salary'
import {tr} from '../../../src/lib/presentation'
import {Dial} from '../Dial'
import {dateLabel, hours, label, lineTitle, payoutTitle} from './labels'

export function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
  const offsets: Record<string, number> = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}
  const delta = offsets[event.key]
  if (!delta || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const dates = Array.from(event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('.cal-day'))
  dates[dates.indexOf(event.currentTarget) + delta]?.focus()
}

export function Period({month, move, today}: {month:string, move:(n:number)=>void, today:()=>void}) {
  return <div className="study-period">
    <h1 key={month} aria-live="polite">{dateLabel(month+'-01',{month:'long'})} <span>{month.slice(0,4)}</span></h1>
    <div className="cal-arrows">
      <button type="button" aria-label={label('Попередній місяць','Previous month','Предыдущий месяц')} disabled={month<='1900-01'} onClick={()=>move(-1)}><ChevronLeft size={19}/></button>
      <button type="button" onClick={today} className="cal-today">{tr('Сьогодні')}</button>
      <button type="button" aria-label={label('Наступний місяць','Next month','Следующий месяц')} disabled={month>='2100-12'} onClick={()=>move(1)}><ChevronRight size={19}/></button>
    </div>
  </div>
}

type Panel = 'day'|'edit'|null
type Props = {
  active:boolean, date:string, shift?:Shift, status:string, settings:PaySettings|null, performance:PerformanceSettings,
  wage?:number, payments:PayoutMarker[], onMoney:()=>void, panel:Panel, change:(panel:Panel)=>void, children: ReactNode
}

function Sheet({title, panel, close, children}: {title:string, panel:Panel, close:()=>void, children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    const node = ref.current!
    node.showModal()
    return ()=>node.close()
  },[])
  // Keep the dialog and its backdrop mounted while changing from details to editing.
  useLayoutEffect(()=>{
    const node = ref.current!
    node.scrollTop = 0
    node.querySelector('button')?.focus({preventScroll:true})
  },[panel])
  function dismiss() {
    const node = ref.current!
    if (node.dataset.closing) return
    if (!node.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return close()
    node.dataset.closing = 'true'
    const exit = node.animate([{opacity:1, translate:'0 0'},{opacity:0, translate:'0 12px'}],
      {duration:150, easing:'ease-in', fill:'forwards'})
    exit.onfinish = close
  }
  return <dialog className="study-modal" ref={ref} aria-label={title}
    onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
    <div className="study-sheet">
      <button type="button" aria-label={label('Закрити','Close','Закрыть')} className="study-close" onClick={dismiss}><X size={20}/></button>
      {children}
    </div>
  </dialog>
}

function DayCard({date, shift, status, settings, performance, wage, payments, change, onMoney}: Props) {
  const work = shift && (shift.dayType ?? 'work') === 'work' ? shift : null
  const worked = work && workedHours(work) > 0
  const extra = work?.overtimeExtra
  // Show a daily total only if its inputs are independent of the rest of the month.
  const standalone = worked && settings?.mode === 'hourly' && !performance.enabled &&
    !settings.bandEnabled && !settings.monthlyBonus && !settings.customRules.length &&
    !settings.salesCommissionBasisPoints && !settings.salesPlanBonus && !settings.unitPlanBonus &&
    (!settings.overtimeEnabled || settings.overtimeEntryMode === 'marked') &&
    (!performance.manualDailyPay || wage !== undefined)
  const result = useMemo(()=>standalone ? buildMonthAnalytics([work], date.slice(0,7), settings, 0, 0,
    performance, 0, 0, wage === undefined ? {} : {[date]:wage}).result : null,
    [standalone,work,date,settings,performance,wage])
  const parts = work ? [work, ...(work.additionalShifts ?? [])] : []
  const duration = work && (worked ? workedHours(work) : shiftHours(work) + (extra ? segmentHours(extra) : 0))
  return <section className="panel study-day" aria-label={label('Обраний день','Selected day','Выбранный день')}>
    <div className="study-night">
      <div>
        <p>{dateLabel(date,{weekday:'long'})}</p>
        <h2>{dateLabel(date,{day:'numeric',month:'long'})}</h2>
        <span>{worked ? <CheckCircle2 size={17}/> : <Clock3 size={17}/>} {shift ? tr(status) : label('Немає зміни','No shift','Нет смены')}</span>
      </div>
      {work && duration !== null && <Dial entry={work} label={hours(duration)}/>}
    </div>
    <div className="study-body">
      {work && <><h3>{label('Робочий час','Working hours','Рабочее время')}</h3>
        {parts.map(item=><div key={item.id} className="study-row">
          <span className="study-time">{item.start} – {item.end}
            {parts.length>1 && <small>{item.status==='worked'?tr('Відпрацьовано'):tr('Заплановано')}</small>}
            {item.breakMinutes>0 && <small>{tr('Перерва, хв')} · {item.breakMinutes}</small>}
          </span>
          <strong>{hours(segmentHours(item))}</strong>
        </div>)}
        {extra && <div className="study-row"><span className="study-time extra">{extra.start} – {extra.end}
          <small>{tr('Понаднормові')} · {extra.basisPoints/100}% {extra.status==='planned' && tr('Заплановано')}</small></span>
          <strong>+{hours(segmentHours(extra))}</strong></div>}
      </>}
      {result && <div className="study-pay">
        <h3>{tr('Нарахування')}</h3>
        {result.lines.map(l=><div key={l.code} className="study-row">
          <span>{l.code==='manual-day'?label('За зміну','Shift earnings','За смену'):lineTitle(l.code,l.title)}</span>
          <strong>{moneyUA(l.amount)}</strong>
        </div>)}
        <div className="study-row study-total">{label('Разом за день','Day total','За день')}<strong>{moneyUA(result.gross)}</strong></div>
      </div>}
      {worked && !result && <p className="study-hint">{label('Підсумок з урахуванням правил доступний у «Моїх грошах».',
        'See My earnings for the full monthly calculation.','Итог по правилам доступен в «Мои деньги».')}</p>}
      {payments.map(p=><div key={p.id} className="study-row"><span><Wallet size={15}/> {payoutTitle(p.title)}
        <small>{tr('Заплановані виплати')} · {p.sourceMonth}</small></span><strong>{p.amount===null?'—':moneyUA(p.amount)}</strong></div>)}
      <button type="button" className="btn btn-primary full" onClick={()=>change('edit')}>
        {shift?<PencilLine size={18}/>:<Plus size={18}/>}
        {shift ? label('Редагувати день','Edit day','Изменить день') : label('Додати зміну','Add shift','Добавить смену')}
      </button>
      <button type="button" className="link-button study-link" onClick={onMoney}>{label('Нарахування за місяць','Monthly earnings','Начисления за месяц')}<ArrowUpRight size={17}/></button>
    </div>
  </section>
}

export function ReviewDay(props: Props) {
  const {active, children, panel, date, change} = props
  if (!active) return children
  return <>
    <div className="study-side" key={date}><DayCard {...props}/></div>
    {panel && <Sheet panel={panel} title={dateLabel(date,{day:'numeric',month:'long'})} close={()=>change(null)}>
      {panel==='day' ? <DayCard {...props}/> : children}
    </Sheet>}
  </>
}
