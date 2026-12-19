'use strict'
const rules=(()=>{
 const pts=x=>(x/100).toFixed(2)
 const money=(v,top,label)=>{
  if(typeof v!=='string'||!v.trim())return '请填写'+label+'。'
  if(!/^\d{1,6}(\.\d{1,2})?$/.test(v)||Number(v)<=0)return '请输入大于 0 的积分，最多两位小数。'
  if(Math.round(Number(v)*100)>top)return label+'最高 '+pts(top)+' 分，请调低。'
 }
 function validate(p,s={}){
  const e={}
  const add=(k,msg)=>{if(msg)e[k]=msg}
  const words=(k,label,max=60)=>{
   const v=p[k]
   if(typeof v!=='string'||!v.trim())add(k,'请填写'+label+'。')
   else if(v.length>max||/\d{7}|https?:|@|[\u0000-\u001f]/i.test(v))add(k,'最多 '+max+' 字，请去掉联系方式、链接和换行。')
  }
  const user=(k,label,old=false)=>{
   const v=p[k]
   if(typeof v!=='string'||!v.trim())return add(k,'请输入'+label+'。')
   if(old&&['阿岚 · 求助人','小荷 · 接单人','复核员'].includes(v))return
   if(!/^[\u4e00-\u9fffA-Za-z0-9_-]{2,20}$/.test(v)||/\d{7}/.test(v))add(k,'用 2–20 位汉字、字母、短数字、下划线或短横线，不填联系方式。')
  }
  if(['login','register'].includes(p.op)){
   const reg=p.op==='register'
   user('name','同学号',!reg)
   if(reg&&/复核员|管理员|系统|^admin$|^reviewer$/i.test(p.name))add('name','此名称为系统保留，请另取同学号。')
   if(typeof p.code!=='string'||!p.code.trim())add('code','请输入密码。')
   else if(p.code.length>96||(reg&&p.code.trim().length<8))add('code','密码请使用 8–96 个字符。')
   if(reg&&(!p.again||p.again!==p.code))add('again','请再次输入相同的密码。')
  }else if(p.op==='create'){
   words('title','互助事项');words('start','公开取餐点',24);words('end','公开交接点',24)
   if(!e.start&&!e.end&&p.start.trim()===p.end.trim())add('end','交接点与取餐点相同，请重新填写。')
   user('peer','接单同学的同学号',true)
   if(p.peer===s.name)add('peer','不能邀请自己，请填写另一位已注册同学的同学号。')
   if(!['5','60','600','1800'].includes(p.ttl))add('ttl','请选择有效接单时限。')
   if(p.point!=null&&!validPoint(p.point))add('end','地图点无效，请重新选点或移除。')
   const {available,limits:l,used}=s
   add('fee',money(p.fee,l.single,'单笔积分'))
   if(!e.fee){
    const fee=Math.round(Number(p.fee)*100),left=Math.max(0,l.daily-used)
    const reasons=[]
    if(fee>available)reasons.push('余额不足，可用 '+pts(available)+' 分，请调低或等退款')
    if(fee>left)reasons.push('今日额度仅余 '+pts(left)+' 分，请调低或明日再试')
    add('fee',reasons.join('。'))
   }
   if(p.agree!==true)add('agree','请先核对路线和冻结金额，再勾选同意。')
   if(p.available!==available)add('agree','余额已变，请同步并重新核对冻结金额。')
  }else if(p.op==='limits'){
   add('single',money(p.single,5000,'单笔上限'));add('daily',money(p.daily,1000000,'每日上限'))
  }else if(['deliver','dispute','supplement','release','refund'].includes(p.op)){
   words('reason',({deliver:'送达说明',dispute:'争议理由',supplement:'补充说明'})[p.op]||'裁决依据')
   if(p.op==='dispute'&&e.reason){e.disputeNote=e.reason;delete e.reason}
  }
  return e
 }
 function validPoint(v){
  return Array.isArray(v)&&v.length===2&&v.every((x,i)=>Number.isInteger(x)&&Math.abs(x)<=(i?90000:180000))
 }
 return {validate,validPoint}
})()
if(typeof module!=='undefined')module.exports=rules
