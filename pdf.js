const PDF=require('pdfkit')
module.exports=(v,res)=>{
 const p=new PDF({size:'A4',margin:36}),money=n=>n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
 res.attachment('ValoPay-PO-'+v.id+'.pdf');p.pipe(res)
 const text=(s,x,y,size=11,width=510,align='left')=>p.fontSize(size).text(String(s),x,y,{width,align})
 p.rect(0,0,596,120).fill('#122f33').fillColor('#bded84')
 text('ValoPay',40,32,18);p.fillColor('white');text('Purchase order',40,64,27);text('PO-'+v.id,380,69,18,170,'right')
 p.fillColor('#163738');text(v.vendor,40,148,16)
 text(v.department+'    /    Quote '+v.quote,40,190)
 text('Approved '+v.history[0].time.slice(0,10)+' by '+v.history[0].actor+'    /    PR-'+v.id,40,212)
 p.rect(40,249,515,30).fill('#e7f3ef').fillColor('#123434')
 const row=(a,b,c,d,y)=>{text(a,48,y,10,218);text(b,268,y,10,42,'right');text(c,312,y,10,110,'right');text(d,422,y,10,124,'right')}
 row('Description','Qty','Unit INR','Amount INR',259)
 v.items.forEach((i,k)=>row(i.name,i.qty,money(i.price),money(i.qty*i.price),295+k*38))
 text('Total INR '+money(v.total),40,615,18,505,'right')
 text('Purpose',40,657,12);text(v.purpose,40,681,10)
 text('Internal demonstration only. No payment or supplier order has been sent.',40,774,9)
 p.end()
}
