'use strict'
const path=require('node:path')
const root=path.resolve(process.env.TUNTUN_DATA||path.join(process.env.LOCALAPPDATA||__dirname,'Tuntun13'))
const port=Number(process.env.TUNTUN_PORT||8613)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('请检查 TUNTUN_PORT')
module.exports={root,port,host:'127.0.0.1',file:path.join(root,'orders.sqlite')}
