# Security Specification — NEET 2027 Mission Control

## 1. Data Invariants

1. **Strict Owner Isolation (PII Protection)**: Every document under `/users/{userId}` and its subcollections (`chapters`, `tasks`, `mockTests`, `pdfUploads`) may only be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **No Shadow Fields**: Every `create` verifies `keys().hasAll(...)` and `keys().hasOnly(...)`. Every `update` validates the complete document blueprint AND restricts mutations via `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
3. **Immutable Identity & Audit Timestamps**: `userId` and `createdAt` cannot change after creation. `createdAt == request.time` on `create`, and `updatedAt == request.time` on both `create` and `update`.
4. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) enforces `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
5. **Total Array & String Bounds**: Every string field enforces `.size()` limits matching `firebase-blueprint.json`. Every list field enforces a strict maximum element count and checks the element type of index `0` when non-empty.
6. **Parent Existence Sync**: Creating a child document inside `chapters`, `tasks`, `mockTests`, or `pdfUploads` verifies `exists(/databases/$(database)/documents/users/$(userId))`.
7. **Terminal State Integrity**: `mockTests` numeric scores stay within realistic NEET bounds (`totalMarks >= -180 && totalMarks <= 720`, `accuracy >= 0 && accuracy <= 100`).
8. **Secure List Enforcement**: All `allow list` rules explicitly evaluate `isOwner(userId) && resource.data.userId == request.auth.uid` — never relying on client filtering.

## 2. Adversarial Test Payloads ("Dirty Dozen")

1. **Cross-user profile read**: User B attempts `GET /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Unverified email write**: Auth token with `email_verified: false` writes `/users/userA`. Expected: `PERMISSION_DENIED`.
3. **Identity spoofing**: User A creates chapter with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow field injection**: User A creates profile with extra `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Client timestamp forgery**: User A creates task with `createdAt: "2020-01-01T00:00:00Z"`. Expected: `PERMISSION_DENIED`.
6. **Immutable owner overwrite**: User A updates chapter changing `userId` to `"other"`. Expected: `PERMISSION_DENIED`.
7. **Immutable createdAt overwrite**: User A updates task changing `createdAt`. Expected: `PERMISSION_DENIED`.
8. **ID poisoning**: User A creates task at `/users/userA/tasks/` with 200-char ID or invalid chars (`$foo`). Expected: `PERMISSION_DENIED`.
9. **Oversized string DoS**: User A creates chapter with `notes` > 1000 chars. Expected: `PERMISSION_DENIED`.
10. **Unbounded array DoS**: User A creates chapter with 100 `topics` (limit 40). Expected: `PERMISSION_DENIED`.
11. **Value poisoning on update**: User A updates `dailyStudyHours` to `"twelve"` or `99`. Expected: `PERMISSION_DENIED`.
12. **Unscoped collection list**: User B attempts `LIST /users/userA/tasks`. Expected: `PERMISSION_DENIED`.
