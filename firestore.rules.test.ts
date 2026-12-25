/**
 * Dirty Dozen Security Specification Verification Matrix for VEXEL AI Firestore Rules.
 * Validates schema invariants and rule guard predicates statically against firestore.rules.
 */
import fs from 'node:fs';
import assert from 'node:assert';

const rules = fs.readFileSync('firestore.rules', 'utf8');

const requiredAssertions: Array<[string, RegExp]> = [
  ['Global safety net deny-all', /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/],
  ['Rules version 2', /rules_version\s*=\s*'2'/],
  ['Email verification gate', /request\.auth\.token\.email_verified\s*==\s*true/],
  ['Atomic PSD requires verified Google Gmail identity', /function isVerifiedGoogleGmail\(\)[\s\S]*@gmail[\s\S]*sign_in_provider\s*==\s*'google\.com'/],
  ['ID regex guard', /isValidId\(/],
  ['Strict UserProfile key allowlist', /data\.keys\(\)\.hasAll\([\s\S]*data\.keys\(\)\.hasOnly\(/],
  ['Family parent immutability', /request\.resource\.data\.parentUid\s*==\s*resource\.data\.parentUid/],
  ['Master Gate parent lookup on members', /exists\(\/databases\/\$\(database\)\/documents\/families\/\$\(familyId\)\)/],
  ['Child tiered update field restriction', /affectedKeys\(\)\.hasOnly\(\['themeId',\s*'minutesUsedToday',\s*'updatedAt'\]\)/],
  ['Server timestamp check', /request\.time/],
  ['Roast size boundary <= 1200', /data\.text\.size\(\)\s*<=\s*1200/],
  ['Chat message size boundary <= 16000', /data\.text\.size\(\)\s*<=\s*16000/],
  ['Master Gate parent lookup on chat messages', /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/chats\/\$\(chatId\)\)/],
  ['ConnectedApp contacts bounded array guard', /data\.contacts\.size\(\)\s*<=\s*25/],
  ['ConnectedApp HTTPS URL validation', /data\.url\.matches\('\^https\?:\/\/\[/],
  ['AppAction immutable writes', /match \/appActions\/\{actionId\}[\s\S]*allow update:\s*if false;/],
  ['Bootstrapped verified Admin helper', /function isAdmin\(\)[\s\S]*isVerified\(\)[\s\S]*atomicdev2103@gmail\.com/],
  ['Atomic PSD SecurityReport validator', /function isValidSecurityReport\(data,\s*rid\)/],
  ['Atomic PSD reporterUid scoped list & create', /match \/securityReports\/\{reportId\}[\s\S]*resource\.data\.reporterUid\s*==\s*request\.auth\.uid/],
  ['Atomic PSD pending_review initial status guard', /request\.resource\.data\.status\s*==\s*'pending_review'/],
  ['Atomic PSD admin-only review update & terminal lock', /allow update:[\s\S]*isAdmin\(\)[\s\S]*affectedKeys\(\)\.hasOnly\(\[\s*'status',\s*'adminNote',\s*'reviewedBy',\s*'updatedAt'\s*\]\)/],
];

for (const [label, pattern] of requiredAssertions) {
  assert.ok(pattern.test(rules), `Security invariant missing: ${label}`);
}

console.log('All security rule invariants verified.');
