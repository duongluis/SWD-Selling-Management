// components/Utils/nasConfig.js
// Cấu hình server NAS (swd-backup-server) lưu trong localStorage của trình duyệt admin.
// Dùng chung cho backup dữ liệu (home.jsx) và đặt lại mật khẩu (nasAdmin.js).

import auth from '@/config/firebaseConfig';
import { Platform } from 'react-native';

const NAS_URL_KEY = 'swd_nas_url';
const NAS_KEY_KEY = 'swd_nas_key';

export const loadNasCfg = () => {
    if (Platform.OS !== 'web') return { url: '', key: '' };
    try {
        return {
            url: localStorage.getItem(NAS_URL_KEY) || '',
            key: localStorage.getItem(NAS_KEY_KEY) || '',
        };
    } catch {
        return { url: '', key: '' };
    }
};

export const saveNasCfg = (url, key) => {
    if (Platform.OS !== 'web') return;
    try {
        localStorage.setItem(NAS_URL_KEY, url.trim());
        localStorage.setItem(NAS_KEY_KEY, key.trim());
    } catch { /* trình duyệt chặn storage — bỏ qua */ }
};

/**
 * Thiếu "http://" thì fetch coi "192.168.x.x:3099" là đường dẫn tương đối
 * → request đi vào chính web server đang chạy app (404/405 từ nginx).
 */
export const normalizeNasUrl = (url) => {
    const u = (url || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    return /^https?:\/\//i.test(u) ? u : `http://${u}`;
};

/** Gọi API quản trị trên NAS, kèm ID token Firebase của admin đang đăng nhập */
async function callNasAdmin(path, body) {
    const base = normalizeNasUrl(loadNasCfg().url);
    if (!base) {
        throw new Error('Chưa cấu hình địa chỉ NAS trên trình duyệt này. Vào Trang chủ → Xuất dữ liệu → Cấu hình NAS.');
    }
    const user = auth.currentUser;
    if (!user) throw new Error('Phiên đăng nhập Firebase đã hết, vui lòng đăng nhập lại.');
    const token = await user.getIdToken();

    let res;
    try {
        res = await fetch(`${base}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(body),
        });
    } catch {
        throw new Error(`Không kết nối được NAS (${base}). Kiểm tra máy đang cùng mạng LAN với NAS và container swd-backup-server đang chạy.`);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
        if (!data) throw new Error(`NAS lỗi (HTTP ${res.status}): server NAS chưa được cập nhật bản có chức năng này, hoặc sai địa chỉ.`);
        throw new Error(data.error || `NAS lỗi (HTTP ${res.status})`);
    }
    return data;
}

/** Admin đặt mật khẩu mới cho tài khoản `email` (Firebase Auth + passwordHash) */
export const adminResetPassword = (email, newPassword) =>
    callNasAdmin('/admin/reset-password', { email, newPassword });
