
/* 教学演示。知识卡、任务校验和评分由各课程分别提供。 */
(()=>{
'use strict';
const code='c03',root=location.href.split('#')[0], people=['林知远','周雨桐','陈一航'];
const tutor='暖晴', url=new URL(location.href);
const intent=/^#start-(sample|resume|new|inspect)$/.exec(location.hash)?.[1];
if (intent) history.replaceState(null,'',root);
function changeRun(dest) {
 const mode=/[?](sample|resume|new|inspect)=1$/.exec(dest)?.[1];
 history.replaceState(null,'',root+(mode?'#start-'+mode:''));
 location.reload();
}
let cfg,host,ui,panel='',toastId,prev='',writing=false,ready=false,issue=false,stale=false,opening=false,changed=false,viewId,filter,focusBack,syncQueued=false;
const now=()=>Date.now(), read=k=>{try{return localStorage.getItem(k)}catch{return null}};
function set(k,v){try{localStorage.setItem(k,v);return true}catch{issue=true;return false}}
const student=people.includes(read('heatlab-c03-dec26:student'))?read('heatlab-c03-dec26:student'):people[0];
const owner='heatlab-c03-dec26:'+code+':'+student+':',active=owner+'active', prefix=owner+'record:';
// 只更新旧存档中的模块名和资料出处，保留学生提问、教师评语及原始得分。
function restoreRecordLabel(key,value){
 if((key==='module'||key==='source')&&typeof value==='string')
  return value.replace(/^热源(?:出力|处理)不足故障处置(?=$| · )/,'供热典型故障排查实训');
 return value
}
const load=id=>{try{return JSON.parse(read(prefix+id),code==='c03'?restoreRecordLabel:undefined)}catch{return null}};
const create=()=>({student,run:crypto.randomUUID(),created:now(),updated:now(),sample:intent==='sample',status:{},logs:[],chat:[],review:null,edits:[],saved:0,started:false});
let data=(intent==='sample'||intent==='new'?null:load(read(active)))||create();
const rid=data.run;set(active,rid);
const key=s=>owner+'state:'+rid+':'+s;
const E=x=>String(x??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const short=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const last=arr=>arr[arr.length-1];
const ids=id=>String(id).slice(0,6).toUpperCase();
const more=()=>data.logs.filter(x=>!x.sample);
function persist(){
 if(stale)return false;
 data.updated=now();changed=false;
 const ok=set(prefix+rid,JSON.stringify(data));
 if(!ok&&ui)notify('本机存储不足，请先导出操作明细。此次保存未完成。',true);
 return ok
}
function snap(force=false){
 if(!cfg||writing||stale)return;
 const st=cfg.state();
 if(!st)return;
 if(st.page==='lab')data.started=true;
 const txt=JSON.stringify(st);
 if(txt!==JSON.stringify(data.status)||changed||force){
  data.status=structuredClone(st);
  persist()
 }
 return st
}
function save(explicit=false){
 if(!cfg||writing||stale)return;
 try{cfg.save();if(explicit)data.saved=now();snap(true);
 if(explicit)notify(issue?'请检查浏览器是否允许本地存储。':'已保存进度 · '+student+' · '+short(data.saved),issue)}
 catch(e){console.error(e);notify('保存未完成，请检查浏览器的可用存储空间。',true)}
}
function notify(msg,bad=false){
 if(!ui)return;const el=ui.querySelector('#notice');clearTimeout(toastId);el.textContent=msg;el.hidden=false;el.className=bad?'bad':'';toastId=setTimeout(()=>{el.hidden=true},bad?8000:3000)
}
function switchTo(dest,who=student,run=null){
 save();if(issue||stale){notify('当前记录未能保存，请先检查本机存储或重载本次实验。',true);return}
 set('heatlab-c03-dec26:student',who); if(run)set(active,run);
 changeRun(dest)
}
function lifecycle(){
 if(!cfg||!ready||writing||stale)return;
 const st=snap();if(!st)return;
 const sig=[st.page,st.id,st.complete,st.completed,st.score,data.started,!!data.saved,data.logs.length,data.review?.time].join('/');
 if(sig!==prev){
   if(prev&&panel&&['chat','feedback','guide'].includes(panel)&&st.page!=='lab')close();
   prev=sig;renderBar()
 }
 if(st.page==='report')reportButtons()
}
function sync(){
 if(syncQueued||!ready||writing)return;
 syncQueued=true;queueMicrotask(()=>{syncQueued=false;lifecycle()})
}
function record(info){
 const item={...structuredClone(info),ok:info.ok===true,sample:!!info.sample,id:String(info.id),n:data.logs.length+1,time:now()};
 data.logs.push(item);changed=true;
 if(!item.sample){
  data.started=true;
  if(!item.ok){
   setTimeout(()=>{if(last(more())===item&&cfg.state().page==='lab')show('feedback',item.n)},0);
  }else{
   if(panel==='feedback')close();
   const err=data.logs.find(a=>a.id===item.id&&!a.ok&&!a.sample);
   if(err)notify('修正已通过 · 首次错误和本次结果已记录');
  }
 }
 sync()
}
function showLog(id){show('evidence',Number(id))}
function historyList(){
 const arr=[];for(let j=0;j<localStorage.length;j++){const k=localStorage.key(j);if(k?.startsWith(prefix)){const a=load(k.slice(prefix.length));if(a&&a.student===student)arr.push(a)}}
 return arr.sort((a,b)=>b.created-a.created)
}
const normalize=s=>String(s).toLowerCase().normalize('NFKC').replace(/[\s，。？！、·.,?!“”‘’]/gu,'');
function findQA(q){
 const x=normalize(q), prior=last(data.chat),pool=cfg.qa;
 const exact=pool.findIndex(a=>normalize(a.q)===x);if(exact>=0)return exact;
 const rank=pool.map((a,i)=>{
   const words=a.keys.map(normalize).filter(w=>x.includes(w));
   const hits=words.reduce((m,t)=>m+Math.min(9,t.length),0);
   return {i,pts:hits+(hits&&prior?.next.includes(i)?1:0)}
 }).sort((a,b)=>b.pts-a.pts);
 if(rank[0].pts>0)return rank[0].i;
 if(prior&&/^(那|那么|请|能不能|可以|再|我|还|这时|接下来|下一步|然后|现在|具体|应该|该|要)*(为什么|为啥|怎么做|怎么判断|怎么查|怎么调|怎么调整|怎么检查|说说|举个例子|讲讲|讲一个|看什么|看哪里|先看什么|注意什么|观察什么|检查哪里|怎么处理|怎么办|第一[个项条]|第二[个项条]|换个|换一个|另一个|下一步|然后|继续|还有|接下来|详细说说|展开讲讲|如何操作|如何判断|如何调整)(问题|解释|说说|讲讲|方法|原因|方面|呢|吧|吗|啊)*$/.test(x)){
  return prior.next[/第二|另一个|换个/.test(x)&&prior.next.length>1?1:0]??-1
 }
 return -1
}
function ask(q,i){
 q=String(q??'').trim().slice(0,250);if(!q)return;
 const st=cfg.state(),p=cfg.qa;
 if(i===undefined)i=findQA(q);
 const a=p[i];let next=(a?.next||[0,1]).filter(j=>p[j]&&j!==i).slice(0,2);
 if(!next.length)next=[i===0?1:0];
 const msg={q,a:a?(typeof a.a==='function'?a.a():a.a):'这部分在本课资料里还没有明确说明。可以先查阅「'+st.module+'」的任务说明，涉及课外参数请向老师确认。',source:a?.source||'本地课程资料未匹配 · 待教师核实',next,id:st.id,module:st.module,step:st.step,time:now(),topic:i};
 if(i<0&&/(为什么.*(错|未通过|不对|没通过)|刚才.*(出错|没过|失败)|错在|错哪|哪里错|哪里不对|怎么改错|上一步.*错|我.*错了)/.test(q)){
   const err=last(more().filter(e=>!e.ok&&e.id===String(st.id)));
   if(err){
    const corrected=more().some(e=>e.n>err.n&&e.ok&&e.id===err.id);
    msg.a='记录 #'+err.n+' '+(err.reason||err.result)+'。'+(err.check||'请核对本步输入。')+(err.why||'')+(corrected?'之后已修正通过。':'请调整后再复核。');
    msg.a=msg.a.replace(/[。！？]。/g,'。');
    msg.source=(err.source||st.module)+' · 本次操作 #'+err.n;
   }else{
    msg.a='当前步骤没有未通过的现场操作记录。请先核对「'+st.step+'」的任务要求，按页面提示提交后再查看判定。';
    msg.source='当前任务 · 本次现场记录';
   }
 }
 data.chat.push(msg);persist();show('chat');
}
const portrait='data:image/svg+xml;base64,PHN2ZyBpZD0ic3RpbGwiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgdmlld0JveD0iMCAwIDI0MCAyNDAiIHdpZHRoPSIyNDAiIGhlaWdodD0iMjQwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHJvbGU9ImltZyI+PHRpdGxlPuS+m+eDreivvueoi+WKqeaVmTwvdGl0bGU+CjxkZWZzPjxjbGlwUGF0aCBpZD0iZGlzayI+PGNpcmNsZSBjeD0iMTIwIiBjeT0iMTIwIiByPSIxMjAiLz48L2NsaXBQYXRoPgo8cmFkaWFsR3JhZGllbnQgaWQ9ImJnIiBjeD0iLjQ4IiBjeT0iLjYxIiByPSIuNjgiPjxzdG9wIG9mZnNldD0iMC4wMDAiIHN0b3AtY29sb3I9IiNmZmYzY2IiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMC41MDAiIHN0b3AtY29sb3I9IiNmZmJiODAiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMS4wMDAiIHN0b3AtY29sb3I9IiNmYTc1NTkiIHN0b3Atb3BhY2l0eT0iMSIvPjwvcmFkaWFsR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iaGFpciIgeDE9Ii4yNCIgeTE9IjAiIHgyPSIuNTgiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjYTU1ODM4IiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjNzQzNjMxIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjNDIxZjI2IiBzdG9wLW9wYWNpdHk9IjEiLz48L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InN0cmVhayIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMC4wMDAiIHN0b3AtY29sb3I9IiNmZmJjODAiIHN0b3Atb3BhY2l0eT0iMCIvPjxzdG9wIG9mZnNldD0iMC41MDAiIHN0b3AtY29sb3I9IiNmZmJjODAiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMS4wMDAiIHN0b3AtY29sb3I9IiNmZmJjODAiIHN0b3Atb3BhY2l0eT0iMCIvPjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iaXJpcyIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMC4wMDAiIHN0b3AtY29sb3I9IiMzNzFkMmEiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMC41MDAiIHN0b3AtY29sb3I9IiM3MTM0MzAiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMS4wMDAiIHN0b3AtY29sb3I9IiNkMTg2MzciIHN0b3Atb3BhY2l0eT0iMSIvPjwvbGluZWFyR3JhZGllbnQ+CjxyYWRpYWxHcmFkaWVudCBpZD0ic2tpbiIgY3g9Ii40NSIgY3k9Ii40OCIgcj0iLjYxIj48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmZlOGQ0IiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjZmZjY2FkIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjZWY5NjgzIiBzdG9wLW9wYWNpdHk9IjEiLz48L3JhZGlhbEdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9Im5lY2siIHgxPSIuNSIgeTE9Ii4wNSIgeDI9Ii4zNCIgeTI9Ii43MSI+PHN0b3Agb2Zmc2V0PSIwLjAwMCIgc3RvcC1jb2xvcj0iI2VmOTY4MyIgc3RvcC1vcGFjaXR5PSIxIi8+PHN0b3Agb2Zmc2V0PSIwLjUwMCIgc3RvcC1jb2xvcj0iI2ZmY2NhZCIgc3RvcC1vcGFjaXR5PSIxIi8+PHN0b3Agb2Zmc2V0PSIxLjAwMCIgc3RvcC1jb2xvcj0iI2ZmZThkNCIgc3RvcC1vcGFjaXR5PSIxIi8+PC9saW5lYXJHcmFkaWVudD4KPHJhZGlhbEdyYWRpZW50IGlkPSJyb3VnZSIgY3g9Ii41IiBjeT0iLjUiIHI9Ii41Ij48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmQ1ZDUyIiBzdG9wLW9wYWNpdHk9Ii40NiIvPjxzdG9wIG9mZnNldD0iMS4wMDAiIHN0b3AtY29sb3I9IiNmZjcyNjAiIHN0b3Atb3BhY2l0eT0iMCIvPjwvcmFkaWFsR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iY29hdCIgeDE9Ii4yNiIgeTE9IjAiIHgyPSIuNTUiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmZhYjYyIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjZWI1ZjNiIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjOWYzMDM4IiBzdG9wLW9wYWNpdHk9IjEiLz48L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InNsZWV2ZSIgeDE9IjEiIHkxPSIuODciIHgyPSIwIiB5Mj0iMCI+PHN0b3Agb2Zmc2V0PSIwLjAwMCIgc3RvcC1jb2xvcj0iIzlmMzAzOCIgc3RvcC1vcGFjaXR5PSIxIi8+PHN0b3Agb2Zmc2V0PSIwLjUwMCIgc3RvcC1jb2xvcj0iI2ViNWYzYiIgc3RvcC1vcGFjaXR5PSIxIi8+PHN0b3Agb2Zmc2V0PSIxLjAwMCIgc3RvcC1jb2xvcj0iI2ZmYWI2MiIgc3RvcC1vcGFjaXR5PSIxIi8+PC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJyaW0iIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjYTgzNDMyIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjMTcyNTQzIiBzdG9wLW9wYWNpdHk9IjEiLz48L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9IndoaXRlIiB4MT0iLjIiIHkxPSIwIiB4Mj0iLjY4IiB5Mj0iLjg4Ij48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmZmZmZmIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjZWRmOGZmIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjYjFjN2U2IiBzdG9wLW9wYWNpdHk9IjEiLz48L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InNoaW5lIiB4MT0iMCIgeTE9Ii42IiB4Mj0iMSIgeTI9Ii40Ij48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmZmIiBzdG9wLW9wYWNpdHk9IjAiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjZmZmIiBzdG9wLW9wYWNpdHk9Ii43Ii8+PHN0b3Agb2Zmc2V0PSIxLjAwMCIgc3RvcC1jb2xvcj0iI2ZmZiIgc3RvcC1vcGFjaXR5PSIwIi8+PC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJnbGFzcyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMC4wMDAiIHN0b3AtY29sb3I9IiNhZWViZmYiIHN0b3Atb3BhY2l0eT0iLjQ0Ii8+PHN0b3Agb2Zmc2V0PSIwLjUwMCIgc3RvcC1jb2xvcj0iI2E5ZDVmZCIgc3RvcC1vcGFjaXR5PSIuMDYiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjZmZmIiBzdG9wLW9wYWNpdHk9Ii4xOCIvPjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iaGF0IiB4MT0iLjE4IiB5MT0iLjIyIiB4Mj0iLjc2IiB5Mj0iLjkzIj48c3RvcCBvZmZzZXQ9IjAuMDAwIiBzdG9wLWNvbG9yPSIjZmZmZmZmIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjAuNTAwIiBzdG9wLWNvbG9yPSIjZWRmNmZmIiBzdG9wLW9wYWNpdHk9IjEiLz48c3RvcCBvZmZzZXQ9IjEuMDAwIiBzdG9wLWNvbG9yPSIjOWRiZGUwIiBzdG9wLW9wYWNpdHk9IjEiLz48L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InRyaW0iIHgxPSIwIiB5MT0iMCIgeDI9Ii40NSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMC4wMDAiIHN0b3AtY29sb3I9IiNmZmZmZmYiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMC41MDAiIHN0b3AtY29sb3I9IiNmN2ZkZmYiIHN0b3Atb3BhY2l0eT0iMSIvPjxzdG9wIG9mZnNldD0iMS4wMDAiIHN0b3AtY29sb3I9IiNhNmMzZTgiIHN0b3Atb3BhY2l0eT0iMSIvPjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0icmVmbGVjdCIgeDE9IjAiIHkxPSIwIiB4Mj0iLjQ0IiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwLjAwMCIgc3RvcC1jb2xvcj0iI2ZmY2I2MCIgc3RvcC1vcGFjaXR5PSIxIi8+PHN0b3Agb2Zmc2V0PSIxLjAwMCIgc3RvcC1jb2xvcj0iI2ZmOGEzMiIgc3RvcC1vcGFjaXR5PSIxIi8+PC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8c3R5bGU+CkBrZXlmcmFtZXMgaW5oYWxlIHsgMCUsMTAwJSB7dHJhbnNmb3JtOnRyYW5zbGF0ZVkoMCl9IDUwJSB7dHJhbnNmb3JtOnRyYW5zbGF0ZVkoLTEuNjVweCl9IH0KQGtleWZyYW1lcyBibGluayB7IDAlLDkzJSw5OCUsMTAwJSB7dHJhbnNmb3JtOnNjYWxlWSgxKX0gOTUuNCUsOTUuODUlIHt0cmFuc2Zvcm06c2NhbGVZKC4wOCl9IH0KQG1lZGlhIChwcmVmZXJzLXJlZHVjZWQtbW90aW9uOm5vLXByZWZlcmVuY2UpIHsKLnBlcnNvbiB7IGFuaW1hdGlvbjppbmhhbGUgNC4xNHMgZWFzZS1pbi1vdXQgaW5maW5pdGUgfQouZXllcyB7IHRyYW5zZm9ybS1vcmlnaW46MTIwcHggMTExcHg7IGFuaW1hdGlvbjpibGluayA0Ljg3cyBlYXNlLWluLW91dCBpbmZpbml0ZSB9Cn0KI3N0aWxsOnRhcmdldCAuZXllcywgI3N0aWxsOnRhcmdldCAucGVyc29uIHsgYW5pbWF0aW9uOm5vbmUgfQo8L3N0eWxlPgo8ZyBjbGlwLXBhdGg9InVybCgjZGlzaykiPgo8ZWxsaXBzZSBmaWxsPSJ1cmwoI2JnKSIgY3g9IjEyMCIgY3k9IjEyMCIgcng9IjEyMCIgcnk9IjEyMCIgb3BhY2l0eT0iMSIvPgo8ZWxsaXBzZSBmaWxsPSIjZmZmIiBjeD0iMTE1IiBjeT0iMTI3IiByeD0iOTkiIHJ5PSI5OCIgb3BhY2l0eT0iMC4xNCIvPgo8Y2lyY2xlIGN4PSIxMTMiIGN5PSIxMjkiIHI9Ijk2IiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMSIgZmlsbD0ibm9uZSIgb3BhY2l0eT0iMC4zNSIvPgo8cGF0aCBmaWxsPSIjZmZmIiBkPSJNMCAxNjlRMTMxIDE3MiAyNDAgNzBWMTA1UTEzNyAxODUgMCAxODdaIiBvcGFjaXR5PSIwLjEzIi8+CjxnIHRyYW5zZm9ybT0iIiBvcGFjaXR5PSIwLjg1IiBjbGFzcz0iIj4KPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTM1IDU4UTM2IDY4IDQ0IDY5UTM2IDcwIDM1IDgxUTM0IDcwIDI2IDY5UTM0IDY4IDM1IDU4Wk0yMDkgMTMyUTIxMCAxNDMgMjE4IDE0NFEyMTAgMTQ1IDIwOSAxNTdRMjA4IDE0NSAyMDAgMTQ0UTIwOCAxNDMgMjA5IDEzMloiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0iI2ZmZiIgY3g9IjMxIiBjeT0iMTQyIiByeD0iMyIgcnk9IjMiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0iI2ZmZiIgY3g9IjIxMSIgY3k9IjEwMCIgcng9IjIiIHJ5PSIyIiBvcGFjaXR5PSIxIi8+CjxlbGxpcHNlIGZpbGw9IiNmZmYiIGN4PSIxOTEiIGN5PSIxNjkiIHJ4PSIyLjQiIHJ5PSIyLjQiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0iI2ZmZiIgY3g9IjUxIiBjeT0iNDYiIHJ4PSIyIiByeT0iMiIgb3BhY2l0eT0iMSIvPgo8L2c+CjxnIHRyYW5zZm9ybT0iIiBvcGFjaXR5PSIxIiBjbGFzcz0icGVyc29uIj4KPHBhdGggZmlsbD0idXJsKCNoYWlyKSIgZD0iTTExOCA0MEMxMDQgMTMgMTM1IC00IDE1OSAxMlExNzUgNSAxODUgMjVDMTk1IDQwIDE4NCA2MyAxNjYgNjZaIiBzdHJva2U9IiM0YjIzMzMiIHN0cm9rZS13aWR0aD0iMiIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSIjZmZjNDg5IiBkPSJNMTMyIDI4UTE0NiAzIDE3MSAxOFExNzcgMTkgMTgwIDI4UTE1OSA5IDEzMiAyOFoiIG9wYWNpdHk9IjAuMzQiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTE1OSAxMVExODkgMjMgMTc4IDQ2IiBzdHJva2U9IiM2ODIyMmEiIHN0cm9rZS13aWR0aD0iMyIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNMTI3IDMyUTE1NSAyMyAxNzAgNTIiIHN0cm9rZT0iI2ZmYTUzYiIgc3Ryb2tlLXdpZHRoPSI5IiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9InVybCgjaGFpcikiIGQ9Ik01OCAxMTJRMzQgNDYgOTggMjhRMTY5IDE0IDE4NCA3NVExOTAgMTA1IDE3NyAxMTlMMTQ0IDE3MEw5MyAxNjlaIiBzdHJva2U9IiM0YTIxMzAiIHN0cm9rZS13aWR0aD0iMiIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJ1cmwoI25lY2spIiBkPSJNOTkgMTUwTDk3IDE3N0w4MyAxODdMMTIwIDIyNEwxNTUgMTg3TDE0MyAxNzZMMTQxIDE1MFoiIHN0cm9rZT0iIzkzNDg1MyIgc3Ryb2tlLXdpZHRoPSIxLjEiIG9wYWNpdHk9IjEiLz4KPHBhdGggZmlsbD0iI2FiNDk0MCIgZD0iTTk5IDE2MlExMTYgMTc0IDE0MiAxNThMMTQzIDE2OFExMTggMTg3IDk4IDE3NFoiIG9wYWNpdHk9IjAuNTUiLz4KPHBhdGggZmlsbD0idXJsKCNjb2F0KSIgZD0iTTUgMjUxUTE0IDIwMiAzNCAxOTZMOTYgMTc0TDEyMCAyMDZMMTQzIDE3NEwyMDcgMTk2UTIyOCAyMDQgMjM1IDI1MVoiIHN0cm9rZT0idXJsKCNyaW0pIiBzdHJva2Utd2lkdGg9IjEuNiIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJ1cmwoI3doaXRlKSIgZD0iTTk1IDE3MVExMjAgMTg3IDE0NSAxNzFMMTQ5IDE5NkwxMjUgMjQ0SDExNUw5MSAxOTRaIiBzdHJva2U9IiNjNjg4NzUiIHN0cm9rZS13aWR0aD0iMS4yIiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9IiNmZmY2ZTgiIGQ9Ik05NSAxNjhRMTIwIDE4NCAxNDUgMTY4TDE0NyAxOTBRMTE5IDIwMiA5MyAxOTBaIiBzdHJva2U9IiNkNjk5NzkiIHN0cm9rZS13aWR0aD0iMS4zIiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik05OSAxODVRMTA5IDE5MCAxMTYgMTg5IiBzdHJva2U9IiNkM2ExODciIHN0cm9rZS13aWR0aD0iMS4zNSIgb3BhY2l0eT0iMC42Ii8+CjxwYXRoIGZpbGw9InVybCgjc2xlZXZlKSIgZD0iTTk0IDE3NEw2OCAxODVMODQgMTkwTDc3IDIwMkwxMTkgMjQ1WiIgc3Ryb2tlPSIjOTYzZDM1IiBzdHJva2Utd2lkdGg9IjEuNSIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNODkgMTc4TDExNSAyNDAiIHN0cm9rZT0iI2ZmZTI5OCIgc3Ryb2tlLXdpZHRoPSIyLjkiIG9wYWNpdHk9IjEiLz4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjQwIDApIHNjYWxlKC0xIDEpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTk5IDE4NVExMDkgMTkwIDExNiAxODkiIHN0cm9rZT0iI2QzYTE4NyIgc3Ryb2tlLXdpZHRoPSIxLjM1IiBvcGFjaXR5PSIwLjYiLz4KPHBhdGggZmlsbD0idXJsKCNzbGVldmUpIiBkPSJNOTQgMTc0TDY4IDE4NUw4NCAxOTBMNzcgMjAyTDExOSAyNDVaIiBzdHJva2U9IiM5NjNkMzUiIHN0cm9rZS13aWR0aD0iMS41IiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik04OSAxNzhMMTE1IDI0MCIgc3Ryb2tlPSIjZmZlMjk4IiBzdHJva2Utd2lkdGg9IjIuOSIgb3BhY2l0eT0iMSIvPgo8L2c+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik0xNDYgMjE3TDE3MyAyMDkiIHN0cm9rZT0iI2ZmZTI5OCIgc3Ryb2tlLXdpZHRoPSI0IiBvcGFjaXR5PSIxIi8+CjxnIHRyYW5zZm9ybT0icm90YXRlKC0yIDEyMCAxNDQpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPHBhdGggZmlsbD0idXJsKCNza2luKSIgZD0iTTcwIDEwN0M1MiA5MyA0OSAxMTcgNjAgMTMyQzY1IDE0MCA3MyAxMzUgNzUgMTMxWiIgc3Ryb2tlPSIjYjk2NTVlIiBzdHJva2Utd2lkdGg9IjEuMyIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSIjY2U3ODY1IiBkPSJNNjMgMTI2QzU5IDEyMSA1NSAxMDcgNjQgMTExUTcxIDExNSA2OCAxMjhMNjUgMTI0UTY4IDExOCA2MSAxMTZaIiBvcGFjaXR5PSIwLjgyIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik01OCAxMDlRNjMgMTA0IDY3IDExMCIgc3Ryb2tlPSIjZmZlNmJlIiBzdHJva2Utd2lkdGg9IjIiIG9wYWNpdHk9IjEiLz4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjQwIDApIHNjYWxlKC0xIDEpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPHBhdGggZmlsbD0idXJsKCNza2luKSIgZD0iTTcwIDEwN0M1MiA5MyA0OSAxMTcgNjAgMTMyQzY1IDE0MCA3MyAxMzUgNzUgMTMxWiIgc3Ryb2tlPSIjYjk2NTVlIiBzdHJva2Utd2lkdGg9IjEuMyIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSIjY2U3ODY1IiBkPSJNNjMgMTI2QzU5IDEyMSA1NSAxMDcgNjQgMTExUTcxIDExNSA2OCAxMjhMNjUgMTI0UTY4IDExOCA2MSAxMTZaIiBvcGFjaXR5PSIwLjgyIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik01OCAxMDlRNjMgMTA0IDY3IDExMCIgc3Ryb2tlPSIjZmZlNmJlIiBzdHJva2Utd2lkdGg9IjIiIG9wYWNpdHk9IjEiLz4KPC9nPgo8cGF0aCBmaWxsPSJ1cmwoI3NraW4pIiBkPSJNNjUgOTFRNjQgNDYgMTE4IDQ1UTE3MyA0MyAxNzUgOTNMMTcyIDEyMkMxNzAgMTQ4IDE1OCAxNTYgMTMzIDE2OVExMjEgMTc1IDEwNyAxNjlDODEgMTU2IDcxIDE0NyA2OCAxMjRaIiBzdHJva2U9IiNhOTU3NTAiIHN0cm9rZS13aWR0aD0iMS4xIiBvcGFjaXR5PSIxIi8+CjxlbGxpcHNlIGZpbGw9InVybCgjcm91Z2UpIiBjeD0iODYiIGN5PSIxMjgiIHJ4PSIxOSIgcnk9IjEwIiBvcGFjaXR5PSIwLjkiLz4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjQwIDApIHNjYWxlKC0xIDEpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPGVsbGlwc2UgZmlsbD0idXJsKCNyb3VnZSkiIGN4PSI4NiIgY3k9IjEyOCIgcng9IjE5IiByeT0iMTAiIG9wYWNpdHk9IjAuOSIvPgo8L2c+CjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik03OCAxMTFRNzQgMTMwIDg1IDE0NFE3NCAxMzUgNzQgMTIyWiIgb3BhY2l0eT0iMC4zMSIvPgo8cGF0aCBmaWxsPSIjYWE0ZjQ3IiBkPSJNMTM1IDE2NlExNTcgMTQ5IDE2NCAxMjhMMTcxIDExMkwxNzAgMTI4UTE2NSAxNTEgMTM1IDE2NiIgb3BhY2l0eT0iMC4xNyIvPgo8cGF0aCBmaWxsPSJ1cmwoI2hhaXIpIiBkPSJNNzYgOTZRODQgODUgMTA1IDkzUTEwOSA5NiAxMDQgOTdRODggOTAgNzYgOTZaIiBvcGFjaXR5PSIxIi8+CjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDAgMSkiIG9wYWNpdHk9IjEiIGNsYXNzPSIiPgo8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgyNDAgMCkgc2NhbGUoLTEgMSkiIG9wYWNpdHk9IjEiIGNsYXNzPSIiPgo8cGF0aCBmaWxsPSJ1cmwoI2hhaXIpIiBkPSJNNzYgOTZRODQgODUgMTA1IDkzUTEwOSA5NiAxMDQgOTdRODggOTAgNzYgOTZaIiBvcGFjaXR5PSIxIi8+CjwvZz4KPC9nPgo8ZyB0cmFuc2Zvcm09IiIgb3BhY2l0eT0iMSIgY2xhc3M9ImV5ZXMiPgo8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSg5NCAxMTEpIHNjYWxlKC45IC45MikgdHJhbnNsYXRlKC05NCAtMTExKSIgb3BhY2l0eT0iMSIgY2xhc3M9IiI+CjxwYXRoIGZpbGw9IiNmZGY5ZjkiIGQ9Ik04MSAxMTJROTIgOTggMTA3IDExMVE5NiAxMjQgODIgMTE0WiIgb3BhY2l0eT0iMSIvPgo8ZyB0cmFuc2Zvcm09IiIgb3BhY2l0eT0iMSIgY2xhc3M9IiI+CjxlbGxpcHNlIGZpbGw9IiMyNTFjMmIiIGN4PSI5NC43IiBjeT0iMTExIiByeD0iNy41NSIgcnk9IjcuMSIgb3BhY2l0eT0iMSIvPgo8ZWxsaXBzZSBmaWxsPSJ1cmwoI2lyaXMpIiBjeD0iOTQuNyIgY3k9IjExMSIgcng9IjYuNTUiIHJ5PSI2LjYiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0iIzE5MTgyYiIgY3g9Ijk0LjciIGN5PSIxMTAiIHJ4PSI0LjI1IiByeT0iNC42IiBvcGFjaXR5PSIxIi8+CjxlbGxpcHNlIGZpbGw9IiNmZmYiIGN4PSI5MS44IiBjeT0iMTA4LjciIHJ4PSIyLjQiIHJ5PSIyLjQiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0iI2ZmZmZkZSIgY3g9Ijk4LjEiIGN5PSIxMTMuOSIgcng9IjEuMiIgcnk9IjEuMiIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNOTIgMTE1UTk0IDExNyA5NiAxMTUuOCIgc3Ryb2tlPSIjZmZmZmNkIiBzdHJva2Utd2lkdGg9IjAuOCIgb3BhY2l0eT0iMC43Ii8+CjwvZz4KPHBhdGggZmlsbD0iIzI4MjEzNCIgZD0iTTc2IDEwNVE3OSAxMDggODMgMTA3UTk1IDk3IDEwOCAxMTFROTQgMTAyIDgzIDExM1E3OCAxMTEgNzYgMTA1Wk04MCAxMDNMODYgMTA2TDg0IDEwOVoiIG9wYWNpdHk9IjEiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTgzIDExNVE4NyAxMTggOTIgMTE4IiBzdHJva2U9IiM4NDQ4NDgiIHN0cm9rZS13aWR0aD0iMC45IiBvcGFjaXR5PSIwLjY5Ii8+CjxwYXRoIGZpbGw9IiNhZTYyNTkiIGQ9Ik03OSAxMDNROTAgOTQgMTA0IDEwMlE5MCA5NiA3OSAxMDNaIiBvcGFjaXR5PSIwLjYzIi8+CjwvZz4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjQwIDApIHNjYWxlKC0xIDEpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoOTQgMTExKSBzY2FsZSguOSAuOTIpIHRyYW5zbGF0ZSgtOTQgLTExMSkiIG9wYWNpdHk9IjEiIGNsYXNzPSIiPgo8cGF0aCBmaWxsPSIjZmRmOWY5IiBkPSJNODEgMTEyUTkyIDk4IDEwNyAxMTFROTYgMTI0IDgyIDExNFoiIG9wYWNpdHk9IjEiLz4KPGcgdHJhbnNmb3JtPSIiIG9wYWNpdHk9IjEiIGNsYXNzPSIiPgo8ZWxsaXBzZSBmaWxsPSIjMjUxYzJiIiBjeD0iOTQuNyIgY3k9IjExMSIgcng9IjcuNTUiIHJ5PSI3LjEiIG9wYWNpdHk9IjEiLz4KPGVsbGlwc2UgZmlsbD0idXJsKCNpcmlzKSIgY3g9Ijk0LjciIGN5PSIxMTEiIHJ4PSI2LjU1IiByeT0iNi42IiBvcGFjaXR5PSIxIi8+CjxlbGxpcHNlIGZpbGw9IiMxOTE4MmIiIGN4PSI5NC43IiBjeT0iMTEwIiByeD0iNC4yNSIgcnk9IjQuNiIgb3BhY2l0eT0iMSIvPgo8ZWxsaXBzZSBmaWxsPSIjZmZmIiBjeD0iOTcuNSIgY3k9IjEwOC43IiByeD0iMi40IiByeT0iMi40IiBvcGFjaXR5PSIxIi8+CjxlbGxpcHNlIGZpbGw9IiNmZmZmZGUiIGN4PSI5MS4zIiBjeT0iMTEzLjkiIHJ4PSIxLjIiIHJ5PSIxLjIiIG9wYWNpdHk9IjEiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTkyIDExNVE5NCAxMTcgOTYgMTE1LjgiIHN0cm9rZT0iI2ZmZmZjZCIgc3Ryb2tlLXdpZHRoPSIwLjgiIG9wYWNpdHk9IjAuNyIvPgo8L2c+CjxwYXRoIGZpbGw9IiMyODIxMzQiIGQ9Ik03NiAxMDVRNzkgMTA4IDgzIDEwN1E5NSA5NyAxMDggMTExUTk0IDEwMiA4MyAxMTNRNzggMTExIDc2IDEwNVpNODAgMTAzTDg2IDEwNkw4NCAxMDlaIiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik04MyAxMTVRODcgMTE4IDkyIDExOCIgc3Ryb2tlPSIjODQ0ODQ4IiBzdHJva2Utd2lkdGg9IjAuOSIgb3BhY2l0eT0iMC42OSIvPgo8cGF0aCBmaWxsPSIjYWU2MjU5IiBkPSJNNzkgMTAzUTkwIDk0IDEwNCAxMDJROTAgOTYgNzkgMTAzWiIgb3BhY2l0eT0iMC42MyIvPgo8L2c+CjwvZz4KPC9nPgo8cGF0aCBmaWxsPSIjYzM2YjU4IiBkPSJNMTE5IDExNVExMjAgMTI0IDExNSAxMjlRMTE4IDEzNCAxMjUgMTMwUTEyMSAxMzEgMTIxIDEyN1oiIG9wYWNpdHk9IjAuNDYiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTExNiAxMzBRMTE5IDEzMyAxMjMgMTMxIiBzdHJva2U9IiNhNjUxNGEiIHN0cm9rZS13aWR0aD0iMS40NSIgb3BhY2l0eT0iMC44NCIvPgo8ZWxsaXBzZSBmaWxsPSIjZmZmN2RkIiBjeD0iMTE5IiBjeT0iMTI2IiByeD0iMi41IiByeT0iMS42NSIgb3BhY2l0eT0iMC43NiIvPgo8ZWxsaXBzZSBmaWxsPSIjOWU1MTNmIiBjeD0iODMiIGN5PSIxMjciIHJ4PSIxLjYiIHJ5PSIxLjQiIG9wYWNpdHk9IjAuNjUiLz4KPGVsbGlwc2UgZmlsbD0iIzllNTEzZiIgY3g9IjkxIiBjeT0iMTI4IiByeD0iMS4zIiByeT0iMS4zIiBvcGFjaXR5PSIwLjYiLz4KPGVsbGlwc2UgZmlsbD0iIzllNTEzZiIgY3g9Ijk5IiBjeT0iMTI3IiByeD0iMS41IiByeT0iMS40IiBvcGFjaXR5PSIwLjUiLz4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMjQwIDApIHNjYWxlKC0xIDEpIiBvcGFjaXR5PSIxIiBjbGFzcz0iIj4KPGVsbGlwc2UgZmlsbD0iIzllNTEzZiIgY3g9IjgzIiBjeT0iMTI3IiByeD0iMS42IiByeT0iMS40IiBvcGFjaXR5PSIwLjY1Ii8+CjxlbGxpcHNlIGZpbGw9IiM5ZTUxM2YiIGN4PSI5MSIgY3k9IjEyOCIgcng9IjEuMyIgcnk9IjEuMyIgb3BhY2l0eT0iMC42Ii8+CjxlbGxpcHNlIGZpbGw9IiM5ZTUxM2YiIGN4PSI5OSIgY3k9IjEyNyIgcng9IjEuNSIgcnk9IjEuNCIgb3BhY2l0eT0iMC41Ii8+CjwvZz4KPHBhdGggZmlsbD0iI2E5MzY0MiIgZD0iTTEwMiAxNDFRMTIwIDE0NiAxMzggMTQwUTEyMiAxNTkgMTAyIDE0MSIgc3Ryb2tlPSIjOGQzYzM3IiBzdHJva2Utd2lkdGg9IjEuMjUiIG9wYWNpdHk9IjEiLz4KPHBhdGggZmlsbD0iI2ZmZmRmYSIgZD0iTTEwNSAxNDNRMTIwIDE0NiAxMzQgMTQyUTExOCAxNDkgMTA1IDE0MyIgb3BhY2l0eT0iMSIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNMTE1IDE1NlExMjAgMTU4IDEyNSAxNTYiIHN0cm9rZT0iI2JiNjY1MSIgc3Ryb2tlLXdpZHRoPSIxLjciIG9wYWNpdHk9IjAuNDIiLz4KPGVsbGlwc2UgZmlsbD0iI2ZmZjFkNiIgY3g9IjExOSIgY3k9IjE2MSIgcng9IjYiIHJ5PSIyIiBvcGFjaXR5PSIwLjIyIi8+CjxlbGxpcHNlIGZpbGw9IiNmZmM4YWEiIGN4PSI4MSIgY3k9IjEyNiIgcng9IjIiIHJ5PSIxIiBvcGFjaXR5PSIwLjY1Ii8+CjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDI0MCAwKSBzY2FsZSgtMSAxKSIgb3BhY2l0eT0iMSIgY2xhc3M9IiI+CjxlbGxpcHNlIGZpbGw9IiNmZmM4YWEiIGN4PSI4MSIgY3k9IjEyNiIgcng9IjIiIHJ5PSIxIiBvcGFjaXR5PSIwLjY1Ii8+CjwvZz4KPHBhdGggZmlsbD0iI2MzNjU1OSIgZD0iTTY2IDc1UTg0IDY1IDk5IDQ4UTEyNyA3OCAxNzQgNzlMMTcxIDk3UTEyNyA5MCAxMDEgNjNRODUgODcgNjkgOTVaIiBvcGFjaXR5PSIwLjIzIi8+CjxwYXRoIGZpbGw9InVybCgjaGFpcikiIGQ9Ik01NiAxMDNRNDcgNzQgNjUgNTFRNzcgMzMgMTA4IDI4UTE0OCAxOSAxNzIgNDlRMTkyIDcyIDE3OCAxMDRMMTczIDEwM0wxNzAgMTE4UTE3MiA5MCAxNTggODJRMTMzIDc2IDExMyA2MFExMjggNzggMTQ3IDgyUTEyOCA4NCA5OCA1OFE5NCA3NCA3OCA4NFE2NCA5OSA3MSAxMzdRNzUgMTU1IDU5IDE2MFE3MSAxNTAgNjUgMTM1UTU4IDEyMSA2NCAxMDRaIiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9IiM1NTIyMzEiIGQ9Ik05OCA1OFE4MCA3MiA3MyA5NFE4NCA3OSA5MCA3OVE4MCA4MyA3NCA5NVE4MSA5MCA5OCA1OFoiIG9wYWNpdHk9IjAuNzkiLz4KPHBhdGggZmlsbD0iIzYxMjkyYyIgZD0iTTEwOSA0MlExNDMgNjcgMTcxIDc1UTE0NSA3NCAxMDkgNDJaIiBvcGFjaXR5PSIwLjczIi8+CjxwYXRoIGZpbGw9InVybCgjc3RyZWFrKSIgZD0iTTEwMyAzM1ExNTIgMjcgMTcxIDY1UTE1MSA0OSAxMzUgNTJMMTQwIDU1UTExMiA0NSAxMDMgMzNaIiBvcGFjaXR5PSIwLjY1Ii8+CjxwYXRoIGZpbGw9InVybCgjc3RyZWFrKSIgZD0iTTkxIDM5UTY1IDQ5IDU4IDg5UTcxIDcxIDc0IDY4TDcxIDc4UTg2IDYwIDkxIDM5WiIgb3BhY2l0eT0iMC42OCIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNMTE4IDMyUTE1NCAzNCAxNjcgNTgiIHN0cm9rZT0iI2YzYTM3MSIgc3Ryb2tlLXdpZHRoPSIxLjciIG9wYWNpdHk9IjAuNDgiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTE3MCA5NlExNzkgMTI0IDE2OCAxMzlRMTYyIDE1NCAxNzQgMTU3IiBzdHJva2U9IiM2ODI2MzUiIHN0cm9rZS13aWR0aD0iMy44IiBvcGFjaXR5PSIxIi8+CjxjaXJjbGUgY3g9IjY2IiBjeT0iMTM0IiByPSIzLjQiIHN0cm9rZT0iI2Q1NzIzOCIgc3Ryb2tlLXdpZHRoPSIxIiBmaWxsPSIjZmZjYTYxIiBvcGFjaXR5PSIxIi8+CjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDI0MCAwKSBzY2FsZSgtMSAxKSIgb3BhY2l0eT0iMSIgY2xhc3M9IiI+CjxjaXJjbGUgY3g9IjY2IiBjeT0iMTM0IiByPSIzLjQiIHN0cm9rZT0iI2Q1NzIzOCIgc3Ryb2tlLXdpZHRoPSIxIiBmaWxsPSIjZmZjYTYxIiBvcGFjaXR5PSIxIi8+CjwvZz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTY1IDEwNEw3NCAxMDciIHN0cm9rZT0iIzcyMzkzNyIgc3Ryb2tlLXdpZHRoPSIzLjgiIG9wYWNpdHk9IjEiLz4KPGNpcmNsZSBjeD0iOTMiIGN5PSIxMTIiIHI9IjE4LjciIHN0cm9rZT0iIzUzMjYzMiIgc3Ryb2tlLXdpZHRoPSIzLjIiIGZpbGw9InVybCgjZ2xhc3MpIiBvcGFjaXR5PSIxIi8+CjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik04MSAxMDBRODkgOTIgOTkgOTYiIHN0cm9rZT0iI2ZmZDc4ZCIgc3Ryb2tlLXdpZHRoPSIxLjQiIG9wYWNpdHk9IjAuNzQiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTgwIDEwN1E4MiAxMDMgODYgMTAxIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMiIgb3BhY2l0eT0iMC43MyIvPgo8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgyNDAgMCkgc2NhbGUoLTEgMSkiIG9wYWNpdHk9IjEiIGNsYXNzPSIiPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNNjUgMTA0TDc0IDEwNyIgc3Ryb2tlPSIjNzIzOTM3IiBzdHJva2Utd2lkdGg9IjMuOCIgb3BhY2l0eT0iMSIvPgo8Y2lyY2xlIGN4PSI5MyIgY3k9IjExMiIgcj0iMTguNyIgc3Ryb2tlPSIjNTMyNjMyIiBzdHJva2Utd2lkdGg9IjMuMiIgZmlsbD0idXJsKCNnbGFzcykiIG9wYWNpdHk9IjEiLz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTgxIDEwMFE4OSA5MiA5OSA5NiIgc3Ryb2tlPSIjZmZkNzhkIiBzdHJva2Utd2lkdGg9IjEuNCIgb3BhY2l0eT0iMC43NCIvPgo8cGF0aCBmaWxsPSJub25lIiBkPSJNODAgMTA3UTgyIDEwMyA4NiAxMDEiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSIyIiBvcGFjaXR5PSIwLjczIi8+CjwvZz4KPHBhdGggZmlsbD0ibm9uZSIgZD0iTTExMiAxMTBRMTIwIDEwNSAxMjggMTEwIiBzdHJva2U9IiM2NjI5MzUiIHN0cm9rZS13aWR0aD0iMy4yIiBvcGFjaXR5PSIxIi8+CjwvZz4KPC9nPgo8L2c+PC9zdmc+'+(matchMedia('(prefers-reduced-motion: reduce)').matches?'#still':'');
const face=(size=52)=>'<img class="face" width="'+size+'" height="'+size+'" src="'+portrait+'" alt="">';
const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
const icon={close:'M6 6L18 18M18 6L6 18',save:'M5 3H16L21 8V21H3V3H5 M7 3V10H16V3 M8 21V14H16V21',next:'M9 5L16 12L9 19',arrow:'M4 12H20M13 5L20 12L13 19',back:'M15 5L8 12L15 19',students:'M12 3a4 4 0 1 1-.01 8 4 4 0 1 1 .01-8 M4 21a8 7 0 0 1 16 0',download:'M12 3V15M7 10L12 15L17 10M4 16V21H20V16',history:'M4 6V11H9M4 11a8 8 0 1 1 2 7 M12 7V12L15 14',book:'M4 18V4H11L12 6L13 4H20V18H14L12 20L10 18Z M12 6V20',send:'M3 4L21 12L3 20L6 12Z M6 12H14',down:'M6 9L12 15L18 9',grid:'M4 4H10V10H4Z M14 4H20V10H14Z M14 14H20V20H14Z M4 14H10V20H4Z',chart:'M4 4V20H21 M8 15L12 10L15 13L21 6',check:'M4 12L10 18L21 6',help:'M12 2a10 10 0 1 1-.01 20A10 10 0 0 1 12 2M9 9a3 3 0 1 1 4 3L12 14M12 17v.2'};
const btn=(a,t,v='',cl='',p='')=>'<button type="button" class="'+cl+'" data-ed="'+a+'" data-v="'+E(v)+'">'+(p?svg(icon[p]):'')+E(t)+'</button>';
function renderBar(){
 const s=data.status,lab=s.page==='lab',other=s.page==='other',fresh=!data.started&&!data.logs.length,report=s.page==='report';
 const bar=ui.querySelector('#bar');
 host.setAttribute('data-page',s.page);
 bar.hidden=other;
 bar.innerHTML='<button type="button" class="student" data-ed="history" title="切换学生、重新开始与历史记录" aria-label="演示模式 · 学生与实验记录"><i></i>演示模式<span>'+E(student)+'</span>'+svg(icon.down)+'</button>'+
 (lab?btn('save','保存进度','','','save'):'')+
 (!lab&&!report&&!fresh?btn('resume','继续上次实验','','warm','history'):'')+
 (report?btn('analysis','AI 分析','','warm','chart'):lab&&data.sample?btn('guide','演示指引','','warm','help'):btn('sample','演示任务','','warm','arrow'));
 const avatar=ui.querySelector('#avatar');
 avatar.hidden=!lab;
 avatar.innerHTML=face(48)+'<span><b>'+tutor+' · 助教</b><small>提问与追问</small></span>';

}
const css="<style>:host{all:initial;color-scheme:dark;--text:#f1f8fc;--low:#b4cad5;--line:rgba(182,220,238,.2);--green:#9ce8d9;--amber:#ffdb9f;--sheet:linear-gradient(128deg,#183645ed,#0e2632f5 56%,#0b1d28fa);--shadow:0 18px 64px #00121d63,inset 0 1px #d4f4ff19;color:var(--text);font:14px/1.65 -apple-system,BlinkMacSystemFont,\"PingFang SC\",\"Microsoft YaHei\",sans-serif;text-align:left;letter-spacing:0;font-variant-numeric:tabular-nums}\n:host(edu-shell){position:fixed;inset:0;z-index:2147480000;pointer-events:none}\n:host(edu-review){display:block}\n*{box-sizing:border-box}\n[hidden]{display:none!important}\nbutton,input,select,textarea{font:inherit;color:inherit;outline:none;min-width:0}\nbutton,summary{cursor:pointer}\nbutton,.student span{display:inline-flex;align-items:center;justify-content:center;gap:7px;vertical-align:middle}\nbutton{border:1px solid var(--line);background:#85cce910;min-height:36px;line-height:1.4;border-radius:8px;padding:7px 14px;transition:background .18s ease,border-color .18s ease,box-shadow .18s ease}\nbutton:hover{background:#9adfe625;border-color:#b4eee580}\nbutton:active{transform:translateY(1px)}\nbutton:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid var(--green);outline-offset:2px}\nsvg{width:17px;height:17px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}\n:host(edu-shell)>*,#box{pointer-events:auto}\n#bar,#avatar,#notice{position:absolute;display:flex;align-items:center;color:var(--text);border:1px solid var(--line);background:linear-gradient(110deg,#0e2736de,#0c2029ea);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 4px 18px #03101924,inset 0 1px #dcf8ff12}\n#bar{left:var(--edu-left,50%);top:var(--edu-top,11px);transform:translateX(-50%);padding:2px 5px;border-radius:12px;white-space:nowrap;gap:1px}\n#bar button{font-size:13px;min-height:32px;line-height:1.3;border:0;padding:6px 11px;background:transparent}\n#bar button:hover{background:#bbdef727}\n#bar .student{color:var(--green);gap:6px}\n#bar .student span{color:#f1f7fa;margin-left:3px}\n.student i{width:6px;height:6px;border-radius:50%;background:#94f0cf;box-shadow:0 0 8px #8ef1d477}\n.student svg{width:14px;color:#d2e3e6}\n#bar .warm{color:var(--amber);background:linear-gradient(95deg,#ffc97409,#ffc97419)}\n#bar svg{width:15px}\n\n#avatar:hover{border-color:#aaeede9c;box-shadow:0 8px 28px #02213280}\n#avatar{right:var(--edu-x,350px);bottom:var(--edu-y,26px);gap:10px;padding:5px 15px 5px 5px;border-radius:32px 15px 15px 32px;cursor:pointer;text-align:left;white-space:nowrap}\n#avatar b{font-size:14px;line-height:1.7;display:block;font-weight:600}\n#avatar small{font-size:12px;color:var(--green)}\n.face{border:1px solid #cbdde077;border-radius:50%;flex:none;display:block;background:#bed6df;object-fit:cover}\n#stage,#changed{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#03121e66;backdrop-filter:blur(4px)}\n#stage.narrow{align-items:flex-end;justify-content:flex-end;background:none;backdrop-filter:none;pointer-events:none;padding:12px max(12px,var(--edu-x,342px)) min(24px,3vh) 12px}\n#stage.modal{padding:12px}\n#box,#changed>div{background:var(--sheet);border:1px solid #b2e0eb49;border-radius:20px;box-shadow:var(--shadow);backdrop-filter:blur(24px);overflow:hidden;max-width:100%;animation:ed-arrive .17s ease-out}\n#box{width:700px;max-height:min(88dvh,880px);display:flex;flex-direction:column}\n#changed>div{padding:28px}\n#changed button{margin-left:18px}\n.narrow #box{width:382px;max-height:calc(100dvh - 114px)}\n@keyframes ed-arrive{from{opacity:.2;transform:translateY(5px)}to{opacity:1;transform:none}}\n.head,.foot,.actions,.flex,.strip-row,#askForm{display:flex;align-items:center;gap:10px}\n.head,.foot{padding:16px 21px;flex:none;flex-wrap:wrap}\n.head{border-bottom:1px solid var(--line);background:linear-gradient(110deg,#5799b021,#9ae7db04);gap:13px}\n.foot{border-top:1px solid var(--line);justify-content:flex-end}\n.heading{flex:1;min-width:102px}\nh2,h3,h4,p{margin:0;padding:0;overflow-wrap:anywhere}\nh2{font-size:20px;font-weight:600;line-height:1.55}\nh3{font-size:16px;font-weight:600;line-height:1.5}\nh4{font-size:14px;color:var(--green);font-weight:600;margin:17px 0 6px}\np{margin:9px 0;white-space:pre-line}\nsmall,.muted,.sub,.source{font-size:13px;color:var(--low)}\n.source{display:flex;gap:7px;line-height:1.45;margin-top:10px;color:#9fdad7;align-items:flex-start}\n.source svg{margin-top:1px}\n.dismiss{padding:8px;align-self:center;font-size:20px;border-radius:50%;min-height:34px;color:#ddedf2}\n.dismiss svg{width:18px;height:18px}\n#scroll{padding:19px 22px 22px;scrollbar-color:#67929f80 transparent;scrollbar-width:thin;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;min-height:0;outline:none}\n.lead{font-size:15px}\n.context{border-left:2px solid var(--green);padding:0 0 0 11px;color:#a8d9db;font-size:13px;margin-bottom:16px}\n.context b{display:block;color:#fff;font-size:15px;font-weight:500}\n.question{width:100%;display:flex;text-align:left;justify-content:space-between;padding:10px 12px;margin-top:7px;border-radius:9px;min-height:41px;color:#d9f4f5}\n.question:after{content:'↗';color:var(--green)}\n.user{align-self:flex-end;max-width:90%;color:#0d2a34;background:linear-gradient(125deg,#b7eee3,#90dcd2);padding:8px 12px;border-radius:14px 14px 3px 14px}\n.reply{padding:13px 14px;background:#bde9f30e;border:1px solid #c5eeff20;border-radius:3px 15px 15px 15px;font-size:15px;line-height:1.75;white-space:pre-line}\n.pair{display:flex;flex-direction:column;gap:12px;margin:18px 0}\n#askForm{width:100%;min-width:0}\ninput,textarea{color:#f1f7f8;background:#051a25bd;border:1px solid #bddae744;border-radius:9px;padding:10px 12px;width:100%;font-size:15px;line-height:1.5}\ninput::placeholder,textarea::placeholder{color:#9fb6c2}\ntextarea{resize:vertical}\n#askForm button{height:44px;min-width:44px;padding:10px}\n.actions,.flex,.strip-row{flex-wrap:wrap}\n.flex{justify-content:space-between}\n.actions{margin-top:12px;gap:7px}\n.ok,.selected,.link{color:var(--green)}\n.warn{color:var(--amber)}\n.selected{border-color:#92eee291;background:#91e4d51c}\n.primary{background:linear-gradient(115deg,#aceddc,#83d9d5);font-weight:600;color:#092733;border-color:#a6e8da}\n.primary:hover{background:#c9f5eb}\n.link,.quiet{font-size:13px;background:none;border:none;padding:0;min-height:26px}\n.link:hover,.quiet:hover{text-decoration:underline}\n.course{color:#edf7ff;font-size:16px;line-height:1.5}\n.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:18px 0 12px}\n.metrics>div{border-left:1px solid var(--line);padding-left:14px}\n.metrics>div:first-child{border:0;padding:0}\n.metrics strong{display:block;font-size:25px;color:#fff;line-height:1.4}\n.metrics>div:first-child strong{color:var(--green)}\n.metrics small{font-weight:400}\n.entry{padding:15px 16px;margin:12px 0;border:1px solid var(--line);border-radius:12px;background:#0b1c273d}\n.entry h3{margin:4px 0 10px}\n.entry p:last-child{margin-bottom:0}\n.line{display:flex;align-items:flex-start;gap:13px;margin-top:6px}\n.line em{font-style:normal;min-width:2em;color:var(--low)}\ndetails{margin-top:14px;border-block:1px solid var(--line);padding:11px 0}\nsummary{color:var(--green)}\n#reviewForm label{display:block;margin-top:15px;font-weight:600}\n#reviewForm input,#reviewForm textarea{display:block;margin-top:7px;font-weight:400}\n.strip{margin:10px 0 14px;text-align:left;color:#ecfcff;background:#102e39;border:1px solid #819fab60;border-radius:12px;padding:10px 12px}\n.strip-row{gap:8px}\n.strip-copy{color:#c7dde4;font-size:13px;margin-top:7px;white-space:pre-line;overflow-wrap:anywhere}\n#notice{z-index:99;top:76px;left:50%;transform:translateX(-50%);max-width:92%;width:max-content;border-radius:10px;font-size:14px;padding:10px 16px;color:var(--green);pointer-events:none}\n#notice.bad{color:var(--amber)}\n@media(max-width:1240px){#bar .student span{display:none}#bar button{padding:6px 8px}#avatar span{display:none}#avatar{padding:3px;border-radius:50%}}\n@media(max-width:1040px){#bar{top:64px}#bar button{padding:5px 7px;font-size:12px;min-height:28px}#bar svg{display:none}#stage.narrow{padding:12px 16px}.narrow #box{max-height:calc(100dvh - 72px)}}\n@media(max-width:740px){#bar{top:58px;max-width:calc(100vw - 8px);background:#0b202af7}#avatar{right:12px;bottom:var(--edu-y,48vh)}#avatar img{width:40px;height:40px}#box{max-height:94dvh;border-radius:15px}#stage.narrow{padding:8px}.head,.foot,#scroll{padding:13px 15px}.narrow #box{max-height:calc(100dvh - 16px)}.head img{width:46px;height:46px}h2{font-size:18px}.metrics{grid-template-columns:1fr 1fr;row-gap:10px}.metrics>div:nth-child(3){border:0;padding:0}.foot button,.strip-row button{padding:8px 10px;font-size:13px}.strip-row button svg{display:none}.strip-row,.foot{gap:5px}.foot{justify-content:space-evenly}.entry{padding:12px}.sub{font-size:12px}#notice{top:100px}.strip-row button{padding:6px 8px}.strip{padding:8px}}\n@media(max-height:510px){.head,.foot,#scroll{padding:9px 13px}.head img{width:36px;height:36px}#box,.narrow #box{max-height:95dvh}#bar{top:4px}.sub{display:none}}\n@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}\n@media print{:host(edu-shell){display:none}}\n</style>";
function reportButtons(){
 for(const container of document.querySelectorAll('[data-edu-report]')){
   const stamp=rid+data.logs.length+'-'+(data.review?.time||0)+'-'+data.status.score;
   if(container.getAttribute('data-stamp')===stamp&&container.firstChild)continue;
   container.setAttribute('data-stamp',stamp);
   const elem=document.createElement('edu-review');container.replaceChildren(elem);const inline=elem.attachShadow({mode:'open'});
   const rev=data.review;
   inline.innerHTML=css+'<div class="strip"><div class="strip-row">'+btn('analysis','AI 分析','','primary','chart')+btn('report','操作明细','','','book')+btn('teacher','教师演示','','','students')+btn('download','导出含批阅的报告','','','download')+'</div><div class="strip-copy">'+E(student)+' · '+(data.sample?'含样例进度':'自主实验')+'　系统原评 '+E(data.status.score)+' 分　'+(rev?'教师批阅 '+rev.score+' 分 · '+E(rev.comment):'待教师批阅')+'</div></div>';
   inline.addEventListener('click',act);
 }
}
function show(what,id){
 if(!ready)return;
 if(!panel)focusBack=document.activeElement;
 panel=what;viewId=id;
 const st=data.status,stage=ui.querySelector('#stage'),box=ui.querySelector('#box'),lab=what==='chat'||what==='feedback',narrow=lab||what==='guide';
 const heads={chat:tutor+' · 数字助教',feedback:'AI 纠错',guide:'演示指引',report:'实验操作明细',analysis:'AI 分析',teacher:'教师演示',edit:'重新批阅',history:'学生与实验记录',evidence:'操作证据',new:'重新开始',sample:'开始演示任务'};
 stage.hidden=false;stage.className=narrow?'narrow':'modal';
 box.className=what;
 const back=what==='evidence'?btn('back','返回','','quiet','back'):'';
 const top='<div class="head">'+back+(lab?face(58):'')+'<div class="heading"><h2 id="ed-title">'+heads[what]+'</h2><div class="sub">'+(lab?'演示模式 · '+(what==='chat'?'本课预设问答':'本课规则解释'):(what==='history'?'本机记录 · 演示模式':E(student)+' · 实验 '+ids(rid)+' · 演示模式'))+'</div></div><button type="button" data-ed="close" class="dismiss" aria-label="关闭" title="关闭（Esc）">'+svg(icon.close)+'</button></div>';
 let body='',foot='';
 if(what==='chat'){
   const items=data.chat, m=last(items);
   const suggestions=ns=>ns.filter(j=>cfg.qa[j]).map(i=>btn('ask',cfg.qa[i].q,i,'question')).join('');
   body='<div class="context">'+E(st.module)+'<b>'+E(st.step)+'</b></div>';
   if(items.length===0)body+='<p class="lead">我是'+tutor+'，可以陪你核对「'+E(cfg.target)+'」的操作和读数。</p><h4>推荐问题</h4>'+suggestions([0,1,2]);
   else body+=items.map((x,i)=>'<div class="pair" id="pair-'+i+'"><div class="user">'+E(x.q)+'</div><div class="reply">'+E(x.a)+'<div class="source">'+svg(icon.book)+'<span>依据 · '+E(x.source)+'</span></div></div></div>').join('')+'<h4>继续追问</h4>'+suggestions(m.next);
   foot='<form id="askForm"><input name="question" aria-label="向助教提问" placeholder="'+(m?'接着问，或输入新的问题':'输入课程问题')+'" autocomplete="off" maxlength="250" required><button class="primary" aria-label="发送问题">'+svg(icon.send)+'</button></form>'
 }else if(what==='feedback'){
   const x=data.logs[id-1];
   body='<div class="context">'+E(x.module)+'<b>'+E(x.step)+'</b></div><p class="warn">'+E(x.reason||'本次操作未通过校验')+'</p><h4>可以先检查哪里</h4><p>'+E(x.check||'核对当前任务的输入和前置条件。')+'</p><h4>为什么要检查</h4><p>'+E(x.why||'这些条件直接影响本步的判定。')+'</p><p class="muted">已保留当前操作，请自行调整后再次复核。</p><div class="source">'+svg(icon.book)+'依据 · '+E(x.source||x.module)+'</div>';
   foot=btn('chat','问助教')+btn('close','返回修改','','primary','back');
 }else if(what==='guide'||what==='sample'||what==='new'){
   body='<h3>'+E(what==='new'?cfg.title:cfg.target)+'</h3><p>'+E(what==='new'?'建立一份空白实验，可从课程目录开始。':cfg.guide)+'</p><p class="muted">'+(what==='guide'?'可以随时保存进度，在同一浏览器打开本课后继续。':what==='sample'?'将新建一次实验。样例步骤与现场操作分开标记，原实验保留在历史中。':'原有操作、成绩和评语均保留在历史中。')+'</p>';
   foot=what==='guide'?btn('chat','向助教提问')+btn('close','回到实训','','primary'):btn('close','取消')+btn(what==='new'?'fresh':'seed',what==='new'?'新建实验':'进入演示','','primary','arrow')
 }else if(what==='history'){
  const rows=historyList();body='<h3>'+E(cfg.title)+'</h3><h4>切换测试学生</h4><div class="actions">'+people.map(v=>btn('person',v,v,student===v?'selected':'')).join('')+'</div><p class="muted">切换前会保存进度。只在本机同一浏览器和地址下读取。</p><div class="actions">'+btn('save','保存进度','','','save')+btn('resume','继续上次实验','','','history')+btn('new','重新开始')+'</div><h4>'+student+' 的实验记录</h4>';
  body+=rows.map(a=>{
   const r=a.status,active=a.run===rid;
   return '<div class="entry"><div class="flex"><b>'+(active?'本次 · ':'')+(a.sample?'演示任务':'自主实验')+' '+ids(a.run)+'</b><small>'+short(a.updated)+'</small></div><div>'+E(r.module)+' · '+E(r.step)+'</div><p class="muted">'+(r.completed||0)+' / '+(r.total||'—')+' 项　系统 '+(r.score??0)+' 分'+(a.review?'　教师 '+a.review.score+' 分':'')+'</p><div class="actions">'+btn('inspect','查看报告',a.run)+btn('load',active?'返回实验':'恢复本次',a.run,'','history')+'</div></div>'
  }).join('');
  foot=btn('sample','新建演示任务','','primary')
 }else ({body,foot}=reviewPane(what,id));
 box.innerHTML=top+'<div id="scroll" tabindex="-1">'+body+'</div>'+(foot?'<div class="foot">'+foot+'</div>':'');
 const content=ui.querySelector('#scroll');
 if(what==='chat'){
  const form=ui.querySelector('#askForm');form.onsubmit=e=>{e.preventDefault();ask(form.elements.question.value)};
  form.elements.question.focus({preventScroll:true});
  requestAnimationFrame(()=>{if(panel==='chat')content.scrollTop=content.scrollHeight});
 }else if(what==='edit'){
  ui.querySelector('#reviewForm').onsubmit=saveReview;ui.querySelector('[name=score]').focus({preventScroll:true})
 }else content.focus({preventScroll:true});
}
function close(){
 if(!panel)return;
 const was=panel;panel='';ui.querySelector('#stage').hidden=true;ui.querySelector('#box').replaceChildren();
 if(was!=='feedback'&&focusBack?.isConnected&&focusBack.tagName!=='EDU-SHELL')focusBack.focus({preventScroll:true});
}
let lastPanel='analysis';
const failed=()=>more().filter(x=>!x.ok);
function summary(){
 const r=data.status, a=data.review;
 return '<div class="course">'+E(cfg.title)+'</div><div class="metrics"><div><small>系统原评</small><strong>'+E(r.score)+' <small>/ 100</small></strong></div><div><small>已完成</small><strong>'+E(r.completed)+' <small>/ '+E(r.total)+'</small></strong></div><div><small>现场未通过</small><strong>'+failed().length+' <small>次</small></strong></div><div><small>教师批阅</small><strong>'+(a?E(a.score)+' <small>分</small>':'<small>待批阅</small>')+'</strong></div></div><p class="muted">'+(r.complete?'已完成':'实验进行中')+' · '+more().length+' 条现场记录'+(data.sample?' · '+(data.logs.length-more().length)+' 条预置样例':'')+'</p>'
}
function evidence(x){
 const corrected=x.ok&&data.logs.some(r=>r.id===x.id&&!r.ok&&r.n<x.n);
 return '<article class="entry"><div class="flex"><small>#'+x.n+' · '+(x.sample?'预置样例':short(x.time))+'</small><b class="'+(x.ok?'ok':'warn')+'">'+(x.ok?corrected?'修正通过':'通过':'未通过')+'</b></div><h3>'+E(x.module)+' · '+E(x.step)+'</h3><div class="line"><em>操作</em><span>'+E(x.action||'未填写')+'</span></div><div class="line"><em>结果</em><span>'+E(x.result||'待教师核实')+'</span></div>'+(!x.ok?'<div class="line"><em>判定</em><span>'+E(x.reason||'待教师核实')+'</span></div>':'')+'<div class="actions">'+btn('go','回到这一步',x.id,'link','arrow')+'</div></article>'
}
function analysisHTML(exporting=false){
 const errs=failed(),statuses=new Map();
 for(const x of errs)if(!statuses.has(x.id))statuses.set(x.id,x);
 const ref=x=>exporting?'<a href="#op-'+x.n+'">记录 #'+x.n+'</a>':btn('evidence','记录 #'+x.n,x.n,'link');
 if(!errs.length)return '<h3>当前没有可归因的操作错误</h3><p>'+(more().length?'已提交的现场操作均通过校验。':'还没有现场提交记录。')+'知识薄弱点待教师核实，样例数据不参与个人分析。</p>';
 return '<h4>操作错误与修正</h4>'+Array.from(statuses.values(),x=>{
  const xs=more().filter(y=>y.id===x.id&&y.n>=x.n),end=last(xs);
  return '<article class="entry"><h3>'+E(x.module)+' · '+E(x.step)+'</h3>'+xs.filter(y=>!y.ok).map((err,j)=>'<p><b class="warn">'+(j?'再次尝试':'首次错误')+'</b> '+ref(err)+'</p><p>'+E(err.action)+'<br>'+E(err.result||'未通过校验')+'</p><p class="muted">'+E(err.reason||'判定依据待教师核实')+'</p>').join('')+(end.ok?'<p><b class="ok">修正通过</b> '+ref(end)+'</p><p>'+E(end.action)+'<br>'+E(end.result)+'</p>':'<p class="warn">尚未看到修正通过的记录。</p>')+'</article>'
 }).join('')+'<h4>可能的知识薄弱点与补练</h4>'+Array.from(statuses.values(),x=>'<article class="entry"><div class="flex"><b>'+E(x.topic||x.step)+'</b>'+ref(x)+'</div><p>'+E(x.why||'原因待教师核实。')+'</p><p><b class="ok">建议练习　</b>'+E(x.practice||x.check||'对照本步任务说明，重新记录关键参数和判定依据。')+'</p>'+(exporting?'':btn('go','回到这一步',x.id,'link','arrow'))+'</article>').join('')
}
function reviewPane(type,id){
 let body=summary(),foot='';
 const a=data.review, s=data.status;
 const rubric='<details><summary>本课评分规则</summary><p>'+E(cfg.rules)+'</p></details>';
 if(type==='report'){
  const visible=data.logs.filter(x=>filter==='all'||filter==='errors'&&!x.sample&&!x.ok||filter==='mine'&&!x.sample);
  body+=rubric+'<div class="actions">'+[['mine','现场操作'],['errors','错误记录'],['all','全部记录']].map(([v,t])=>btn('filter',t,v,filter===v?'selected':'')).join('')+'</div>'+(visible.length?visible.map(evidence).join(''):'<p class="muted">这个范围里还没有操作记录。</p>');
  foot=btn('download','汇总报告','','','download')+btn('analysis','AI 分析','','primary','chart')
 }else if(type==='analysis'){
  body+='<p class="muted">根据本次报告与实际操作逐条分析。样例仅用于还原进度，建议不参与评分。</p>'+rubric+analysisHTML();
  foot=btn('report','操作明细')+btn('teacher','教师演示','','primary','students')
 }else if(type==='teacher'){
  body+=rubric+'<h4>教师批阅记录</h4>'+(a?[...data.edits].reverse().map((r,i)=>'<div class="entry"><div class="flex"><b>'+(i?'历史批阅':'当前批阅')+' · '+E(r.score)+' 分</b><small>'+short(r.time)+'</small></div><p>'+E(r.comment)+'</p><div class="muted">批阅时系统原评 '+E(r.system)+' 分 · '+E(r.teacher)+'</div></div>').join(''):'<p>教师尚未确认成绩。批阅将另存一份结果，系统评分始终保留。</p>')+(!s.complete?'<p class="warn">完成本课实验后可重新批阅。</p>':'');
  foot=btn('analysis','AI 分析')+(s.complete?btn('regrade','重新批阅','','primary'):btn('resume','继续上次实验','','primary'))
 }else if(type==='edit'){
  body+='<form id="reviewForm"><label>教师评分（0–100）<input aria-label="教师评分" type="number" min="0" max="100" step="0.01" name="score" required value="'+E(a?.score??s.score)+'"></label><label>教师评语<textarea aria-label="教师评语" name="comment" rows="4" required maxlength="600" placeholder="请结合操作记录填写批阅意见">'+E(a?.comment||'')+'</textarea></label><p class="muted">本地教师演示 · 本次确认将保留系统原评和历次批阅。</p></form>';
  foot=btn('teacher','取消')+'<button class="primary" data-ed="confirm" type="submit" form="reviewForm">保存批阅</button>'
 }else if(type==='evidence'){
  const v=data.logs[id-1];
  body=v?evidence(v)+'<div class="muted">资料依据 · '+E(v.source||v.module)+'</div>':'<p>该记录待教师核实。</p>';
  foot=btn('analysis','返回分析')+btn('report','全部操作')
 }
 return {body,foot}
}
function saveReview(ev){
 ev.preventDefault();
 const f=ev.target,s=cfg.state(),score=f.elements.score.valueAsNumber,comment=f.elements.comment.value.trim();
 if(!s.complete||!Number.isFinite(score)||score<0||score>100||!comment){notify('请确认评分在 0 至 100 分之间，并填写评语。',true);return}
 const old=data.review;
 data.review={score,comment,system:s.score,teacher:'演示教师',time:now()};data.edits.push(data.review);
 if(!persist()){data.edits.pop();data.review=old;notify('未能保存批阅，本机空间不足或记录已更新。',true);return}
 lifecycle();show('teacher');notify('已保存教师批阅 · 系统原评保留')
}
function download(){
 const s=data.status;
 const body='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+E(cfg.title)+' · 实验报告</title><style>body{max-width:950px;margin:40px auto;padding:0 5%;font:16px/1.7 system-ui;color:#183745;overflow-wrap:anywhere}b,h2,h3{color:#0d5763}p{margin:.4em 0;white-space:pre-wrap}h2{border-bottom:2px solid #327a7e}.entry,section{margin:1.2em 0;border:1px solid #cbdade;border-radius:12px;padding:18px;break-inside:avoid}.flex,.metrics{display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between}.metrics{background:#edf4f5;padding:20px}.metrics strong{display:block;font-size:1.5em}em{font-style:normal;color:#667d83;margin-right:12px}button{display:none}.warn{color:#93521b}a{color:#206271}h4{font-size:18px}article:target{border-color:#198079;background:#edf8f4}</style><h1>实训报告与批阅记录</h1><p>演示模式 · 测试学生 '+E(student)+' · 实验 '+ids(rid)+' · '+short(data.created)+'</p>'+summary()+'<p>'+E(cfg.rules)+'</p><h2>教师批阅</h2>'+(data.edits.length?data.edits.map(t=>'<section>'+short(t.time)+' · '+E(t.teacher)+' · 系统 '+t.system+' 分 · 教师 '+t.score+' 分<p>'+E(t.comment)+'</p></section>').join(''):'待教师确认')+'<h2>AI 分析 · 本地规则建议</h2>'+analysisHTML(true)+'<h2>操作与判定</h2>'+data.logs.map(x=>evidence(x).replace('<article ','<article id="op-'+x.n+'" ')).join('')+'<h2>问答与依据</h2>'+data.chat.map(x=>'<section><b>'+E(x.q)+'</b><p>'+E(x.a)+'</p>'+E(x.source)+'</section>').join('')+'</html>';
 const url=URL.createObjectURL(new Blob([body],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=code+'-'+student+'-实验报告-'+ids(rid)+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),6000)
}
function act(event){
 const el=event.target.closest('[data-ed]');if(!el)return;
 event.stopPropagation();
 const {ed,v}=el.dataset;
 if(ed==='confirm')return;
 event.preventDefault();
 switch(ed){
 case 'save':save(true);return;
 case 'resume':close();cfg.resume();sync();return;
 case 'close':close();return;
 case 'sample':case 'new':return show(ed);
 case 'fresh':return switchTo(root+'?new=1');
 case 'seed':return switchTo(root+'?sample=1');

 case 'inspect':case 'load':
   if(v!==rid)return switchTo(root+(ed==='load'?'?resume=1':'?inspect=1'),student,v);
   close();ed==='load'?cfg.resume():cfg.report();sync();return;
 case 'person':if(v!==student&&people.includes(v))switchTo(root,v);return;
 case 'ask':return ask(cfg.qa[Number(v)].q,Number(v));
 case 'download':return download();
 case 'filter':filter=v;return show('report');
 case 'evidence':lastPanel=panel;return showLog(v);
 case 'back':return show(lastPanel);
 case 'go':close();cfg.go(v);sync();return;
 case 'regrade':if(data.status.complete)show('edit');return;
 case 'report':filter=more().length?'mine':'all';break;
 }
 show(ed)
}
function build(){
 host=document.createElement('edu-shell');
 ui=host.attachShadow({mode:'open'});
 ui.innerHTML=css+'<div id="bar"></div><button type="button" id="avatar" aria-label="数字人助教 · 提问与追问" data-ed="chat" hidden></button><div id="notice" role="status" hidden></div><div id="stage" hidden><section id="box" role="dialog" aria-labelledby="ed-title"></section></div>';
 document.body.append(host);
 ui.addEventListener('click',e=>{if(e.target.id==='stage')close();else act(e)});
 ui.addEventListener('keydown',e=>e.stopPropagation());
 window.addEventListener('keydown',ev=>{
  if(!panel)return;
  if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();close();return}
  if(ev.key==='Tab'&&ui.querySelector('#stage.modal')){
    const all=[...ui.querySelectorAll('#box button,#box input,#box textarea,#box summary')].filter(x=>x.getClientRects().length);
    if(ev.shiftKey&&(ui.activeElement===all[0]||ui.activeElement?.id==='scroll')||(!ev.shiftKey&&ui.activeElement===last(all))){ev.preventDefault();(ev.shiftKey?last(all):all[0])?.focus()}
  }
 },true);
 window.addEventListener('pagehide',()=>save());
 window.addEventListener('pageshow',e=>{if(e.persisted&&(read(active)!==rid||read('heatlab-c03-dec26:student')!==student||stale))changeRun(root)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
 window.addEventListener('storage',e=>{
  if(e.key===prefix+rid&&e.newValue&&JSON.parse(e.newValue).updated>data.updated){
    stale=true;
    if(!ui.querySelector('#changed')){
     const msg=document.createElement('div');msg.id='changed';msg.innerHTML='<div>同一次实验已在另一页更新。请重新打开最新进度。'+btn('resume','重新载入','','primary')+'</div>';
     msg.onclick=ev=>{ev.stopPropagation();if(ev.target.closest('button'))changeRun(root+'?resume=1')};ui.append(msg)
    }
  }
 });
}
function mount(c){
 if(cfg)return;
 cfg=c;filter='mine';build();writing=true;
 try{
  if(intent==='sample')c.demo();
  if(intent==='resume')c.resume();
  if(intent==='inspect')c.report()
 }finally{writing=false;ready=true}
 snap(true);lifecycle();
 if(issue)notify('无法使用本机存储。请在普通浏览器窗口开启本地存储。',true);
 setInterval(()=>{if(!document.hidden)lifecycle()},700)
}
window.ED=Object.freeze({mount,key,sync,show,record,info:()=>structuredClone(data),restart:()=>show('new')});
})();

