// components/Utils/phoneAuth.js
// Đăng nhập bằng số điện thoại trên nền Firebase Email/Password.
//
// - Mã định danh tài khoản vẫn là email (users/{email}, advisor, chat... đều dùng email).
// - Người không có Gmail được cấp email nội bộ "<sđt>@sdt.swd.vn" — không ai nhận thư ở đây,
//   chỉ để Firebase Auth có định danh. Giao diện ẩn email này, hiển thị SĐT thay vào.
// - phoneIndex/{sđt} = { email } — bảng tra cứu đọc được khi CHƯA đăng nhập (màn đăng nhập
//   cần tra SĐT → email), nên chỉ chứa đúng email, không chứa thông tin nào khác.

import { db } from '@/config/firebaseConfig';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';

export const PHONE_EMAIL_DOMAIN = 'sdt.swd.vn';

/**
 * Chuẩn hoá SĐT Việt Nam về dạng 0xxxxxxxxx.
 * Nhận "0901 234 567", "090.123.4567", "+84901234567", "84901234567".
 * Trả về null nếu không phải SĐT hợp lệ (10 số di động hoặc 11 số cố định).
 */
export function normalizePhone(raw) {
    if (!raw) return null;
    let d = String(raw).trim().replace(/[\s.\-()]/g, '');
    if (d.startsWith('+84')) d = '0' + d.slice(3);
    else if (/^84\d{9,10}$/.test(d)) d = '0' + d.slice(2);
    return /^0\d{9,10}$/.test(d) ? d : null;
}

export const phoneToEmail = (phone) => `${phone}@${PHONE_EMAIL_DOMAIN}`;

export const isSyntheticEmail = (email) =>
    typeof email === 'string' && email.toLowerCase().endsWith(`@${PHONE_EMAIL_DOMAIN}`);

/** Email để hiển thị — rỗng nếu là email nội bộ */
export const displayEmail = (email) => (isSyntheticEmail(email) ? '' : email || '');

/** Dòng phụ dưới tên người dùng: email thật, hoặc SĐT nếu tài khoản dùng email nội bộ */
export const accountSubtitle = (u) => displayEmail(u?.email) || u?.phone || '';

/** Tra email của tài khoản đăng ký SĐT này — null nếu chưa có */
export async function emailForPhone(phone) {
    const snap = await getDoc(doc(db, 'phoneIndex', phone));
    return snap.exists() ? snap.data().email || null : null;
}

/**
 * Cập nhật bảng tra SĐT khi SĐT của tài khoản `email` đổi từ oldRaw → newRaw.
 * Gọi TRƯỚC khi ghi users/{email}: ném lỗi nếu SĐT mới đã thuộc tài khoản khác.
 */
export async function syncPhoneIndex(email, oldRaw, newRaw) {
    const oldPhone = normalizePhone(oldRaw);
    const newPhone = normalizePhone(newRaw);

    if (newPhone) {
        const owner = await emailForPhone(newPhone);
        if (owner && owner !== email) {
            throw new Error(`Số điện thoại ${newPhone} đã được dùng cho một tài khoản khác.`);
        }
        if (!owner) {
            await setDoc(doc(db, 'phoneIndex', newPhone), { email, updatedAt: new Date().toISOString() });
        }
    }
    if (oldPhone && oldPhone !== newPhone) {
        // Chỉ xoá khi bản ghi cũ đúng là của tài khoản này
        const owner = await emailForPhone(oldPhone).catch(() => null);
        if (owner === email) await deleteDoc(doc(db, 'phoneIndex', oldPhone));
    }
}

/**
 * Kiểm tra SĐT khi lưu hồ sơ. Trả về chuỗi lỗi, hoặc '' nếu hợp lệ.
 * - Tài khoản email nội bộ bắt buộc có SĐT (đó là cách duy nhất để đăng nhập).
 * - Chỉ kiểm tra định dạng khi SĐT thay đổi, để không chặn lưu hồ sơ cũ có SĐT nhập lệch chuẩn.
 */
export function phoneInputError(email, oldRaw, newRaw) {
    const v = (newRaw || '').trim();
    if (!v) return isSyntheticEmail(email) ? 'Tài khoản đăng nhập bằng SĐT bắt buộc phải có số điện thoại' : '';
    if (v === (oldRaw || '').trim()) return '';
    return normalizePhone(v) ? '' : 'Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0)';
}
