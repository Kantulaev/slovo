# Security Specification — СЛОВО Firestore Rules

## 1. Data Invariants
1. **PII Isolation (Split Collection)**: Private user learning state and email live strictly in `/users/{userId}` and are readable/writable ONLY by the authenticated verified owner (`request.auth.uid == userId`).
2. **Public Profile Safety**: `/publicProfiles/{userId}` contains ZERO PII (no email/phone) and is used strictly for friend-code discovery and friend leaderboards. Writes require ownership (`request.auth.uid == userId`), `email_verified == true`, strict schema validation, and server timestamp (`request.time`).
3. **Friend Request Access**: `/friendRequests/{requestId}` is readable ONLY by `fromUid` or `toUid`. Creating requires `fromUid == request.auth.uid`, `status == 'pending'`, and verification that the target `toUid` exists in `/publicProfiles/{toUid}`. Accepting requires `toUid == request.auth.uid`, `existing().status == 'pending'`, and `affectedKeys().hasOnly(['status', 'updatedAt'])`. Terminal state `status == 'accepted'` is locked against further updates.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice`.
2. Authenticated Bob reading `/users/alice` (PII isolation breach).
3. Shadow field injection: Alice writing `{ ..., isAdmin: true }` to `/users/alice`.
4. Unverified email account attempting to create `/users/bob`.
5. Identity spoofing: Bob creating `/publicProfiles/alice` with `uid: 'alice'`.
6. Client timestamp forgery: Alice writing `updatedAt: 1700000000000` instead of `request.time`.
7. Resource poisoning: Document ID longer than 128 chars or containing invalid symbols.
8. Oversized string attack: `displayName` with 500 characters (> 80 max).
9. Oversized array attack: `claimedChests` with 200 items (> 60 max).
10. Orphaned friend request: Creating a request where `toUid` does not exist in `/publicProfiles`.
11. Unauthorized state transition: Sender (`fromUid`) attempting to self-accept a pending `friendRequest`.
12. Terminal state mutation: Modifying a `friendRequest` after `status == 'accepted'`.
