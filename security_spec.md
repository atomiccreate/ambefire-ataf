# VEXEL AI by ATAF — Security Specification

## 1. Data Invariants
1. **User Isolation & PII Protection**: `/users/{userId}` contains `email` and `birthDate` PII. Only `request.auth.uid == userId` with verified auth may read or write their profile. No `list` access is permitted on `/users`.
2. **Family Ownership & Master Gate**: `/families/{familyId}` can only be created, modified, or deleted by its `parentUid == request.auth.uid`. `parentUid` and `createdAt` are immutable after creation.
3. **Child Member Subcollection Relational Sync**: Every `/families/{familyId}/members/{memberId}` document MUST reference an existing parent `/families/{familyId}` document (`exists(...)` + `parentUid` equality). Only the family's `parentUid` can create, remove, or change parental control fields (`forceChildMode`, `roastsAllowed`, `dailyLimitMinutes`, `allowTicTacToe`, `allowChess`, `allowConnectFour`, `workModeBlocked`). A linked child (`childUid == request.auth.uid`) may only update their `themeId`, `minutesUsedToday`, and `updatedAt`.
4. **Temporal & ID Integrity**: All document IDs (`userId`, `familyId`, `memberId`, `roastId`, `gameId`) must match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars. All `createdAt` and `updatedAt` fields must equal `request.time`.
5. **Private Subcollections**: `/users/{userId}/roasts/{roastId}`, `/users/{userId}/games/{gameId}`, `/users/{userId}/chats/{chatId}`, `/users/{userId}/chats/{chatId}/messages/{messageId}`, `/users/{userId}/connectedApps/{appId}`, and `/users/{userId}/appActions/{actionId}` are strictly owner-only (`isVerified()` on writes) and enforce `ownerUid == request.auth.uid`, valid `https?://` URL patterns, bounded `contacts.size() <= 25`, and immutable `createdAt`/`id`/`ownerUid`. Chat messages enforce a Master Gate `exists(/databases/$(database)/documents/users/$(userId)/chats/$(chatId))` on create and max `text.size() <= 16000`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Unauthenticated client attempts `get /users/user_1`. Expected: `PERMISSION_DENIED`.
2. **Cross-User PII Read**: Signed-in `user_2` attempts `get /users/user_1`. Expected: `PERMISSION_DENIED`.
3. **User Collection Scrape**: Signed-in `user_2` attempts `list /users`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on User Profile**: `user_1` creates `/users/user_1` with an extra `"isAdmin": true` ghost field. Expected: `PERMISSION_DENIED`.
5. **UID Spoofing on User Create**: `user_2` attempts to create `/users/user_2` with `uid: "user_1"`. Expected: `PERMISSION_DENIED`.
6. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts to write `/users/user_2`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: `user_1` creates `/families/fam_1` with backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Parent Hijack on Family Update**: `user_2` attempts to update `/families/fam_1` to change `parentUid` to `"user_2"`. Expected: `PERMISSION_DENIED`.
9. **Orphaned Family Member**: `user_1` attempts to create `/families/nonexistent_fam/members/m_1`. Expected: `PERMISSION_DENIED`.
10. **Child Bypassing Parental Lock**: Linked child (`childUid == "child_1"`) attempts to update `/families/fam_1/members/m_1` setting `forceChildMode: false` or `roastsAllowed: "kid-safe"`. Expected: `PERMISSION_DENIED`.
11. **Oversized String / Denial of Wallet**: `user_1` creates `/users/user_1/roasts/r_1` with a 5000-character `text` field (`> 1200`). Expected: `PERMISSION_DENIED`.
12. **ID Poisoning**: `user_1` creates `/families/invalid$id/members/m_1`. Expected: `PERMISSION_DENIED`.
