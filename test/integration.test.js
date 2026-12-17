// Run against a separate, freshly deployed local database.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.OTC_URL || 'http://localhost:4004/odata/v4/otc/';
async function call(path, data, expected=200) {
    const res=await fetch(base+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    assert.equal(res.status,expected,`${path}: ${res.status}`);
    return res.json();
}
test('create, approve, ship, invoice and pay a sales order', async()=>{
    const customer=(await call('Customers')).value[0];
    const p=(await call('Products')).value.find(p=>p.stock-p.reserved>=1);
    assert.ok(customer && p,'Seed customer and stock required');
    const o=await call('createOrder',{customer:customer.ID});
    await call('addItem',{orderID:o.ID,product:p.ID,quantity:1});
    await call('transition',{orderID:o.ID,step:'ship'},409);
    for(const step of ['submit','approve','ship','invoice','pay']) await call('transition',{orderID:o.ID,step});
    assert.equal((await call(`Orders(${o.ID})`)).status,'PAID');
    const updated=await call(`Products(${p.ID})`);
    assert.equal(updated.stock,p.stock-1); assert.equal(updated.reserved,p.reserved);
    const invoices=(await call(`Invoices?$filter=order_ID eq ${o.ID}`)).value;
    assert.equal(invoices.length,1); assert.equal(invoices[0].status,'PAID');
});
