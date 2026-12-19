'use strict'
const fs=require('node:fs'),path=require('node:path')
const {port,host}=require('./config.cjs')
const {transact,check,one,run,hash}=require('./storage.cjs')
const {auth,reviewer}=require('./accounts.cjs')
const app=require('./logic.cjs'),json=JSON.stringify
transact(()=>reviewer(process.env.TUNTUN_REVIEW_PASSWORD))
delete process.env.TUNTUN_REVIEW_PASSWORD
const tick=()=>transact(()=>app.tick(Date.now()))
tick()
setInterval(()=>{try{tick()}catch{console.error('定时对账未完成，请检查本机数据库。')}},500).unref()
function api(p,token){
 const now=Date.now()
 if(['register','login'].includes(p.op))return auth(p,now)
 const a=one('select who from member_sessions where hash=? and until>?',hash(token),now)
 check(a,'会话已失效，请重新登录')
 const u=a.who
 if(p.op==='logout'){run('delete from member_sessions where hash=?',hash(token));return {}}
 if(p.op==='state')return {now,...app.view(u,now)}
 check(typeof p.mid==='string'&&/^[a-zA-Z0-9-]{6,80}$/.test(p.mid)&&/^[a-zA-Z]{2,20}$/.test(p.op),'需要合法消息编号和操作')
 const old=one('select * from receipts where mid=?',p.mid),digest=hash(json(p))
 if(old){check(old.who===u&&old.digest===digest,'消息编号已使用');return JSON.parse(old.result)}
 if(!['read','limits'].includes(p.op))check(app.reconcile().balanced,'流水与余额不符，已暂停记账。请联系复核员核对备份。')
 const v=app.act(u,p,now)||{ok:true}
 run('insert into receipts values(?,?,?,?)',p.mid,u,digest,json(v))
 run('insert into audit(at,who,op,mid) values(?,?,?,?)',now,u,p.op,p.mid)
 return v
}
const types={'/':'home.html','/app.js':'app.js','/view.js':'view.js','/style09.css':'style09.css','/rules.js':'rules.js','/map.js':'map.js'}
require('node:http').createServer(async(req,res)=>{
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'")
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
   const h=req.headers.host
   check(['127.0.0.1:'+port,'localhost:'+port].includes(h))
   if(req.method==='GET'){
    if(req.url==='/health')return res.end('tuntun13-ready')
    if(req.url==='/version')return res.end('tuntun13-09')
    check(Object.hasOwn(types,req.url))
    const f=types[req.url]
    res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[f.split('.')[1]]+'; charset=utf-8')
    return res.end(fs.readFileSync(path.join(__dirname,f)))
   }
   check(req.method==='POST'&&req.url==='/api'&&req.headers.origin==='http://'+h&&req.headers['content-type']==='application/json')
   let raw='';req.setEncoding('utf8');for await(const piece of req){raw+=piece;check(raw.length<=24000)}
   const p=JSON.parse(raw);check(p&&typeof p.op==='string','请求内容有误。');tick()
   res.end(json(transact(()=>api(p,req.headers['x-sandbox']||''))))
 }catch(e){if(!e.expected)console.error(e.code||e.name);res.writeHead(e.message.includes('重新登录')?401:400);res.end(json({error:e.expected?e.message:'服务暂时不可用，请保留输入，稍后重试。',fields:e.fields}))}
}).listen(port,host,()=>console.log('http://127.0.0.1:'+port))
