import {useState,useEffect,useRef,useMemo} from 'react'
import {useStore,today,init} from './lib/store'
import {parse,uid} from './lib/parse'
import {extractFile} from './lib/extract'
import {findVideos,ytId} from './lib/youtube'
import {wiki,makeQuiz} from './lib/learn'

const NAME=import.meta.env.VITE_SITE_NAME||'[Site Name]'
const card='rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4'
const btn='px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-500 disabled:opacity-50'
const ghost='px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-100 dark:hover:bg-slate-700'
const inp='w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-1.5 text-sm'
const flat=sy=>sy?sy.units.flatMap(u=>u.topics.map(t=>({...t,unit:u.title,unitId:u.id}))):[]
const lastScore=p=>p?.quiz?.length?p.quiz[p.quiz.length-1].score:null
const Bar=({v})=><div className="h-2 rounded bg-slate-200 dark:bg-slate-700"><div className="h-2 rounded bg-indigo-500" style={{width:`${v}%`}}/></div>

export default function App(){
  const [s,set]=useStore()
  const [view,setView]=useState(s.syllabus?'dash':'upload')
  const [cur,setCur]=useState(null),[nav,setNav]=useState(false),[q,setQ]=useState(''),[draft,setDraft]=useState(null),[note,setNote]=useState('')
  const topics=useMemo(()=>flat(s.syllabus),[s.syllabus])
  const sref=useRef(s);sref.current=s
  const setP=(id,patch)=>set(p=>({progress:{...p.progress,[id]:{...p.progress[id],...(typeof patch==='function'?patch(p.progress[id]||{}):patch)}}}))
  const addMin=m=>set(p=>({activity:{...p.activity,[today()]:(p.activity[today()]||0)+m}}))
  const go=(v,id)=>{setView(v);if(id)setCur(id);setNav(false);window.scrollTo(0,0)}

  // quota-safe video search: 1 search per topic ever, cached; stops at 95 searches/day
  const search=async t=>{
    const S=sref.current,key=S.settings.ytKey||import.meta.env.VITE_YT_API_KEY,day=today(),n=S.quota.day===day?S.quota.n:0
    if(!key)return 'Add a YouTube API key in Settings.'
    if(t.id in S.cache)return ''
    if(n>=95)return 'cap'
    set({quota:{day,n:n+1}})
    try{const v=await findVideos(key,t.title,S.syllabus.subject);set(p=>({cache:{...p.cache,[t.id]:v}}));return ''}
    catch(e){return e.message}
  }
  const searchAll=async()=>{
    for(const t of topics){
      if(t.id in sref.current.cache)continue
      const r=await search(t)
      if(r){setNote(r==='cap'?'Daily cap reached. Click again tomorrow and the queue continues where it stopped.':r);return}}
    setNote('All topics have cached videos.')
  }
  const ctx={s,set,setP,topics,go,search,addMin}
  const filtered=q?topics.filter(t=>t.title.toLowerCase().includes(q.toLowerCase())):null

  return <div className="min-h-screen md:flex">
    <aside className={`${nav?'block':'hidden'} md:block md:w-72 shrink-0 border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 md:h-screen md:sticky md:top-0 overflow-y-auto p-3 fixed inset-0 z-20 md:static`}>
      <div className="flex justify-between items-center mb-2"><b className="text-lg">{NAME}</b><button className="md:hidden" onClick={()=>setNav(false)}>✕</button></div>
      <div className="flex flex-wrap gap-1 mb-2 text-sm">
        {[['dash','Dashboard'],['upload','Upload'],['editor','Edit'],['settings','Settings']].map(([v,l])=><button key={v} className={ghost} onClick={()=>{if(v==='editor'&&s.syllabus)setDraft(structuredClone(s.syllabus));go(v)}}>{l}</button>)}
      </div>
      <input className={inp+' mb-2'} placeholder="Search topics…" value={q} onChange={e=>setQ(e.target.value)}/>
      {filtered?filtered.map(t=><Row key={t.id} t={t} s={s} cur={cur} go={go}/>)
        :s.syllabus?.units.map(u=><div key={u.id} className="mb-2"><div className="text-xs font-semibold uppercase text-slate-500 mb-1">{u.title}</div>{u.topics.map(t=><Row key={t.id} t={t} s={s} cur={cur} go={go}/>)}</div>)}
    </aside>
    <main className="flex-1 p-4 md:p-6 max-w-4xl mx-auto w-full">
      <button className={ghost+' md:hidden mb-3'} onClick={()=>setNav(true)}>☰ Menu</button>
      {view==='upload'&&<Upload {...ctx} setDraft={setDraft}/>}
      {view==='editor'&&<Editor {...ctx} draft={draft} setDraft={setDraft}/>}
      {view==='dash'&&<Dash {...ctx} searchAll={searchAll} note={note}/>}
      {view==='topic'&&cur&&topics.some(x=>x.id===cur)&&<Topic key={cur} {...ctx} id={cur}/>}
      {view==='settings'&&<Settings {...ctx}/>}
    </main>
  </div>
}

const Row=({t,s,cur,go})=>{const p=s.progress[t.id],sc=lastScore(p)
  return <button onClick={()=>go('topic',t.id)} className={`w-full text-left text-sm px-2 py-1 rounded flex gap-2 hover:bg-slate-100 dark:hover:bg-slate-700 ${cur===t.id?'bg-indigo-50 dark:bg-slate-700':''}`}>
    <span>{p?.status==='done'?'✅':p?.status==='doing'?'🔸':'⚪'}</span><span className="flex-1">{t.title}</span>{sc!==null&&sc<60&&<span title="Needs revision">⚠️</span>}</button>}

function Upload({set,go,setDraft}){
  const [txt,setTxt]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState('')
  const load=async f=>{setBusy(true);setErr('');try{setTxt(await extractFile(f))}catch(e){setErr('Could not read file: '+e.message)}setBusy(false)}
  const next=()=>{setDraft(parse(txt));go('editor')}
  return <div className={card}>
    <h1 className="text-2xl font-bold mb-1">Turn your syllabus into a course</h1>
    <p className="text-sm text-slate-500 mb-3">PDF, DOCX, TXT or paste text. First line = subject; lines like "Unit 1: …" start units; bullets/numbers become topics (indented lines become subtopics). Everything stays in your browser.</p>
    <input type="file" accept=".pdf,.docx,.txt" onChange={e=>e.target.files[0]&&load(e.target.files[0])} className="mb-2 text-sm"/>
    {busy&&<p className="text-sm">Reading file…</p>}{err&&<p className="text-red-500 text-sm">{err}</p>}
    <textarea className={inp+' h-64 font-mono'} placeholder={'Data Structures\nUnit 1: Basics\n1. Arrays\n1. Linked lists\n  - singly linked'} value={txt} onChange={e=>setTxt(e.target.value)}/>
    <div className="flex gap-2 mt-3"><button className={btn} disabled={!txt.trim()} onClick={next}>Parse & preview</button>
      <button className={ghost} onClick={()=>{setDraft({subject:'My Subject',units:[{id:uid(),title:'Unit 1',topics:[]}]});go('editor')}}>Start manually</button></div>
  </div>}

function Editor({s,set,go,draft,setDraft}){
  if(!draft)return <div className={card}>Nothing to edit yet. Upload a syllabus first.</div>
  const mut=f=>{const d=structuredClone(draft);f(d);setDraft(d)}
  const mv=(a,i,d)=>{const j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]]}
  return <div className="space-y-3">
    <div className={card}><input className={inp+' text-lg font-bold'} value={draft.subject} onChange={e=>mut(d=>{d.subject=e.target.value})}/></div>
    {draft.units.map((u,ui)=><div key={u.id} className={card}>
      <div className="flex gap-1 mb-2"><input className={inp+' font-semibold'} value={u.title} onChange={e=>mut(d=>{d.units[ui].title=e.target.value})}/>
        <button className={ghost} onClick={()=>mut(d=>mv(d.units,ui,-1))}>↑</button><button className={ghost} onClick={()=>mut(d=>mv(d.units,ui,1))}>↓</button>
        <button className={ghost} onClick={()=>mut(d=>d.units.splice(ui,1))}>🗑</button></div>
      {u.topics.map((t,ti)=><div key={t.id} className="flex gap-1 mb-1">
        <input className={inp} value={t.title} onChange={e=>mut(d=>{d.units[ui].topics[ti].title=e.target.value})}/>
        <button className={ghost} onClick={()=>mut(d=>mv(d.units[ui].topics,ti,-1))}>↑</button><button className={ghost} onClick={()=>mut(d=>mv(d.units[ui].topics,ti,1))}>↓</button>
        <button className={ghost} title="Merge with next" onClick={()=>mut(d=>{const a=d.units[ui].topics,n=a[ti+1];if(n){a[ti].title+=' & '+n.title;a[ti].subs.push(...n.subs);a.splice(ti+1,1)}})}>⤵</button>
        <button className={ghost} onClick={()=>mut(d=>d.units[ui].topics.splice(ti,1))}>🗑</button></div>)}
      <button className={ghost+' mt-1'} onClick={()=>mut(d=>d.units[ui].topics.push({id:uid(),title:'New topic',subs:[]}))}>+ Topic</button></div>)}
    <div className="flex gap-2"><button className={ghost} onClick={()=>mut(d=>d.units.push({id:uid(),title:`Unit ${d.units.length+1}`,topics:[]}))}>+ Unit</button>
      <button className={btn} onClick={()=>{set({syllabus:draft});go('dash')}}>Confirm syllabus</button></div>
  </div>}

function Dash({s,topics,go,setP,note,searchAll}){
  if(!s.syllabus)return <div className={card}>Upload a syllabus to begin.</div>
  const done=topics.filter(t=>s.progress[t.id]?.status==='done'),pct=topics.length?Math.round(done.length/topics.length*100):0
  const weak=topics.filter(t=>{const x=lastScore(s.progress[t.id]);return x!==null&&x<60})
  const days=[...Array(7)].map((_,i)=>{const d=new Date(Date.now()-(6-i)*864e5).toISOString().slice(0,10);return {d,m:s.activity[d]||0}})
  let streak=0;for(let i=0;;i++){const d=new Date(Date.now()-i*864e5).toISOString().slice(0,10);if((s.activity[d]||0)>0)streak++;else if(i>0)break;else if(i===0)continue;else break}
  const hrs=Object.values(s.activity).reduce((a,b)=>a+b,0)/60,max=Math.max(1,...days.map(x=>x.m))
  const left=topics.filter(t=>s.progress[t.id]?.status!=='done')
  const dl=s.examDate?Math.ceil((new Date(s.examDate)-Date.now())/864e5):null
  const per=dl>0?Math.ceil(left.length/dl):null
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold">{s.syllabus.subject}</h1>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[['Complete',pct+'%'],['Streak',streak+' d'],['Hours',hrs.toFixed(1)],['Weak topics',weak.length]].map(([a,b])=><div key={a} className={card}><div className="text-xs text-slate-500">{a}</div><div className="text-2xl font-bold">{b}</div></div>)}</div>
    <div className={card}><b>Units</b>{s.syllabus.units.map(u=>{const n=u.topics.filter(t=>s.progress[t.id]?.status==='done').length;return <div key={u.id} className="mt-2 text-sm">{u.title} · {n}/{u.topics.length}<Bar v={u.topics.length?n/u.topics.length*100:0}/></div>})}</div>
    <div className={card}><b>This week (minutes)</b><div className="flex items-end gap-2 h-24 mt-2">{days.map(x=><div key={x.d} className="flex-1 text-center text-[10px]"><div className="bg-indigo-500 rounded-t" style={{height:`${x.m/max*70}px`}}/>{x.d.slice(8)}</div>)}</div></div>
    <div className={card}><b>Exam plan</b> <span className="text-sm text-slate-500">{s.examDate?`Exam: ${s.examDate}`:'Set your exam date in Settings.'}</span>
      {per&&<p className="text-sm mt-2">{dl} days left · {per} topic(s)/day. Today: {left.slice(0,per).map(t=><button key={t.id} className="underline mr-2" onClick={()=>go('topic',t.id)}>{t.title}</button>)}</p>}</div>
    {weak.length>0&&<div className={card}><b>Needs revision</b>{weak.map(t=><button key={t.id} className="block underline text-sm" onClick={()=>go('topic',t.id)}>{t.title} ({lastScore(s.progress[t.id])}%)</button>)}</div>}
    <div className={card}><button className={btn} onClick={searchAll}>Find videos for all topics</button><span className="text-sm ml-2">{note}</span></div>
  </div>
}

function Player({id,start,onTime}){
  const box=useRef(),pl=useRef()
  useEffect(()=>{
    let iv
    const make=()=>{pl.current=new window.YT.Player(box.current,{videoId:id,playerVars:{start:Math.floor(start||0),rel:0},events:{onStateChange:e=>{clearInterval(iv);if(e.data===1)iv=setInterval(()=>onTime(pl.current.getCurrentTime()),5000)}}})}
    if(window.YT?.Player)make()
    else{window.onYouTubeIframeAPIReady=make;if(!document.getElementById('yt-api')){const sc=document.createElement('script');sc.id='yt-api';sc.src='https://www.youtube.com/iframe_api';document.head.appendChild(sc)}}
    return()=>{clearInterval(iv);try{pl.current?.destroy()}catch{}}
  },[id])
  return <div className="yt aspect-video w-full"><div ref={box}/></div>
}

function Topic({id,s,set,setP,topics,go,search,addMin}){
  const i=topics.findIndex(t=>t.id===id),t=topics[i];if(!t)return null
  const p=s.progress[id]||{},vids=s.cache[id]||[],vid=p.vid||vids[0]?.id
  const [info,setInfo]=useState(null),[msg,setMsg]=useState(''),[paste,setPaste]=useState(''),[mq,setMq]=useState('')
  useEffect(()=>{wiki(t.title).then(setInfo).catch(()=>setInfo(false));if(!p.status)setP(id,{status:'doing'})},[id])
  const auto=useMemo(()=>info?.extract?makeQuiz(info.extract,5):[],[info])
  const my=p.myQs||[],qs=[...my,...auto].slice(0,Math.max(5,my.length))
  const mins=30+t.subs.length*10
  const ytSearch=`https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.title} ${s.syllabus.subject} lecture`)}`
  const sc=lastScore(p)
  return <div className="space-y-4">
    <div><div className="text-xs text-slate-500">{t.unit} · ~{mins} min {p.status==='done'&&'· ✅ completed'} {sc!==null&&sc<60&&'· ⚠️ Needs revision'}</div><h1 className="text-2xl font-bold">{t.title}</h1></div>
    <div className={card}><b>Learning objectives</b><ul className="list-disc ml-5 text-sm">{[t.title,...t.subs].map(x=><li key={x}>Explain and apply: {x}</li>)}</ul></div>
    <div className={card}>
      {vid?<Player key={vid} id={vid} start={p.vid===vid||!p.vid?p.pos:0} onTime={pos=>{setP(id,{pos});addMin(5/60)}}/>:<p className="text-sm text-slate-500">No video yet.</p>}
      {vids.length>0&&<div className="flex gap-2 mt-3 overflow-x-auto">{vids.map(v=><button key={v.id} onClick={()=>setP(id,{vid:v.id,pos:0})} className={`w-40 shrink-0 text-left text-xs rounded border p-1 ${v.id===vid?'border-indigo-500':'border-slate-300 dark:border-slate-600'}`}><img src={v.thumb} className="rounded"/><div className="line-clamp-2">{v.title}</div><div className="text-slate-500">{v.channel} · {Math.round(v.sec/60)}m</div></button>)}</div>}
      <div className="flex flex-wrap gap-2 mt-3 items-center">
        <button className={btn} disabled={id in s.cache} onClick={async()=>{const r=await search(t);setMsg(r==='cap'?'Daily search cap reached. Try tomorrow.':r)}}>{id in s.cache?'Videos cached':'Find videos'}</button>
        <a className={ghost} href={ytSearch} target="_blank" rel="noreferrer">Search on YouTube</a>
        <input className={inp+' flex-1 min-w-40'} placeholder="Paste your YouTube link, press Enter" value={paste} onChange={e=>setPaste(e.target.value)} onKeyDown={e=>{if(e.key!=='Enter')return;const y=ytId(paste);if(y){setP(id,{vid:y,pos:0});setPaste('');setMsg('')}else setMsg('Not a valid YouTube link.')}}/>
      </div>{msg&&<p className="text-sm text-amber-600 mt-1">{msg}</p>}</div>
    <div className={card}><b>Explanation</b>{info===null?<p className="text-sm">Loading…</p>:info?<><p className="text-sm mt-1">{info.extract}</p><a className="text-sm text-indigo-500 underline" href={info.url} target="_blank" rel="noreferrer">Source: Wikipedia – {info.title}</a></>:<p className="text-sm text-slate-500">No Wikipedia article found (or you're offline).</p>}</div>
    <div className={card}><b>Quiz</b>{qs.length?<Quiz key={id+qs.length+(info?1:0)} qs={qs} onDone={score=>setP(id,x=>({quiz:[...(x.quiz||[]),{score,at:today()}]}))}/>:<p className="text-sm text-slate-500">Add your own questions below.</p>}
      <input className={inp+' mt-3'} placeholder="Add question: Question | A | B | C | D | correct 1-4" value={mq} onChange={e=>setMq(e.target.value)} onKeyDown={e=>{if(e.key!=='Enter')return;const a=mq.split('|').map(x=>x.trim());if(a.length===6){setP(id,{myQs:[...my,{q:a[0],opts:a.slice(1,5),a:+a[5]-1}]});setMq('')}}}/>
      <p className="text-xs text-slate-500">Press Enter to save. Last scores: {(p.quiz||[]).slice(-5).map(x=>x.score+'%').join(', ')||'none'}</p></div>
    <div className={card}><b>Notes</b><textarea className={inp+' h-32 mt-1'} value={p.notes||''} onChange={e=>setP(id,{notes:e.target.value})} placeholder="Autosaved…"/></div>
    <div className="flex justify-between"><button className={ghost} disabled={!i} onClick={()=>go('topic',topics[i-1].id)}>← Prev</button>
      <button className={btn} onClick={()=>setP(id,{status:p.status==='done'?'doing':'done'})}>{p.status==='done'?'Mark incomplete':'Mark complete'}</button>
      <button className={ghost} disabled={i===topics.length-1} onClick={()=>go('topic',topics[i+1].id)}>Next →</button></div>
  </div>
}

function Quiz({qs,onDone}){
  const [ans,setAns]=useState({}),n=Object.keys(ans).length,fin=n===qs.length
  const score=Math.round(qs.filter((x,i)=>ans[i]===x.a).length/qs.length*100)
  useEffect(()=>{if(fin)onDone(score)},[fin])
  return <div className="space-y-3 mt-2">{qs.map((x,i)=><div key={i}><p className="text-sm">{i+1}. {x.q}</p>
    {x.opts.map((o,j)=>{const sel=ans[i]!==undefined,ok=j===x.a
      return <button key={j} disabled={sel} onClick={()=>setAns({...ans,[i]:j})} className={`block w-full text-left text-sm px-2 py-1 my-0.5 rounded border ${sel&&ok?'bg-green-100 dark:bg-green-900 border-green-500':sel&&ans[i]===j?'bg-red-100 dark:bg-red-900 border-red-500':'border-slate-300 dark:border-slate-600'}`}>{o}</button>})}</div>)}
    {fin&&<p className="font-semibold">Score: {score}% {score<60&&'– flagged for revision'}</p>}</div>
}

function Settings({s,set}){
  const exp=()=>{const d={...s,settings:{...s.settings,ytKey:''}};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download='progress.json';a.click()}
  const imp=async f=>{try{const d=JSON.parse(await f.text());set({...init,...d,settings:{...d.settings,ytKey:s.settings.ytKey}})}catch{alert('Invalid file')}}
  return <div className={card+' space-y-3'}><h2 className="text-xl font-bold">Settings</h2>
    <label className="block text-sm">YouTube Data API v3 key (stored only in this browser)<input className={inp} type="password" value={s.settings.ytKey} onChange={e=>set({settings:{...s.settings,ytKey:e.target.value}})}/></label>
    <p className="text-xs text-slate-500">Searches used today: {s.quota.day===today()?s.quota.n:0} / 95 (each = 100 units of your 10,000/day).</p>
    <label className="block text-sm">Exam date<input type="date" className={inp} value={s.examDate} onChange={e=>set({examDate:e.target.value})}/></label>
    <label className="text-sm"><input type="checkbox" checked={s.settings.dark} onChange={e=>set({settings:{...s.settings,dark:e.target.checked}})}/> Dark mode</label>
    <div className="flex gap-2"><button className={btn} onClick={exp}>Export progress</button><label className={ghost+' cursor-pointer'}>Import<input hidden type="file" accept=".json" onChange={e=>e.target.files[0]&&imp(e.target.files[0])}/></label></div></div>
}
