'use strict'
const crypto=require('node:crypto')
const {run,one,hash,check}=require('./storage.cjs')
const {validate}=require('./rules.js')
const attempts=new Map()
function insert(who,name,password){
 const salt=crypto.randomBytes(16).toString('hex')
 run('INSERT INTO members VALUES(?,?,?,?)',who,name,salt,crypto.scryptSync(password,salt,32))
}
function reviewer(password){
 if(!password||one('SELECT who FROM members WHERE who=2'))return
 check(password.trim().length>=12&&password.length<=96,'复核密码需 12–96 位')
 insert(2,'复核员',password)
}
function auth(p,now){
 const errors=validate(p)
 if(Object.keys(errors).length)check(false,'请修正登录信息。',errors)
 let member=one('SELECT * FROM members WHERE name=?',p.name)
 if(p.op==='register'){
  check(!member,'此同学号已经注册。',{name:'已被使用，请换一个同学号或登录。'})
  const who=one('SELECT max(2,coalesce(max(who),2))+1 AS id FROM members').id
  insert(who,p.name,p.code)
  run('INSERT INTO balances VALUES(?,10000,10000,0)',who)
  member={who}
 }else{
  const recent=(attempts.get(p.name)||[]).filter(x=>now-x<30000)
  check(recent.length<6,'尝试次数过多，请 30 秒后重试。',{code:'请 30 秒后重新输入。'})
  const digest=crypto.scryptSync(p.code,member?.salt||'unregistered',32)
  if(!member||!crypto.timingSafeEqual(member.digest,digest)){
   attempts.set(p.name,[...recent,now])
   check(false,'同学号或密码不匹配。',{code:'请核对同学号和密码后重试。'})
  }
  attempts.delete(p.name)
 }
 const token=crypto.randomBytes(24).toString('hex')
 run('DELETE FROM member_sessions WHERE until<=?',now)
 run('INSERT INTO member_sessions VALUES(?,?,?)',hash(token),member.who,now+28800000)
 return {token}
}
module.exports={auth,reviewer}
