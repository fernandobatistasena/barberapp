# Security Specification — FSena Barber App

## 1. Data Invariants
1. **Admin Authority**: Only verified Google users (`request.auth.token.email_verified == true`) matching the bootstrapped owner (`fernandobatistasena@gmail.com`) or listed in `/admins/{uid}` may read or mutate sensitive business data (`shop_private`, `clients`, `appointments`, `bank_accounts`, `expenses`, `financial_entries`, `public_bookings`).
2. **PII Isolation**: Customer names, phone numbers, financial balances, and local admin credentials (`adminUser`/`adminPass`) are never exposed to unauthenticated or non-admin reads. The public portal only reads `shop_public/info`, `services`, `barbers`, and non-PII `busy_slots`.
3. **Slot Integrity**: Every `busy_slots/{slotId}` record only contains `barberId`, `date`, `time`, `status`, and `createdAt`, and requires an existing barber document. Existing slots cannot be overwritten or deleted by non-admins.
4. **Public Booking Integrity**: Public booking creation in `/public_bookings/{bookingId}` requires existing `serviceId` and `barberId` documents, strict field validation, and `createdAt == request.time`. Only admins can read, update, or delete `/public_bookings`.
5. **Strict Schema & Bounds**: Every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, `.size()` bounds on all strings and lists, ID regex `^[a-zA-Z0-9_\-]+$`, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/clients/c1`**: Non-admin attempts to read customer PII.
2. **Unauthenticated list of `/appointments`**: Non-admin attempts to scrape appointment history.
3. **Unauthenticated read of `/shop_private/config`**: Attacker attempts to read `adminUser` / `adminPass`.
4. **Email spoofing without verification**: Token with `email: 'fernandobatistasena@gmail.com'` and `email_verified: false` attempts to write `/services/s1`.
5. **Shadow / ghost field injection**: Authenticated admin sends `{ ...validService, isAdminBypass: true }` to `/services/s1`.
6. **Oversized ID poisoning**: Write to `/expenses/${'a'.repeat(200)}` (exceeds 128 chars).
7. **Invalid ID characters**: Write to `/services/bad.id$1` (fails `^[a-zA-Z0-9_\-]+$`).
8. **Fake client-provided timestamp**: Write to `/bank_accounts/bk1` with `updatedAt: new Date(0)` instead of `serverTimestamp()`.
9. **Public booking with nonexistent service/barber**: Unauthenticated client posts `/public_bookings/pb1` referencing `serviceId: 'nonexistent'`.
10. **Public booking attempting to read back `/public_bookings/pb1`**: Unauthenticated client tries `get` or `list` on `/public_bookings`.
11. **Overwrite existing `/busy_slots` lock**: Non-admin tries to `update` or `delete` `/busy_slots/b1_2026-12-10_10-00`.
12. **Self-escalation to `/admins/{uid}`**: Non-admin authenticated user tries to create `/admins/${uid}` for themselves.
