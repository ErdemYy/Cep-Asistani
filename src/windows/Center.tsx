import { useEffect, useState } from 'react'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { AlarmClock, ArrowDownRight, ArrowLeft, ArrowRight, Box, Check, ChevronRight, CircleHelp, Eye, EyeOff, Film, Home, ListChecks, Monitor, NotebookPen, Pause, Play, Plus, RotateCcw, Settings2, SlidersHorizontal, Sparkles, Timer, X } from 'lucide-react'
import { dayKey, native, useSnapshot, visible, type Act, type Snapshot } from '../app/state'
import { Choice, PageHeading, Section, trFor, type T } from '../components/Controls'
import { RenderVisibility, Stage } from '../components/Stage'
import { animations, type Animation } from '../engine/animation'
import { expressions, type Expression } from '../engine/face'
import { playTone, unlockAudio } from '../engine/audio'
import { Notes, Reminders, Tasks } from '../features/Collections'
import { clock, Focus, useRemaining } from '../features/Focus'
import { Character, DesktopSettings, Personality, personalityNames, SettingsPage } from '../features/Settings'

const pages=[
  ['home',Home,'Ana Sayfa','Overview'], ['character',Box,'Karakter','Character'], ['personality',Sparkles,'Kişilik','Personality'],
  ['studio',Film,'Animasyon Stüdyosu','Animation Studio'],
  ['focus',Timer,'Odak','Focus'], ['tasks',ListChecks,'Görevler','Tasks'], ['notes',NotebookPen,'Notlar','Notes'], ['reminders',AlarmClock,'Hatırlatmalar','Reminders'],
  ['desktop',Monitor,'Masaüstü','Desktop'], ['settings',Settings2,'Ayarlar','Settings']
] as const
type Page=typeof pages[number][0]
const groups=[pages.slice(0,1),pages.slice(1,4),pages.slice(4,8),pages.slice(8)]
const states:Record<string,[string,string]> = {
  Idle:['Bekliyor','Idle'], Curious:['Meraklı','Curious'], Wander:['Keşfe çıkıyor','Exploring'], Walk:['Yürüyor','Walking'], Sit:['Oturuyor','Sitting'],
  Rest:['Dinleniyor','Resting'], Sleep:['Uyuyor','Sleeping'], Wake:['Uyanıyor','Waking up'], Greeting:['Selam veriyor','Greeting'], Focus:['Odaklanıyor','Focusing'],
  Celebrate:['Kutluyor','Celebrating'], Thinking:['Düşünüyor','Thinking'], Notification:['Hatırlatıyor','Reminding'], Dragged:['Taşınıyor','Being moved'],
  Landing:['Dengeleniyor','Landing'], UserInteraction:['Etkileşimde','Interacting']
}
const expressionLabels: Record<Expression,[string,string]> = {
  normal:['Normal','Normal'],happy:['Mutlu','Happy'],delighted:['Çok mutlu','Delighted'],curious:['Meraklı','Curious'],
  surprised:['Şaşkın','Surprised'],drowsy:['Uykulu','Drowsy'],asleep:['Uyuyor','Asleep'],thinking:['Düşünüyor','Thinking'],
  shy:['Utangaç','Shy'],sad:['Üzgün','Sad'],focused:['Odaklanmış','Focused'],excited:['Heyecanlı','Excited']
}
type BehaviorUpdate={name:string;clip:Animation}

export function Center() {
  const {state,ready,act,error,dismissError}=useSnapshot()
  const [page,setPage]=useState<Page>('home'), [reset,setReset]=useState(0)
  const [behavior,setBehavior]=useState<BehaviorUpdate>({name:'Wake',clip:'wake'}), [studioPause,setStudioPause]=useState(false)
  const [help,setHelp]=useState(false), [activity,setActivity]=useState(false)
  const [centerShown,setCenterShown]=useState(true)
  const s=state.settings, t=trFor(s.language)
  useEffect(()=>{
    document.documentElement.lang=s.language
    document.documentElement.dataset.theme=s.theme
  },[s.theme,s.language])
  useEffect(()=>{
    if (!native) return
    const listeners=[
      listen<Page>('navigate',e=>{if(pages.some(p=>p[0]===e.payload)){setPage(e.payload);setHelp(false)}}),
      listen<boolean>('center-visible',e=>setCenterShown(e.payload)),
      listen<BehaviorUpdate>('companion-behavior',e=>{if(animations.some(a=>a[0]===e.payload.clip))setBehavior(e.payload)})
    ]
    return ()=>listeners.forEach(p=>void p.then(remove=>remove()).catch(()=>{}))
  },[])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setHelp(false);setActivity(false);if(error)dismissError();return}
      if(e.key==='F11'&&native){e.preventDefault();const win=getCurrentWindow();void win.isFullscreen().then(v=>win.setFullscreen(!v));return}
      if((e.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable]'))return
      if(e.key.toLowerCase()==='r')setReset(v=>v+1)
      if(e.code==='Space'&&(page==='studio'||(page==='focus'&&state.timer))){
        e.preventDefault()
        if(page==='studio')setStudioPause(v=>!v);else void act(state.timer?.end?'pause':'resume')
      }
    }
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
  },[page,state.timer,error])
  function navigate(value:Page){setPage(value);setHelp(false);setActivity(false)}
  const info=pages.find(p=>p[0]===page)!
  const localized=t(info[2],info[3])
  const shown=visible(s)
  const common={s,act,t}
  return <div className="app-shell" onPointerDown={()=>{if(s.sound)unlockAudio()}}>
    <aside className="sidebar">
      <button className="brand" onClick={()=>navigate('home')}><img src="/brand/piko.png" alt=""/><span>Cep Asistanı<small>{t('Kontrol merkezi','Control center')}</small></span></button>
      <nav aria-label={t('Sayfalar','Pages')}>{groups.map((group,i)=><div className="nav-group" key={i}>
        {i>0&&<span className="nav-caption">{[null,t('ASİSTAN','COMPANION'),t('GÜNLÜK ARAÇLAR','DAILY TOOLS'),t('UYGULAMA','APPLICATION')][i]}</span>}
        {group.map(([id,Icon,tr,en])=><button type="button" key={id} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}>
          <Icon size={18} strokeWidth={1.75}/><span>{t(tr,en)}</span>{page===id&&<i/>}
        </button>)}
      </div>)}</nav>
      <button className="sidebar-help" onClick={()=>{setHelp(v=>!v);setActivity(false)}} aria-expanded={help}><CircleHelp size={17}/>{t('Kullanım ipuçları','Quick tips')}</button>
    </aside>
    <main className="main-view" id="main-view">
      <header className="topbar">
        <div className="breadcrumb"><span>{t('Kontrol merkezi','Control center')}</span><ChevronRight size={13}/><strong>{localized}</strong></div>
        <div className="top-actions">
          <button className="top-status" onClick={()=>navigate('desktop')}><span className={shown?'live-dot':'live-dot off'}/>{shown?t('Masaüstünde','On desktop'):t('Gizli','Hidden')}</button>
          <button className="icon-button top-button" aria-label={t('Son hatırlatma','Latest reminder')} aria-expanded={activity} onClick={()=>{setActivity(v=>!v);setHelp(false)}}><AlarmClock size={19}/></button>
        </div>
      </header>
      <RenderVisibility.Provider value={centerShown}><div className="workspace" key={page}>
        {page==='home'&&<HomePage {...common} state={state} ready={ready} navigate={navigate} reset={reset} behavior={behavior}/>}
        {page==='character'&&<Character {...common} reset={reset}/>}
        {page==='personality'&&<Personality {...common}/>}
        {page==='studio'&&<Studio {...common} reset={reset} resetCamera={()=>setReset(v=>v+1)} paused={studioPause} setPaused={setStudioPause}/>}
        {page==='focus'&&<Focus state={state} act={act} t={t} reset={reset}/>}
        {page==='tasks'&&<Tasks state={state} act={act} t={t}/>}
        {page==='notes'&&<Notes state={state} act={act} t={t}/>}
        {page==='reminders'&&<Reminders state={state} act={act} t={t}/>}
        {page==='desktop'&&<DesktopSettings {...common}/>}
        {page==='settings'&&<SettingsPage {...common} state={state}/>}
      </div></RenderVisibility.Provider>
      {error&&<div className="floating-panel error" role="alert"><strong>{t('İşlem tamamlanamadı','The action could not be completed')}</strong><p>{error}</p>
        <button className="icon-button" aria-label={t('Kapat','Dismiss')} onClick={dismissError}><X size={16}/></button></div>}
      {help&&<div className="floating-panel" role="dialog" aria-label={t('Kullanım ipuçları','Quick tips')}><h2>{t('Piko ile tanış','Meet Piko')}</h2>
        <p>{t('Masaüstündeki robota çift tıklayarak buraya dönebilir, sağ tıklayarak hızlı işlemleri açabilir ve sürükleyerek yerini değiştirebilirsin.','Double-click your desktop companion to return here, right-click for quick actions, or drag to move it.')}</p>
        <button className="button secondary" onClick={()=>setHelp(false)}>{t('Tamam','Done')}</button></div>}
      {activity&&<div className=" floating-panel activity-panel" role="dialog" aria-label={t('Hatırlatma durumu','Reminder status')}>
        <h2>{t('Hatırlatmalar','Reminders')}</h2><p>{state.signal?.kind==='reminder'?state.signal.message:t('Yeni hatırlatma bildirimi yok.','No new reminder alerts.')}</p>
        <button className="button secondary" onClick={()=>navigate('reminders')}>{t('Hatırlatmaları aç','Open reminders')} <ArrowRight size={15}/></button></div>}
    </main>
  </div>
}

function HomePage({state,t,act,navigate,reset,behavior,ready}:{state:Snapshot;t:T;act:Act;navigate:(p:Page)=>void;reset:number;behavior:BehaviorUpdate;ready:boolean}) {
  const s=state.settings, shown=visible(s), timer=state.timer
  const personality=personalityNames.find(([key])=>key===s.personality)??personalityNames[0]
  const today=state.tasks.filter(task=>task.day===dayKey())
  const done=today.filter(task=>task.done).length
  const clockText=useRemaining(timer)
  const date=new Date()
  const day=date.toLocaleDateString(s.language,{weekday:'long',day:'numeric',month:'long'})
  const time=date.getHours()
  const greeting=time<6?t('İyi geceler','Good evening'):time<12?t('Günaydın','Good morning'):time<18?t('İyi günler','Good afternoon'):t('İyi akşamlar','Good evening')
  const active=states[behavior.name]??states.Idle
  return <>
    <div className="home-heading"><div><h1>{t('Genel bakış','Overview')}</h1><p>{greeting}!</p></div><span className="date-chip">{day}</span></div>
    <section className="hero">
      <div className="hero-art" aria-label={t('Canlı robot önizlemesi','Live companion preview')}>
        <span className="studio-circle circle-one"/><span className="studio-circle circle-two"/>
        <Stage settings={s} clip={shown&&ready?behavior.clip:'idle'} reset={reset} />
      </div>
      <div className="hero-content">
        <span className="hero-tag"><span className="live-dot"/>{t('CANLI ÖNİZLEME','LIVE PREVIEW')}</span>
        <h2>{t('Merhaba,','Hello,')}<br/>{t(`ben ${s.name}.`,`I’m ${s.name}.`)}</h2>
        <p>{t('Çalışırken, dinlenirken ve aradaki küçük anlarda yanında.','Here with you while you work, rest, and in the little moments in between.')}</p>
        <div className="actions hero-actions">
          <button className="button primary" onClick={()=>void act('show',!shown)}>{shown?<EyeOff size={17}/>:<Eye size={17}/>}
            {shown?t('Robotu gizle','Hide companion'):t('Robotu göster','Show companion')}</button>
          <button className="button hero-secondary" onClick={()=>navigate('character')}>{t('Kişiselleştir','Customize')} <ArrowDownRight size={15}/></button>
        </div>
      </div>
      <div className="hero-meta"><span><Sparkles size={15}/>{t(personality[1],personality[2])}</span><i/><span>{shown?t(...active):t('Gizli','Hidden')}</span></div>
    </section>
    <div className="home-cards">
      <section className="focus-card">
        <div className="card-top"><span className="feature-icon"><Timer size={20} strokeWidth={1.65}/></span>
          <button className="icon-button" aria-label={t('Odak sayfasına git','Open Focus')} onClick={()=>navigate('focus')}><ArrowRight size={18}/></button></div>
        <div><h2>{timer?clock(clockText):t('Birlikte odaklan','Focus together')}</h2>
          <p>{timer?(timer.kind==='work'?t('Odak oturumu','Focus session'):t('Mola','Break')):t(`${s.workMinutes} dakikalık bir odak oturumu başlat.`,`Start a ${s.workMinutes}-minute focus session.`)}</p></div>
        <button className="button focus-button" onClick={()=>timer?navigate('focus'):void act('start',{kind:'work',minutes:s.workMinutes})}>
          <Play size={15}/>{timer?t('Zamanlayıcıyı aç','Open timer'):t('Odaklanmayı başlat','Start focus')}</button>
      </section>
      <section className="task-card panel">
        <div className="card-top"><span className="feature-icon"><ListChecks size={20} strokeWidth={1.65}/></span>
          <button className="icon-button" aria-label={t('Görev sayfasına git','Open Tasks')} onClick={()=>navigate('tasks')}><ArrowRight size={18}/></button></div>
        <div><h2>{t('Bugünkü görevler','Today’s tasks')}</h2>
          {today.length?<p>{t(`${today.length} görevden ${done} tanesi tamamlandı.`,`${done} of ${today.length} tasks complete.`)}</p>:
            <p>{t('Güne küçük bir görev ekleyerek başla.','Start the day by adding a small task.')}</p>}</div>
        <button className="button secondary" onClick={()=>navigate('tasks')}><Plus size={16}/>{t('Görev ekle','Add a task')}</button>
      </section>
    </div>
    {ready&&!s.onboarded&&<section className="onboarding" aria-label={t('İlk kullanım','Getting started')}>
      <div><strong>{t('Piko’yu keşfet','Meet Piko')}</strong><p>{t('Masaüstünde sürükleyerek yerini değiştir, sağ tıklayarak hızlı işlemleri aç.','Drag Piko on your desktop to move it, or right-click for quick actions.')}</p></div>
      <button className="button secondary" onClick={()=>navigate('character')}><SlidersHorizontal size={15}/>{t('Adını değiştir','Change name')}</button>
      <button className="icon-button" aria-label={t('Anladım','Got it')} onClick={()=>void act('settings',{onboarded:true})}><Check size={18}/></button>
    </section>}
  </>
}

function Studio({s,t,reset,resetCamera,paused,setPaused}:{s:Snapshot['settings'];t:T;reset:number;resetCamera:()=>void;paused:boolean;setPaused:(v:boolean)=>void}) {
  const [clip,setClip]=useState<Animation>('greeting'),[face,setFace]=useState<Expression|undefined>(),[revision,setRevision]=useState(0),[rate,setRate]=useState('1')
  const play=()=>{setPaused(!paused);if(paused&&s.sound)playTone('touch',s.volume)}
  const replay=()=>{setRevision(v=>v+1);setPaused(false)}
  return <><PageHeading title={t('Animasyon Stüdyosu','Animation Studio')} description={t('Her açıdan bak, hareketleri ve ifadeleri incele.','Explore Piko’s motion and expressions from every angle.')}/>
    <div className="split character-grid studio-grid">
      <section className="preview-panel studio-preview"><div className="preview-label"><span className="live-dot"/>{t('CANLI SAHNE','LIVE STAGE')}</div>
        <Stage settings={s} clip={clip} revision={revision} face={face} paused={paused} rate={Number(rate)} reset={reset} allowMotion/>
        <div className="preview-hint">{t('Döndürmek için sürükle · Yakınlaştırmak için kaydır','Drag to rotate · Scroll to zoom')}</div></section>
      <div className="stack"><Section title={t('Oynatma','Playback')}>
        <Choice label={t('Animasyon','Animation')} value={clip} options={animations.map(([id,tr,en])=>[id,t(tr,en)])} onChange={value=>{setClip(value as Animation);replay()}}/>
        <Choice label={t('Hız','Speed')} value={rate} options={[[ '1','1×' ],['0.5','0.5×'],['0.25','0.25×']]} onChange={setRate}/>
        <Choice label={t('Yüz ifadesi','Facial expression')} value={face??''} options={[
          ['',t('Animasyondan','From animation')],...Object.keys(expressions).map(key=>[key,t(...expressionLabels[key as Expression])] as const)
        ]} onChange={value=>setFace(value?value as Expression:undefined)}/>
        <div className="actions studio-actions"><button className="button primary" onClick={play}>{paused?<Play size={16}/>:<Pause size={16}/>}
          {paused?t('Oynat','Play'):t('Duraklat','Pause')}</button>
          <button className="button secondary" onClick={replay}><RotateCcw size={16}/>{t('Tekrar','Replay')}</button></div>
      </Section>
      <Section title={t('Kamera','Camera')}><button className="button secondary" onClick={resetCamera}><ArrowLeft size={16}/>{t('Kamerayı sıfırla','Reset camera')}</button></Section></div>
    </div>
  </>
}
