import type {ReactNode} from 'react'
import {ArrowUpRight, ChevronDown} from 'lucide-react'
import type {MonthAnalytics} from '../lib/analytics'
import {Amount} from './Amount'
import {tr} from '../lib/presentation'
import {dateLabel, hours, label, lineTitle, payoutTitle} from './labels'

type Props = {
  active:boolean, data:MonthAnalytics, children:ReactNode,
  onRules:()=>void, onCalendar:()=>void, onPay:()=>void
}
export function EarningsSummary({active, data, onRules, onCalendar, onPay, children}:Props) {
  if (!active) return children
  const {result, forecast, weeks} = data
  const peak = Math.max(1,...weeks.map(w=>w.worked))
  const events = forecast?.events.filter(e=>e.amount>0)
  return <>
    <div className="study-finance" key={data.month}>
      <section className="panel">
        <div className="study-night study-gross">
          <h2>{tr('Мої гроші')}</h2>
          <strong>{result ? <Amount value={result.gross}/> : '—'}</strong>
          <p>{label('Орієнтовно за відпрацьовані зміни, до утримань','Estimated earnings before deductions','Предварительно за отработанные смены до удержаний')}</p>
        </div>
        <div className="study-body">
          <h2>{label('Очікувані виплати','Expected payouts','Ожидаемые выплаты')}</h2>
          {data.payError && <p className="form-error" role="alert">{data.payError}</p>}
          {events?.map(e=><div className="study-row study-payout" key={e.id}>
            <span>{payoutTitle(e.title)}<small>{dateLabel(e.date,{day:'numeric',month:'long',year:'numeric'})}</small></span>
            <strong><Amount value={e.amount}/></strong>
          </div>)}
          <p className="study-hint">{events?.length
            ? label('Прогноз виплат за обраний місяць. Дата виплати може припадати на наступний місяць.',
              'Estimated payouts for the selected month. A payment may fall in the following month.',
              'Прогноз выплат за выбранный месяц. Дата выплаты может приходиться на следующий месяц.')
            : label('Поки немає розрахованих виплат.','No calculated payouts yet.','Выплаты пока не рассчитаны.')}</p>
          <button type="button" className="link-button study-link" onClick={onRules}>{tr('Правила оплати')}<ArrowUpRight size={17}/></button>
        </div>
      </section>
      <div>
        <section className="panel study-body">
          <h2>{tr('Деталізація нарахувань')}</h2>
          {result?.lines.map(line=><div className="study-row" key={line.code}>
            <span>{lineTitle(line.code,line.title)}</span><strong><Amount value={line.amount}/></strong>
          </div>)}
          <div className="study-row study-total">{tr('Загалом')} <strong>{result ? <Amount value={result.gross}/> : '—'}</strong></div>
          <button type="button" className="link-button study-link" onClick={onPay}>{tr('Деталі нарахувань')}<ArrowUpRight size={17}/></button>
        </section>
        <section className="panel study-body">
          <h2>{tr('Час за тижнями')}</h2>
          <p className="study-hint">{tr('Відпрацьовано')} · {hours(data.workedHours)}. {tr('Понаднормові')} · {hours(data.overtimeHours)}</p>
          {weeks.map((w,i)=><div key={w.label} className="study-week">
            <span>{w.label}</span><div><i style={{width: w.worked/peak*100+'%', animationDelay: i*45+'ms'}}/></div>
            <strong>{hours(w.worked)}</strong>
          </div>)}
          <button type="button" className="link-button study-link" onClick={onCalendar}>{tr('До календаря')}<ArrowUpRight size={17}/></button>
        </section>
      </div>
    </div>
    <details className="study-details">
      <summary>{label('Докладна статистика та журнал','Detailed statistics and journal','Подробная статистика и журнал')}<ChevronDown size={20}/></summary>
      {children}
    </details>
  </>
}
