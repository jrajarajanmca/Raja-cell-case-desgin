import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces Eight Pillars invariants', () => {
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /allow read, write: if false;/);
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /isValidId\(/);
  assert.match(rules, /isValidUserProfile\(/);
  assert.match(rules, /isValidOrder\(/);
  assert.match(rules, /isValidPayment\(/);
  assert.match(rules, /existsAfter\(/);
  assert.match(rules, /incoming\(\)\.paymentStatus == 'pending'/);
  assert.match(rules, /!\(existing\(\)\.orderStatus in \['delivered', 'cancelled'\]\)/);
  assert.match(rules, /resource\.data\.ownerId == request\.auth\.uid/);
});
