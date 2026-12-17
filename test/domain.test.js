const {test} = require('node:test');
const assert = require('node:assert/strict');
const {nextStatus, quantity, money, totals, stockChange} = require('../srv/domain');

test('order follows the complete sales cycle', () => {
    let status = 'DRAFT';
    for (const step of ['submit','approve','ship','invoice','pay']) status = nextStatus(status, step);
    assert.equal(status, 'PAID');
    assert.throws(() => nextStatus(status, 'cancel'));
});
test('approval can be rejected and resubmitted', () => {
    assert.equal(nextStatus('PENDING','reject'), 'DRAFT');
    assert.throws(() => nextStatus('DRAFT','ship'));
});
test('reservation and goods issue preserve inventory balance', () => {
    const reserved = stockChange({stock:20,reserved:0}, 6, 'reserve');
    assert.deepEqual(reserved,{stock:20,reserved:6});
    assert.deepEqual(stockChange(reserved,6,'issue'),{stock:14,reserved:0});
    assert.deepEqual(stockChange(reserved,6,'release'),{stock:20,reserved:0});
    assert.throws(()=>stockChange(reserved,15,'reserve'));
    assert.throws(()=>stockChange(reserved,7,'issue'));
});
test('sales and costs use integer cents', () => {
    assert.deepEqual(totals([{quantity:3,priceCents:1999,costCents:1100}]),{revenueCents:5997,costCents:3300});
    assert.throws(()=>totals([{quantity:100000,priceCents:100000000,costCents:0}]));
    assert.throws(()=>quantity(0)); assert.throws(()=>quantity(1.5)); assert.throws(()=>money(-1));
});
