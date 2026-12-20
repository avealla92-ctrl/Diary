# Daybook Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` belongs exclusively to `request.auth.uid == userId`. No cross-user reads, lists, creates, updates, or deletes are permitted.
2. **Email Verification**: Every write and private PII read requires `request.auth.token.email_verified == true`.
3. **Immutable Identity & Keys**: `uid`, `ownerId`, `date`, `id`, `monthKey`, `weekStart`, and `createdAt` cannot change after creation.
4. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Volumetrics**: Every string, list, and map enforces explicit size limits synced with `firebase-blueprint.json`.
6. **Zero Shadow Fields**: `create` enforces `hasAll` + `hasOnly`; `update` enforces `affectedKeys().hasOnly(...)` on every action branch.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-user read** of `/users/victimUid/entries/2026-12-20` by `attackerUid`.
2. **Cross-user list** of `/users/victimUid/habits` by `attackerUid`.
3. **Identity spoofing on create**: `/users/attackerUid/entries/2026-12-20` with `{ ownerId: "victimUid", ... }`.
4. **Shadow field injection**: `/users/attackerUid/habits/h1` with extra `{ isAdmin: true }`.
5. **Unverified email write**: authenticated user with `email_verified: false` creating a habit.
6. **Path ID poisoning**: document ID `a` repeated 200 times (`size() > 128`).
7. **Timestamp spoofing**: creating `entries/2026-12-20` with a client-supplied past `createdAt`.
8. **Immutable field tampering**: updating `entries/2026-12-20` to change `ownerId` or `date`.
9. **Oversized journal note**: `journalNote` string of length `20000` (`> 15000`).
10. **Gratitudes array tampering**: `gratitudes` with 6 items or non-string first element.
11. **Invalid mood value**: `mood: 9` or `mood: "great"`.
12. **PII leak on profile**: reading `/users/victimUid` by `attackerUid`.

## 3. Master Source of Truth
- All user data lives under `/users/{userId}` with subcollections `entries`, `habits`, and `reflections`.
- Access to every subcollection checks `isVerifiedOwner(userId)` and `ownerId == userId == request.auth.uid` on `create`, `update`, and `list` (`resource.data.ownerId == request.auth.uid`).
