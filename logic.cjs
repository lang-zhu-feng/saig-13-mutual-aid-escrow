'use strict'
const {get,put,all,check,uid,rows,run,one}=require('./storage.cjs')
const {validate}=require('./rules.js')
const day=t=>new Date(t+28800000).toISOString().slice(0,10)
const balance=u=>one('SELECT * FROM balances WHERE who=?',u)
const name=u=>one('SELECT name FROM members WHERE who=?',u)?.name||(['原发起人','原接单人','复核员'][u]||'系统')
const budget=(u,t)=>all('orders').filter(o=>o.payer===u&&o.day===day(t)&&!o.state.endsWith('退回')).reduce((s,o)=>s+o.fee,0)
const words={
 '待接单':'邀请你顺路带饭，积分已冻结','已接单':'对方已确认交接点并接单','已送达':'已送达，请核实后确认',
 '已放款':'已确认收妥，积分已到账','争议待审':'已申请复核，积分继续冻结','补充说明':'收到新的交接说明',
 '超时退回':'无人接单，积分已退回发起人','人工退回':'复核完成，积分已退回发起人','人工放款':'复核完成，接单人已到账'
}
function send(to,t,text,o){
 const key=uid()
 put('inbox',key,{key,to,t,text,id:o?.id||null,read:false})
}
// Slots in each journal entry belong to this order's payer, that payer's held funds and its helper.
function change(o,u,t,state,from,to,reason='',event=state){
 const a=balance(o.payer),b=balance(o.helper)
 const before=[a.available,a.held,b.available],after=before.slice(),legs=[]
 if(from!==undefined){
  after[from]-=o.fee;after[to]+=o.fee
  check(after.every(x=>Number.isSafeInteger(x)&&x>=0),'余额对账失败，暂停操作，请联系复核员。')
  legs.push([from,-o.fee],[to,o.fee])
  run('UPDATE balances SET available=?,held=? WHERE who=?',after[0],after[1],o.payer)
  run('UPDATE balances SET available=? WHERE who=?',after[2],o.helper)
 }
 put('journal',uid(),{id:o.id,state,u,t,before,after,legs,reason,event})
 const recipients=state==='争议待审'?[o.payer,o.helper,2]:[o.payer,o.helper]
 for(const who of recipients)if(who!==u)send(who,t,words[event]+' · '+(o.fee/100).toFixed(2)+' 分',o)
 o.revision=(o.revision||0)+1;o.state=state;put('orders',o.id,o)
}
function tick(t){
 for(const o of all('orders'))if(o.state==='待接单'&&o.due<=t)change(o,-1,t,'超时退回',1,0)
}
function act(u,p,t){
 const {op,id}=p
 if(op==='read'){
  const msg=get('inbox',p.key)
  check(msg&&msg.to===u,'只能读取本人的消息，请刷新收件箱。')
  put('inbox',msg.key,{...msg,read:true});return
 }
 if(op==='limits'){
  check(u===2,'仅本机授权复核员可调整限额。')
  const errors=validate(p)
  check(!Object.keys(errors).length,'请修正限额。',errors)
  const next={single:Math.round(Number(p.single)*100),daily:Math.round(Number(p.daily)*100)}
  put('limits',0,next)
  for(const {who} of rows('SELECT who FROM balances'))send(who,t,'新单额度已调整 · 单笔 '+next.single/100+' 分，每日 '+next.daily/100+' 分')
  return
 }
 if(op==='create'){
  check(u!==2,'复核员不能参与互助单。')
  const errors=validate(p,{...balance(u),limits:get('limits',0),used:budget(u,t),name:name(u)})
  const peer=typeof p.peer==='string'?one('SELECT who FROM members WHERE name=?',p.peer):null
  if(!errors.peer&&(!peer||peer.who===2))errors.peer='没有可邀请的同学，请核对同学号或请对方先注册。'
  check(!Object.keys(errors).length,'请修正发单信息，未冻结积分。',errors)
  const o={id:uid(),payer:u,helper:peer.who,title:p.title.trim(),start:p.start.trim(),end:p.end.trim(),point:p.point??null,
   fee:Math.round(Number(p.fee)*100),day:day(t),due:t+Number(p.ttl)*1000}
  change(o,u,t,'待接单',0,1);return {id:o.id}
 }
 const o=get('orders',id)
 check(o&&[2,o.payer,o.helper].includes(u),'无权查看或操作该凭证，请核对同学号。')
 const fail=msg=>check(false,'单号尾号 '+o.id.slice(-5)+' · '+msg)
 if(o.state==='超时退回')fail('已超过接单时限，积分已退回，请重新发单。')
 if(/放款$|退回$/.test(o.state))fail('已结清（'+o.state+'），不能再次收妥或申诉，请查看流水。')
 if(op==='accept'){
  if(u!==o.helper)fail('仅受邀人可以接单。')
  if(o.state!=='待接单'||t>=o.due)fail('已不在接单期，请同步查看进度。')
  if(o.point&&p.pointConfirmed!==true)check(false,'请确认公开交接点。',{pointConfirmed:'请核对交接点后勾选，位置不合适请勿接单。'})
  return change(o,u,t,'已接单')
 }
 const errors=validate(p)
 check(!Object.keys(errors).length,'请补全本单说明。',errors)
 if(op==='deliver'){
  if(u!==o.helper||o.state!=='已接单')fail('仅接单人可在接单后标记一次送达，请查看进度。')
  return change(o,u,t,'已送达',undefined,undefined,p.reason.trim())
 }
 if(op==='receive'){
  if(u!==o.payer)fail('仅发起人可确认收妥。')
  if(o.state!=='已送达')fail(o.state==='争议待审'?'复核期间暂停放款，请等待裁决。':'对方还未标记送达，请先核实交接。')
  return change(o,u,t,'已放款',1,2)
 }
 if(['dispute','supplement'].includes(op)){
  if(u===2)fail('复核员不能代替当事人申诉。')
  if(op==='dispute'&&!['已接单','已送达'].includes(o.state))fail(o.state==='争议待审'?'已进入复核，请改用补充说明。':'接单后才能申诉，超时将自动退回。')
  if(op==='supplement'&&o.state!=='争议待审')fail('当前没有待审争议，不能补充。')
  return change(o,u,t,'争议待审',undefined,undefined,p.reason.trim(),op==='dispute'?'争议待审':'补充说明')
 }
 if(['refund','release'].includes(op)){
  if(u!==2)fail('当事人不可裁决，请由授权复核员处理。')
  if(o.state!=='争议待审')fail('此单没有待审争议，请查看最新进度。')
  if(p.revision!==o.revision)fail('已有新的交接说明，请重新核对后再裁决。')
  return change(o,u,t,op==='refund'?'人工退回':'人工放款',1,op==='refund'?0:2,p.reason.trim())
 }
 fail('操作无法识别，请同步后重试。')
}
function reconcile(){
 const journal=all('journal'),orders=all('orders'),byId=new Map(orders.map(o=>[o.id,o]))
 const accounts=rows('SELECT * FROM balances'),groups=new Map()
 const replay=new Map(accounts.map(a=>[a.who,{available:a.opening,held:0}]))
 let balanced=true
 for(const j of [...journal].reverse()){
  const o=byId.get(j.id)
  if(!o){balanced=false;continue}
  const a=replay.get(o.payer),b=replay.get(o.helper)
  const entries=groups.get(j.id)||[]
  entries.push(j);groups.set(j.id,entries)
  const cursor=[a.available,a.held,b.available],before=cursor.slice()
  for(const [i,x] of j.legs)cursor[i]+=x
  if(!before.every((v,i)=>v===j.before[i]&&cursor[i]===j.after[i]&&cursor[i]>=0)||j.legs.reduce((s,l)=>s+l[1],0)!==0)balanced=false
  ;[a.available,a.held,b.available]=cursor
 }
 for(const o of orders){
  const entries=groups.get(o.id)||[],net=[0,0,0]
  for(const e of entries)for(const [i,v] of e.legs)net[i]+=v
  const paid=o.state.endsWith('放款'),returned=o.state.endsWith('退回')
  const expected=paid?[-o.fee,0,o.fee]:returned?[0,0,0]:[-o.fee,o.fee,0]
  const transfers=entries.filter(e=>e.legs.length)
  const matches=(e,from,to)=>JSON.stringify(e?.legs)===JSON.stringify([[from,-o.fee],[to,o.fee]])
  const verified=entries.at(-1)?.state===o.state&&entries[0]?.state==='待接单'&&
    net.every((v,i)=>v===expected[i])&&matches(transfers[0],0,1)&&
    (paid||returned?transfers.length===2&&matches(transfers[1],1,paid?2:0):transfers.length===1)
  o.receipt={verified,net}
  if(!verified)balanced=false
 }
 const totals={opening:0,available:0,held:0}
 for(const a of accounts){
  const b=replay.get(a.who)
  if(a.available!==b.available||a.held!==b.held)balanced=false
  for(const k of Object.keys(totals))totals[k]+=a[k]
 }
 return {balanced:balanced&&totals.available+totals.held===totals.opening,journal,orders,totals}
}
function view(u,t){
 const {journal,orders,balanced,totals}=reconcile(),review=u===2
 const mine=orders.filter(o=>review||o.payer===u||o.helper===u)
 const roles=new Map()
 for(const o of mine){
  o.role=review?2:o.payer===u?0:1
  roles.set(o.id,o.role)
  o.payerName=name(o.payer);o.helperName=name(o.helper)
  if(!review)o.receipt={verified:o.receipt.verified,held:o.receipt.net[1],delta:o.receipt.net[o.role===0?0:2]}
 }
 const ledger=journal.filter(j=>roles.has(j.id)).map(j=>{
  const {id,state,u,t,event,reason,before,after,legs}=j
  const slot=roles.get(id)===0?0:2
  return review?{...j,actor:name(u)}:{id,state,u,t,event,reason,actor:name(u),before:before[slot],after:after[slot],heldChange:legs.find(([i])=>i===1)?.[1]||0}
 })
 const common={u,name:name(u),review,orders:mine,journal:ledger,balanced,
  inbox:all('inbox').filter(m=>m.to===u),limits:get('limits',0)}
 return review?{...common,totals}:{...common,...balance(u),used:budget(u,t),
  incoming:mine.filter(o=>o.role===1).reduce((n,o)=>n+o.receipt.held,0)}
}
module.exports={tick,view,act,reconcile,day}
