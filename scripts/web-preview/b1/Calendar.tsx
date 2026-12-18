import {useRef, useState, type KeyboardEvent} from 'react'
import {ArrowUpRight, CheckCircle2, Clock3, Palmtree, Wallet} from 'lucide-react'
import {dayName, hours, money, monthCells, weekdays, type Days, type Metrics} from './sample'

const filters = ['Усі дні', 'Відпрацьовані', 'Понаднормові']
type Props = {date: string, data: Metrics, days: Days, select: (date: string) => void}
export function Calendar({date, data, days, select}: Props) {
  const [filter, setFilter] = useState(0)
  const [payments, setPayments] = useState(true)
  const grid = useRef<HTMLDivElement>(null)
  const {month, result} = data
  function move(event: KeyboardEvent, index: number) {
    const offset: Record<string, number> = {ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7}
    if (!(event.key in offset)) return
    event.preventDefault()
    grid.current?.querySelectorAll('button')[index + offset[event.key]]?.focus()
  }
  return <div className="board surface">
    <div className="tools">
      <div className="filters" role="group" aria-label="Виділити дні">
        {filters.map((label, i) => <button key={label} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label}</button>)}
      </div>
      <button className="payout-toggle" aria-label="Дати виплат" aria-pressed={payments} onClick={() => setPayments(!payments)}>
        <Wallet/><span>Виплати</span>
      </button>
    </div>
    <div className="week">{weekdays.map(d => <span key={d}>{d}</span>)}</div>
    <div className="month" ref={grid} role="group" aria-label="Дні місяця">
      {monthCells(month).map(value => {
        const day = Number(value.slice(-2))
        if (!value.startsWith(month)) return <span key={value} className="outside" aria-hidden="true">{day}</span>
        const shift = days[value]
        const worked = shift?.status === 'worked'
        const leave = shift?.dayType === 'vacation'
        const extra = !!shift?.overtimeExtra
        const show = filter === 0 || (filter === 1 ? worked : extra)
        const payment = payments && data.payouts.find(p => p.date === value)
        const info = !shift ? '' : leave ? 'Відпустка' : (worked ? 'Відпрацьовано' : 'Заплановано') + ' з ' + shift.start
        const kind = leave ? 'leave' : worked ? 'worked' : shift ? 'planned' : 'free'
        return <button key={value} className={'cell ' + (show ? kind : 'muted')} aria-pressed={date === value}
          tabIndex={date === value ? 0 : -1} aria-label={[dayName(value), info, extra && '2 год понаднормово',
            payment && payment.title].filter(Boolean).join(' · ')}
          onClick={() => select(value)} onKeyDown={e => move(e, day - 1)}>
          <span className="date">{day}</span>
          {show && worked && <CheckCircle2 className="mark"/>}
          {show && leave && <span className="time"><Palmtree/><span>Відпустка</span></span>}
          {show && shift && !leave && <span className="time">{shift.start}{extra && <b>+2</b>}</span>}
          {payment && <span className="payday" title={money(payment.amount)}><Wallet/><span>{money(payment.amount)}</span></span>}
        </button>
      })}
    </div>
    <div className="legend">
      <span><CheckCircle2/>Відпрацьовано</span><span><Clock3/>За планом</span>
      <span><Palmtree/>Відпустка</span>{payments && <span><Wallet/>Виплата</span>}
    </div>
    <a className="recap" href="#money">
      <span>Відпрацьовано<strong>{hours(data.workedHours)}</strong></span>
      <span>Понаднормово<strong>{hours(data.overtimeHours)}</strong></span>
      <span>Нараховано<strong>{money(result?.gross)}</strong></span>
      <ArrowUpRight/>
    </a>
    <p className="sr" role="status">{filter === 1 ? data.workedDays + ' відпрацьованих днів' :
      filter === 2 ? hours(data.overtimeHours) + ' понаднормово' : 'Усі дні'}</p>
  </div>
}
