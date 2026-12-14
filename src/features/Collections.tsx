import { useState, type FormEvent } from 'react'
import { AlarmClock, CalendarCheck, Check, Circle, Clock3, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { dayKey, makeId, type Act, type Note, type Reminder, type Snapshot, type Task } from '../app/state'
import { PageHeading, Section, Toggle, patch, type T } from '../components/Controls'

type Props={state:Snapshot;act:Act;t:T}
const blankTask=():Task=>({id:makeId(),title:'',text:'',priority:'normal',done:false,day:dayKey()})
const blankNote=():Note=>({id:makeId(),title:'',text:'',updated:Date.now()})
const localInput=(n:number)=>{
  const date = new Date(n)
  return new Date(n-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
const format=(n:number)=>new Intl.DateTimeFormat(undefined,{ dateStyle:'medium',timeStyle:'short' }).format(n)
function Empty({icon:Icon, title, detail}:{icon:typeof Circle;title:string;detail:string}) {
  return <div className="empty"><Icon size={26} strokeWidth={1.4}/><strong>{title}</strong><span>{detail}</span></div>
}

export function Tasks({state,act,t}:Props) {
  const [edit,setEdit]=useState<Task>(()=>blankTask())
  const priority=[['low',t('Düşük','Low')],['normal',t('Normal','Normal')],['high',t('Yüksek','High')]]
  const records=state.tasks.filter(task=>!task.done).sort((a,b)=>['high','normal','low'].indexOf(a.priority)-['high','normal','low'].indexOf(b.priority))
  const today=records.filter(task=>task.day===dayKey())
  const other=records.filter(task=>task.day!==dayKey())
  const done=state.tasks.filter(task=>task.done).slice().reverse()
  const isEdit=state.tasks.some(task=>task.id===edit.id)
  async function submit(e:FormEvent) {
    e.preventDefault()
    if (edit.title.trim() && await act('put',{list:'tasks',item:{...edit,title:edit.title.trim()}})) setEdit(blankTask())
  }
  const row=(task:Task)=><li className="record" key={task.id}>
    <button className={task.done?'icon-button done':'icon-button'} title={task.done?t('Yeniden aç','Reopen'):t('Tamamla','Complete')}
      onClick={()=>void act('put',{list:'tasks',item:{...task,done:!task.done}})}>{task.done?<Check size={19}/>:<Circle size={19}/>}</button>
    <div className="record-text"><strong>{task.title}</strong>{task.text && <small>{task.text}</small>}</div>
    <span className={`priority ${task.priority}`}>{priority.find(([id])=>id===task.priority)?.[1]}</span>
    <button className="icon-button" title={t('Düzenle','Edit')} onClick={()=>setEdit(task)}><Pencil size={16}/></button>
    <button className="icon-button danger" title={t('Sil','Delete')} onClick={()=>{void act('delete',{list:'tasks',id:task.id});if(edit.id===task.id)setEdit(blankTask())}}><Trash2 size={16}/></button>
  </li>
  return <><PageHeading title={t('Görevler','Tasks')} description={t('Aklındakileri yaz, tamamladıklarını işaretle.','Write down what’s on your mind and check it off as you go.')}/>
    <div className="split">
      <div className="stack">
        <Section title={t('Bugün','Today')}>{today.length?<ul className="records">{today.map(row)}</ul>:<Empty icon={CalendarCheck} title={t('Bugün için görev yok','No tasks today')} detail={t('Yeni bir görev ekleyebilirsin.','Add a task whenever you’re ready.')}/>}</Section>
        {other.length>0&&<Section title={t('Diğer açık görevler','Other open tasks')}><ul className="records">{other.map(row)}</ul></Section>}
        {done.length>0&&<Section title={t('Tamamlananlar','Completed')}><ul className="records">{done.map(row)}</ul></Section>}
      </div>
      <Section title={isEdit?t('Görevi düzenle','Edit task'):t('Yeni görev','New task')}>
        <form className="form" onSubmit={submit}>
          <label>{t('Başlık','Title')}<input value={edit.title} required maxLength={120} onChange={e=>setEdit({...edit,title:e.target.value})} placeholder={t('Ne yapacaksın?','What needs doing?')}/></label>
          <label>{t('Açıklama','Description')}<textarea value={edit.text} maxLength={1000} onChange={e=>setEdit({...edit,text:e.target.value})}/></label>
          <label>{t('Öncelik','Priority')}<select value={edit.priority} onChange={e=>setEdit({...edit,priority:e.target.value})}>{priority.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <div className="actions"><button className="button primary" type="submit"><Plus size={17}/>{isEdit?t('Kaydet','Save'):t('Görev ekle','Add task')}</button>
            {isEdit&&<button className="button secondary" type="button" onClick={()=>setEdit(blankTask())}>{t('Vazgeç','Cancel')}</button>}</div>
        </form>
      </Section>
    </div>
  </>
}

export function Notes({state,act,t}:Props) {
  const [edit,setEdit]=useState<Note>(()=>blankNote())
  const records=state.notes.slice().sort((a,b)=>b.updated-a.updated)
  const isEdit=records.some(n=>n.id===edit.id)
  const hasDraft=edit.title.trim() || edit.text.trim()
  async function submit(e:FormEvent) {
    e.preventDefault()
    if (hasDraft) {
      const note={...edit,title:edit.title.trim() || t('Başlıksız not','Untitled note'),updated:Date.now()}
      if(await act('put',{list:'notes',item:note}))setEdit(note)
    }
  }
  return <><PageHeading title={t('Notlar','Notes')} description={t('Fikirlerin ve küçük hatırlatmaların için bir yer.','A place for ideas and things worth keeping.')}/>
    <div className="split notes-grid">
      <Section title={t('Kayıtlı notlar','Saved notes')}>
        <button className="button secondary full" onClick={()=>setEdit(blankNote())}><Plus size={17}/>{t('Yeni not','New note')}</button>
        {records.length?<ul className="records note-list">{records.map(n=><li key={n.id}>
          <button className={n.id===edit.id?'note-button selected':'note-button'} onClick={()=>setEdit(n)}><FileText size={16}/><span><strong>{n.title}</strong><small>{format(n.updated)}</small></span></button>
        </li>)}</ul>:<Empty icon={FileText} title={t('Henüz not yok','No notes yet')} detail={t('İlk notunu buraya yaz.','Write your first note here.')}/>}
      </Section>
      <Section title={isEdit?t('Notu düzenle','Edit note'):t('Yeni not','New note')}>
        <form className="form" onSubmit={submit}>
          <label>{t('Başlık','Title')}<input value={edit.title} maxLength={120} onChange={e=>setEdit({...edit,title:e.target.value})} placeholder={t('Başlıksız not','Untitled note')}/></label>
          <label>{t('Not','Note')}<textarea className="note-body" value={edit.text} maxLength={20000} onChange={e=>setEdit({...edit,text:e.target.value})} placeholder={t('Aklından geçenleri yaz…','Write what’s on your mind…')}/></label>
          <div className="actions"><button className="button primary" disabled={!hasDraft} type="submit">{t('Notu kaydet','Save note')}</button>
            {isEdit&&<button className="button secondary danger" type="button" onClick={async()=>{if(await act('delete',{list:'notes',id:edit.id}))setEdit(blankNote())}}><Trash2 size={16}/>{t('Sil','Delete')}</button>}</div>
        </form>
      </Section>
    </div>
  </>
}

export function Reminders({state,act,t}:Props) {
  const [edit,setEdit]=useState<Reminder|null>(null)
  const [title,setTitle]=useState(''), [when,setWhen]=useState('delay'), [minutes,setMinutes]=useState('15')
  const [at,setAt]=useState(()=>localInput(Date.now()+900000)), [error,setError]=useState('')
  const preset=[t('Su iç','Drink water'),t('Mola ver','Take a break'),t('Ders çalış','Study'),t('Toplantı','Meeting')]
  const records=state.reminders.slice().sort((a,b)=>Number(b.enabled)-Number(a.enabled)||a.at-b.at)
  function reset() {setEdit(null);setTitle('');setWhen('delay');setError('')}
  async function submit(e:FormEvent) {
    e.preventDefault()
    const deadline=when==='delay'?Date.now()+Number(minutes)*60000:new Date(at).getTime()
    if (!Number.isFinite(deadline)||deadline<=Date.now()) {setError(t('İleri bir saat seç.','Choose a future time.'));return}
    if (title.trim()&&await act('put',{list:'reminders',item:{id:edit?.id??makeId(),title:title.trim(),at:deadline,enabled:edit?.enabled??true}}))reset()
  }
  return <><PageHeading title={t('Hatırlatmalar','Reminders')} description={t('Piko, uygulama çalışırken seçtiğin zamanda haber verir.','Piko will remind you at the chosen time while the app is running.')}/>
    <div className="split"><div className="stack">
      <Section title={t('Planlananlar','Scheduled')}>
        {records.length?<ul className="records">{records.map(r=><li key={r.id} className="record">
          <AlarmClock size={19}/><div className="record-text"><strong>{r.title}</strong><small>{format(r.at)} · {r.enabled?t('Etkin','On'):t('Kapalı','Off')}</small></div>
          <input className="switch" type="checkbox" aria-label={t('Hatırlatmayı etkinleştir','Enable reminder')} checked={r.enabled}
            onChange={e=>void act('put',{list:'reminders',item:{...r,enabled:e.target.checked,at:e.target.checked&&r.at<Date.now()?Date.now()+60000:r.at}})}/>
          <button className="icon-button" title={t('10 dakika ertele','Snooze 10 minutes')} onClick={()=>void act('put',{list:'reminders',item:{...r,at:Math.max(Date.now(),r.at)+600000,enabled:true}})}><Clock3 size={16}/></button>
          <button className="icon-button" title={t('Düzenle','Edit')} onClick={()=>{setEdit(r);setTitle(r.title);setAt(localInput(r.at));setWhen('clock')}}><Pencil size={16}/></button>
          <button className="icon-button danger" title={t('Sil','Delete')} onClick={()=>{void act('delete',{list:'reminders',id:r.id});if(r.id===edit?.id)reset()}}><Trash2 size={16}/></button>
        </li>)}</ul>:<Empty icon={AlarmClock} title={t('Planlanmış hatırlatma yok','No reminders scheduled')} detail={t('Bir saat veya süre seçerek ekle.','Choose a time or a countdown to add one.')}/>}
      </Section>
      <Section title={t('Bildirimler','Notifications')}>
        <Toggle label={t('Hatırlatma bildirimi','Reminder alerts')} detail={t('Masaüstü konuşma balonu ve ayarlanmış uyarı sesi.','Desktop speech bubble and the configured alert tone.')} value={state.settings.alerts} onChange={alerts=>void patch(act,{alerts})}/>
      </Section>
    </div>
    <Section title={edit?t('Hatırlatmayı düzenle','Edit reminder'):t('Yeni hatırlatma','New reminder')}>
      <form className="form" onSubmit={submit}>
        <div className="chips">{preset.map(p=><button className="chip" type="button" key={p} onClick={()=>setTitle(p)}>{p}</button>)}</div>
        <label>{t('Mesaj','Message')}<input value={title} required maxLength={120} onChange={e=>setTitle(e.target.value)}/></label>
        <label>{t('Zamanlama','Schedule')}<select value={when} onChange={e=>setWhen(e.target.value)}><option value="delay">{t('Süre sonra','After a delay')}</option><option value="clock">{t('Belirli tarih ve saat','At a date and time')}</option></select></label>
        {when==='delay'?<label>{t('Dakika sonra','Minutes from now')}<input type="number" min={1} max={525600} required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>:
          <label>{t('Yerel tarih ve saat','Local date and time')}<input type="datetime-local" required value={at} onChange={e=>setAt(e.target.value)}/></label>}
        {error&&<p className="error-inline" role="alert">{error}</p>}
        <div className="actions"><button className="button primary" type="submit"><AlarmClock size={16}/>{t('Kaydet','Save')}</button>{edit&&<button className="button secondary" type="button" onClick={reset}>{t('Vazgeç','Cancel')}</button>}</div>
      </form>
    </Section></div>
  </>
}
