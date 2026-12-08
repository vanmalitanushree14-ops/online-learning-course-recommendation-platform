'use client';
import { useEffect, useMemo, useState } from 'react';
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
type Course = { id:string; title:string; subtitle?:string; description:string; level:string; thumbnail?:string; tags:string[]; skills?:{skill:{name:string}}[]; _count?:{enrollments:number;ratings:number}; lessons?:{id:string;title:string;content:string;videoUrl?:string;order:number}[] };
export default function Home() {
  const [courses,setCourses] = useState<Course[]>([]);
  const [query,setQuery] = useState('');
  const [level,setLevel] = useState('');
  const [token,setToken] = useState('');
  const [user,setUser] = useState<any>(null);
  const [email,setEmail] = useState('student@example.com');
  const [password,setPassword] = useState('Student123!');
  const [modal,setModal] = useState<Course|null>(null);
  const [message,setMessage] = useState('');
  const [mine,setMine] = useState<any[]>([]);
  const [recs,setRecs] = useState<string[]>([]);
  const [tab,setTab] = useState('discover');
  const [quiz,setQuiz] = useState<any>(null);
  const [answers,setAnswers] = useState<number[]>([]);
  const [analytics,setAnalytics] = useState<any>(null);
  const [skillText,setSkillText] = useState('React, JavaScript');
  const [targetText,setTargetText] = useState('React, TypeScript, Cloud, Python');
  const [skillResults,setSkillResults] = useState<string[]>([]);
  const headers = useMemo(()=> token ? { 'Content-Type':'application/json', Authorization:`Bearer ${token}` } : { 'Content-Type':'application/json' },[token]);
  async function load() {
    try { const r=await fetch(`${API}/courses?q=${encodeURIComponent(query)}${level?`&level=${level}`:''}`); if(r.ok) setCourses(await r.json()); }
    catch { setMessage('Cannot reach the API. Start the project using Docker Compose.'); }
  }
  useEffect(()=>{load(); fetch(`${API}/analytics/overview`).then(r=>r.json()).then(setAnalytics).catch(()=>{});},[]);
  useEffect(()=>{const t=setTimeout(load,250);return()=>clearTimeout(t);},[query,level]);
  async function login(e:any) {
    e.preventDefault(); setMessage('');
    try { const r=await fetch(`${API}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})}); const d=await r.json(); if(!r.ok) throw new Error(d.message||'Login failed'); setToken(d.token);setUser(d.user);setMessage(`Welcome, ${d.user.name||d.user.email}`); }
    catch(err:any){setMessage(err.message);}
  }
  async function refreshMine(t=token) {
    if(!t)return;
    const r=await fetch(`${API}/enrollments/me`,{headers:{Authorization:`Bearer ${t}`}});
    if(r.ok)setMine(await r.json());
    const rr=await fetch(`${API}/recommendations/user`,{headers:{Authorization:`Bearer ${t}`}});
    if(rr.ok){const d=await rr.json();setRecs(d.items||[]);}
  }
  useEffect(()=>{if(token)refreshMine(token);},[token]);
  async function enroll(c:Course) {
    if(!token){setMessage('Log in first to enroll.');return;}
    const r=await fetch(`${API}/enrollments/${c.id}`,{method:'POST',headers});
    const d=await r.json(); if(!r.ok){setMessage(d.message||'Could not enroll');return;}
    setMessage(`Enrolled in ${c.title}`);refreshMine();
  }
  async function openCourse(c:Course) {
    const r=await fetch(`${API}/courses/${c.id}`); if(r.ok)setModal(await r.json());
    if(token)fetch(`${API}/interactions`,{method:'POST',headers,body:JSON.stringify({courseId:c.id,event:'view'})}).catch(()=>{});
  }
  async function completeLesson(enrollmentId:string,lessonId:string) {
    const r=await fetch(`${API}/progress/${enrollmentId}/${lessonId}`,{method:'POST',headers,body:JSON.stringify({completed:true,secondsWatched:300})});
    if(r.ok){setMessage('Lesson progress saved.');refreshMine();}
  }
  async function addWishlist(c:Course) {
    if(!token){setMessage('Log in first to save courses.');return;}
    const r=await fetch(`${API}/wishlist/${c.id}`,{method:'POST',headers}); const d=await r.json();setMessage(d.saved?'Added to wishlist':'Removed from wishlist');
  }
  async function startQuiz(courseId:string) {
    if(!token){setMessage('Log in first to take a quiz.');return;}
    const r=await fetch(`${API}/quizzes/course/${courseId}`); const d=await r.json();
    if(d[0]){setQuiz(d[0]);setAnswers([]);}else setMessage('No quiz available for this course yet.');
  }
  async function submitQuiz() {
    const r=await fetch(`${API}/quizzes/${quiz.id}/submit`,{method:'POST',headers,body:JSON.stringify({answers})});
    const d=await r.json();setMessage(`Quiz score: ${d.scorePct}% — ${d.passed?'Passed':'Try again'}`);setQuiz(null);
  }
  async function skillGap() {
    const r=await fetch(`${API}/recommendations/skill-gap`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_skills:skillText.split(',').map(s=>s.trim()),target_skills:targetText.split(',').map(s=>s.trim())})});
    const d=await r.json();setSkillResults(d.items||[]);setMessage(`Found ${d.missing_skills?.length||0} skill gaps.`);
  }
  const recCourses = courses.filter(c=>recs.includes(c.id));
  const card = (c:Course)=><article key={c.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><img src={c.thumbnail||'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=900'} alt="" className="h-40 w-full object-cover"/><div className="p-4"><div className="flex justify-between gap-2"><span className="rounded-full bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">{c.level}</span><span className="text-xs text-slate-500">★ {c._count?.ratings||0} ratings</span></div><h3 className="mt-3 font-bold">{c.title}</h3><p className="mt-2 line-clamp-2 text-sm text-slate-500">{c.subtitle||c.description}</p><p className="mt-3 text-xs text-slate-500">{c.skills?.map(s=>s.skill.name).join(' · ')||c.tags?.join(' · ')}</p><div className="mt-4 flex gap-2"><button onClick={()=>openCourse(c)} className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">View course</button><button onClick={()=>addWishlist(c)} className="rounded-lg border px-3 py-2 text-sm">♡</button></div></div></article>;
  return <main className="min-h-screen">
    <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4"><div><div className="text-2xl font-black tracking-tight text-indigo-700">LearnSphere<span className="text-slate-900">.</span></div><div className="text-[10px] font-bold tracking-[.2em] text-slate-400">LEARN • GROW • ACHIEVE</div></div><nav className="flex flex-wrap gap-2 text-sm">{[['discover','Discover'],['my-learning','My Learning'],['analytics','Analytics']].map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={`rounded-lg px-3 py-2 ${tab===id?'bg-indigo-600 text-white':'text-slate-600 hover:bg-slate-100'}`}>{label}</button>)}</nav><div className="text-sm">{user?<span className="font-semibold">Hi, {user.name||user.email} <button onClick={()=>{setToken('');setUser(null);setMine([]);}} className="ml-2 text-indigo-600">Logout</button></span>:<form onSubmit={login} className="flex flex-wrap gap-2"><input aria-label="Email" className="w-40 rounded-lg border px-2 py-2" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email"/><input aria-label="Password" type="password" className="w-32 rounded-lg border px-2 py-2" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password"/><button className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">Login</button></form>}</div></div></header>
    <div className="mx-auto max-w-7xl px-5 py-8">
      {message&&<div className="mb-5 flex justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"><span>{message}</span><button onClick={()=>setMessage('')}>✕</button></div>}
      {tab==='discover'&&<><section className="rounded-3xl bg-gradient-to-r from-indigo-800 to-violet-600 px-7 py-10 text-white md:px-12"><p className="text-sm font-semibold uppercase tracking-[.2em] text-indigo-200">Your learning journey starts here</p><h1 className="mt-3 max-w-2xl text-4xl font-black leading-tight md:text-5xl">Learn something new. Build your future.</h1><p className="mt-4 max-w-xl text-indigo-100">Explore practical courses and discover what to learn next with personalized recommendations.</p><button onClick={()=>document.getElementById('catalog')?.scrollIntoView({behavior:'smooth'})} className="mt-6 rounded-xl bg-white px-5 py-3 font-bold text-indigo-800">Explore courses ↓</button></section>
      {token&&<section className="mt-8 rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Recommended for you</h2><p className="text-sm text-slate-500">Based on your course activity and similar learning interests.</p></div><span className="text-xs text-indigo-600">Hybrid recommendations</span></div><div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{(recCourses.length?recCourses.slice(0,4):courses.slice(0,4)).map(card)}</div></section>}
      <section id="catalog" className="mt-9"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-indigo-600">COURSE LIBRARY</p><h2 className="mt-1 text-2xl font-black">Explore courses</h2></div><div className="flex flex-wrap gap-2"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search courses or skills..." className="w-64 rounded-xl border bg-white px-4 py-2.5 text-sm"/><select value={level} onChange={e=>setLevel(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm"><option value="">All levels</option><option>BEGINNER</option><option>INTERMEDIATE</option><option>ADVANCED</option></select></div></div><div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{courses.map(card)}</div></section>
      <section className="mt-9 rounded-2xl border bg-white p-6"><h2 className="text-xl font-bold">Skill-gap recommendations</h2><p className="mt-1 text-sm text-slate-500">Compare your current skills with a target skill set to find useful courses.</p><div className="mt-4 grid gap-3 md:grid-cols-2"><input value={skillText} onChange={e=>setSkillText(e.target.value)} className="rounded-xl border px-3 py-3" placeholder="Your skills, comma separated"/><input value={targetText} onChange={e=>setTargetText(e.target.value)} className="rounded-xl border px-3 py-3" placeholder="Target skills, comma separated"/></div><button onClick={skillGap} className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Find skill gaps</button>{skillResults.length>0&&<p className="mt-3 text-sm text-indigo-700">Recommended course IDs: {skillResults.join(', ')}</p>}</section></>}
      {tab==='my-learning'&&<section><h1 className="text-3xl font-black">My Learning</h1><p className="mt-2 text-slate-500">Your enrolled courses and learning progress.</p>{!token?<p className="mt-6 rounded-xl bg-white p-5">Log in to view your enrollments.</p>:<div className="mt-5 grid gap-5 md:grid-cols-2">{mine.map(e=><article key={e.id} className="rounded-2xl border bg-white p-5"><h3 className="font-bold">{e.course.title}</h3><p className="mt-1 text-sm text-slate-500">{e.status} · {e.progress.filter((p:any)=>p.completed).length}/{e.course.lessons.length} lessons complete</p><div className="mt-4 space-y-2">{e.course.lessons.map((l:any)=><div key={l.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"><span>{l.order}. {l.title}</span><button onClick={()=>completeLesson(e.id,l.id)} className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Mark complete</button></div>)}</div><button onClick={()=>startQuiz(e.courseId)} className="mt-4 rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700">Take course quiz</button><button onClick={()=>{const w=window.open('','_blank');if(w)w.document.write(`<h1>Certificate of Completion</h1><p>This certifies that ${user?.name||user?.email} completed ${e.course.title}.</p><p>LearnSphere · ${new Date().toLocaleDateString()}</p>`);}} className="ml-2 mt-4 rounded-lg border px-4 py-2 text-sm">Open certificate</button></article>)}</div>}</section>}
      {tab==='analytics'&&<section><h1 className="text-3xl font-black">Platform Analytics</h1><p className="mt-2 text-slate-500">Learning activity and platform outcomes.</p><div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[['Courses',analytics?.courses],['Users',analytics?.users],['Enrollments',analytics?.enrollments],['Completion rate',`${analytics?.completionRate??0}%`],['Completed enrollments',analytics?.completedEnrollments],['Ratings',analytics?.ratings],['Quiz attempts',analytics?.quizAttempts]].map(([k,v])=><div key={String(k)} className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">{k}</p><p className="mt-2 text-3xl font-black">{v??'—'}</p></div>)}</div><div className="mt-6 rounded-2xl border bg-white p-5"><h2 className="font-bold">Interaction events</h2><div className="mt-3 flex flex-wrap gap-3">{(analytics?.interactions||[]).map((x:any)=><span key={x.event} className="rounded-lg bg-indigo-50 px-3 py-2 text-sm">{x.event}: <b>{x.count}</b></span>)}</div></div></section>}
    </div>
    {modal&&<div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6"><div className="flex justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-indigo-600">{modal.level}</p><h2 className="mt-1 text-2xl font-black">{modal.title}</h2><p className="mt-2 text-slate-500">{modal.description}</p></div><button onClick={()=>setModal(null)} className="h-9 w-9 rounded-full bg-slate-100">✕</button></div><h3 className="mt-6 font-bold">Course lessons</h3><div className="mt-3 space-y-2">{modal.lessons?.map(l=><div key={l.id} className="rounded-xl bg-slate-50 p-4"><p className="font-semibold">{l.order}. {l.title}</p><p className="mt-1 text-sm text-slate-500">{l.content}</p>{l.videoUrl&&<video controls className="mt-3 max-h-56 w-full rounded-lg" src={l.videoUrl}/>}</div>)}</div><div className="mt-6 flex flex-wrap gap-2"><button onClick={()=>enroll(modal)} className="rounded-lg bg-indigo-600 px-5 py-3 font-bold text-white">Enroll now</button><button onClick={()=>startQuiz(modal.id)} className="rounded-lg border px-5 py-3 font-semibold">Course quiz</button><button onClick={()=>addWishlist(modal)} className="rounded-lg border px-5 py-3 font-semibold">♡ Wishlist</button></div></div></div>}
    {quiz&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-xl rounded-2xl bg-white p-6"><h2 className="text-xl font-black">{quiz.title}</h2>{quiz.items.map((item:any,i:number)=><div key={i} className="mt-5"><p className="font-semibold">{i+1}. {item.q}</p>{item.options.map((o:string,j:number)=><label key={j} className="mt-2 flex cursor-pointer gap-2 rounded-lg bg-slate-50 p-3 text-sm"><input type="radio" name={`q${i}`} checked={answers[i]===j} onChange={()=>setAnswers(a=>{const n=[...a];n[i]=j;return n;})}/>{o}</label>)}</div>)}<div className="mt-5 flex gap-2"><button onClick={submitQuiz} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Submit quiz</button><button onClick={()=>setQuiz(null)} className="rounded-lg border px-4 py-2">Cancel</button></div></div></div>}
    <footer className="border-t bg-white py-7 text-center text-sm text-slate-400">LearnSphere © 2026 · Learn • Grow • Achieve</footer>
  </main>;
}
