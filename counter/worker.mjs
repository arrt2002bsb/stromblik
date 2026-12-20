import {DurableObject} from 'cloudflare:workers'

const origin='https://arrt2002bsb.github.io'
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Copenhagen',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'X-Stromblik','Access-Control-Allow-Methods':'GET, POST','Access-Control-Max-Age':'3600','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
const reply=(data,status=200)=>Response.json(data,{headers,status})

export class DailyCounts extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.db=ctx.storage.sql
  this.db.exec('CREATE TABLE IF NOT EXISTS daily(date TEXT PRIMARY KEY, visitors INTEGER, views INTEGER)')
 }
 record(date,newVisitor){
  this.db.exec('INSERT INTO daily VALUES (?, ?, 1) ON CONFLICT(date) DO UPDATE SET visitors=visitors+excluded.visitors, views=views+1',date,Number(newVisitor))
  return {date}
 }
 history(end,date){
  const start=new Date(Date.parse(end)-6*86400000).toISOString().slice(0,10)
  return this.db.exec('SELECT date, visitors, views FROM daily WHERE date BETWEEN ? AND ? OR date=? ORDER BY date DESC',start,end,date).toArray()
 }
}
export default {
 async fetch(req,env){
  const url=new URL(req.url)
  if(req.headers.get('Origin')!==origin)return reply(null,403)
  if(url.pathname!=='/daily')return reply(null,404)
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  const date=today()
  const db=env.COUNTS.getByName('stromblik')
  if(req.method==='GET'){
   const end=url.searchParams.get('end')||date
   if(!/^\d{4}-\d\d-\d\d$/.test(end)||end<'2026-12-20'||end>date||!Number.isFinite(Date.parse(end))||new Date(end).toISOString().slice(0,10)!==end)return reply(null,400)
   return reply(await db.history(end,date))
  }
  if(req.method!=='POST')return reply(null,405)
  const event=req.headers.get('X-Stromblik')
  if(url.search||!['first','repeat'].includes(event)||Number(req.headers.get('Content-Length'))>0)return reply(null,400)
  const limit=await env.WRITE_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})
  if(!limit.success)return reply(null,429)
  return reply(await db.record(date,event==='first'))
 }
}
