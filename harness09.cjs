'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {spawn}=require('node:child_process'),{once}=require('node:events'),{randomUUID}=require('node:crypto')
const {chromium}=require('playwright')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function run(task,{port=28113,seed}={}){
 const dir=fs.mkdtempSync(path.join(__dirname,'.trial13-')),file=path.join(dir,'orders.sqlite')
 const origin='http://127.0.0.1:'+port,password=randomUUID(),reviewPassword=randomUUID()
 const errors=[],env={...process.env,TUNTUN_DATA:dir,TUNTUN_PORT:String(port),TUNTUN_REVIEW_PASSWORD:reviewPassword,TUNTUN_HEADLESS:'1'}
 let browser,proc
 async function stop(){
  if(proc&&proc.exitCode===null&&proc.signalCode===null){
   const exit=once(proc,'exit');proc.kill();await exit
  }
 }
 async function restart(){
  await stop()
  proc=spawn(process.execPath,['server.cjs'],{cwd:__dirname,env,windowsHide:true})
  proc.stderr.on('data',b=>process.stderr.write(b))
  await new Promise((resolve,reject)=>{
   proc.once('exit',()=>reject(Error('独立服务未启动，请检查端口。')))
   proc.stdout.on('data',b=>{if(b.toString().includes(origin))resolve()})
  })
 }
 const page=async(width=1280,colorScheme='light',height=width<600?850:720)=>{
  const p=await browser.newPage({viewport:{width,height},colorScheme,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>{errors.push(e.message);console.error('页面异常',e.message)})
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await p.goto(origin)
  return p
 }
 async function post(body,token=''){
  const res=await fetch(origin+'/api',{method:'POST',headers:{origin,'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify(body)})
  const result=await res.json()
  return {...result,status:res.status}
 }
 const member=async name=>{
  const r=await post({op:'register',name,code:password,again:password})
  assert.equal(r.status,200,r.error);return r.token
 }
 const login=async(p,name,pw=password)=>{
  await fill(p,'name',name);await fill(p,'code',pw);await p.click('#login [type=submit]')
  await p.waitForSelector('.wallet')
 }
 try{
  if(seed)seed(file)
  await restart()
  browser=await chromium.launch({channel:'msedge',headless:true})
  await task({dir,file,env,origin,password,reviewPassword,page,post,member,login,restart,stop,browser,errors})
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  await stop()
  if(path.dirname(fs.realpathSync(dir))===fs.realpathSync(__dirname)&&path.basename(dir).startsWith('.trial13-'))
   fs.rmSync(dir,{recursive:true,maxRetries:4})
 }
}
const click=(p,a)=>p.click('[data-a="'+a+'"]'),fill=(p,k,v)=>p.fill('[name="'+k+'"]',v)
const see=(p,v)=>p.getByText(v,{exact:false}).first().waitFor()
const token=p=>p.evaluate(()=>sessionStorage.getItem('t13-session'))
const orderFields={peer:'松果同学',title:'顺路带一份热干面',start:'一食堂取餐台',end:'图书馆南门',fee:'8'}
async function compose(p,extra={}){
 for(const [k,v] of Object.entries({...orderFields,...extra}))await fill(p,k,v)
 await p.check('[name=agree]')
}
module.exports={run,click,fill,wait,see,token,compose,orderFields}
