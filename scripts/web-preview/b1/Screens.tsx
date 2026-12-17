import {useState} from 'react'
import {ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronRight, Moon, SlidersHorizontal, Sun, Wallet} from 'lucide-react'
import {sectors, type Sector} from '../../../src/lib/professions'
import {scheduleChoices} from '../../../src/lib/onboarding'
import {dayName, hours, money, type Metrics} from './sample'

export function Earnings({data}: {data: Metrics}) {
  const {result, forecast} = data
  const peak = Math.max(1, ...data.weeks.map(w => w.worked))
  const events = forecast?.events.filter(e => e.amount > 0) ?? []
  return <div className="earnings">
    <section className="surface">
      <div className="gross">
        <h2>Мої гроші</h2>
        <strong>{money(result?.gross)}</strong>
        <span>Орієнтовно за відпрацьовані зміни, до утримань</span>
      </div>
      <div className="block">
        <h2>Очікувані виплати</h2>
        {events.map(e => <div className="line payout" key={e.id}>
          <span>{e.title}<small>{dayName(e.date)} {e.date.slice(0,4)}</small></span>
          <strong>{money(e.amount)}</strong>
        </div>)}
        {!events.length && <p className="hint">За цей місяць поки немає сум до виплати.</p>}
        <p className="hint">Прогноз за правилами оплати. Зарплата може надійти наступного місяця.</p>
        <a className="link" href="#rules">Правила оплати <ArrowUpRight/></a>
      </div>
    </section>
    <div>
      <section className="surface block">
        <h2>Деталі нарахувань</h2>
        {data.payError ? <p role="alert">{data.payError}</p> :
          result?.lines.map(l => <div className="line" key={l.code}>
            <span>{l.code === 'manual-day' ? 'Заробіток за днями' : 'Понаднормові'}</span><strong>{money(l.amount)}</strong>
          </div>)}
        <div className="line total">Разом<strong>{money(result?.gross)}</strong></div>
      </section>
      <section className="surface block">
        <h2>Відпрацьовано за тижнями</h2>
        <p className="hint">{hours(data.workedHours)} за місяць, з них понаднормово {hours(data.overtimeHours)}</p>
        {data.weeks.map(w => <div className="week-row" key={w.label}>
          <span>{w.label}</span><div><i style={{width: 100 * w.worked / peak + '%'}}/></div><strong>{hours(w.worked)}</strong>
        </div>)}
        <a className="link" href="#calendar">До календаря <ArrowUpRight/></a>
      </section>
    </div>
  </div>
}

export function Preferences({dark, toggle}: {dark: boolean, toggle: () => void}) {
  return <div className="narrow">
    <h1>Налаштування</h1>
    <div className="surface block settings">
      <h2>Аванс і зарплата</h2>
      <a href="#rules"><Wallet/><span>Правила оплати<small>Заробіток за день, доплати й виплати</small></span><ChevronRight/></a>
      <a href="#wizard"><CalendarDays/><span>Майстер налаштування<small>Сфера роботи та графік</small></span><ChevronRight/></a>
      <button onClick={toggle}>{dark ? <Sun/> : <Moon/>}<span>Оформлення<small>Увімкнути {dark ? 'світлу' : 'темну'} тему</small></span><span>{dark ? 'Темна' : 'Світла'}</span></button>
      <div className="setting"><SlidersHorizontal/><span>Мова та валюта<small>Приклад для перегляду</small></span><span>Українська · ₴</span></div>
    </div>
    <p className="hint">У макеті показано частину налаштувань. Профіль, сповіщення й керування просторами доступні в A1.</p>
  </div>
}

const rules = [
  ['Заробіток за день', 'Ручне введення', 'Введи суму за кожну відпрацьовану зміну. Доплати обліковуються окремо.'],
  ['Понаднормові', '120%', 'У прикладі додаткова зміна триває з 17:00 до 19:00. База для доплат становить 100 ₴ за годину.'],
  ['Аванс', '25 числа', 'Враховується заробіток з 1 до 15 числа включно.'],
  ['Залишок зарплати', '10 числа', 'Решта заробітку за місяць виплачується наступного місяця.'],
]
export function Rules() {
  return <div className="narrow">
    <a className="back" href="#settings"><ArrowLeft/>Налаштування</a>
    <h1>Правила оплати</h1>
    <div className="surface block">
      <h2>Аванс і зарплата</h2>
      {rules.map(([title, value, body], i) => <details key={title} open={i === 0}>
        <summary><span>{title}</span><strong>{value}</strong><ChevronDown/></summary>
        <p>{body}</p>
      </details>)}
      <a className="link" href="#money">Переглянути нарахування <ArrowUpRight/></a>
    </div>
    <p className="hint">Правила в макеті доступні для перегляду. Налаштування твоїх просторів залишаються без змін.</p>
  </div>
}

const labels: Record<string, string> = {'5/2-weekdays': 'Пн – Пт', 'day-night-48': 'День, ніч, два вихідні',
  'duty-24-72': 'Доба через три', 'night-2/2': 'Нічні 2/2', custom: 'Власний графік'}
export function Wizard() {
  const [step, setStep] = useState(0)
  const [sector, setSector] = useState<Sector>('retail')
  const [all, setAll] = useState(false)
  const [schedule, setSchedule] = useState('')
  const choices = scheduleChoices(sector)
  const name = sectors.find(s => s.id === sector)!.label
  const choice = schedule || choices[0]
  function go(value: number) {
    setStep(value)
    window.scrollTo(0, 0)
  }
  return <div className="narrow">
    <a className="back" href="#settings"><ArrowLeft/>Налаштування</a>
    <div className="step"><span>Майстер · Макет</span><strong>Крок {step + 1} з 3</strong></div>
    <progress value={step + 1} max={3} aria-label="Крок майстра"/>
    <h1 aria-live="polite">{['Де ти працюєш?', 'Який у тебе графік?', 'Перевір свій вибір'][step]}</h1>
    <div className="surface block">
      {step === 0 && <>
        <div className="choices">{sectors.filter((s, i) => all || i < 6 || s.id === sector).map(s =>
          <label key={s.id}><input type="radio" name="sector" checked={sector === s.id}
            onChange={() => {setSector(s.id); setSchedule('')}}/><span>{s.label}<small>{s.description}</small></span></label>)}</div>
        <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Згорнути' : 'Усі сфери'} <ChevronDown/></button>
      </>}
      {step === 1 && <>
        <p className="step-hint">{name} · Обери графік із варіантів нижче.</p>
        <div className="choices">{choices.map(id =>
          <label key={id}><input type="radio" name="schedule" checked={choice === id}
            onChange={() => setSchedule(id)}/><span>{labels[id] ?? id}</span></label>)}</div>
      </>}
      {step === 2 && <>
        <div className="line"><span>Сфера роботи</span><strong>{name}</strong></div>
        <div className="line"><span>Графік</span><strong>{labels[choice] ?? choice}</strong></div>
        <p className="hint">Це скорочений приклад майстра. Вибір не вплине на календар чи оплату.</p>
      </>}
      <div className="actions">
        {step > 0 && <button className="back" onClick={() => go(step - 1)}><ArrowLeft/>Назад</button>}
        {step < 2 ? <button className="primary" onClick={() => go(step + 1)}>Далі <ArrowRight/></button> :
          <a href="#calendar" className="primary"><Check/>До календаря</a>}
      </div>
    </div>
  </div>
}
