import {moneyUA} from '../lib/salary'
import {webRevision} from './design'

// Intl can use a non-breaking space before a suffix such as грн or UAH.
// Offer a line break before the entire unit, even in narrow, wrapping cards.
export function Amount({value}:{value:number}) {
  const text = moneyUA(value)
  const suffix = webRevision>=18 && /^(.*\d)\s+([^\d\s]+)$/u.exec(text)
  if (!suffix) return text
  return <>{suffix[1]} <bdi className="money-unit">{suffix[2]}</bdi></>
}
