(()=>{
 const first='2026-12-20',prefix='stromblik-40afcc1-',choice='stromblik.stats',seen='stromblik.counted'
 const base='https://countapi.mileshilliard.com/api/v1/'
 const read=k=>{try{return localStorage.getItem(k)}catch{return null}}
 function save(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch{return false}}
 let end=day(),generation=0,expanded=false,counted=false,loading=Promise.resolve()
 const request=async(action,type,date)=>{
  const response=await fetch(base+action+'/'+prefix+type+'-'+date,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)})
  const data=await response.json()
  if(action==='get'&&response.status===404&&data.error==='Key not found')return 0
  if(!response.ok||!/^\d+$/.test(String(data.value))||!Number.isSafeInteger(+data.value))throw Error()
  return Number(data.value)
 }
 const show=n=>n==null?'–':n.toLocaleString('da-DK')
 async function render(){
  const id=++generation
  if(!expanded&&read(choice)!=='yes')return
  const now=day()
  if(!expanded)end=now
  $('older').disabled=add(end,-7)<first
  $('newer').disabled=end>=now
  $('visitMessage').textContent='Henter tal …'
  $('visitRows').replaceChildren()
  await loading
  if(id!==generation)return
  let failed=false
  const get=async(t,d)=>{try{return await request('get',t,d)}catch{failed=true;return null}}
  const dates=[now]
  if(expanded)for(let i=0;i<7;i++){
   const d=add(end,-i)
   if(d>=first&&d!==now)dates.push(d)
  }
  const numbers=new Map()
  for(const d of dates){
   if(id!==generation)return
   const values=await Promise.all([get('visitors',d),get('views',d)])
   if(id!==generation)return
   numbers.set(d,values)
   if(d===now)$('todayVisits').textContent=show(values[0])+' besøgende · '+show(values[1])+' sidevisninger i dag'
  }
  if(expanded)for(const [d,values] of numbers){
   if(d>end||d<add(end,-6))continue
   const tr=document.createElement('tr')
   for(const v of [fmt(d,{day:'2-digit',month:'2-digit',year:'numeric'}),...values.map(show)]){
    const td=document.createElement('td');td.textContent=v;tr.append(td)
   }
   $('visitRows').append(tr)
  }
  $('visitMessage').textContent=failed?'Nogle tal kunne ikke hentes. De vises med en streg.':''
 }
 async function count(){
  if(counted||read(choice)!=='yes')return
  counted=true
  const date=day()
  async function record(){
   if(read(choice)!=='yes')return
   await request('hit','views',date)
   if(read(choice)==='yes'&&read(seen)!==date){
    await request('hit','visitors',date)
    if(read(choice)==='yes')save(seen,date)
   }
  }
  try{
   if(navigator.locks)await navigator.locks.request(seen,record)
   else await record()
  }catch{$('countError').textContent='Dit besøg kunne ikke registreres fuldt ud.'}
 }
 function init(){
  const allowed=read(choice)==='yes'
  $('permission').hidden=!!read(choice)
  $('settings').textContent=allowed?'Træk samtykke tilbage':'Vælg statistik'
  if(allowed){loading=count();render()}
 }
 function decide(value){
  if(!save(choice,value))$('countError').textContent='Browseren kan ikke gemme valget. Dit besøg tælles ikke.'
  if(value==='no')save(seen,null)
  init()
  $('permission').hidden=true
 }
 $('agree').onclick=()=>decide('yes')
 $('decline').onclick=()=>decide('no')
 $('settings').onclick=()=>{
  if(read(choice)==='yes'){decide('no');$('countError').textContent='Samtykke trukket tilbage.'}
  else{$('permission').hidden=false;$('permission').scrollIntoView({block:'center'})}
 }
 $('historyVisits').onclick=()=>{
  expanded=!expanded
  $('visitTable').hidden=!expanded
  $('historyVisits').setAttribute('aria-expanded',String(expanded))
  $('historyVisits').textContent=expanded?'Skjul historik':'Vis besøgshistorik'
  end=day()
  if(expanded)render()
  else{generation++;$('visitMessage').textContent=''}
 }
 $('older').onclick=()=>{end=add(end,-7);render()}
 $('newer').onclick=()=>{end=add(end,7);if(end>day())end=day();render()}
 $('reloadCounts').onclick=()=>render()
 let last=day()
 setInterval(()=>{
  if(last!==day()){
   if(end===last)end=day()
   last=day()
   $('todayVisits').textContent=''
  }
  if(!document.hidden&&(expanded||read(choice)==='yes'))render()
 },300000)
 init()
})()
