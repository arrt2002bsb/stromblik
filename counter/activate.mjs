// Run from the repository root after deploying the Worker, before merging.
import {readFileSync,writeFileSync} from 'node:fs'
const origin='https://arrt2002bsb.github.io'
const host=process.argv[2]?.replace(/\/$/,'')
if(!/^https:\/\/stromblik-counter\.[a-z0-9-]+\.workers\.dev$/.test(host))throw Error('Angiv din Workers-adresse')
const client=readFileSync('visits.js','utf8'),html=readFileSync('index.html','utf8')
const pending='https://stromblik-counter.PENDING.workers.dev'
if(!client.includes(pending)||!html.includes(pending))throw Error('Konfigurationen er allerede ændret')
const test=await fetch(host+'/daily',{headers:{Origin:origin}})
if(!test.ok||test.headers.get('access-control-allow-origin')!==origin||!Array.isArray(await test.json()))throw Error('Kan ikke læse den nye tæller')
const until=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Copenhagen',dateStyle:'short'}).format(new Date())
const archive={}
async function old(key){
 const r=await fetch('https://countapi.mileshilliard.com/api/v1/get/stromblik-40afcc1-'+key,{signal:AbortSignal.timeout(12000)})
 const data=await r.json()
 if(r.status===404&&data.error==='Key not found')return 0
 if(!r.ok||!/^\d+$/.test(String(data.value))||!Number.isSafeInteger(+data.value))throw Error('Kunne ikke hente '+key)
 return Number(data.value)
}
for(let t=Date.parse('2026-12-20');t<=Date.parse(until);t+=86400000){
 const date=new Date(t).toISOString().slice(0,10)
 archive[date]=[await old('visitors-'+date),await old('views-'+date)]
}
if(!Object.keys(archive).length)throw Error('Ingen datoer hentet')
writeFileSync('visits.js',client.replace(pending,host).replace('const archive={}','const archive='+JSON.stringify(archive)))
writeFileSync('index.html',html.replace(pending,host))
console.log('Overførte dagstal til og med',until)
