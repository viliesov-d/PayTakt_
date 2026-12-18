import {nativePlatform} from '../lib/nativePlatform'

// Only the isolated preview build substitutes another revision. URL
// parameters cannot switch layouts or data sources on the live site.
export const webRevision:number = nativePlatform()==='web' ? 16 : 0
export const webLayout = webRevision>=11

/** One instance per active workspace, kept across calendar and pay tabs. */
export type ViewPeriod = {date:string}
