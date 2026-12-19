'use strict'
const $=s=>document.querySelector(s),root=$('#root'),dialog=$('#modal')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const pts=x=>(x/100).toFixed(2),signed=x=>(x>0?'+':'')+pts(x)
const time=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}).slice(5)
const btn=(a,s,id='',cls='')=>`<button type="button" class="${cls}" data-a="${a}" data-id="${esc(id)}">${esc(s)}</button>`
const field=(k,l,v='',limit=60,decimal=false)=>`<label>${esc(l)}<input name="${k}" value="${esc(v)}" maxlength="${limit}" ${decimal?'inputmode="decimal"':''} required autocomplete="off">${hint(k)}</label>`
const hint=k=>`<small class="issue" id="err-${k}" aria-live="polite"></small>`
const closeBtn=()=>btn('close','关闭','','text')
const closed=o=>/放款$|退回$/.test(o.state)
const waiting=o=>o.role===0?o.state==='已送达':o.role===1?['待接单','已接单'].includes(o.state):o.state==='争议待审'
function landing(reg=false){
 return `<div class="welcome">
 <div class="intro"><small>校园互助　 /　 虚拟积分担保</small>
 <h1>顺路带份饭，<br>先把感谢积分存好。</h1>
 <p>餐品已备好，带饭同学无需垫付。<br>积分先冻结，确认收妥后全额到账。</p>
 <div class="map"><svg viewBox="0 0 460 136" aria-hidden="true" fill="none">
 <path d="M0 115Q81 57 149 91T320 78T460 92V136H0" fill="#236650"/>
 <path d="M36 115H412" stroke="#86bd9b" stroke-width="2"/>
 <g fill="#ffecbd"><path d="M54 113V69h74v44zM44 60l14-23h67l14 23z"/><path d="M330 113V51h68v62zM322 47l42-29 42 29z"/></g>
 <path d="M44 60h95M321 47h86" stroke="#efb14d" stroke-width="9" stroke-linecap="round"/>
 <path d="M68 87h12m22 0h12m234-19h8m16 0h8m-32 16h8m16 0h8M91 94v20m273-19v19" stroke="#236650" stroke-width="9"/>
 <path d="M144 102c69 0 30-66 94-66s20 66 77 66" stroke="#ffd375" stroke-width="4" stroke-dasharray="5 8" stroke-linecap="round"/>
 <circle cx="144" cy="102" r="7" fill="#ffd375"/><circle cx="315" cy="102" r="7" fill="#ffd375"/>
 </svg><div class="between"><span>取餐</span><span>交接</span></div></div></div>
 <form id="login" novalidate data-mode="${reg?'register':'login'}">
 <h2>${reg?'创建同学号':'登录我的账户'}</h2>
 <p>${reg?'自取同学号，初始 100 虚拟积分，可发单也可接单。':'登录后发出求助，或查看同学发来的邀请。'}</p>
 <label>同学号<input name="name" placeholder="自选 2–20 位，不用真实姓名" autocomplete="username" maxlength="40">${hint('name')}</label>
 <label>密码<input name="code" type="password" placeholder="${reg?'至少 8 位':'输入账户密码'}" autocomplete="${reg?'new-password':'current-password'}">${hint('code')}</label>
 ${reg?'<label>确认密码<input name="again" type="password" autocomplete="new-password">'+hint('again')+'</label>':''}
 <button class="wide" type="submit">${reg?'注册并进入':'登录'}</button>
 ${btn(reg?'login':'register',reg?'已有账户，去登录':'首次使用，注册同学号','','soft wide')}
 <small>仅本机使用 · 无需手机号 · 密码请自行保管</small></form></div>`
}
function header(s){
 const count=s.inbox.filter(m=>!m.read).length
 return `<b>${esc(s.name)}</b>${btn('inbox','消息'+(count?' '+count:''),'',count?'highlight':'soft')}${btn('sync','同步','','text')}${btn('logout','退出','','text')}`
}
function inboxHTML(s){
 return `<div class="between"><h2>业务消息</h2>${closeBtn()}</div><p>点开消息可查看对应凭证，蓝点表示未读。</p>
 <div class="messages">${s.inbox.map(m=>`<button data-a="read" data-id="${m.key}" class="${m.read?'':'unread'}">${esc(m.text)}<small>${time(m.t)}　${esc(s.orders.find(o=>o.id===m.id)?.title||'额度设置')}</small></button>`).join('')||'<p>暂无消息，新进度会自动显示在这里。</p>'}</div>`
}
function wallet(s){
 const {orders,available,held,limits:l,used,totals:t}=s
 const todo=orders.filter(waiting).length
 const cells=s.review?[['账户可用合计',pts(t.available)],['担保冻结',pts(t.held)],['发行总额',pts(t.opening)]]:
 [['我的可用积分',pts(available)],['我的冻结',pts(held)],['接单待结算',pts(s.incoming)],['今日剩余额度',pts(Math.max(0,l.daily-used))]]
 return `<div class="between head"><h1>${s.review?'争议复核台':'我的顺路互助'}</h1><span class="sub">${s.review?'人工裁决 · 仅限授权人员':'分享同学号即可接收邀请 · 无需垫付'}</span></div>
 <div class="wallet">${cells.map(([label,value])=>`<div>${label}<strong>${value}</strong></div>`).join('')}<div class="totals">${s.balanced?'✓ 流水相符':'账目异常，请复核'}<span>${todo} 笔待我处理</span></div></div>`
}
function composer(s){
 const {limits:l,used}=s
 return `<section id="compose"><div class="between"><h2>请同学顺路带饭</h2><span class="pill">零抽成</span></div>
 <div class="pair">${field('peer','接单同学号','',40)}${field('title','互助事项','',90)}</div>
 <div class="pair">${field('start','取餐点','',48)}${field('end','公开交接点','',48)}</div>
 <div id="pinArea"></div>
 <div class="pair">${field('fee','感谢积分','',12,true)}<label>接单时限<select name="ttl"><option value="600">10 分钟</option><option value="1800">30 分钟</option><option value="60">1 分钟</option><option value="5">5 秒</option></select>${hint('ttl')}</label></div>
 <small>单笔上限 ${pts(l.single)} · 今日已用 ${pts(used)} / ${pts(l.daily)} 分</small>
 <div id="estimate" aria-live="polite"></div>
 <label class="agree"><input type="checkbox" name="agree">已核对交接点，无需垫付，同意冻结上述积分</label>${hint('agree')}
 ${btn('create','确认冻结并发单','','wide')}
 <p class="fine">超时未接自动退回。日额度按北京时间零点重置，退款释放原日额度。</p></section>`
}
function preview(){
 const el=$('#estimate')
 if(!el)return
 const p=actionInput('create'),fee=Math.round(Number(p.fee)*100),msg=rules.validate(p,state).fee
 el.innerHTML=msg?`<small>${p.fee?esc(msg):'输入积分，先查看冻结后的余额和对方实收。'}</small>`:`<div class="between"><span>冻结后可用</span><strong>${pts(state.available)} → ${pts(state.available-fee)}</strong></div><div class="between"><span>本单冻结 ${pts(fee)}</span><b>对方实收 ${pts(fee)} 分</b></div>`
}
function limitsPanel({limits:l}){
 return `<section id="limits"><h2>每人发单限额</h2><p>按北京时间零点重置，退回释放原日额度。调整仅影响新单。</p>
 <div class="pair">${field('single','单笔上限',l.single/100,12,true)}${field('daily','每日上限',l.daily/100,12,true)}</div>
 <p>单笔最高 50 分，每日最高 10000 分。</p>${btn('limits','保存限额')}</section>`
}
function instruction(o,u){
 return ({
 '待接单':u===1?'核对冻结凭证和交接点，顺路再接，无需垫付。':'等待受邀同学接单，超时全额退回。',
 '已接单':u===1?'按约交接后填写送达说明，收妥后全额到账。':'已接单，请在约定地点交接，送达后核实。',
 '已送达':u===0?'请核实已收餐再放款。未收到可申请复核。':'等待发起人确认。迟迟未确认，可申请复核。',
 '争议待审':u===2?'请核对双方说明与分录，填写裁决依据。':'积分继续冻结，等待人工裁决。可补充说明。',
 '已放款':'发起人已确认收妥，接单人已全额到账。',
 '人工放款':'复核完成，接单人已全额到账。','人工退回':'复核完成，积分已退回发起人。','超时退回':'超时无人接单，积分已全额退回。仍需帮忙请重新发单。'
 })[o.state]
}
function track(o,entries){
 const disputed=entries.some(e=>e.state==='争议待审')
 const phases=o.state==='超时退回'?['已冻结','无人接单','已退回']:disputed?['已冻结','已接单',...(entries.some(e=>e.state==='已送达')?['已送达']:[]),'争议复核',closed(o)?o.state:'待裁决']:['已冻结','已接单','已送达','已放款']
 const step=closed(o)?phases.length-1:disputed?phases.length-2:['待接单','已接单','已送达'].indexOf(o.state)
 return `<ol class="track">${phases.map((l,i)=>`<li class="${i<=step?'passed':''}" ${i===step?'aria-current="step"':''}>${l}</li>`).join('')}</ol>`
}
function controls(o,u){
 const {id,state:s}=o
 if(s==='争议待审')return u===2?field('reason','裁决依据')+`<div class="pair">${btn('refund','退回给发起人',id,'warn')}${btn('release','放款给接单人',id)}</div>`:
 `<details id="extra"><summary>补充交接说明</summary>${field('reason','提交后双方和复核员可见')}${btn('supplement','提交说明',id)}</details>`
 const dispute=()=>`<details id="appeal"><summary>交接有问题？申请复核</summary>${field('disputeNote','争议理由 · 双方和复核员可见')}${btn('dispute','提交复核',id,'warn')}</details>`
 if(s==='待接单'&&u===1)return (o.point?'<label class="agree"><input name="pointConfirmed" type="checkbox">我已核对并同意该公开交接点</label>'+hint('pointConfirmed'):'')+btn('accept','顺路，我来接单',id,'wide')
 if(!['已接单','已送达'].includes(s)||u===2)return ''
 let primary=''
 if(s==='已接单'&&u===1)primary=field('reason','送达说明 · 只写交接情况，不含个人资料')+btn('deliver','已交接，标记送达',id,'wide')
 if(s==='已送达'&&u===0)primary=btn('receive','确认收妥并放款 '+pts(o.fee)+' 分',id,'wide')
 return primary+dispute()
}
function ledger(entries,u){
 const names=['发起人可用','担保冻结','接单人可用']
 return `<details id="ledger"><summary>查看逐笔流水 · ${entries.length} 条</summary><ol class="entries">${entries.map(j=>{
 const line=u===2?j.legs.map(([i])=>names[i]+' '+pts(j.before[i])+' → '+pts(j.after[i])).join('　'):
 [j.before!==j.after?'我的可用 '+pts(j.before)+' → '+pts(j.after):'',j.heldChange?'本单冻结 '+signed(j.heldChange):''].filter(Boolean).join('　')
 return `<li><small>${time(j.t)} · ${esc(j.actor)}</small><br><b>${esc(j.state==='待接单'?'冻结成功':j.event||j.state)}</b> ${esc(j.reason)}<p>${line||'账户无变动'}</p></li>`
 }).join('')}</ol></details>`
}
function card(o,{journal}){
 const u=o.role
 const entries=journal.filter(j=>j.id===o.id),r=o.receipt
 const net=u===2?r.net.map((x,i)=>['发起人','冻结','接单人'][i]+' '+signed(x)).join('　'):'我的可用净变动 '+signed(r.delta)
 const own=u<2?entries.find(j=>j.before!==j.after):null
 const delta=own?'<small>本单最近变动　'+pts(own.before)+' → '+pts(own.after)+'</small>':''
 const status=closed(o)?o.state.endsWith('放款')?'接单人已到账':'已退回发起人':'已冻结'
 return `<article id="order-${o.id}" class="${o.state==='争议待审'?'held':''}">
 <div class="between"><small>凭证 ${o.id}</small><span class="pill">${o.state}</span></div>
 <h3>${esc(o.title)}</h3>
 <small>${esc(o.payerName)} 发起　·　${esc(o.helperName)} ${o.state==='待接单'||o.state==='超时退回'?'受邀':'接单'}</small>
 <div class="route">${o.start?esc(o.start)+'　→　'+esc(o.end):'原单未记录路线'}</div>
 ${o.point?'<div class="pin">'+esc(pointLabel(o.point))+' '+btn('inspect','查看交接点',o.id,'text')+'</div>':''}
 <div class="proof"><div><b>${status} ${pts(o.fee)} 分</b><small>${o.start?'无需垫付 · ':''}零抽成 · ${r.verified?'流水相符':'待核对'}</small></div>
 <span>${closed(o)?'本单冻结 0.00':'放款时实收 '+pts(o.fee)}</span></div>
 ${track(o,entries)}
 ${o.state==='待接单'?`<time data-until="${o.due}"></time> <small>接单截止 ${time(o.due)}</small>`:''}
 ${entries.filter(j=>j.reason).reverse().map(j=>`<p class="record"><b>${esc(j.actor)} · ${esc(j.event||j.state)}</b>　${esc(j.reason)}</p>`).join('')}
 <p class="next">${instruction(o,u)}</p>${controls(o,u)}
 <div class="net">${net}${delta}</div>${ledger(entries,u)}</article>`
}
function book(s){
 const sorted=[...s.orders].sort((a,b)=>rank(a)-rank(b))
 function rank(o){return waiting(o,s.u)?0:closed(o)?2:1}
 const current=sorted.find(o=>o.id===selected)||sorted[0]
 const menu=sorted.length>1?`<label class="picker">查看其他凭证<select id="picker">${sorted.map(o=>`<option value="${o.id}" ${current===o?'selected':''}>${waiting(o,s.u)?'待办 · ':''}${o.state} · ${esc(o.title)} · ${pts(o.fee)} 分 · ${o.id.slice(-5)}</option>`).join('')}</select></label>`:''
 return `<div id="activity"><div class="between"><h2>${s.review?'订单与流水':'我的担保凭证'} <small>${sorted.length} 笔</small></h2>${!s.review?'<a class="mobile" href="#compose">去发单 ↓</a>':''}</div>${menu}
 ${current?card(current,s):`<section class="empty"><h3>${s.review?'暂无待审订单':'还没有互助记录'}</h3>
 <p>${s.review?'有申诉时在这里核对交接说明与分录。':'请对方注册并告诉你同学号。收到邀请后，在消息中核对路线和冻结凭证。'}</p>
 <ol class="flow"><li>发起人先冻结感谢积分</li><li>顺路再接单，无需代付餐费</li><li>确认收妥后，接单人全额到账</li></ol>
 <small>交接有争议时暂停放款，由独立复核员处理。</small></section>`}</div>`
}
function screenView(s){
 return wallet(s)+`<div class="layout ${!s.review?'payer':''} ${s.orders.length?'active':''}"><div class="side">${s.review?limitsPanel(s):composer(s)}</div>${book(s)}</div>`
}
