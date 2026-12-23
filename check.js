const {Client}=require('@modelcontextprotocol/sdk/client/index.js')
const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js')
const assert=require('node:assert/strict')
async function run(){
 const c=new Client({name:'local-test',version:'1'})
 await c.connect(new StdioClientTransport({command:process.execPath,args:[require.resolve('./server'),'--stdio'],env:{DB_PATH:':memory:'}}))
 try{console.log((await c.listTools()).tools.map(t=>t.name));assert.equal(JSON.parse((await c.callTool({name:'check_department_budgets',arguments:{}})).content[0].text).Engineering,400000)}finally{await c.close()}
 Object.assign(process.env,{DB_PATH:':memory:',NODE_ENV:'production',REVIEW_PASSWORD:'test_only_finance',REQUEST_PASSWORD:'test_only_employee',MCP_TOKEN:'test_only_connector'})
 const server=require('./server').listen(0,'127.0.0.1',async()=>{
 try{
 const url='http://127.0.0.1:'+server.address().port
 const call=(user,path,body)=>fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Basic '+Buffer.from(user+':test_only_'+user).toString('base64')},body:JSON.stringify(body)})
 assert.equal((await call('anon','/api')).status,401)
 assert.equal((await call('anon','/mcp',{})).status,401)
 const pending=(await (await call('employee','/api')).json()).orders[0]
 assert.equal((await call('employee','/api/approve',pending)).status,403)
 assert.equal((await call('finance','/api/approve',pending)).status,200)
 assert.equal((await call('finance','/api/create',{})).status,403)
 console.log('Role tests passed')
 }finally{server.close()}
 })
}
run()
