import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import {initWebPwa} from './lib/webPwa'
import './styles.css'
import './styles/auth-refresh.css'
import './styles/appearance.css'
import './styles/optical-glass.css'
import './styles/navigation-slider.css'
import './styles/settings-hub.css'
import './styles/calendar-quick-jump.css'
import './styles/android-window.css'
import './styles/web-liquid-dock.css'
import {webRevision} from './web/design'
import siteStyles from './web/site.css?inline'
import calendarFit from './web/calendar-fit.css?inline'
import panelStyles from './web/panel/panel.css?inline'
import dayStyles from './web/day-actions.css?inline'

// Include the web theme in the offline shell without applying it to Capacitor.
if (webRevision) document.documentElement.dataset.webUi = String(webRevision)
if (webRevision>=15) {
  const style = document.createElement('style')
  style.textContent = siteStyles + (webRevision>=16 ? calendarFit : '') + (webRevision>=17 ? panelStyles : '')
    + (webRevision>=18 ? dayStyles : '')
  document.head.append(style)
}

initWebPwa()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
)
