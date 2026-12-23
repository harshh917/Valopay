const {schema,state,change}=require('./ledger')
const {McpServer}=require('@modelcontextprotocol/sdk/server/mcp.js')
const {StreamableHTTPServerTransport}=require('@modelcontextprotocol/sdk/server/streamableHttp.js')
const {StdioServerTransport}=require('@modelcontextprotocol/sdk/server/stdio.js')
const express=require('express'),app=express()
const {PORT,REVIEW_PASSWORD,REQUEST_PASSWORD,MCP_TOKEN,NODE_ENV}=process.env
const remote=!!PORT||NODE_ENV==='production'
function mcp(){
 const s=new McpServer({name:'ValoPay',version:'1.0.0'})
 const response=x=>({content:[{type:'text',text:JSON.stringify(x)}]})
 s.registerTool('create_purchase_request',{description:'Create a draft from a vendor quote. Price is INR per unit inclusive of taxes. Ask for missing details. Never approve.',inputSchema:schema.shape},async input=>{
 try{const r=change('create',input,'MCP');return response({request:'PR-'+r.id,status:r.status,totalINR:r.total,availableINR:state().available[r.department]})}
 catch(e){return {...response(e.message),isError:true}}
 })
 s.registerTool('check_department_budgets',{description:'Available budgets in INR',inputSchema:{}},async()=>response(state().available))
 return s
}
if(process.argv.includes('--stdio'))mcp().connect(new StdioServerTransport())
else{
 const keys=[REQUEST_PASSWORD,REVIEW_PASSWORD,MCP_TOKEN]
 if(remote&&(keys.some(k=>!k||k.length<16)||new Set(keys).size<3))throw Error('Configure three different 16+ character secrets. See README.')
 app.use(express.json({limit:'32kb'}))
 app.use((q,r,next)=>{
 r.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
 if(!remote&&!['localhost','127.0.0.1'].includes(q.hostname))return r.sendStatus(403)
 if(q.headers.origin&&URL.parse(q.headers.origin)?.host!==q.headers.host)return r.sendStatus(403)
 next()
 })
 app.post('/mcp',async(q,r)=>{
 if(MCP_TOKEN&&q.headers.authorization!=='Bearer '+MCP_TOKEN)return r.sendStatus(401)
 const s=mcp(),t=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true})
 r.on('close',()=>s.close());await s.connect(t);await t.handleRequest(q,r,q.body)
 })
 app.all('/mcp',(q,r)=>r.set('Allow','POST').sendStatus(405))
 app.use((q,r,next)=>{
 const auth=(u,p)=>q.headers.authorization==='Basic '+Buffer.from(u+':'+p).toString('base64')
 q.role=!remote?'Demo':auth('finance',REVIEW_PASSWORD)?'Finance':auth('employee',REQUEST_PASSWORD)?'Employee':null
 if(!q.role)return r.set('WWW-Authenticate','Basic realm="ValoPay"').sendStatus(401)
 next()
 })
 app.get('/api',(q,r)=>r.json({...state(),role:q.role}))
 app.post('/api/:action',(q,r)=>{
 const action=q.params.action
 if(!q.is('application/json')||q.role!=='Demo'&&(['approve','reject'].includes(action)!==(q.role==='Finance')))return r.status(403).json({error:'Use the appropriate account.'})
 try{r.json(change(action,q.body,q.role))}
 catch(e){r.status(400).json({error:e.issues?'Check all fields, quantities and prices. Rejections require a reason.':e.message})}
 })
 app.get('/po/:id',(q,r)=>{
 const v=state().orders.find(o=>String(o.id)===q.params.id&&o.status==='Approved')
 if(!v)return r.sendStatus(404)
 require('./pdf')(v,r)
 })
 app.use(express.static(__dirname+'/public'))
 module.exports=app
 if(require.main===module)app.listen(Number(PORT||3040),remote?'0.0.0.0':'127.0.0.1',()=>console.log('ValoPay ready on port '+(PORT||3040)))
}
