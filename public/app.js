const $=s=>document.querySelector(s), money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
let db,page=0,current
const tabs=['Overview','Drafts','Approvals','Purchase orders','Rejected']
const icons=['M2 2h8v8H2z M14 2h8v8h-8z M2 14h8v8H2z M14 14h8v8h-8z','M5 2h14v20H5z M9 8h6M9 13h5','M3 12l6 6L21 5','M4 3h16v18l-4-2-4 2-4-2-4 2z M8 8h8M8 13h8','M4 4l16 16M4 20L20 4']
async function load(force=false){
 try{
 const r=await fetch('/api');if(!r.ok)throw Error()
 const data=await r.json()
 if(force||JSON.stringify(data)!==JSON.stringify(db)){db=data;render()}
 $('#notice').textContent=db.role==='Demo'?'Local demo · Sample data · You can test both employee and finance actions.':'Signed in as '+db.role
 }catch(e){$('#notice').textContent='Unable to load requests. Retrying…';console.error(e)}
}
function go(n){page=n;$('#query').value='';render()}
function render(){
 $('nav').innerHTML=tabs.map((x,i)=>'<button class="'+(page===i?'active':'')+'" onclick="go('+i+')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+x+'</button>').join('')
 $('#profile').innerHTML='<span class="avatar">VP</span>'+db.role+' workspace'
 $('#heading').textContent=tabs[page]
 $('#new').hidden=db.role==='Finance'
 $('#sectionTitle').textContent=['Purchase requests','Draft requests','Awaiting approval','Approved orders','Rejected requests'][page]
 const sum=o=>Object.values(o).reduce((a,b)=>a+b,0),total=sum(db.limits),remaining=sum(db.available)
 $('#metrics').innerHTML='<div class="panel budget">Available budget<strong>'+money(remaining)+'</strong><div class="spread"><span>Committed '+money(total-remaining)+'</span><span>'+Math.round(100*(1-remaining/total))+'% used</span></div><progress max="'+total+'" value="'+(total-remaining)+'"></progress><div class="spread">Total allocation <b>'+money(total)+'</b></div></div><div class="panel"><h2>Department spend</h2>'+Object.entries(db.limits).map(([d,t])=>{const n=Math.round((1-db.available[d]/t)*100);return '<div class="dept"><span>'+d+'</span><progress max="100" value="'+n+'"></progress><b>'+n+'%</b></div>'}).join('')+'</div>'
 renderRows()
}
function renderRows(){
 const needle=$('#query').value.toLowerCase().trim()
 $('tbody').innerHTML=db.orders.filter(r=>(!page||r.status===['','Draft','Pending','Approved','Rejected'][page])&&[r.vendor,r.quote,'PR-'+r.id,'PO-'+r.id,r.department].join(' ').toLowerCase().includes(needle)).map(r=>'<tr onclick="openOrder('+r.id+')"><td><div class="vendor"><span class="avatar">'+esc(r.vendor.split(/\s+/).map(s=>s[0]).join('').slice(0,2).toUpperCase())+'</span><button>'+esc(r.vendor)+'</button></div></td><td>'+(page===3?'PO-':'PR-')+r.id+'</td><td>'+r.department+'</td><td><b>'+money(r.total)+'</b></td><td><i class="'+r.status+'">● '+r.status+'</i></td><td>›</td></tr>').join('')||'<tr><td colspan="6">No matching requests</td></tr>'
}
function item(i={qty:1}){
 const el=document.createElement('div');el.className='line'
 el.innerHTML='<input aria-label="Item" required maxlength="50" placeholder="Item name" value="'+esc(i.name)+'"><input aria-label="Quantity" type="number" required min="1" max="999" value="'+i.qty+'"><input aria-label="Unit price" type="number" required min=".01" step=".01" max="10000000" value="'+esc(i.price)+'"><button type="button" aria-label="Remove" onclick="removeItem(this)">×</button>'
 $('#items').append(el);calc()
}
function removeItem(b){if($('#items').children.length>1)b.parentNode.remove();calc()}
function lines(){return [...$('#items').children].map(el=>{const [n,q,p]=el.querySelectorAll('input');return {name:n.value,qty:+q.value,price:+p.value}})}
function calc(){
 const d=$('#dept').value,a=db.available[d],total=lines().reduce((s,i)=>s+i.qty*Math.round(i.price*100),0)/100
 $('#add').disabled=lines().length>=8
 $('.summary').innerHTML='<div class="spread">Request total <h2>'+money(total)+'</h2></div><p>'+d+' available: '+money(a)+(current.status==='Approved'?' · Committed':current.status==='Rejected'?' · No budget used':a>=total?' → '+money(a-total)+' after approval':' · Over budget by '+money(total-a))+'</p>'
}
function openOrder(id){
 const r=current=db.orders.find(x=>x.id===id)||{items:[{qty:1}]}
 const edit=(!id||r.status==='Draft')&&db.role!=='Finance',review=r.status==='Pending'&&db.role!=='Employee'
 $('#order').innerHTML='<div class="spread"><h2>'+(id?'PR-'+id+'　<i class="'+r.status+'">'+r.status+'</i>':'New purchase request')+'</h2><button onclick="document.querySelector(\'dialog\').close()">×</button></div>'+
 '<form><div id="fields"><div class="grid"><label>Vendor<input id="vendor" required maxlength="55" value="'+esc(r.vendor)+'"></label><label>Quotation number<input id="quote" required maxlength="35" value="'+esc(r.quote)+'"></label></div><label>Department<select id="dept">'+Object.keys(db.limits).map(d=>'<option '+(r.department===d?'selected':'')+'>'+d+'</option>').join('')+'</select></label><label>Business purpose<textarea required maxlength="300" id="purpose">'+esc(r.purpose)+'</textarea></label><div class="line"><small>ITEM</small><small>QTY</small><small>UNIT ₹</small></div><div id="items"></div><button id="add" type="button" onclick="item()">＋ Add item</button></div><div class="summary"></div>'+
 (review?'<label>Reason if rejecting<input maxlength="200" id="reason"></label>':'')+'<div class="error"></div><footer>'+
 (edit?(id?'<button value="save">Save draft</button><button class="primary" value="submit">Submit for approval</button>':'<button class="primary" value="create">Create draft</button>'):review?'<button value="reject">Reject</button><button class="primary" value="approve">Approve request</button>':r.status==='Approved'?'<a href="/po/'+id+'" download>Download PO-'+id+' ↓</a>':'')+'</footer></form>'+
 (id?'<details><summary>Activity history</summary>'+r.history.map(h=>'<p>'+esc(h.actor)+' · '+h.action+' · '+new Date(h.time).toLocaleString()+' '+esc(h.reason)+'</p>').join('')+'</details>':'')
 r.items.forEach(item)
 if(!edit)$('#fields').querySelectorAll('input,textarea,button,select').forEach(x=>x.tagName==='BUTTON'?x.hidden=true:x.disabled=true)
 $('form').oninput=calc
 $('form').onsubmit=async e=>{
 e.preventDefault()
 if(!e.submitter)return
 const action=e.submitter.value
 try{
 const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:r.id,version:r.version,vendor:$('#vendor').value,quote:$('#quote').value,purpose:$('#purpose').value,department:$('#dept').value,items:lines(),reason:$('#reason')?.value})})
 const result=await res.json();if(!res.ok)throw Error(result.error)
 $('#order').close();page=0;$('#query').value='';await load(true)
 if(['create','approve'].includes(action))openOrder(result.id)
 }catch(err){$('.error').textContent=err.message}
 }
 $('#order').showModal()
}
load();setInterval(()=>load(),2500)
