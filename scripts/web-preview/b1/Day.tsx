import {useState, type FormEvent} from 'react'
import {ArrowUpRight, Check, CheckCircle2, Clock3, Palmtree, PencilLine, Plus, Wallet} from 'lucide-react'
import {segmentHours, validateDay, workedHours} from '../../../src/lib/calendar'
import {parseCashHryvnia} from '../../../src/lib/dailyCash'
import {dayName, format, hours, money, overtime, regular, summary, type Entry, type Metrics} from './sample'

type Props = {date: string, entry?: Entry}

// A 24-hour dial. Each tick represents half an hour. The printed times are the accessible equivalent.
function Dial({entry}: {entry: Entry}) {
  const duration = entry.status === 'worked' ? workedHours(entry) : segmentHours(entry)
  function arc(shift: Pick<Entry, 'start'|'end'|'breakMinutes'>, color: string) {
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
      {entry.overtimeExtra && arc(entry.overtimeExtra, '#ffb567')}
    </svg>
    <strong>{hours(duration)}</strong>
  </div>
}

export function Day({date, entry, payment, edit}: Props & {payment?: Metrics['payouts'][number], edit: () => void}) {
  const worked = entry?.status === 'worked'
  const vacation = entry?.dayType === 'vacation'
  const result = worked ? summary({[date]: entry}, date.slice(0, 7)).result : null
  const extra = entry?.overtimeExtra
  const action = worked ? 'Редагувати зміну' : entry ? 'Позначити відпрацьованою' : 'Додати зміну'
  return <section className="surface daily" aria-label="Деталі дня">
    <div className="daily-top">
      <div>
        <p>{format(date, {weekday: 'long'})}</p>
        <h2>{dayName(date)}</h2>
        <span>{worked ? <CheckCircle2/> : vacation ? <Palmtree/> : <Clock3/>}
          {worked ? 'Відпрацьовано' : vacation ? 'Відпустка' : entry ? 'Заплановано' : 'Без зміни'}
        </span>
      </div>
      {entry && !vacation && <Dial entry={entry}/>}
    </div>
    <div className="daily-body">
      {entry && !vacation ? <>
        <h3>Робочий час</h3>
        <div className="line"><span className="slot">{entry.start} – {entry.end}</span><strong>{hours(segmentHours(entry))}</strong></div>
        {extra && <div className="line"><span className="slot extra">{extra.start} – {extra.end}<small>Понаднормово · 120%</small></span>
          <strong>+{hours(segmentHours(extra))}</strong></div>}
      </> : <p className="hint">{vacation ? 'На цей день заплановано відпустку.' : 'Додай відпрацьовану зміну й суму за цей день.'}</p>}
      {result && <div className="day-pay">
        <h3>Нарахування</h3>
        {result.lines.map(line => <div className="line" key={line.code}><span>{line.code === 'manual-day' ? 'За зміну' : 'Понаднормові'}</span>
          <strong>{money(line.amount)}</strong></div>)}
        <div className="line total">Разом за день <strong>{money(result.gross)}</strong></div>
      </div>}
      {payment && <div className="line"><span><Wallet/> Очікувана виплата</span><strong>{money(payment.amount)}</strong></div>}
      {!vacation && <button className="primary" onClick={edit}>{worked ? <PencilLine/> : entry ? <Check/> : <Plus/>}{action}</button>}
      <a className="link" href="#money">Нарахування за місяць <ArrowUpRight/></a>
    </div>
  </section>
}

export function Editor({date, entry, save}: Props & {save: (value: Entry) => void}) {
  const [error, setError] = useState('')
  const base = entry ?? regular
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    let wage: number
    try {
      wage = parseCashHryvnia(String(fields.get('amount')))
    } catch {
      setError('Введи заробіток від 0 до 1 млрд грн з точністю до копійок.')
      return
    }
    const next: Entry = {...regular, date, id: date, status: 'worked', wage,
      start: String(fields.get('start')), end: String(fields.get('end')),
      overtimeExtra: fields.has('extra') ? overtime : undefined}
    try {validateDay(next)} catch (e) {
      setError(e instanceof Error ? e.message : 'Перевір години зміни.')
      return
    }
    save(next)
  }
  return <form className="editor" onSubmit={submit}>
    <h2>{dayName(date)}</h2>
    <p className="hint">Відпрацьована зміна · Макет B1</p>
    <div className="pair">
      <label>Початок<input name="start" type="time" defaultValue={base.start} required/></label>
      <label>Кінець<input name="end" type="time" defaultValue={base.end} required/></label>
    </div>
    <label>Заробіток за зміну, ₴<input name="amount" inputMode="decimal" placeholder="0,00" required
      defaultValue={entry?.wage !== undefined ? entry.wage / 100 : ''}/></label>
    <label className="overtime"><input type="checkbox" name="extra" defaultChecked={!!entry?.overtimeExtra}/>
      <span>Понаднормові <small>17:00 – 19:00 · 120%</small></span></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary"><Check/>Зберегти в макеті</button>
  </form>
}
