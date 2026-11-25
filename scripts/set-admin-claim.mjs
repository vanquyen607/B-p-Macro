#!/usr/bin/env node
/**
 * Script gán quyền admin/editor đầu tiên cho tài khoản Firebase Authentication.
 * Yêu cầu:
 *   1. Cài firebase-admin (npm i -g firebase-admin hoặc chạy trong thư mục functions: cd functions && npm install)
 *   2. Xuất biến môi trường GOOGLE_APPLICATION_CREDENTIALS=/duong/dan/serviceAccountKey.json
 *   3. Chạy: node scripts/set-admin-claim.mjs vanquyen607@gmail.com admin
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
let adminApp;
let adminAuth;
try {
  adminApp = require('firebase-admin/app');
  adminAuth = require('firebase-admin/auth');
} catch {
  const functionsNodeModules = path.resolve(process.cwd(), 'functions/node_modules');
  adminApp = require(path.join(functionsNodeModules, 'firebase-admin/app'));
  adminAuth = require(path.join(functionsNodeModules, 'firebase-admin/auth'));
}

const targetEmail = (process.argv[2] || 'vanquyen607@gmail.com').trim().toLowerCase();
const role = (process.argv[3] || 'admin').trim().toLowerCase();

if (!['admin', 'editor', 'none'].includes(role)) {
  console.error('Role phải là: admin | editor | none');
  process.exit(1);
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

if (!adminApp.getApps().length) {
  adminApp.initializeApp({
    credential: adminApp.applicationDefault(),
    projectId: firebaseConfig.projectId,
  });
}

const auth = adminAuth.getAuth();
const user = await auth.getUserByEmail(targetEmail);

const claims =
  role === 'admin'
    ? { admin: true, editor: true }
    : role === 'editor'
    ? { admin: false, editor: true }
    : { admin: false, editor: false };

await auth.setCustomUserClaims(user.uid, claims);
await auth.revokeRefreshTokens(user.uid);

console.log('✅ Đã gán Custom Claims thành công:');
console.log({
  uid: user.uid,
  email: user.email,
  emailVerified: user.emailVerified,
  claims,
});
console.log(
  '⚠️  Lưu ý: Hãy đăng xuất và đăng nhập lại trên trình duyệt (hoặc tải lại phiên) để nhận ID token có claim mới.'
);
