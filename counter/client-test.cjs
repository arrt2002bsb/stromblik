const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict')
const stored=new Map(),numbers=new Map(),requests=[]
const html=fs.readFileSync('index.html','utf8')
assert.ok(html.includes('src="visits.js?v=own1"'))
const add=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
let date='2026-12-20'
const element=()=>({children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},setAttribute(){},scrollIntoView(){}})
function run(){
 const ui={},$=id=>{assert.ok(html.includes('id="'+id+'"'));return ui[id]??=element()}
 vm.runInNewContext(fs.readFileSync('visits.js','utf8').replace(/const archive=.*?\r?\n/,'const archive={}\n'),{$,day:()=>date,fmt:d=>d,add,document:{createElement:element},navigator:{},AbortSignal,setInterval(){},localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},fetch:async (url,options)=>{
 requests.push(url)
 if(options.method==='POST'){
 const entry=numbers.get(date)||{date,visitors:0,views:0}
 entry.views++
 if(options.headers['X-Stromblik']==='first')entry.visitors++
 numbers.set(date,entry)
 return {ok:true,json:async()=>({date})}
 }
 return {ok:true,json:async()=>Array.from(numbers.values())} }})
 return ui
}
const tick=()=>new Promise(r=>setImmediate(r))
;(async()=>{
let ui=run();assert.equal(requests.length,0);ui.decline.onclick();await tick();assert.equal(requests.length,0)
ui=run();assert.equal(requests.length,0);ui.settings.onclick();ui.agree.onclick();await tick()
assert.match(ui.todayVisits.textContent,/1 besøgende · 1 side/)
ui=run();await tick();assert.match(ui.todayVisits.textContent,/1 besøgende · 2 side/)
date=add(date,8);ui=run();await tick();assert.match(ui.todayVisits.textContent,/1 besøgende · 1 side/)
ui.historyVisits.onclick();await tick();assert.equal(ui.visitRows.children.length,7)
ui.older.onclick();await tick();assert.equal(ui.visitRows.children.length,2)
assert.equal(ui.visitRows.children[1].children[2].textContent,'2')
ui.settings.onclick();assert.ok(!stored.has('stromblik.counted'))
const n=requests.length;ui=run();await tick();assert.equal(n,requests.length);console.log('OK')
})()


