import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowRight, Coffee, Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react'
import { dayKey, duration, type Act, type Snapshot, type Timer } from '../app/state'
import { Minutes, PageHeading, Section, patch, type T } from '../components/Controls'
import { Stage } from '../components/Stage'

export function useRemaining(timer:Timer|null) {
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    setNow(Date.now())
    if (timer?.end===null || !timer) return
    const id=setInterval(()=>setNow(Date.now()),200)
    return ()=>clearInterval(id)
  },[timer?.end])
  return duration(timer,now)
}
export function clock(ms:number) {
  const seconds=Math.ceil(ms/1000)
  return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`
}
export function Focus({state,act,t,reset}:{state:Snapshot;act:Act;t:T;reset:number}) {
  const {settings:s,timer,history}=state
  const ms=useRemaining(timer)
  const fraction=timer?ms/(timer.minutes*60000):1
  const today=history.filter(v=>dayKey(v.at)===dayKey())
  const time=timer?ms:s.workMinutes*60000
  const start=(kind:'work'|'break',minutes:number)=>void act('start',{kind,minutes})
  return <><PageHeading title={t('Odak','Focus')} description={t('Dikkatini tek bir işe ver. Molayı Piko hatırlatsın.','Give one thing your attention. Let Piko remember the break.')}/>
    <div className="split focus-layout">
      <section className="timer-panel">
        <span className="timer-mode"><i/>{timer?.kind==='break'?t('Mola','Break'):t('Odak oturumu','Focus session')}</span>
        <div className="timer-ring" style={{'--fraction':Math.max(0,Math.min(1,fraction))} as CSSProperties}>
          <div><strong>{clock(time)}</strong><span>{timer?(timer.end?t('Zamanlayıcı çalışıyor','Timer running'):t('Duraklatıldı','Paused')):t('Başlamaya hazır','Ready to start')}</span></div>
        </div>
        <div className="actions timer-actions">
          <button className="button primary" onClick={()=>timer?void act(timer.end?'pause':'resume'):start('work',s.workMinutes)}>
            {timer?.end?<Pause size={17}/>:<Play size={17}/>}
            {timer?(timer.end?t('Duraklat','Pause'):t('Devam et','Resume')):t('Başlat','Start')}</button>
          <button className="button secondary" onClick={()=>void act('clear')} disabled={!timer}><RotateCcw size={16}/>{t('Sıfırla','Reset')}</button>
        </div>
        <div className="timer-presets">
          <button onClick={()=>start('work',25)}>25 {t('dk odak','min focus')}</button>
          <button onClick={()=>start('work',50)}>50 {t('dk odak','min focus')}</button>
          <button onClick={()=>start('break',s.breakMinutes)}><Coffee size={15}/>{t('Kısa mola','Short break')}</button>
          <button onClick={()=>start('break',15)}>{t('Uzun mola','Long break')}</button>
        </div>
      </section>
      <div className="stack">
        <section className="preview-panel focus-preview"><div className="preview-label"><span className="live-dot"/>{s.name}</div>
          <Stage settings={s} clip={timer?.kind==='work'?'focus':timer?.kind==='break'?'rest':'idle'} reset={reset}/></section>
        <Section title={t('Süreler','Durations')}>
          <Minutes label={t('Odak süresi (dk)','Focus duration (min)')} value={s.workMinutes} onChange={workMinutes=>void patch(act,{workMinutes})}/>
          <Minutes label={t('Kısa mola (dk)','Short break (min)')} value={s.breakMinutes} onChange={breakMinutes=>void patch(act,{breakMinutes})}/>
        </Section>
      </div>
    </div>
    <div className="spaced"><Section title={t('Oturum geçmişi','Session history')} sub={t(`Bugün ${today.length} tamamlanan oturum`,`${today.length} sessions completed today`)}>
      {history.length>0?<ul className="records">{history.slice(-8).reverse().map((v,i)=><li className="record" key={`${v.at}-${i}`}><TimerIcon size={17}/>
        <span className="record-text">{new Date(v.at).toLocaleString(s.language,{dateStyle:'medium',timeStyle:'short'})}</span><strong>{v.minutes} {t('dk','min')}</strong></li>)}</ul>:
        <p className="caption">{t('İlk odak oturumunu tamamladığında burada görünecek.','Your first work session will appear here when complete.')} <ArrowRight size={14}/></p>}
    </Section></div>
  </>
}
