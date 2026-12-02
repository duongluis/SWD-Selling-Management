// Firebase Admin SDK cho server NAS — dùng cho chức năng quản trị (đặt lại mật khẩu,
// đồng bộ bảng tra SĐT). Không bắt buộc: thiếu file service account thì server vẫn chạy
// backup bình thường, chỉ các API quản trị trả 503.
//
// File service account: Firebase Console → Project settings → Service accounts →
// Generate new private key → lưu thành nas-server/secrets/firebase-sa.json (KHÔNG commit).

const fs = require('fs');

const SA_PATH = process.env.FIREBASE_SA_PATH || '/run/secrets/firebase-sa.json';

function initFirebase() {
    try {
        if (!fs.statSync(SA_PATH).isFile()) return null;
    } catch {
        return null;
    }
    const { initializeApp, cert } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    const { getFirestore } = require('firebase-admin/firestore');

    const sa = JSON.parse(fs.readFileSync(SA_PATH, 'utf8'));
    const app = initializeApp({ credential: cert(sa) });
    return { auth: getAuth(app), db: getFirestore(app), projectId: sa.project_id };
}

// Phải khớp với normalizePhone trong components/Utils/phoneAuth.js của app
function normalizePhone(raw) {
    if (!raw) return null;
    let d = String(raw).trim().replace(/[\s.\-()]/g, '');
    if (d.startsWith('+84')) d = '0' + d.slice(3);
    else if (/^84\d{9,10}$/.test(d)) d = '0' + d.slice(2);
    return /^0\d{9,10}$/.test(d) ? d : null;
}

module.exports = { initFirebase, normalizePhone, SA_PATH };
