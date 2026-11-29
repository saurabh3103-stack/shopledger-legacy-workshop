'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');

test('invoice matches the billed Rice order total and HSN GST breakdown', function () {
  var figures = invoice.computeInvoiceFigures({
    id: 9100,
    coupon: 'SAVE10',
    items: [{
      id: 1,
      sku: 'GRN-001',
      name: 'Rice',
      hsn: '1006',
      price: 640,
      qty: 2
    }],
    total: 1209.6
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
});

test('invoice respects the configured SAVE10 maximum discount', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{
      name: 'Bulk rice',
      hsn: '1006',
      price: 2000,
      qty: 1
    }]
  });

  assert.equal(figures.subtotal, 2000);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 92.5);
  assert.equal(figures.cgst, 46.25);
  assert.equal(figures.sgst, 46.25);
  assert.equal(figures.total, 1942.5);
});
