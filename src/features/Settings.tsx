import { useEffect, useState, type FormEvent } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Accessibility, Download, Eye, Globe2, Keyboard, Monitor, Moon, Power, RotateCcw, Volume2 } from 'lucide-react'
import { english, native, useSystem, visible, type Snapshot } from '../app/state'
import { Choice, PageHeading, Range, Section, Toggle, patch, type PanelProps } from '../components/Controls'
import { Stage } from '../components/Stage'
import defaults from '../defaults.json'

export const personalityNames=[
  ['calm','Sakin','Calm','Az hareket ve uzun bekleme.','Gentle movement and longer pauses.'],
  ['cheerful','Neşeli','Cheerful','Canlı selamlar ve küçük kutlamalar.','Lively greetings and small celebrations.'],
  ['curious','Meraklı','Curious','Daha sık etrafı inceler.','Looks around and explores more often.'],
  ['pro','Profesyonel','Professional','Daha uzun sessiz aralıklar.','Longer quiet stretches.'],
  ['sleepy','Uykucu','Sleepy','Daha sık oturur ve dinlenir.','Sits and rests more often.']
] as const
const profiles=[
  ['daily','Günlük','Everyday'],['work','Çalışma','Work'],['game','Oyun','Gaming'],
  ['rest','Dinlenme','Rest'],['night','Gece','Night'],['invisible','Görünmez','Invisible']
] as const
const bodies=[
  ['#e9e4da','Seramik beyaz','Ceramic white'],['#32393c','Obsidyen siyah','Obsidian black'],['#bd9c76','Kum beji','Sand beige'],
  ['#87a388','Adaçayı yeşili','Sage green'],['#97bccd','Buz mavisi','Ice blue'],['#777d81','Titanyum gri','Titanium grey']
] as const
const eyes=[
  ['#79ffdb','Turkuaz','Turquoise'],['#69bfff','Mavi','Blue'],['#a5fa6d','Yeşil','Green'],
  ['#ffc16e','Kehribar','Amber'],['#c49bff','Mor','Violet'],['#fff3e3','Beyaz','White']
] as const
const accessories=[
  ['none','Aksesuar yok','None'],['headphones','Kulaklık','Headphones'],['antenna','Anten','Antenna'],
  ['scarf','Atkı','Scarf'],['cap','Uyku şapkası','Sleep cap'],['backpack','Sırt çantası','Backpack'],
] as const

export function Character({s,act,t,reset}:{reset:number}&PanelProps) {
  const [name,setName]=useState(s.name)
  useEffect(()=>setName(s.name),[s.name])
  function saveName(e:FormEvent) {
    e.preventDefault()
    if (name.trim()) void patch(act,{name:name.trim()})
  }
  return <><PageHeading title={t('Karakter','Character')} description={t('Piko’yu kendine göre şekillendir.','Make Piko your own.')}/>
    <div className="split character-grid">
      <section className="preview-panel"><div className="preview-label"><span className="live-dot"/>{t('CANLI ÖNİZLEME','LIVE PREVIEW')}</div>
        <Stage settings={s} reset={reset}/><div className="preview-hint">{t('Döndürmek için sürükle · Yakınlaştırmak için kaydır','Drag to rotate · Scroll to zoom')}</div></section>
      <div className="stack">
        <Section title={t('Görünüm','Appearance')}>
          <form onSubmit={saveName} className="name-form"><label>{t('Robot adı','Companion name')}<input value={name} required maxLength={28} onChange={e=>setName(e.target.value)}/></label>
            <button className="button secondary" type="submit" disabled={!name.trim()||name.trim()===s.name}>{t('Kaydet','Save')}</button></form>
          {([['body',bodies,t('Gövde','Shell')],['eyes',eyes,t('Gözler','Eyes')]] as const).map(([key,palette,label])=><div className="swatch-set" key={key}>
            <strong>{label}</strong><div className="swatches">{palette.map(([color,tr,en])=><button key={color} aria-pressed={s[key]===color}
              aria-label={t(tr,en)} title={t(tr,en)} className="swatch" style={{background:color}} onClick={()=>void patch(act,{[key]:color})}/>)}</div>
            <small>{palette.map(([color,tr,en])=>color===s[key]?t(tr,en):null)}</small></div>)}
          <Choice label={t('Aksesuar','Accessory')} value={s.accessory} options={accessories.map(([key,tr,en])=>[key,t(tr,en)])}
            onChange={accessory=>void patch(act,{accessory})}/>
          <Choice label={t('Masaüstü boyutu','Desktop size')} value={s.size} options={[['mini','Mini'],['small',t('Küçük','Small')],['medium',t('Orta','Medium')],['large',t('Büyük','Large')]]} onChange={size=>void patch(act,{size})}/>
          <button className="button text-button" onClick={()=>void patch(act,{name:defaults.name,body:defaults.body,eyes:defaults.eyes,size:defaults.size,accessory:defaults.accessory})}><RotateCcw size={15}/>{t('Varsayılana dön','Restore defaults')}</button>
        </Section>
      </div>
    </div>
  </>
}

export function Personality({s,act,t}:PanelProps) {
  return <><PageHeading title={t('Kişilik','Personality')} description={t('Piko’nun sana nasıl eşlik edeceğini seç.','Choose how Piko spends time with you.')}/>
    <Section title={t('Kişilik tipleri','Personality types')}>
      <div className="persona-grid">{personalityNames.map(([id,tr,en,infoTr,infoEn])=><button key={id} className="persona" aria-pressed={s.personality===id} onClick={()=>void patch(act,{personality:id})}>
        <strong>{t(tr,en)}</strong><small>{t(infoTr,infoEn)}</small></button>)}</div>
    </Section>
    <div className="split even spaced">
      <Section title={t('Davranış','Behavior')}>
        <Range label={t('Hareket yoğunluğu','Motion intensity')} value={s.motion} onChange={motion=>void patch(act,{motion})}/>
        <Range label={t('Merak seviyesi','Curiosity')} value={s.curiosity} onChange={curiosity=>void patch(act,{curiosity})}/>
        <Range label={t('Mesaj sıklığı','Message frequency')} value={s.messages} onChange={messages=>void patch(act,{messages})}/>
        <Toggle label={t('Kendiliğinden davranışlar','Automatic behaviors')} value={s.automatic} onChange={automatic=>void patch(act,{automatic})}/>
        <Toggle label={t('Fareyi takip et','Follow the pointer')} value={s.mouse} onChange={mouse=>void patch(act,{mouse})}/>
        <Toggle label={t('Hareketsizlikte uyu','Sleep when inactive')} value={s.sleep} onChange={sleep=>void patch(act,{sleep})}/>
        <Toggle label={t('Görev tamamlamayı kutla','Celebrate completed tasks')} value={s.celebrations} onChange={celebrations=>void patch(act,{celebrations})}/>
      </Section>
      <Section title={t('Kullanım profili','Activity profile')} sub={t('İhtiyacına göre masaüstü davranışlarını değiştir.','Adapt desktop behavior to what you’re doing.')}>
        <Choice label={t('Etkin profil','Current profile')} value={s.profile} options={profiles.map(([id,tr,en])=>[id,t(tr,en)])} onChange={profile=>void patch(act,{profile})}/>
        <Toggle label={t('Otomatik dolaşma','Automatic roaming')} value={s.wander} onChange={wander=>void patch(act,{wander})}/>
        <p className="caption">{t('Oyun ve Görünmez profilleri robotu gizler. Gece profili göz parlaklığını düşürür ve sesleri kapatır.','Gaming and Invisible hide the companion. Night dims the eyes and mutes sounds.')}</p>
      </Section>
    </div>
  </>
}

export function DesktopSettings({s,act,t}:PanelProps) {
  const [displays,setDisplays]=useState<{name:string;width:number;height:number;scale:number}[]>([])
  useEffect(()=>{ if (native) void invoke<typeof displays>('monitors').then(setDisplays).catch(()=>{}) },[])
  return <><PageHeading title={t('Masaüstü','Desktop')} description={t('Piko’nun çalışma alanındaki yerini ayarla.','Choose where Piko lives on your desktop.')}/>
    <div className="split even">
      <Section title={t('Pencere','Window')}>
        <Toggle label={t('Masaüstünde göster','Show on desktop')} value={visible(s)} onChange={v=>void act('show',v)}/>
        <Toggle label={t('Her zaman üstte','Always on top')} value={s.top} onChange={top=>void patch(act,{top})}/>
        <Toggle label={t('Tıklama geçişi','Click-through')} detail={t('Robotun tüm penceresinde geçerli. Sistem tepsisinden kapatılabilir.','Applies to the whole companion window. Disable it from the system tray.')} value={s.clickThrough} onChange={clickThrough=>void patch(act,{clickThrough})}/>
        <Toggle label={t('Otomatik dolaşma','Automatic roaming')} value={s.wander} onChange={wander=>void patch(act,{wander})}/>
      </Section>
      <Section title={t('Konum','Position')}>
        <Choice label={t('Monitör','Monitor')} value={s.monitor} options={[
          ['',t('Otomatik','Automatic')],...displays.map(d=>[d.name,`${d.name} · ${d.width} × ${d.height}`] as const),
          ...(s.monitor&&!displays.some(d=>d.name===s.monitor)?[[s.monitor,s.monitor] as const]:[])
        ]} onChange={monitor=>void patch(act,{monitor})}/>
        <Choice label={t('Başlangıç konumu','Startup position')} value={s.startPosition}
          options={[['remember',t('Son konum','Last position')],['left',t('Sol alt','Bottom left')],['right',t('Sağ alt','Bottom right')]]}
          onChange={startPosition=>void patch(act,{startPosition})}/>
        <Toggle label={t('Alt kenarı izle','Follow bottom edge')} value={s.edge} onChange={edge=>void patch(act,{edge})}/>
        <button className="button secondary" onClick={()=>void act('home')}><Monitor size={16}/>{t('Başlangıç konumuna dön','Return to home position')}</button>
      </Section>
    </div>
  </>
}

export function SettingsPage({s,act,t,state}:{state:Snapshot}&PanelProps) {
  const system=useSystem(s)
  const [confirmation,setConfirmation]=useState(false)
  function download() {
    const {signal: _signal, ...data}=state
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download='cep-asistani-backup-v1.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  return <><PageHeading title={t('Ayarlar','Settings')} description={t('Görünüm, ses ve Windows tercihlerin.','Appearance, sound and Windows preferences.')}/>
    <div className="split even settings-layout">
      <Section title={t('Görünüm ve dil','Appearance and language')}>
        <Choice label={t('Dil','Language')} value={s.language} options={[['tr','Türkçe'],['en','English']]} onChange={language=>void patch(act,{language})}/>
        <Choice label={t('Tema','Theme')} value={s.theme} options={[['light',t('Açık','Light')],['dark',t('Koyu','Dark')],['system',t('Sistem','System')]]} onChange={theme=>void patch(act,{theme})}/>
        <Choice label={t('Grafik kalitesi','Graphics quality')} value={s.quality} options={[['eco',t('Ekonomi','Economy')],['balanced',t('Dengeli','Balanced')],['high',t('Yüksek','High')],['ultra','Ultra']]} onChange={quality=>void patch(act,{quality})}/>
        <Choice label={t('Kare hızı','Frame rate')} value={s.fps} options={[['auto',t('Otomatik','Auto')],['15','15 FPS'],['30','30 FPS'],['60','60 FPS']]} onChange={fps=>void patch(act,{fps})}/>
      </Section>
      <Section title={t('Ses ve erişilebilirlik','Sound and accessibility')}>
        <Toggle label={t('Sesler','Sound')} value={s.sound} onChange={sound=>void patch(act,{sound})}/>
        <Range label={t('Etkileşim sesi','Interaction volume')} value={s.volume} onChange={volume=>void patch(act,{volume})}/>
        <Range label={t('Uyarı sesi','Alert volume')} value={s.alertVolume} onChange={alertVolume=>void patch(act,{alertVolume})}/>
        <Range label={t('Göz parlaklığı','Eye brightness')} value={s.brightness} onChange={brightness=>void patch(act,{brightness})}/>
        <Toggle label={t('Hareketi azalt','Reduce motion')} value={s.reduced} onChange={reduced=>void patch(act,{reduced})}/>
      </Section>
      <Section title="Windows">
        <Toggle label={t('Oturum açıldığında çalıştır','Launch at sign-in')} value={s.autostart} onChange={autostart=>void patch(act,{autostart})}/>
        <Toggle label={t('Pencere kapanınca tepside kal','Keep running in the tray')} value={s.closeToTray} onChange={closeToTray=>void patch(act,{closeToTray})}/>
        <Toggle label={t('Genel göster/gizle kısayolu','Global show/hide shortcut')} detail="Ctrl + Alt + Shift + P" value={s.globalShortcut} onChange={globalShortcut=>void patch(act,{globalShortcut})}/>
        <Toggle label={t('Sistem durumu','System status')} detail={t('Pil, işlemci ve bellek kullanımını göster.','Show battery, CPU and memory usage.')} value={s.system} onChange={system=>void patch(act,{system})}/>
        <Toggle label={t('Windows hareketsizlik süresi','Windows idle time')} detail={t('Uyku davranışını sistemin boşta kaldığı süreye göre de ayarla.','Also use system idle time for the sleep behavior.')} value={s.idleDetection} onChange={idleDetection=>void patch(act,{idleDetection})}/>
        {s.system&&<div className="system-stats"><span>CPU {system.cpu??'—'}{system.cpu!==undefined?'%':''}</span><span>RAM {system.memory??'—'}{system.memory!==undefined?'%':''}</span><span>{t('Pil','Battery')} {system.battery??'—'}{system.battery!==undefined?'%':''}{system.charging?' ⚡':''}</span></div>}
      </Section>
      <Section title={t('Veriler ve uygulama','Data and application')}>
        <div className="about"><img src="/brand/piko.png" alt=""/><div><strong>Cep Asistanı 1.0</strong><small>A Little Companion for Your Desktop</small></div></div>
        <div className="shortcut-list"><span><Keyboard size={15}/> {t('Duraklat / devam et','Pause / resume')} <kbd>Space</kbd></span>
          <span><Eye size={15}/> {t('Paneli kapat','Dismiss panel')} <kbd>Esc</kbd></span>
          <span><Globe2 size={15}/> {t('Tam ekran','Fullscreen')} <kbd>F11</kbd></span>
          <span><Accessibility size={15}/> {t('Kamerayı sıfırla','Reset camera')} <kbd>R</kbd></span></div>
        <div className="actions"><button className="button secondary" onClick={download}><Download size={16}/>{t('JSON dışa aktar','Export JSON')}</button>
          <button className="button text-button" onClick={()=>setConfirmation(true)}><Power size={16}/>{t('Tamamen çık','Quit app')}</button></div>
        {confirmation&&<div className="actions quit-confirm"><span>{t('Cep Asistanı kapatılsın mı?','Quit Cep Asistanı?')}</span><button className="button secondary" onClick={()=>setConfirmation(false)}>{t('Vazgeç','Cancel')}</button>
          <button className="button primary" onClick={()=>{if(native)void invoke('quit');else setConfirmation(false)}}>{t('Çık','Quit')}</button></div>}
      </Section>
    </div>
  </>
}
