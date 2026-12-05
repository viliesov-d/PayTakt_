/** Coarse activity signal. Not an online-presence tracker. */
export const ACTIVITY_INTERVAL_MS=15*60*1000
const DAY_MS=24*60*60*1000

export function shouldRecordActivity(now:number,lastWritten?:number|null):boolean{
  if(!Number.isFinite(now))return false
  if(lastWritten===undefined||lastWritten===null||!Number.isFinite(lastWritten)||lastWritten<=0)return true
  return now<lastWritten||now-lastWritten>=ACTIVITY_INTERVAL_MS
}

export type UserActivityRecord={uid:string;lastActiveAtMillis:number|null}
export function summarizeActivity(records:readonly UserActivityRecord[],now=Date.now()){
  let tracked=0,last24h=0,last7days=0,last30days=0
  for(const record of records){
    const time=record.lastActiveAtMillis
    if(time===null||!Number.isFinite(time)||time<=0||time>now)continue
    tracked++
    const age=now-time
    if(age<=30*DAY_MS)last30days++
    if(age<=7*DAY_MS)last7days++
    if(age<=DAY_MS)last24h++
  }
  return {tracked,last24h,last7days,last30days}
}
