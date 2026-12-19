'use strict'
let state,selected='',token=sessionStorage.getItem('t13-session')||'',busy=false,version='',clockOffset=0,offline=false,confirmAction
const notices=$('#notice')
function notify(text,error=false){
 notices.textContent=text
 notices.className=error?'error':''
}
function focusArea(node){
 if(!node)return
 node.tabIndex=-1
 node.focus({preventScroll:true})
 if(node.getBoundingClientRect().top<0||node.getBoundingClientRect().top>innerHeight*.6||innerWidth<=820)node.scrollIntoView({block:'start'})
}
function countdown(){
 for(const node of document.querySelectorAll('[data-until]')){
   const left=Math.ceil((Number(node.dataset.until)-Date.now()-clockOffset)/1000)
   node.textContent=left>0?'还剩 '+Math.floor(left/60)+' 分 '+left%60+' 秒':'已到期，正在核对'
 }
}
function formKey(){return 't13-draft-'+state.u}
function orderKey(){return 't13-order-'+state.u}
function pendingKey(){return 't13-pending-'+state.u}
function fieldKey(el){return (el.closest('article')?.id||'form')+'-'+el.name}
function remember(){
 if(!state)return
 const data=JSON.parse(sessionStorage.getItem(formKey())||'{}')
 for(const x of root.querySelectorAll('[data-dirty]'))data[fieldKey(x)]=x.value
 sessionStorage.setItem(formKey(),JSON.stringify(data))
}
function restore(){
 const data=JSON.parse(sessionStorage.getItem(formKey())||'{}')
 for(const x of root.querySelectorAll('[name]')){
   const value=data[fieldKey(x)]
   if(value!==undefined){x.value=value;x.dataset.dirty='1'}
 }
}
function clearFields(p){
 if(p.op==='create'){pin=null;sessionStorage.removeItem('pin-'+state.u)}
 const data=JSON.parse(sessionStorage.getItem(formKey())||'{}')
 const prefix=p.id?'order-'+p.id+'-':'form-'
 for(const key of Object.keys(data))if(key.startsWith(prefix))delete data[key]
 sessionStorage.setItem(formKey(),JSON.stringify(data))
}
function pick(id=''){
 selected=id
 sessionStorage.setItem(orderKey(),id)
}
function render(preserve=false){
 const active=document.activeElement
 const focus=preserve&&active.name&&root.contains(active)?[fieldKey(active),active.selectionStart,active.selectionEnd]:null
 const open=preserve?[...root.querySelectorAll('details[open]')].map(el=>[el.id,el.closest('article')?.id]):[]
 const checked=preserve&&$('[name=agree]')?.checked
 $('#me').innerHTML=header(state)
 root.innerHTML=(sessionStorage.getItem(pendingKey())?`<div class="retry">上次操作未收到回执。请核对进度后按原编号重试。${btn('retry','核对并重试')}</div>`:'')+screenView(state)
 restore()
 if(checked&&$('[name=agree]'))$('[name=agree]').checked=true
 for(const [id,order] of open){const el=document.getElementById(id);if(el?.closest('article')?.id===order)el.open=true}
 if(focus){
   const el=[...root.querySelectorAll('[name]')].find(e=>fieldKey(e)===focus[0])
   el?.focus({preventScroll:true})
   if(el?.type==='text')el.setSelectionRange(focus[1],focus[2])
 }
 showPin();preview();countdown()
}
function reset(){
 pin=null;confirmAction=null;if(state){sessionStorage.removeItem(formKey());sessionStorage.removeItem(orderKey());sessionStorage.removeItem('pin-'+state.u)}
 sessionStorage.removeItem('t13-session')
 token='';version='';state=null;selected=''
 if(dialog.open)dialog.close();dialog.replaceChildren()
 root.innerHTML='';$('#me').innerHTML=''
}
async function request(p){
 let response,result
 try{
   response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify(p),signal:AbortSignal.timeout(8000)})
   result=await response.json()
 }catch{
   offline=true
   throw Error('连接中断。请保留此页，恢复后同步核对进度。')
 }
 if(offline){offline=false;notify('连接已恢复，请核对进度。')}
 if(response.status===401){
   reset()
   await landingPage()
 }
 if(result.error)throw Object.assign(Error(result.error),{answered:true,fields:result.fields})
 return result
}
function landingPage(reg=false,name=''){
 root.innerHTML=landing(reg)
 $('[name=name]').value=name
 $('#me').innerHTML='<small>同学互助 · 虚拟积分</small>'
}
async function load(force=false){
 if(!token){if(!$('#login'))landingPage();return}
 const {now,...s}=await request({op:'state'})
 clockOffset=now-Date.now()
 const key=JSON.stringify(s)
 if(key===version&&!force)return
 if(!state){
  selected=sessionStorage.getItem('t13-order-'+s.u)||''
  pin=JSON.parse(sessionStorage.getItem('pin-'+s.u)||'null')
 }
 const quoteChanged=state&&(state.available!==s.available||state.used!==s.used||JSON.stringify(state.limits)!==JSON.stringify(s.limits))
 const latest=state&&s.inbox[0]?.key!==state.inbox[0]?.key?s.inbox[0]:null
 if(latest?.id&&!force&&!dialog.open&&!$('article [data-dirty],article details[open],article input:focus,#picker:focus'))pick(latest.id)
 if(quoteChanged&&$('[name=agree]')?.checked)notify('余额或限额有变，请重新核对后勾选。')
 state=s;version=key
 render(!force&&!(!s.review&&quoteChanged))
 if(latest&&!force){
   notify('新消息 · '+latest.text+(quoteChanged&&!s.review?'。请重新核对余额。':''))
   if(dialog.open&&dialog.dataset.kind==='inbox')dialog.innerHTML=inboxHTML(s)
 }
}
function modal(html,kind){
 dialog.dataset.kind=kind;dialog.innerHTML=html;dialog.showModal()
}
function actionInput(a,id){
 const field=k=>root.querySelector('[name="'+k+'"]')?.value.trim()
 if(a==='create'){
   return {op:a,peer:field('peer'),point:pin,title:field('title'),fee:field('fee'),ttl:field('ttl'),start:field('start'),end:field('end'),available:state.available,agree:$('[name=agree]').checked}
 }
 if(a==='limits')return {op:a,single:field('single'),daily:field('daily')}
 const data={op:a,id}
 if(a==='accept'){
  data.pointConfirmed=!!$('[name=pointConfirmed]')?.checked
  if($('[name=pointConfirmed]')&&!data.pointConfirmed)throw Object.assign(Error('请先确认交接点。'),{fields:{pointConfirmed:'请核对公开交接点后勾选。'}})
 }
 if(a==='refund'||a==='release')data.revision=state.orders.find(o=>o.id===id).revision||0
 if(['refund','release','deliver','dispute','supplement'].includes(a)){
   data.reason=field(a==='dispute'?'disputeNote':'reason')

 }
 return data
}
const feedback={limits:'限额已更新，已通知同学。',create:'已冻结并发送邀请，请等待接单。',accept:'已接单。请按约交接。',deliver:'已送达，请等待发起人确认。',receive:'已放款，可查阅流水。',dispute:'已提交复核，积分继续冻结。',supplement:'双方和复核员均可查阅说明。',refund:'已全额退回发起人。',release:'已全额放款给接单人。'}
async function submit(p){
 const key=pendingKey()
 if(!p.mid&&sessionStorage.getItem(key))throw Error('请先核对并重试上一次操作。')
 p.mid??=crypto.randomUUID()
 sessionStorage.setItem(key,JSON.stringify(p))
 let r
 try{r=await request(p)}
 catch(e){
   if(e.answered)sessionStorage.removeItem(key)
   if(state){if(e.answered){render(true);await load()}else render(true)}
   throw e
 }
 sessionStorage.removeItem(key)
 clearFields(p)
 if(p.id||r.id)pick(p.id||r.id)
 notify(feedback[p.op])
 await load(true)
 focusArea(p.op==='limits'?$('#limits'):$('article'))
}
function mark(el,msg){
 if(!el)return
 const hint=document.getElementById('err-'+el.name)
 if(!hint)return
 hint.textContent=msg||''
 el.setAttribute('aria-invalid',String(!!msg));el.setAttribute('aria-describedby',hint.id)
}
function fieldIssues(errors){
 let first
 for(const el of root.querySelectorAll('[name]')){
  const msg=errors?.[el.name]
  if(msg){mark(el,msg);first??=el}
 }
 if(first){
  first.closest('details')?.setAttribute('open','')
  first.focus({preventScroll:true});first.scrollIntoView({block:'center'})
  return true
 }
 return false
}
function errorNotice(err){
 notify(err.message||'暂时无法处理，请稍后重试。',true)
 if(!fieldIssues(err.fields))focusArea(notices)
}
function checkFields(p){
 const errors=rules.validate(p,state||{})
 if(Object.keys(errors).length)throw Object.assign(Error('请修正标出的 '+Object.keys(errors).length+' 项。'),{fields:errors})
}
function authPayload(){
 const form=$('#login')
 return {op:form.dataset.mode,...Object.fromEntries(new FormData(form)),name:form.elements.name.value.trim()}
}
root.oninput=e=>{
 const el=e.target
 if(!el.name)return
 if(el.getAttribute('aria-invalid')==='true'){
  let errors={}
  if(!state)errors=rules.validate(authPayload())
  else if(el.closest('#compose'))errors=rules.validate(actionInput('create'),state)
  else if(el.closest('#limits'))errors=rules.validate(actionInput('limits'))
  else if(['reason','disputeNote'].includes(el.name))errors=rules.validate({op:el.name==='disputeNote'?'dispute':'deliver',reason:el.value})
  else if(!el.checked)errors[el.name]='请核对后勾选。'
  mark(el,errors[el.name])
 }
 if(!state&&el.name==='code'&&$('[name=again][aria-invalid=true]'))mark($('[name=again]'),rules.validate(authPayload()).again)
 if(notices.classList.contains('error')&&!$('[aria-invalid=true]'))notify('')
 if(state&&el.closest('#compose')&&!notices.classList.contains('error')&&notices.textContent.startsWith('已同步'))notify('')
 if(!state||!el.name||el.type==='checkbox'){if(el.name==='agree')preview();return}
 el.dataset.dirty='1';remember()
 if(el.closest('#compose')){
  if(notices.textContent.startsWith('账户已创建')||notices.textContent.startsWith('已冻结并发送'))notify('')
  if(el.name==='end'&&pin)setPin(null)
  if(el.name==='start'&&$('[name=end][aria-invalid=true]'))mark($('[name=end]'),rules.validate(actionInput('create'),state).end)
  $('[name=agree]').checked=false;preview()
 }
}
root.onchange=e=>{
 if(e.target.id==='picker'){pick(e.target.value);render(true)}

}
root.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 busy=true
 try{
   const p=authPayload()
   checkFields(p)
   const r=await request(p)
   token=r.token;sessionStorage.setItem('t13-session',token)
   history.replaceState(null,'',location.pathname);notify('')
   await load(true)
   if(p.op==='register')notify('账户已创建，已获 100.00 虚拟积分。可填写同学号发单，或等候邀请。')
 }catch(err){
   if(!state&&err.answered&&$('[name=code]')){$('[name=code]').value='';if($('[name=again]'))$('[name=again]').value=''}
   errorNotice(err)
 }
 finally{busy=false}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]')
 if(!b)return
 const {a,id}=b.dataset
 if(a==='close'){dialog.close();return}
 if(busy){
   if(window.polling){await window.polling;if(b.isConnected)b.click()}
   return
 }
 busy=true
 try{
   notify('')
   if(a==='register'||a==='login'){landingPage(a==='register',$('[name=name]').value);$('[name=name]').focus();return}
   if(a==='map'||a==='inspect'){openMap(a==='inspect'?state.orders.find(o=>o.id===id):null);return}
   if(a==='unpin'){setPin(null);return}
   if(a==='logout'){await request({op:'logout'});reset();await landingPage();return}
   if(a==='sync'){await load(true);notify('已同步。请重新核对勾选项。');return}
   if(a==='inbox'){modal(inboxHTML(state),'inbox');return}
   if(a==='read'){
     const msg=state.inbox.find(m=>m.key===id)
     dialog.close()
     await request({op:'read',key:id,mid:crypto.randomUUID()})
     if(msg.id)pick(msg.id)
     await load(true);focusArea(msg.id?$('article'):$('#compose'));return
   }
   if(a==='retry'){await submit(JSON.parse(sessionStorage.getItem(pendingKey())));return}
   if(a==='confirm'){dialog.close();await submit(confirmAction);return}
   const p=actionInput(a,id)
   checkFields(p)
   if(['refund','release','receive'].includes(a)){
     const o=state.orders.find(o=>o.id===id)
     confirmAction=p
     const action=a==='refund'?'退回发起人':'放款给接单人'
     modal(`<h2>核对结算</h2><small>凭证 ${id}</small><h3>${esc(o.title)}</h3>
       <p>${a==='receive'?'请确认已收到餐品。':esc(p.reason)}</p><strong>${action} ${pts(o.fee)} 分</strong>
       <p>操作后本单结清，无法撤销。</p><div class="pair">${btn('close','返回核对','','soft')}${btn('confirm','确认'+action)}</div>`,'confirm')
     return
   }
   await submit(p)
 }catch(err){errorNotice(err)}
 finally{busy=false}
})
async function refresh(){
 if(busy)return
 busy=true
 try{await load()}
 catch(err){notify(err.message||'服务未连接，请稍后重试。',true)}
 finally{busy=false}
}
refresh()
setInterval(()=>{if(token&&!busy)window.polling=refresh().finally(()=>window.polling=null)},1300)
setInterval(countdown,500)
