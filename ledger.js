const {DatabaseSync}=require('node:sqlite')
const {z}=require('zod')
const db=new DatabaseSync(process.env.DB_PATH||require('path').join(__dirname,'valopay.sqlite'))
db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, ref TEXT UNIQUE, payload TEXT)')
const limits={Engineering:1000000,Marketing:500000,Operations:600000,Design:400000}
const line=n=>z.string().trim().min(1).max(n)
const schema=z.object({vendor:line(55),quote:line(35),department:z.enum(Object.keys(limits)),purpose:line(300),items:z.array(z.object({name:line(50),qty:z.number().int().min(1).max(999),price:z.number().min(0.01).max(10000000)})).min(1).max(8)})
const list=()=>db.prepare('SELECT payload FROM orders ORDER BY id DESC').all().map(x=>JSON.parse(x.payload))
function state(){
 const orders=list(),available={...limits}
 for(const r of orders)if(r.status==='Approved')available[r.department]=Math.round((available[r.department]-r.total)*100)/100
 return {orders,limits,available}
}
function change(action,body,actor){
 db.exec('BEGIN IMMEDIATE')
 try{
 const {orders,available}=state()
 const old=orders.find(x=>x.id===body.id)
 const fail=msg=>{throw Error(msg)}
 if(action!=='create'&&(!old||old.version!==body.version))fail('Request changed. Reopen to see the latest version.')
 const next={create:'Draft',save:'Draft',submit:'Pending',approve:'Approved',reject:'Rejected'}[action]
 const review=['approve','reject'].includes(action)
 if(!['create','save','submit','approve','reject'].includes(action)||action==='create'&&body.id||action!=='create'&&old.status!==(review?'Pending':'Draft'))fail('This action is unavailable.')
 const data=schema.parse(review?old:body)
 const total=data.items.reduce((s,i)=>s+i.qty*Math.round(i.price*100),0)/100
 if(data.items.some(i=>Math.abs(i.price*100-Math.round(i.price*100))>0.00001))fail('Use at most two decimal places.')
 if(['submit','approve'].includes(action)&&total>available[data.department])fail('Insufficient department budget. Reduce the request or reject it.')
 const reason=action==='reject'?line(200).parse(body.reason):''
 const id=old?.id||((orders[0]?.id||1000)+1)
 const ref=JSON.stringify([data.vendor,data.quote].map(x=>x.toLowerCase().replace(/\s+/g,'')))
 const r={...data,id,total,status:next,version:(old?.version||0)+1,history:[{action,actor,reason,time:new Date().toISOString()},...old?.history||[]]}
 db.prepare('INSERT INTO orders VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET ref=excluded.ref,payload=excluded.payload').run(id,ref,JSON.stringify(r))
 db.exec('COMMIT')
 return r
 }catch(e){db.exec('ROLLBACK');if(e.message.includes('UNIQUE'))throw Error('Duplicate quotation for this vendor.');throw e}
}
if(!list().length&&process.env.SEED!=='0'){
 for(const [vendor,department,name,qty,price,status] of [
 ['Delta Systems','Engineering','Cloud infrastructure',4,100000,'approve'],
 ['Papertrail','Operations','Office furniture',10,24500,'approve'],
 ['Mono Studio','Design','Brand kit',1,92000,'approve'],
 ['BluePeak','Marketing','Campaign production',2,80000,'approve'],
 ['Terra Works','Operations','Acoustic panels',6,5400,'reject'],
 ['Nimbus Tech','Engineering','Workstation bundles',4,50000,'approve'],
 ['Orbit Media','Marketing','Launch photography',1,48000,'submit'],
 ['Forma','Design','Display monitors',3,31000,'create'],
 ['Vertex Labs','Engineering','Test devices',2,35000,'submit']]){
 let r=change('create',{vendor,department,quote:'Q-'+(45+list().length),purpose:name+' for the '+department+' team.',items:[{name,qty,price}]},'Sample')
 if(status!=='create')r=change('submit',r,'Sample')
 if(['approve','reject'].includes(status))change(status,{...r,reason:'Updated quote needed'},'Sample')
 }}
module.exports={schema,state,change}
