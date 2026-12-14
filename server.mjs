const json=(v,status=200,headers={})=>Response.json(v,{status,headers:{'cache-control':'no-store',...headers}})
function check(ok,msg){if(!ok)throw Error('Quiz:'+msg)}
function clean(v,n=90){check(typeof v==='string'&&v.trim()&&v.length<=n,'Please complete every field within the length limit.');return v.trim()}
const uid=()=>crypto.randomUUID(),bytes=s=>new TextEncoder().encode(s)
async function hash(p,s){let key=await crypto.subtle.importKey('raw',bytes(p),'PBKDF2',false,['deriveBits']);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(s),iterations:100000,hash:'SHA-256'},key,256))))}
function advance(t,now){
 if(t.paused)return
 if(t.phase==='live'&&now>=t.until){t.phase='locked';t.view='wait';t.next=t.until+1500}
 if(!t.auto||t.phase!=='locked'||now<t.next)return
 if(t.view==='wait')t.view='graph'
 else if(t.view==='graph')t.view='rank'
 else if(t.i+1<t.q.length){start(t,t.i+1,now);return}
 else t.phase='end'
 t.next=now+5000
}
function start(t,i,now){check(t.q[i],'No next question');t.i=i;t.phase='live';t.view='wait';t.round=uid();t.until=now+t.sec*1000;t.paused=false;for(let p of t.players)delete p.a[i]}
function render(t,host,me,now){
 let {phase,view,i,q,players,sec,code,title,paused,until,round,auto}=t,done=phase==='end',locked=phase==='locked',show=host||done||locked&&['answer','graph'].includes(view),scores=host||done||locked&&view==='rank',counts=[0,0,0,0]
 let rows=players.map(p=>{let list=Object.values(p.a),a=p.a[i];if(a)counts[a.pick]++;let row={name:p.name,mine:p===me,answered:!!a};if(scores||locked&&p===me)Object.assign(row,{points:list.reduce((s,x)=>s+x.points,0),right:list.filter(x=>x.points).length,total:list.length,time:list.reduce((s,x)=>s+x.ms,0)});if(host)row.a=p.a;return row})
 if(scores)rows.sort((a,b)=>b.points-a.points||a.time-b.time)
 let question=q[i],own=me?.a[i]
 return {host,title,code,phase,view,i,sec,round,auto,paused,left:paused?t.left:Math.max(0,until-now),rows,n:q.length,counts:show?counts:null,question:question&&{text:question.text,o:question.o,correct:show?question.correct:null},pick:own?.pick,earned:locked||done?own?.points:null,all:host||done?q:null,review:done?me?.a:null}
}
async function api(req,db){
 let b=await req.json(),{op,code}=b,now=Date.now(),cookie=(req.headers.get('cookie')||'').match(/(?:^|; )qr=([a-f0-9-]+)/)?.[1]||'-'
 const get=async id=>{let r=await db.prepare('SELECT * FROM records WHERE id=?').bind(id).first();return r&&{v:JSON.parse(r.value),rev:r.rev}}
 const add=async(id,v)=> (await db.prepare('INSERT OR IGNORE INTO records VALUES(?,?,0)').bind(id,JSON.stringify(v)).run()).meta.changes
 const session=(await get('s:'+cookie))?.v,user=session?.exp>now?session.user:null
 if(op==='logout'){await db.prepare('DELETE FROM records WHERE id=?').bind('s:'+cookie).run();return json({})}
 if(op==='signup'||op==='login'){
 let email=clean(b.email,150).toLowerCase(),pass=clean(b.pass,128);check(/^\S+@\S+\.\S+$/.test(email)&&pass.length>=8,'Use a valid email and at least 8 password characters.')
 let key='u:'+email
 if(op==='signup'){let salt=uid();check(await add(key,{salt,p:await hash(pass,salt)}),'That email is registered. Sign in instead.')}
 else{let u=(await get(key))?.v;check(u&&u.p===await hash(pass,u.salt),'Check your email and password.')}
 let sid=uid();await add('s:'+sid,{user:email,exp:now+604800000});return json({user:email},200,{'set-cookie':'qr='+sid+'; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=604800'})
 }
 if(op==='list'){
 if(!user)return json({user:null})
 let r=await db.prepare("SELECT substr(id,3) code,json_extract(value,'$.title') title,json_extract(value,'$.phase') phase,json_array_length(value,'$.players') students,json_array_length(value,'$.q') n FROM records WHERE id LIKE 't:%' AND json_extract(value,'$.owner')=? ORDER BY rowid DESC").bind(user).all()
 return json({user,tests:r.results})}
 if(op==='save'){
 check(user,'Sign in again');let {title,q,sec,auto}=b;check(Array.isArray(q)&&q.length&&q.length<=100&&[10,15,20,30,45,60,90,120].includes(sec),'Choose 1–100 questions and a timer.')
 let data={title:clean(title),sec,auto:!!auto,q:q.map(x=>{check(Array.isArray(x.o)&&x.o.length===4&&[0,1,2,3].includes(x.correct),'Select a correct option.');return {text:clean(x.text,400),o:x.o.map(a=>clean(a,160)),correct:x.correct}})}
 if(!code){for(let j=0;j<8;j++){code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);if(await add('t:'+code,{...data,owner:user,code,phase:'lobby',i:-1,players:[]}))return json({code})}throw Error('busy')}
 b.data=data}
 check(/^\d{6}$/.test(code),'Enter a six-digit test code.')
 let key='t:'+code
 for(let retry=0;retry<15;retry++){
 let record=await get(key);check(record,'Test not found. Check your code.')
 let {v:t,rev}=record,host=!!user&&user===t.owner&&!!b.host,me=t.players.find(p=>p.id===b.token),old=JSON.stringify(t),token
 if(op==='join'&&!me){check(t.phase==='lobby','This test has already started.');let name=clean(b.name,32);check(!t.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'That name is taken. Add an initial.');check(t.players.length<100,'Room full.');token=uid();me={id:token,name,a:{}};t.players.push(me)}
 check(host||me,'Please join or sign in again.')
 advance(t,Date.now())
 if(op==='pick'){check(me&&t.phase==='live'&&!t.paused&&b.round===t.round&&now<t.until&&!me.a[t.i]&&[0,1,2,3].includes(b.pick),'This answer is locked.');let ms=Math.max(0,t.sec*1000-(t.until-now));me.a[t.i]={pick:b.pick,ms,points:b.pick===t.q[t.i].correct?Math.round(1000-300*ms/(t.sec*1000)):0}
 if(t.players.every(p=>p.a[t.i])){t.phase='locked';t.next=Date.now()+1500}}
 else if(!['join','state'].includes(op)){
 check(host,'Teacher access required.')
 if(op==='delete'){await db.prepare('DELETE FROM records WHERE id=? AND rev=?').bind(key,rev).run();return json({})}
 if(op==='save'){check(t.phase==='lobby','Duplicate this test to edit it.');Object.assign(t,b.data)}
 else if(op==='start'&&t.phase==='lobby'){check(t.players.length,'Wait for a player to join.');start(t,0,now)}
 else if(op==='end'&&t.i>=0){t.phase='end';t.paused=false}
 else if(op==='pause'&&t.phase==='live'){if(!t.paused)t.left=Math.max(0,t.until-now);else t.until=now+t.left;t.paused=!t.paused}
 else if(op==='lock'&&t.phase==='live'){t.phase='locked';t.paused=false;t.next=now+1500}
 else if(op==='mode'){t.auto=!t.auto;t.next=now+5000}
 else if(t.phase==='locked'&&b.round===t.round){if(['graph','rank','answer'].includes(op)){t.view=op;t.next=now+5000}else if(['next','replay'].includes(op))start(t,t.i+Number(op==='next'),now);else check(false,'Action unavailable')}
 else check(false,'Room changed. Please refresh.')}
 let value=JSON.stringify(t);check(value.length<1600000,'Test storage limit reached.')
 if(old!==value&&!(await db.prepare('UPDATE records SET value=?,rev=rev+1 WHERE id=? AND rev=?').bind(value,key,rev).run()).meta.changes)continue
 return json({...render(t,host,me,Date.now()),token})
 }return json({error:'Room busy. Please retry.'},409)
}
export default {async fetch(req,env){
 let path=new URL(req.url).pathname
 if(path==='/api'){if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||req.headers.get('origin')!==new URL(req.url).origin)return json({},403)
 try{return await api(req,env.DB)}catch(e){if(e.message.startsWith('Quiz:'))return json({error:e.message.slice(5)},400);console.error(e.message);return json({error:'Server unavailable. Please retry.'},500)}}
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer'}})
}}
