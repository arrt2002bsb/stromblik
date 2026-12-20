const $=id=>document.getElementById(id), zone='Europe/Copenhagen'
const fmt=(d,o,l='da-DK')=>new Intl.DateTimeFormat(l,{timeZone:zone,...o}).format(new Date(d))
const day=()=>fmt(Date.now(),{year:'numeric',month:'2-digit',day:'2-digit'},'sv-SE')
const add=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const title=d=>fmt(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(/^./,s=>s.toUpperCase())
const num=n=>n.toFixed(2).replace('.',','), avg=a=>a.reduce((s,x)=>s+x.v,0)/a.length
let today=day(),tab=0,week=0,list=0,seq=0,rows=[],all=[],stamp='',cache=new Map()
$('pick').value=add(today,-1)
function select(id,n){Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===n))}
for(const id of ['days','mode','range'])Array.from($(id).children).forEach((b,i)=>b.onclick=()=>{
 if(id==='mode'){list=i;draw();return}
 if(id==='days')tab=i;else week=i
 load()
})
function setHistoryDate(date){
 $('pick').value=date && date<today ? date : add(today,-1)
 return load()
}
$('pick').onchange=()=>setHistoryDate($('pick').value)
$('prevDay').onclick=()=>setHistoryDate(add($('pick').value||today,-1))
$('nextDay').onclick=()=>setHistoryDate(add($('pick').value||today,1))
async function get(d){
 if(cache.has(d))return cache.get(d)
 const r=await fetch('https://www.elprisenligenu.dk/api/v1/prices/'+d.replace('-','/')+'_DK2.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)})
 if(r.status===404)throw Error('missing')
 if(!r.ok)throw Error()
 const payload=await r.json()
 const validTime=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):00:00(?:Z|[+-]\d{2}:\d{2})$/.test(s)
 if(!Array.isArray(payload)||payload.some(x=>!validTime(x.time_start)||!validTime(x.time_end)||!x.time_start.startsWith(d+'T')||!Number.isFinite(x.DKK_per_kWh)||Math.abs(x.DKK_per_kWh)>10000))throw Error('Ugyldige prisdata')
 const a=payload.map(x=>({start:Date.parse(x.time_start),end:Date.parse(x.time_end),v:x.DKK_per_kWh,t:x.time_start.slice(11,13),name:x.time_start.slice(11,16)+'–'+x.time_end.slice(11,16)})).sort((x,y)=>x.start-y.start)
 if(a.length<23||a.length>25||a[0].t!=='00'||a.at(-1).name.slice(-5)!=='00:00'||a.some((x,i)=>!Number.isFinite(x.v)||x.end-x.start!==3600000||(i&&a[i-1].end!==x.start)))throw Error()
 if(a.length===25)a.filter(x=>x.t==='02').forEach((x,i)=>x.name+=i?' (vintertid)':' (sommertid)')
 cache.set(d,a);return a
}

const rates={
 2026:[[11.53,34.60,103.80,17.30,44.98],[10.62,31.85,95.56,15.93,41.41]],
 2027:[[12.33,37,110.99,18.50,48.09],[11.59,34.78,104.34,17.39,45.21]]
}
let fees=true,network=0
try{fees=localStorage.getItem('fees')!=='false';network=Number(localStorage.getItem('network')==='1')}catch{}
function priced(x,d){
 if(!fees)return x
 const h=Number(x.t),month=Number(d.slice(5,7)),summer=month>=4&&month<=9
 const year=d>='2027-01-01'?2027:2026
 const band=h<6?0:(summer?3:1)+Number(h>=17&&h<21)
 const tariff=rates[year][network][band]
 return {...x,v:(x.v+(0.8+(year===2027?10.5:11.5)+tariff)/100)*1.25}
}
function switchPrices(){
 try{localStorage.setItem('fees',fees);localStorage.setItem('network',network)}catch{}
 load()
}
$('fees').onclick=()=>{fees=!fees;switchPrices()}
Array.from($('network').children).forEach((b,i)=>b.onclick=()=>{network=i;switchPrices()})
let searchId=0,searchMinute=-1,retryAt=0
const clockTime=t=>fmt(t,{hour:'2-digit',minute:'2-digit'}).replace('.',':')
function minimum(hours,start,end){
 return hours.filter(x=>x.end>start&&x.start<end)
  .reduce((a,x)=>!a||x.v<a.v?x:a,null)
}
function dishwasherTimer(now,best,midnight){
 const delay=Math.max(0,Math.ceil((best.start-now)/3600000))
 if(!delay)return 'Start opvaskemaskinen nu (0 timer).'
 const when=now+delay*3600000
 const date=when>=midnight?'i morgen ':''
 return 'Sæt opvaskemaskinens timer på '+delay+(delay===1?' time':' timer')+' · Start '+date+'kl. '+clockTime(when)
}
async function findBest(){
 const id=++searchId
 if(tab!==0||$('results').hidden)return
 const start=Date.now(),end=start+12*3600000,midnight=all.at(-1).end
 searchMinute=Math.floor(start/60000)
 let hours=all,missing=''
 if(end>midnight){
  const tomorrow=add(today,1)
  if(!cache.has(tomorrow)&&start>=retryAt){
   $('best').textContent='Henter morgendagens priser …'
   try{await get(tomorrow)}
   catch{retryAt=Date.now()+300000}
  }
  if(id!==searchId)return
  if(cache.has(tomorrow))hours=hours.concat(cache.get(tomorrow).map(x=>priced(x,tomorrow)))
  else missing='Kun priser frem til midnat er med. Morgendagens priser mangler. Vi tjekker automatisk igen.'
 }
 const best=minimum(hours,start,end)
 if(!best){$('best').textContent='Ingen tilgængelige priser i perioden.';return}
 const from=best.start<=start?'Nu':(best.start>=midnight?'I morgen':'I dag')+' kl. '+clockTime(best.start)
 const until=clockTime(Math.min(best.end,end))
 const dst=best.name.match(/\(.*\)/)?.[0]||''
 const basis=fees?'Inkl. moms, elafgift og tariffer':'Spotpris'
 $('best').innerHTML='<div class="row"><b></b><strong></strong></div><div class="timer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span></span></div><p></p>'
 $('best').querySelector('.timer span').textContent=dishwasherTimer(start,best,midnight)
 $('best').querySelector('b').textContent=from+' – '+until+' '+dst
 $('best').querySelector('strong').textContent=num(best.v)+' kr./kWh'
 $('best').querySelector('p').textContent=basis+' · '+(missing||'Fra nu til '+(end>=midnight?'i morgen ':'')+'kl. '+clockTime(end))
}
async function load(){
 searchId++
 $('finder').hidden=tab!==0
 if(tab===0)$('best').textContent='Henter priser …'
 const token=++seq,h=tab===2,w=h&&week,d=h?$('pick').value:add(today,tab)
 $('fees').setAttribute('aria-checked',String(fees))
 $('company').hidden=!fees;select('network',network)
 $('unit').textContent=fees?'Anslået pris i kr./kWh':'Spotpris i kr./kWh'
 $('basis').textContent=fees?'Inkl. moms, elafgift og tariffer · Uden abonnement og leverandørtillæg':'Spotpris uden moms, afgifter og tariffer'
 const old=add(d,w?-6:0)<'2026-04-01'
 $('warning').hidden=!fees||(!old&&d<'2028-01-01')
 $('warning').textContent=old?'Før 1. april 2026 vises historiske spotpriser med tillæg fra april 2026 til sammenligning.':'Fra 2028 bruges 2027-satser som skøn.'
 $('pick').max=add(today,-1);$('history').hidden=!h;select('days',tab);select('range',week)
 $('nextDay').disabled=$('pick').value>=$('pick').max
 $('pick').setAttribute('aria-label',w?'Ugens slutdato':'Valgt dato')
 $('date').textContent=w?title(add(d,-6))+' – '+title(d):title(d)
 $('results').hidden=true;$('notice').hidden=false;$('notice').textContent='Henter priser …'
 $('label').textContent=tab===0?'Elpris lige nu':'Gennemsnitspris';$('value').innerHTML='<strong>–</strong>';$('period').textContent=''
 try{
 const days=Array.from({length:w?7:1},(_,i)=>add(d,w?i-6:0)),data=(await Promise.all(days.map(get))).map((hours,i)=>hours.map(x=>priced(x,days[i])))
 if(token!==seq)return
 all=data.flat();rows=w?data.map((a,i)=>({v:avg(a),t:fmt(days[i],{day:'numeric',month:'numeric'}),name:title(days[i])})):all
 $('notice').hidden=true;$('results').hidden=false;draw()
 if(tab===0)findBest()
 }catch(e){
 if(token!==seq)return
 if(tab===0)$('best').textContent='Kan ikke beregne den billigste pris lige nu.'
 const pending=tab===1&&e.message==='missing'
 $('notice').innerHTML=(pending?'Morgendagens priser er endnu ikke klar. Siden tjekker igen om fem minutter.':e.message==='missing'?'Der mangler priser for den valgte periode. Vælg en anden dato.':'Kunne ikke hente alle priser. Tjek forbindelsen og prøv igen.')+'<button>Prøv igen</button>'
 $('notice').querySelector('button').onclick=load
 }
}
function draw(){
 const w=tab===2&&week, now=rows.find(x=>x.start<=Date.now()&&Date.now()<x.end),mean=avg(all)
 select('mode',list)
 $('heading').textContent=w?'Pris pr. dag':'Timepriser'
 $('label').innerHTML=now?'<i></i> Elpris lige nu':'Gennemsnitspris'
 $('value').innerHTML='<strong>'+num(now?now.v:mean)+'</strong><b>kr./kWh</b>'
 $('period').textContent=now?'Kl. '+now.name:w?'7 dage':title(tab===2?$('pick').value:add(today,tab))
 const sorted=[...rows].sort((a,b)=>a.v-b.v)
 $('stats').innerHTML=[[w?'Billigste dag':'Billigste time',sorted[0]],['Gennemsnit',{v:mean,name:w?'7 dage':all.length+' timer'}],[w?'Dyreste dag':'Dyreste time',sorted.at(-1)]].map(([label,x])=>'<div><p>'+label+'</p><b>'+num(x.v)+'</b> <span>kr./kWh</span><p>'+(w&&x.t?x.t:x.name)+'</p></div>').join('')
 if(list){$('view').innerHTML='<table><tr><th>'+(w?'Dato':'Tid')+'</th><th>kr./kWh</th></tr>'+rows.map(x=>'<tr><td>'+x.name+(x===now?' · Nu':'')+'</td><td>'+num(x.v)+'</td></tr>').join('')+'</table>';return}
 const low=Math.min(0,sorted[0].v),high=Math.max(0,sorted.at(-1).v),raw=(high-low||1)/5,base=10**Math.floor(Math.log10(raw)),step=[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base>=raw)*base
 const min=Math.floor(low/step),max=Math.ceil(high/step)||1,pos=v=>100*(v/step-min)/(max-min)
 let grid=''
 for(let i=min;i<=max;i++)grid+='<div class="line" style="bottom:'+pos(i*step)+'%"><span>'+num(i*step)+'</span></div>'
 $('view').innerHTML='<div id="plot" class="'+(w?'week':'')+'">'+grid+'<div class="cols">'+rows.map(x=>{
 const info=x.name+' · '+num(x.v)+' kr./kWh'
 return '<button class="col" aria-label="'+info+'"><div class="bar '+(x===now?'current':'')+'" style="bottom:'+pos(Math.min(x.v,0))+'%;height:'+Math.max(.5,Math.abs(pos(x.v)-pos(0)))+'%">'+(x===now?'<em>Nu</em>':'')+'<span class="tip">'+info+'</span></div><span class="tick">'+x.t+'</span></button>'
 }).join('')+'</div></div>'
}
function refresh(){
 let next=day(),hour=Math.floor(Date.now()/3600000)
 if(next!==today){today=next;if(tab!==2)tab=0;load()}
 else if(stamp!==hour&&tab===0&&!$('results').hidden)draw()
 stamp=hour
 if(tab===0&&!$('results').hidden&&searchMinute!==Math.floor(Date.now()/60000))findBest()
}
stamp=Math.floor(Date.now()/3600000);load();setInterval(refresh,15000);document.addEventListener('visibilitychange',refresh)
setInterval(()=>{if(!$('notice').hidden)load()},300000)




$('about').onclick=()=>document.querySelector('dialog').showModal()
