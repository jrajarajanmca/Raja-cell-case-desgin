import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCaseUnitPrice,
  calculateOrderTotals,
  DEFAULT_PRICING_CONFIG,
  isValidIndianPhone,
  isValidIndianPincode,
} from './pricing';

test('calculateCaseUnitPrice computes finish + model tier delta', () => {
  assert.equal(calculateCaseUnitPrice('matte', 499, DEFAULT_PRICING_CONFIG), 499);
  assert.equal(calculateCaseUnitPrice('tempered-glass', 599, DEFAULT_PRICING_CONFIG), 799);
  assert.equal(calculateCaseUnitPrice('magsafe-armor', 499, DEFAULT_PRICING_CONFIG), 899);
});

test('calculateOrderTotals applies shipping below threshold and free shipping at/above threshold', () => {
  const low = calculateOrderTotals([{ unitPriceInr: 499, quantity: 1 }], DEFAULT_PRICING_CONFIG);
  assert.equal(low.subtotalInr, 499);
  assert.equal(low.shippingInr, 60);
  assert.equal(low.totalInr, 559);
  assert.equal(low.itemCount, 1);

  const high = calculateOrderTotals([{ unitPriceInr: 549, quantity: 2 }], DEFAULT_PRICING_CONFIG);
  assert.equal(high.subtotalInr, 1098);
  assert.equal(high.shippingInr, 0);
  assert.equal(high.totalInr, 1098);
  assert.equal(high.itemCount, 2);
});

test('Indian phone and pincode validation', () => {
  assert.equal(isValidIndianPincode('600001'), true);
  assert.equal(isValidIndianPincode('012345'), false);
  assert.equal(isValidIndianPincode('60001'), false);

  assert.equal(isValidIndianPhone('+91 98400 12345'), true);
  assert.equal(isValidIndianPhone('9840012345'), true);
  assert.equal(isValidIndianPhone('1234567890'), false);
});
