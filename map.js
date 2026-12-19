'use strict'
// WGS84 local equirectangular projection. Only a manually chosen 0.001° grid cell is shared.
let pin=null
const pointLabel=p=>(p[0]/1000).toFixed(3)+'°, '+(p[1]/1000).toFixed(3)+'°'
function setPin(p){
 pin=p
 if(p)sessionStorage.setItem('pin-'+state.u,JSON.stringify(p))
 else sessionStorage.removeItem('pin-'+state.u)
 $('[name=agree]').checked=false
 showPin()
}
function showPin(){
 const box=$('#pinArea')
 if(box)box.innerHTML=btn('map',pin?'改选地图点':'地图选点','','text')+(pin?pointLabel(pin)+btn('unpin','移除','','text'):'可选 · 只标公共交接区域')
}
function openMap(order){
 let chosen=order?.point||pin,center=chosen?.slice()||[114305,30593],span=chosen?28:300
 // Coarse city reference labels only. Never interpreted as an address or a user position.
 const refs=[[11429,3055,'黄鹤楼'],[11430,3059,'江汉路'],[11436,3054,'武汉大学'],[11436,3056,'湖北省博物馆'],[11425,3062,'汉口站'],[11442,3061,'武汉站'],[11432,3053,'武昌站'],[11440,3056,'东湖'],[11428,3055,'长江大桥']]
 modal(`<div class="between"><h2>公开交接点</h2>${closeBtn()}</div>
 <small>本地经纬地图 · WGS84　上北下南，地标为手工概略标注，不作导航。</small>
 <svg id="geo" viewBox="0 0 520 286" tabindex="0" aria-label="经纬地图，方向键平移，回车选中心点"></svg>
 <div id="geoStatus" role="status"></div>
 <div class="tools"><button id="plus" aria-label="放大">＋</button><button id="minus" aria-label="缩小">−</button>
 <button id="locate" class="soft">定位到附近</button><button id="backPoint" class="soft">回到选点</button></div>
 <p id="mapNote">定位只在本机居中，精确位置不上传。可点击地图或手填经纬度。双方确认后按文字交接，定位不会结算。</p>
 ${order?'<p>发起人指定　'+esc(order.end)+'</p>':`<div class="pair"><label>经度<input id="lng" inputmode="decimal"><small class="issue" id="err-lng"></small></label><label>纬度<input id="lat" inputmode="decimal"><small class="issue" id="err-lat"></small></label></div>
 <button class="wide" id="applyPin">确认公开点 · 保留三位小数</button>`}`,'map')
 const svg=$('#geo'),note=$('#mapNote')
 const live=()=>svg.isConnected&&dialog.open
 const clamp=(x,limit)=>Math.min(limit,Math.max(-limit,x))
 let sx,sy
 function draw(){
  sx=520/span;sy=sx/Math.max(.08,Math.cos(center[1]*Math.PI/180000))
  const xy=([x,y])=>[260+(x-center[0])*sx,143-(y-center[1])*sy]
  let out=''
  const scale=span>150?50:span>60?20:span>24?10:span>10?5:1
  for(let i=-Math.ceil(span/scale);i<=Math.ceil(span/scale);i++){
   const x=Math.round(center[0]/scale)*scale+i*scale,y=Math.round(center[1]/scale)*scale+i*scale
   const [a,b]=xy([x,y])
   if(a>=42&&a<=465)out+=`<path class="axis" d="M${a} 0v286"/><text x="${a+2}" y="16">${(x/1000).toFixed(3)}</text>`
   if(b>=0&&b<=286)out+=`<path class="axis" d="M0 ${b}h520"/><text x="3" y="${b-4}">${(y/1000).toFixed(3)}</text>`
  }
  if(span>=90){
   const river=[[114212,30480],[114245,30518],[114277,30551],[114300,30569],[114318,30588],[114357,30623],[114413,30658],[114500,30690]]
   out+='<polyline points="'+river.map(p=>xy(p).join(',')).join(' ')+'" fill="none" stroke="#438eae" stroke-width="7" opacity=".7"/>'
   for(const [x,y,label] of refs){
    const [a,b]=xy([x*10,y*10])
    out+=`<circle class="place" cx="${a}" cy="${b}" r="3"/><text x="${a+4}" y="${b+(['长江大桥','东湖'].includes(label)?16:-5)}">${label}</text>`
   }
  }
  if(chosen){
   const [x,y]=xy(chosen)
   out+=`<circle class="dot" cx="${x}" cy="${y}" r="8"/>`
  }
  const km=span*.11132*Math.cos(center[1]*Math.PI/180000)/5
  svg.innerHTML=out+`<path stroke="currentColor" d="M250 143h20m-10-10v20M12 267v6h104v-6" fill="none"/><text x="17" y="264">约 ${km.toFixed(2)} km</text>`
  $('#geoStatus').textContent=chosen?'公开点　'+pointLabel(chosen):'尚未选点 · 当前中心 '+pointLabel(center)
  $('#backPoint').disabled=!chosen
 }
 function choose(p){
  if(order)return
  chosen=p
  for(const k of ['lng','lat']){$('#err-'+k).textContent='';$('#'+k).removeAttribute('aria-invalid')}
  $('#lng').value=(p[0]/1000).toFixed(3);$('#lat').value=(p[1]/1000).toFixed(3)
  draw()
 }
 svg.onclick=e=>{
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  if(pt.x<0||pt.x>520||pt.y<0||pt.y>286)return
  choose([clamp(Math.round(center[0]+(pt.x-260)/sx),180000),clamp(Math.round(center[1]-(pt.y-143)/sy),90000)])
 }
 svg.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();choose(center.slice());return}
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  const offset=Math.max(1,Math.round(span/10))
  center=[clamp(center[0]+offset*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),180000),clamp(center[1]+offset*((e.key==='ArrowUp')-(e.key==='ArrowDown')),90000)]
  draw()
 }
 $('#plus').onclick=()=>{span=Math.max(8,span/2);if(chosen)center=chosen.slice();draw()}
 $('#minus').onclick=()=>{span=Math.min(600,span*2);draw()}
 $('#backPoint').onclick=()=>{center=chosen.slice();draw()}
 $('#locate').onclick=()=>{
  const fallback='请改用地图点选或手填公共点。'
  if(!window.isSecureContext||!navigator.geolocation){note.textContent='定位需要本机安全页面与浏览器支持。'+fallback;return}
  if(!navigator.onLine){note.textContent='当前断网，定位服务可能不可用。'+fallback;return}
  note.textContent='正在请求一次定位，仅在本机居中…'
  navigator.geolocation.getCurrentPosition(pos=>{
   if(!live())return
   center=[Math.round(pos.coords.longitude*1000),Math.round(pos.coords.latitude*1000)]
   span=20;draw();note.textContent='已居中，未自动选点。仅选择公共区域，勿标注私人住所。'
  },err=>{if(live())note.textContent=(err.code===1?'定位权限被拒绝。':'暂时无法定位。')+fallback},{timeout:6500,enableHighAccuracy:false,maximumAge:0})
 }
 if(!order){
  if(chosen)choose(chosen)
  for(const k of ['lng','lat'])$('#'+k).oninput=()=>{
   $('#err-'+k).textContent='';$('#'+k).removeAttribute('aria-invalid')
   chosen=null;draw()
  }
  $('#applyPin').onclick=()=>{
   const fields=[$('#lng'),$('#lat')],values=fields.map(el=>el.value.trim())
   const invalid=values.map((x,i)=>!/^[-+]?\d{1,3}(\.\d+)?$/.test(x)||Math.abs(Number(x))>(i?90:180))
   invalid.forEach((bad,i)=>{
    fields[i].setAttribute('aria-invalid',String(bad))
    $('#err-'+fields[i].id).textContent=bad?(i?'纬度须为 −90 至 90。':'经度须为 −180 至 180。'):''
   })
   const bad=invalid.indexOf(true)
   if(bad>=0){note.textContent='经度范围 −180 至 180，纬度范围 −90 至 90。请点选或改正数值。';fields[bad].focus();return}
   setPin(values.map(x=>Math.round(Number(x)*1000)));dialog.close()
  }
 }
 draw()
}
