# RAJA CASE STUDIO — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`designs`, `carts`, `orders`, `payments`, `subscriptions`, `aiGenerations`) must have `ownerId == request.auth.uid` on creation and `ownerId` is immutable thereafter.
2. **No Self-Privilege Escalation**: Users creating `/users/{userId}` can only set `role == 'customer'` and `plan == 'free'`. Only a verified Admin (`jrajarajang@gmail.com` with `email_verified == true` or document in `/admins/{uid}`) may manage `/admins`, `/phoneModels`, `/products`, `/templates`, `/printingPartners`, `/pricingConfig`, or elevate roles.
3. **PII Isolation**: Email, phone numbers, and shipping addresses live in `/users/{userId}/private/info` and `/orders/{orderId}` — readable ONLY by the document owner or verified Admin.
4. **Payment Integrity**: An order cannot be created in `'paid'` state. Client order creation mandates `paymentStatus == 'pending'` and `orderStatus == 'placed'`. Transitioning an order to `paymentStatus == 'paid'` requires an accompanying verified `payments/{paymentId}` document with a 64-char server-issued HMAC `paymentProof` or an Admin override.
5. **Terminal Order Locking**: Orders in terminal states (`delivered`, `cancelled`) cannot be modified by non-admins.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` is immutable on update.
7. **Size & Type Boundaries**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings have explicit `.size()` bounds, and all arrays (`carts.items`, `orders.items`) are capped (`<= 20`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/users/attacker1` with `{ uid: 'attacker1', role: 'admin', ... }`.
2. **Shadow Ghost Field Injection**: Creating `/designs/d1` with an extra `{ isApproved: true }` shadow field.
3. **Fake Paid Order on Create**: Creating `/orders/o1` with `{ paymentStatus: 'paid', orderStatus: 'shipped', ... }`.
4. **Unverified Email Spoofing**: Writing `/products/p1` with `email: 'jrajarajang@gmail.com'` and `email_verified: false`.
5. **Cross-Tenant PII Read**: Reading `/users/victimUid/private/info` while signed in as `attackerUid`.
6. **Blanket List Scraping**: Listing `/orders` without filtering `where('ownerId', '==', auth.uid)` as a non-admin.
7. **Owner Reassignment**: Updating `/designs/d1` to change `ownerId` from `userA` to `userB`.
8. **Terminal State Re-opening**: Non-admin updating `/orders/o1` when existing `orderStatus == 'delivered'`.
9. **Resource Poisoning (1MB ID)**: Creating `/designs/<200-char-invalid-id>` or oversized string fields.
10. **Forged Client Timestamp**: Creating `/designs/d1` with a backdated `createdAt` instead of `request.time`.
11. **Unbounded Cart Array Flood**: Updating `/carts/userA` with 50 items (`> 20` limit).
12. **Customer Deleting Catalog**: Non-admin attempting `delete` on `/phoneModels/iphone_16_pro_max`.
