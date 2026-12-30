# Security Specification — iAsk Admin & Consultation Platform

## Data Invariants
1. **Admin Authority**: Only verified Google accounts whose email matches `kaggalandasohmaboj@gmail.com` or whose UID exists in `/admins/{uid}` hold administrator privileges. Clients cannot create or modify `/admins/{uid}` unless already an admin.
2. **PII Isolation**: User profiles (`/users/{uid}`) and bookings (`/bookings/{bookingId}`) contain email, phone, and school fields. Only the record owner (`ownerId == request.auth.uid`) or an admin can read them. Blanket `list` queries are rejected at the rule layer.
3. **Booking Integrity**: Students may only create bookings with `status == 'pending'`, `ownerId == request.auth.uid`, valid `level` (`UCE`/`UACE`), valid `type` (`practical`/`theory`), non-negative numeric totals, and server `request.time` timestamps. Students cannot self-approve, reject, or modify another user's booking.
4. **Terminal State Protection**: Once a booking reaches `rejected`, `completed`, or `cancelled`, non-admins cannot mutate it. Admins retain override authority to resolve disputes.
5. **Catalog Protection**: Only admins may create, update, or delete courses, services, discounts, platform settings, or PDF resources. Public/signed-in users may only query active courses/services and authorized resources.
6. **Discount Privacy**: Promo codes (`/discounts/{code}`) cannot be listed by non-admins to prevent scraping. Signed-in users may look up a single active discount by exact uppercase code doc ID.
7. **PDF Storage Chunking**: Binary PDF payloads live in `/resources/{resourceId}/chunks/{chunkId}` capped at 650,000 bytes each (well under Firestore's 1MB document limit). Access checks gate against the parent `/resources/{resourceId}` document.
8. **Temporal Integrity**: All `createdAt`, `updatedAt`, `uploadedAt`, `verifiedAt`, and `downloadedAt` fields written via client mutations must match `request.time`.

## Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: `POST /admins/{attackerUid}` with `{ uid: attackerUid, email: "attacker@example.com" }` → DENIED.
2. **Spoofed Admin Email (Unverified)**: `GET /bookings` with `token.email == "kaggalandasohmaboj@gmail.com"` and `token.email_verified == false` → DENIED.
3. **Shadow Field Injection on Profile**: `POST /users/{uid}` including `isAdmin: true` → DENIED (`hasOnly` rejects extra key).
4. **Cross-User Booking Read**: `GET /bookings/{victimBookingId}` as another signed-in student → DENIED.
5. **Blanket Booking List**: `LIST /bookings` without `where('ownerId', '==', uid)` as a non-admin → DENIED.
6. **Self-Approved Booking Create**: `POST /bookings/{id}` with `status: "confirmed"` → DENIED.
7. **Student Approving Own Booking**: `PATCH /bookings/{id}` changing `status: "confirmed"` as booking owner → DENIED.
8. **Client Timestamp Forgery**: `POST /bookings/{id}` with backdated `createdAt: "2020-01-01T00:00:00Z"` → DENIED.
9. **ID Poisoning**: `PUT /courses/{1500-char-invalid-id}` → DENIED (`isValidId` rejects length/characters).
10. **Promo Code Scraping**: `LIST /discounts` as non-admin student → DENIED.
11. **Oversized PDF Chunk**: `PUT /resources/{id}/chunks/0` with 1.2MB string → DENIED (`size() <= 650000`).
12. **Mutating Download Count Arbitrarily**: `PATCH /resources/{id}` setting `downloadCount: 99999` → DENIED (`incoming.downloadCount == existing.downloadCount + 1`).
