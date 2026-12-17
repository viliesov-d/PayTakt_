// The private build already replaces Firebase. Add presentation slots here too,
// so the approved A1 logic and the release entry point remain untouched.
// Each anchor must be unique; if A1 changes the build stops for review.
export function review(source, id, replaceOnce) {
  const edit = (from, to) => { source = replaceOnce(source, from, to) }
  const active = `const reviewId = document.documentElement.dataset.review
    const b13 = reviewId === 'b13' || reviewId === 'b14' || reviewId === 'b15'
    const b12 = b13 || reviewId === 'b12'
    const b11 = b12 || reviewId === 'b11'
  `
  if (id.endsWith('/src/App.tsx')) {
    edit("import {WebMobileNavigation} from './components/WebMobileNavigation'", `
      import {WebMobileNavigation as OriginalTabs} from './components/WebMobileNavigation'
      import {MobileTabs,Indicator} from '/scripts/web-preview/b12/Navigation'
      import {ReviewTabs} from '/scripts/web-preview/b13/LiquidTabs'
      const WebMobileNavigation = b13 ? ReviewTabs : b12 ? MobileTabs : OriginalTabs`)
    const desktop = 'aria-label="Основна навігація">'
    edit(desktop, desktop + `{b12 && <Indicator index={allowedNav.findIndex(n=>n.id===page)} count={allowedNav.length}/>}`)
    // Keep the review's palette local, even when selecting OLED switches to dark.
    edit("const v = localStorage.getItem('paytakt-theme')",
      "const v = (b11 && localStorage.getItem('paytakt-theme-'+reviewId)) || localStorage.getItem('paytakt-theme')")
    edit("localStorage.setItem('paytakt-theme',value)",
      "localStorage.setItem(b11 ? 'paytakt-theme-'+reviewId : 'paytakt-theme',value)")
    edit('if(session && !session.demo)updateProfileTheme', 'if(!b11 && session && !session.demo)updateProfileTheme')
    edit("if(profile.theme==='light'||profile.theme==='dark'||profile.theme==='system')",
      "if(!b11 && (profile.theme==='light'||profile.theme==='dark'||profile.theme==='system'))")

    // Remember the visible date across tabs only for the active test workspace.
    const space = 'const [workspace,setWorkspace]=useState<Workspace|null>(null)'
    edit(space, space + "\n  const period = useMemo(()=>b11 ? {date:''} : null, [workspace?.id])")
    edit('<CalendarPage key=', '<CalendarPage period={period} key=')
    edit('<StatisticsPage key=', '<StatisticsPage period={period} key=')
    edit('<PayPageV5 key=', '<PayPageV5 period={period} key=')
    edit('function CalendarPage({ shifts,', 'function CalendarPage({ period, shifts,')
    edit('const [year, setYear] = useState(today.getFullYear())', `
      const initial = period?.date ? new Date(period.date + 'T12:00') : today
      const [year, setYear] = useState(initial.getFullYear())`)
    edit('const [month, setMonth] = useState(today.getMonth())', 'const [month, setMonth] = useState(initial.getMonth())')
    edit('const [selected, setSelected] = useState(toDateKey(today))', `
      const [reviewPanel, setReviewPanel] = useState(null)
      const [selected, setSelected] = useState(() => {
        const key = toDateKey(today)
        if (!period || period.date) return period?.date || key
        return shifts.filter(s => s.status === 'worked' && s.date.startsWith(key.slice(0,7)))
          .map(s => s.date).sort().at(-1) ?? key
      })
      useEffect(()=>{if (period) period.date = selected}, [period,selected])`)
    edit('<div className="calendar-layout-options">', `<div className="calendar-layout-options">
      {b11 && <Period month={monthKey} move={moveMonth} today={jumpToToday}/>}`)
    const hint = 'tr("На телефоні редактор і так знаходиться зверху.")'
    edit(hint, `b11 ? reviewLabel('На телефоні торкнися дати, щоб відкрити панель дня.',
      'On a phone, tap a date to open the day panel.', 'На телефоне коснись даты, чтобы открыть панель дня.') : ` + hint)
    edit('setCalendarFilter(id)} aria-pressed={calendarFilter===id}>{label}',
      'setCalendarFilter(id)} aria-pressed={calendarFilter===id}>{b11 ? filterLabel(id) : label}')
    edit('<label className="calendar-payout-switch">', `<label className="calendar-payout-switch" title={b11 ? tr('Дати виплат') : undefined}>
      {b11 && <Wallet size={18} aria-hidden="true"/>}`)
    edit('onClick={()=>select(day)}', `tabIndex={b11 && selected!==date ? -1 : undefined}
      onKeyDown={b11 ? moveFocus : undefined} onClick={()=>{
      select(day)
      if (b11 && layout.visible.editor && matchMedia('(max-width:899px)').matches) setReviewPanel('day')
    }}`)
    edit("onClick={()=>document.getElementById('calendar-day-editor')",
      "onClick={()=>b11 ? setReviewPanel('edit') : document.getElementById('calendar-day-editor')")
    const open = '<div className="calendar-day-slot">'
    edit(open, open + `<ReviewDay active={b11} date={selected} shift={selectedCalendarShift} status={selectedDayStatus}
      panel={reviewPanel} change={setReviewPanel} settings={paySettings} performance={performance}
      wage={dailyWages[selected]} payments={showPayouts ? selectedPayments : []} onMoney={onGoStatistics}>`)
    edit('</section></div>}\n    </div>\n    </>}', '</section></ReviewDay></div>}\n    </div>\n    </>}')
    edit('<div className="app-shell zmina-shell">','<div className="app-shell zmina-shell" data-screen={b11 ? page : undefined}>')
    return active + "import {Period,ReviewDay,moveFocus} from '/scripts/web-preview/b11/Day'\n" +
      "import {label as reviewLabel,filterLabel} from '/scripts/web-preview/b11/labels'\n" + source
  }
  if (id.endsWith('/src/lib/calendarLayout.ts')) {
    edit('const key=(workspace:string)=>', "const key=(workspace:string)=>(b11 ? reviewId+':' : '') + ")
    return active + source
  }
  if (id.endsWith('/src/components/SalaryPages.tsx')) {
    edit('function PayPageV5({workspaceName,', 'function PayPageV5({period,workspaceName,')
    edit('const [month,setMonth]=useState(currentMonth)', `
      const [month,setMonth]=useState(()=>period?.date.slice(0,7) || currentMonth())
      useEffect(()=>{
        if (period && validMonth.test(month) && !period.date.startsWith(month)) period.date = month + '-01'
      },[period,month])`)
    return source
  }
  if (id.endsWith('/src/components/StatisticsPage.tsx')) {
    edit('function StatisticsPage({shifts,', 'function StatisticsPage({period,shifts,')
    edit('const [month,setMonth]=useState(toDateKey(new Date()).slice(0,7))', `
      const [month,setMonth]=useState((period?.date || toDateKey(new Date())).slice(0,7))
      useEffect(()=>{
        if (period && !period.date.startsWith(month)) period.date = month + '-01'
      },[period,month])`)
    const head = '<div className="section-head stats-section-head">'
    edit(head, `{b11 && <Period month={month} move={n=>setMonth(v=>shiftMonth(v,n))}
      today={()=>setMonth(toDateKey(new Date()).slice(0,7))}/>}
      <ReviewMoney active={b11} data={metrics} onRules={onRules} onPay={onPay} onCalendar={onCalendar}>` + head)
    edit('</section>\n  </>\n}', '</section></ReviewMoney>\n  </>\n}')
    return active + "import {useEffect} from 'react'\nimport {Period} from '/scripts/web-preview/b11/Day'\n" +
      "import {ReviewMoney} from '/scripts/web-preview/b11/Money'\n" + source
  }
  if (id.endsWith('/src/lib/uiPreferences.ts')) {
    edit("value === 'soft'", "value === 'soft' || (b11 && value === 'oled')")
    edit("= 'paytakt-appearance-v1'", "= b11 ? 'paytakt-appearance-'+reviewId : 'paytakt-appearance-v1'")
    edit('localStorage.getItem(APPEARANCE_STORAGE_KEY)',
      "localStorage.getItem(APPEARANCE_STORAGE_KEY) ?? (b11 && !b12 ? localStorage.getItem('paytakt-appearance-v1') : null)")
    edit('return raw?normalizeAppearance(JSON.parse(raw)):{...DEFAULT_APPEARANCE}',
      "return raw ? normalizeAppearance(JSON.parse(raw)) : {...DEFAULT_APPEARANCE,...(b12 && {style:'glass'})}")
    return active + source
  }
  if (id.endsWith('/src/components/AppearanceSettings.tsx')) {
    edit('{styles.map(', `{(b11 ? [...styles, {id:'oled',icon:Moon,name:'oled',description:'oledSub'}] : styles).map(`)
    edit('const t=translations[language]', `const t={...translations[language],oled:'OLED',
      oledSub: {uk:'Чистий чорний',en:'True black',ru:'Чистый чёрный'}[language]}`)
    edit('onClick={()=>onChange({...value,style:id})}',
      "onClick={()=>{if (id==='oled') onThemeChange('dark'); onChange({...value,style:id})}}")
    return active + source
  }
  if (id.endsWith('/src/components/SettingsHome.tsx')) {
    edit('const styleLabel=', "const styleLabel=appearance.style==='oled'?'OLED':")
    return source
  }
}
