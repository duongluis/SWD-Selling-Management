// components/UI/ResetPasswordModal.jsx
// Admin đặt mật khẩu mới cho người dùng — chủ yếu cho tài khoản đăng nhập bằng SĐT
// (không nhận được thư đặt lại mật khẩu). Firebase client không cho đổi mật khẩu người
// khác, nên yêu cầu đi qua server NAS (firebase-admin), xem nas-server/server.js.

import { showAlert } from '@/components/Main/showAlert';
import { showSuccess } from '@/components/Main/showSuccess';
import { adminResetPassword } from '@/components/Utils/nasConfig';
import { accountSubtitle } from '@/components/Utils/phoneAuth';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

// Bỏ ký tự dễ nhầm (0/O, 1/l/I) vì admin thường đọc mật khẩu qua điện thoại
const genPassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < 8; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
};

export default function ResetPasswordModal({ visible, user, onClose }) {
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);

    const close = () => { if (!busy) { setPassword(''); onClose(); } };

    const submit = async () => {
        const pw = password.trim();
        if (pw.length < 6) { showAlert('Thông báo', 'Mật khẩu mới phải có ít nhất 6 ký tự'); return; }
        setBusy(true);
        try {
            await adminResetPassword(user.email, pw);
            const who = user.name || accountSubtitle(user);
            setPassword('');
            onClose();
            showSuccess('Đã đặt lại mật khẩu', `Mật khẩu mới của ${who}: ${pw}\nHãy gửi cho người dùng và nhắc họ đổi lại sau khi đăng nhập.`, () => { });
        } catch (e) {
            showAlert('Không đặt lại được mật khẩu', e.message);
        } finally {
            setBusy(false);
        }
    };

    if (!user) return null;

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
            <View style={S.overlay}>
                <View style={S.card}>
                    <View style={S.header}>
                        <Ionicons name="key-outline" size={18} color="#D97706" />
                        <Text style={S.title}>Đặt lại mật khẩu</Text>
                        <TouchableOpacity onPress={close} hitSlop={8}>
                            <Ionicons name="close" size={18} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    <Text style={S.who} numberOfLines={1}>{user.name || '—'} · {accountSubtitle(user)}</Text>
                    <Text style={S.hint}>Mật khẩu cũ sẽ hết hiệu lực và người dùng bị đăng xuất khỏi mọi thiết bị.</Text>

                    <View style={S.inputBox}>
                        <TextInput
                            style={S.input}
                            placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                            placeholderTextColor="#94A3B8"
                            autoCapitalize="none"
                            autoCorrect={false}
                            value={password}
                            onChangeText={setPassword}
                            editable={!busy}
                        />
                        <TouchableOpacity onPress={() => setPassword(genPassword())} disabled={busy} style={S.genBtn}>
                            <Ionicons name="shuffle-outline" size={14} color="#2563EB" />
                            <Text style={S.genText}>Tạo ngẫu nhiên</Text>
                        </TouchableOpacity>
                    </View>

                    <Text style={S.note}>Cần mở app trên máy cùng mạng LAN với NAS.</Text>

                    <TouchableOpacity style={[S.submit, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
                        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="checkmark-outline" size={16} color="#fff" />}
                        <Text style={S.submitText}>{busy ? 'Đang đặt lại...' : 'Đặt lại mật khẩu'}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const S = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', alignItems: 'center', padding: 16 },
    card: { width: '100%', maxWidth: 400, backgroundColor: '#fff', borderRadius: 14, padding: 18 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    title: { flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' },
    who: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 4 },
    hint: { fontSize: 12, color: '#64748B', marginBottom: 12, lineHeight: 17 },
    inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, paddingHorizontal: 10 },
    input: { flex: 1, paddingVertical: 10, fontSize: 14, color: '#0F172A' },
    genBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
    genText: { fontSize: 12, color: '#2563EB', fontWeight: '600' },
    note: { fontSize: 11, color: '#94A3B8', marginTop: 8 },
    submit: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 14, backgroundColor: '#D97706', borderRadius: 8, paddingVertical: 12 },
    submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
