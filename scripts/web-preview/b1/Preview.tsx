import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowUpRight, BriefcaseBusiness, CalendarDays, ChevronLeft, ChevronRight, Moon, Settings2, Sun, Wallet, X} from 'lucide-react'
import {shiftMonth} from '../../../src/lib/analytics'
import {Calendar} from './Calendar'
import {Day, Editor} from './Day'
import {Earnings, Preferences, Rules, Wizard} from './Screens'
import {dayName, exampleDay, initialDays, monthName, summary, type Entry} from './sample'
import './design.css'

const tabs = [
  ['calendar', 'Календар', CalendarDays],
  ['money', 'Мої гроші', Wallet],
  ['settings', 'Налаштування', Settings2],
] as const
const route = () => location.hash.slice(1) || 'calendar'
const mobile = matchMedia('(max-width: 899px)')
const today = new Date().toLocaleDateString('sv-SE')

function Sheet({children, title, close}: {children: ReactNode, title: string, close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e => {
    if (e.target === e.currentTarget) close()
  }}>
    <div className="sheet">
      <button className="icon close" aria-label="Закрити" onClick={close}><X/></button>
      {children}
    </div>
  </dialog>
}

function Preview() {
  const [page, setPage] = useState(route)
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [days, setDays] = useState(initialDays)
  const [date, setDate] = useState(exampleDay)
  const [panel, setPanel] = useState<'day' | 'edit' | null>(null)
  const [notice, setNotice] = useState('')
  const month = date.slice(0, 7)
  const data = summary(days, month)
  const current = page === 'money' ? page : ['settings','rules','wizard'].includes(page) ? 'settings' : 'calendar'
  useEffect(() => {
    const change = () => {
      setPage(route())
      setPanel(null)
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({preventScroll: true})
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 2600)
    return () => clearTimeout(timer)
  }, [notice])
  const toggle = () => {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark'
    setDark(!dark)
  }
  const select = (value: string) => {
    setDate(value)
    if (mobile.matches) setPanel('day')
  }
  const save = (entry: Entry) => {
    setDays({...days, [entry.date]: entry})
    setPanel(null)
    setNotice('Зміни збережено в макеті до оновлення сторінки')
  }
  const day = <Day date={date} entry={days[date]} payment={data.payouts.find(p => p.date === date)}
    edit={() => setPanel('edit')}/>
  return <>
    <header className="top">
      <div className="wrap bar">
        <a href="#calendar" className="brand" aria-label="PayTakt · Календар"><b>₴</b><span>paytakt<i>.</i></span></a>
        <nav aria-label="Головна навігація">
          {tabs.map(([id, label, Icon]) => <a key={id} href={'#' + id} aria-current={id === current ? 'page' : undefined}>
            <Icon/>{label}
          </a>)}
        </nav>
        <div className="utilities">
          <span>Макет B1</span>
          <a href="./" target="_blank" rel="noopener" aria-label="Відкрити A1 для порівняння">A1 <ArrowUpRight/></a>
          <button className="icon" aria-label={dark ? 'Світла тема' : 'Темна тема'} onClick={toggle}>{dark ? <Sun/> : <Moon/>}</button>
        </div>
      </div>
    </header>
    <main className="wrap" tabIndex={-1}>
      {current !== 'settings' && <div className="period">
        <h1>{current === 'money' && <span className="sr">Мої гроші за </span>}{monthName(month)} <span>{month.slice(0,4)}</span></h1>
        <div className="period-controls">
          <button className="icon" aria-label="Попередній місяць" disabled={month === '1900-01'}
            onClick={() => setDate(shiftMonth(month, -1) + '-01')}><ChevronLeft/></button>
          <button className="reset" onClick={() => setDate(today)}>Сьогодні</button>
          <button className="icon" aria-label="Наступний місяць" disabled={month === '2100-12'}
            onClick={() => setDate(shiftMonth(month, 1) + '-01')}><ChevronRight/></button>
        </div>
        <span className="workspace"><BriefcaseBusiness/> Аванс і зарплата</span>
      </div>}
      {current === 'calendar' && <div className="workspace-grid">
        <Calendar date={date} data={data} days={days} select={select}/>
        <aside aria-label="Обраний день">{day}</aside>
        <button className="day-link" onClick={() => setPanel('day')}>
          <CalendarDays/>{dayName(date)}<span>Деталі дня</span><ChevronRight/>
        </button>
      </div>}
      {current === 'money' && <Earnings data={data}/>}
      {current === 'settings' && (page === 'rules' ? <Rules/> : page === 'wizard' ? <Wizard/> :
        <Preferences dark={dark} toggle={toggle}/>)}
      <footer>Вигадані дані · Оновлення сторінки скидає зміни
        {current !== 'settings' && month !== exampleDay.slice(0,7)
          ? <button className="link" onClick={() => setDate(exampleDay)}>Повернутися до прикладу за грудень</button>
          : <a href="./" target="_blank" rel="noopener">Порівняти з A1 <ArrowUpRight/></a>}
      </footer>
    </main>
    <div role="status" className="notice">{notice}</div>
    {panel && <Sheet key={panel} title={(panel === 'edit' ? 'Зміна · ' : '') + dayName(date)} close={() => setPanel(null)}>
      {panel === 'day' ? day : <Editor date={date} entry={days[date]} save={save}/>}
    </Sheet>}
  </>
}

createRoot(document.getElementById('root')!).render(<Preview/>)
