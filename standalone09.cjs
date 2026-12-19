'use strict'
// Copy only the release files, then start Windows scripts on a checked, unused local port.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite'),{spawnSync}=require('node:child_process'),{randomUUID,scryptSync}=require('node:crypto')
const {once}=require('node:events')
const release=['config.cjs','storage.cjs','server.cjs','logic.cjs','accounts.cjs','rules.js','view.js','map.js','app.js','home.html','style09.css','启动.cmd','停止.cmd','设置复核员.ps1']
const dir=fs.mkdtempSync(path.join(__dirname,'.release13-')),root=path.join(dir,'data')
const port='28113',url='http://127.0.0.1:'+port,file=path.join(root,'orders.sqlite')
const pid=path.join(root,'tt13-'+port+'.pid'),secret=randomUUID(),pw=randomUUID()
const env={...process.env,TUNTUN_DATA:root,TUNTUN_PORT:port,TUNTUN_HEADLESS:'1',TUNTUN_REVIEW_PASSWORD:secret}
delete env.NODE_PATH
const command=cmd=>{
 const p=spawnSync(process.env.ComSpec,['/d','/c',cmd],{cwd:dir,env,windowsHide:true,timeout:25000,encoding:'utf8'})
 if(p.status!==0)throw Error(cmd+' failed '+p.stderr.slice(0,500))
}
const stop=()=>{if(fs.existsSync(pid))command('停止.cmd');assert(!fs.existsSync(pid),'独立端口未关闭')}
async function api(p,token=''){
 const r=await fetch(url+'/api',{method:'POST',headers:{origin:url,'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify(p)})
 assert.equal(r.status,200,p.op+' 请求失败');return r.json()
}
async function main(){
 const free=net.createServer()
 free.listen(+port,'127.0.0.1');await once(free,'listening');free.close();await once(free,'close')
 fs.mkdirSync(root)
 for(const f of release)fs.copyFileSync(path.join(__dirname,f),path.join(dir,f))
 command('启动.cmd')
 assert(fs.existsSync(pid))
 assert.equal(await(await fetch(url+'/version')).text(),'tuntun13-09')
 const html=await(await fetch(url)).text()
 assert(!/8611|演示|演练|角色选择|#role/.test(html))
 for(const link of html.matchAll(/(?:href|src)="(\/[^"]+)"/g))assert.equal((await fetch(url+link[1])).status,200)
 assert.notEqual((await fetch(url+'/accounts')).status,200)
 const {token}=await api({op:'register',name:'岸边来信',code:pw,again:pw})
 await api({op:'register',name:'路过食堂',code:pw,again:pw})
 const {id}=await api({op:'create',peer:'路过食堂',title:'取餐',start:'食堂',end:'公共广场',fee:'5',ttl:'5',available:10000,agree:true,mid:randomUUID()},token)
 const state=await api({op:'state'},token)
 assert.equal(state.held,500)
 stop()
 const backup=path.join(dir,'copy')
 fs.cpSync(root,backup,{recursive:true})
 await new Promise(r=>setTimeout(r,5300))
 env.TUNTUN_DATA=backup
 // Use a restored file set in the isolated directory, retaining the original as evidence until cleanup.
 fs.renameSync(root,path.join(dir,'first'))
 fs.renameSync(backup,root)
 env.TUNTUN_DATA=root
 command('启动.cmd')
 const restored=await api({op:'state'},token)
 assert.equal(restored.orders[0].id,id);assert.equal(restored.orders[0].state,'超时退回')
 assert(restored.balanced&&restored.available===10000&&restored.held===0)
 stop()
 fs.renameSync(root,path.join(dir,'restore'))
 fs.mkdirSync(root)
 const s=JSON.parse(fs.readFileSync(path.join(__dirname,'逐单对账.json'),'utf8'))
 const db=new DatabaseSync(file)
 for(const t of ['orders','wallet','limits','journal']){
  db.exec('CREATE TABLE '+t+'(k text primary key,body text not null)')
  const insert=db.prepare('INSERT INTO '+t+' VALUES(?,?)')
  if(t==='orders')for(const {receipt,...o} of [...s.orders].reverse())insert.run(o.id,JSON.stringify(o))
  else if(t==='journal')[...s.journal].reverse().forEach((j,i)=>insert.run(String(i),JSON.stringify(j)))
  else insert.run('0',JSON.stringify(s[t]))
 }
 db.exec('CREATE TABLE members(who INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,digest BLOB)')
 s.users.forEach((name,i)=>{const salt=randomUUID();db.prepare('INSERT INTO members VALUES(?,?,?,?)').run(i,name,salt,scryptSync(i===2?secret:pw,salt,32))})
 db.close()
 command('启动.cmd')
 for(let i=0;i<3;i++){
  const r=await api({op:'login',name:s.users[i],code:i===2?secret:pw})
  const data=await api({op:'state'},r.token)
  assert(data.balanced)
  assert.equal(data.journal.length,s.journal.length)
  assert.equal(data.orders.length,s.orders.length)
  if(i!==2)assert.equal(data.available,s.wallet[i*2])
 }
 const newUser=await api({op:'register',name:'新加入的同学',code:pw,again:pw})
 assert.equal((await api({op:'state'},newUser.token)).orders.length,0)
 stop()
 const report={time:new Date().toISOString(),port,release,cleanStart:'空库双击脚本无界面启动、静态资源、禁止账号列表、注册与冻结通过',recovery:'从关停后整库副本重新启动，逾期订单原号自动补退，100 可用、0 冻结，流水相符',legacy:'仅用旧版快照和临时凭据模拟旧库。三身份登录，4 单 14 条流水及历史余额保留。新账号看不到旧单。',stop:'本次独立实例已关闭'}
 const out=path.join(__dirname,'验证截图','09-独立工程')
 fs.mkdirSync(out,{recursive:true})
 fs.writeFileSync(path.join(out,'独立启动-'+Date.now()+'.json'),JSON.stringify(report,null,2))
 console.log(report)
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>{
 if(fs.existsSync(pid))stop()
 if(path.dirname(fs.realpathSync(dir))===fs.realpathSync(__dirname)&&path.basename(dir).startsWith('.release13-')&&!fs.existsSync(pid))
  fs.rmSync(dir,{recursive:true,maxRetries:3})
})
