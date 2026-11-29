'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var orders = require('../lib/orders');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

function riceOrderItems() {
  return [{
    id: 1,
    sku: 'GRN-001',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    qty: 2
  }];
}

test('pricing uses the HSN rate and the configured SAVE10 percentage discount', function () {
  var totals = pricing.computeTotals(riceOrderItems(), 'SAVE10');

  assert.deepEqual(totals, {
    subtotal: 1280,
    discount: 128,
    taxable: 1152,
    tax: 57.6,
    cgst: 28.8,
    sgst: 28.8,
    total: 1209.6,
    lines: [{
      id: 1,
      name: 'Rice',
      hsn: '1006',
      gstPercent: 5,
      gross: 1280,
      discount: 128,
      taxable: 1152,
      tax: 57.6,
      net: 1209.6
    }]
  });
});

test('invoice uses the same HSN GST and coupon calculation as the billed order', function () {
  var billed = pricing.computeTotals(riceOrderItems(), 'SAVE10');
  var figures = invoice.computeInvoiceFigures({
    id: 9001,
    coupon: 'SAVE10',
    items: riceOrderItems(),
    total: billed.total
  });

  assert.deepEqual(figures, {
    subtotal: 1280,
    discount: 128,
    tax: 57.6,
    cgst: 28.8,
    sgst: 28.8,
    total: 1209.6,
    rows: [{
      name: 'Rice',
      sku: 'GRN-001',
      hsn: '1006',
      qty: 2,
      price: 640,
      gstPercent: 5,
      line: 1280,
      lineTax: 57.6
    }]
  });
  assert.equal(figures.total, billed.total);
});

test('invoice respects a configured coupon minimum order amount', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{ name: 'Small item', price: 100, qty: 1 }]
  });

  assert.equal(figures.subtotal, 100);
  assert.equal(figures.tax, 18);
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 118);
});

test('invoice uses an explicit gstRate on an item as a percentage', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: '',
    items: [{ name: 'Rated item', price: 200, qty: 1, gstRate: 5 }]
  });

  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.tax, 10);
  assert.equal(figures.total, 210);
});

test('orders.add stores the supplied order items unchanged and persists only aggregate calculation figures', function () {
  var db = { nextOrderId: 42, orders: [] };
  var billed = pricing.computeTotals(riceOrderItems(), 'SAVE10');
  var order = orders.add(db, {
    date: '01/04/2022',
    customer: 'Characterization customer',
    paymentMode: 'cash',
    items: riceOrderItems(),
    coupon: 'SAVE10',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  });

  assert.equal(order.id, 42);
  assert.equal(db.nextOrderId, 43);
  assert.equal(order.items[0].hsn, '1006');
  assert.equal(Object.hasOwn(order.items[0], 'gstRate'), false);
  assert.equal(Object.hasOwn(order, 'lines'), false);
  assert.equal(order.total, 1209.6);
});

test('rendered invoice does not warn when its calculated total matches the stored billed total', function () {
  var billed = pricing.computeTotals(riceOrderItems(), 'SAVE10');
  var html = invoice.render({
    id: 9002,
    date: '01/04/2022',
    customer: 'Characterization customer',
    paymentMode: 'cash',
    coupon: 'SAVE10',
    items: riceOrderItems(),
    total: billed.total
  });

  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
