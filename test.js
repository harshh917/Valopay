const assert=require('node:assert/strict')
process.env.DB_PATH=':memory:'
const {Client}=require('@modelcontextprotocol/sdk/client/index.js')
const {StreamableHTTPClientTransport}=require('@modelcontextprotocol/sdk/client/streamableHttp.js')
const server=require('./server').listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port
 const client=new Client({name:'ValoPay test',version:'1'})
 try{
 await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp')))
 const input={name:'create_purchase_request',arguments:{vendor:'Apex Computers',quote:'AC-291',department:'Engineering',purpose:'New hires',items:[{name:'Laptop',qty:5,price:65000},{name:'Mouse',qty:5,price:1000}]}}
 const result=await client.callTool(input)
 assert.equal(JSON.parse(result.content[0].text).totalINR,330000)
 assert((await client.callTool(input)).isError)
 const data=async()=>fetch(url+'/api').then(r=>r.json())
 const post=async(a,b,status=200)=>{const r=await fetch(url+'/api/'+a,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.equal(r.status,status);return r.json()}
 const v=(await data()).orders[0]
 await post('approve',v,400)
 await post('submit',{...v,items:[{name:'Test',qty:1,price:410000}]},400)
 v.items[0].price=64000
 const pending=await post('submit',v)
 assert.equal((await data()).available.Engineering,400000)
 assert.equal((await fetch(url+'/po/'+v.id)).status,404)
 await post('approve',pending);await post('approve',pending,400)
 assert.equal((await data()).available.Engineering,75000)
 const pdf=Buffer.from(await (await fetch(url+'/po/'+v.id)).arrayBuffer())
 assert.equal(pdf.subarray(0,4).toString(),'%PDF')
 const other=(await data()).orders.find(r=>r.status==='Pending')
 await post('reject',other,400);await post('reject',{...other,reason:'Missing tax breakdown'})
 console.log('PASS: MCP, duplicate, edit, budget, transitions, approval, rejection, PDF')
 }finally{await client.close();server.close()}
})
