'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const {root,file}=require('./config.cjs')
fs.mkdirSync(root,{recursive:true})
const db=new DatabaseSync(file)
const run=(q,...a)=>db.prepare(q).run(...a),one=(q,...a)=>db.prepare(q).get(...a),rows=(q,...a)=>db.prepare(q).all(...a)
db.exec(`pragma busy_timeout=5000;pragma journal_mode=WAL;
CREATE TABLE IF NOT EXISTS members(who INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,digest BLOB);
CREATE TABLE IF NOT EXISTS member_sessions(hash TEXT PRIMARY KEY,who INTEGER,until INTEGER);
CREATE TABLE IF NOT EXISTS receipts(mid TEXT PRIMARY KEY,who INTEGER,digest TEXT,result TEXT);
CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY,at INTEGER,who INTEGER,op TEXT,mid TEXT);
CREATE TABLE IF NOT EXISTS balances(who INTEGER PRIMARY KEY,opening INTEGER NOT NULL,available INTEGER NOT NULL,held INTEGER NOT NULL);
`)
for(const t of ['wallet','orders','limits','journal','inbox'])db.exec('CREATE TABLE IF NOT EXISTS '+t+'(k TEXT PRIMARY KEY,body TEXT NOT NULL)')
const all=t=>rows('SELECT body FROM '+t+' ORDER BY rowid DESC').map(r=>JSON.parse(r.body))
const get=(t,id)=>JSON.parse(one('SELECT body FROM '+t+' WHERE k=?',String(id))?.body||'null')
const put=(t,id,v)=>{run('INSERT INTO '+t+' VALUES(?,?) ON CONFLICT(k) DO UPDATE SET body=excluded.body',String(id),JSON.stringify(v));return v}
const uid=()=>crypto.randomUUID().replaceAll('-','').slice(0,16)
const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
function check(ok,msg='当前身份或状态不能执行此操作',fields){
 if(!ok)throw Object.assign(new Error(msg),{expected:true,fields})
}
function transact(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}
}
transact(()=>{
 if(!get('limits',0))put('limits',0,{single:5000,daily:8000})
 const old=get('wallet',0)
 if(old&&!one('SELECT 1 FROM balances WHERE who=0')){
  run('INSERT INTO balances VALUES(0,10000,?,?)',old[0],old[1])
  run('INSERT INTO balances VALUES(1,2000,?,0)',old[2])
  for(const o of all('orders'))put('orders',o.id,{...o,payer:0,helper:1,revision:o.revision||0})
 }
 db.exec('PRAGMA user_version=3')
})
module.exports={db,run,rows,one,all,get,put,uid,hash,check,transact}
