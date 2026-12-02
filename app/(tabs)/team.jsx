// app/(tabs)/team.jsx
import { useScreenData } from '@/components/Hooks/useScreenData';
import BgWatermark from '@/components/Main/BgWatermark';
import { useLayout } from '@/components/Main/TabScreenLayout';
import UserDetail from '@/components/UI/UserDetail';
import { accountSubtitle } from '@/components/Utils/phoneAuth';
import { getRole } from '@/components/Utils/roleHelper';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView, StyleSheet, Text, TouchableOpacity, View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtPhone } from '../../components/Utils/formatters';

// Khoá theo role đã chuẩn hoá (getRole) — Firestore lưu role không đồng nhất
// ("Nhân viên bán hàng" / "nhân viên bán hàng" / "sale"...), gom theo chuỗi thô sẽ tách
// cùng 1 role thành nhiều nhóm.
const ROLE_DISPLAY = {
    daily: 'Đại lý',
    phantan: 'Đối tác',
    ctv: 'CTV',
    sale: 'Nhân viên bán hàng',
    admin: 'Admin',
    giamdoc: 'Giám đốc',
};

// Role lạ (getRole trả 'other') vẫn tách nhóm theo chuỗi gốc, chỉ bỏ khác biệt hoa thường/khoảng trắng
const roleKey = (m) => {
    const r = getRole(m);
    return r !== 'other' ? r : (String(m.role || '').trim().toLowerCase() || 'other');
};
const roleTitle = (m) => ROLE_DISPLAY[getRole(m)] || String(m.role || '').trim() || '—';

function MemberCard({ member, onPress }) {
    const roleLabel = roleTitle(member);
    return (
        <TouchableOpacity style={styles.card} onPress={() => onPress(member)} activeOpacity={0.7}>
            <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                    {(member.name || member.email || '?')[0].toUpperCase()}
                </Text>
            </View>
            <View style={styles.cardContent}>
                <Text style={styles.name} numberOfLines={1}>{member.name || member.companyName || '—'}</Text>
                <Text style={styles.email} numberOfLines={1}>{accountSubtitle(member)}</Text>
                <View style={styles.metaRow}>
                    <Ionicons name="call-outline" size={12} color="#94A3B8" />
                    <Text style={styles.metaText}>{fmtPhone(member.phone)}</Text>
                    <View style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>{roleLabel}</Text>
                    </View>
                </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
        </TouchableOpacity>
    );
}

export default function TeamView() {
    const insets = useSafeAreaInsets();
    const { isDesktop } = useLayout();

    // ← Chỉ dùng useScreenData, bỏ hết state thủ công
    const { data: members, loading, refreshing, refresh, error } = useScreenData('team');
    const [selectedMember, setSelectedMember] = useState(null);

    const grouped = members.reduce((acc, m) => {
        const key = roleKey(m);
        if (!acc[key]) acc[key] = { title: roleTitle(m), data: [] };
        acc[key].data.push(m);
        return acc;
    }, {});

    const ROLE_ORDER = { daily: 1, phantan: 2, ctv: 3 };

    const roleSections = Object.entries(grouped)
        .sort(([a], [b]) => (ROLE_ORDER[a] || 99) - (ROLE_ORDER[b] || 99))
        .map(([, section]) => section);

    if (loading) {
        return (
            <View style={[styles.root, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color="#2563EB" />
                <Text style={styles.loadingText}>Đang tải...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={[styles.root, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
                <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={refresh}> {/* ← refresh thay vì fetchTeam */}
                    <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <BgWatermark />
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Đội ngũ của tôi</Text>
                <Text style={styles.headerSub}>{members.length} thành viên trực thuộc</Text>
            </View>

            <View style={[styles.contentRow, isDesktop && styles.contentRowDesktop]}>
                <View style={styles.listContainer}>
                    <ScrollView
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
                        showsVerticalScrollIndicator={true}
                        contentContainerStyle={styles.scrollContent}
                    >
                        {members.length === 0 ? (
                            <View style={styles.empty}>
                                <Ionicons name="people-outline" size={64} color="#CBD5E1" />
                                <Text style={styles.emptyTitle}>Chưa có thành viên</Text>
                                <Text style={styles.emptyDesc}>
                                    Khi bạn giới thiệu người khác, họ sẽ xuất hiện tại đây.
                                </Text>
                            </View>
                        ) : (
                            roleSections.map(section => (
                                <View key={section.title} style={styles.section}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>{section.title}</Text>
                                        <Text style={styles.sectionCount}>{section.data.length}</Text>
                                    </View>
                                    {section.data.map(member => (
                                        <MemberCard
                                            key={member.docId || member.email}
                                            member={member}
                                            onPress={setSelectedMember}
                                        />
                                    ))}
                                </View>
                            ))
                        )}
                        <View style={{ height: insets.bottom + 20 }} />
                    </ScrollView>
                </View>

                {isDesktop && selectedMember && (
                    <UserDetail
                        user={selectedMember}
                        onClose={() => setSelectedMember(null)}
                        onUpdated={(updated) => setSelectedMember(updated)}
                    />
                )}
            </View>

            {/* Mobile: hiện UserDetail dạng bottom sheet (giống màn Người dùng) */}
            {!isDesktop && selectedMember && (
                <Modal visible={!!selectedMember} animationType="slide" transparent onRequestClose={() => setSelectedMember(null)}>
                    <View style={styles.modalBackdrop}>
                        <Pressable style={{ flex: 1 }} onPress={() => setSelectedMember(null)} />
                        <View style={[styles.modalContent, { paddingBottom: insets.bottom }]}>
                            <UserDetail
                                user={selectedMember}
                                onClose={() => setSelectedMember(null)}
                                onUpdated={(updated) => setSelectedMember(updated)}
                            />
                        </View>
                    </View>
                </Modal>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#F8FAFC' },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { height: '80%', backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
    header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#0F172A', letterSpacing: -0.5 },
    headerSub: { fontSize: 14, color: '#64748B', marginTop: 4 },
    contentRow: { flex: 1, flexDirection: 'column' },
    contentRowDesktop: { flexDirection: 'row' },
    listContainer: { flex: 1, minWidth: 0 },
    scrollContent: { paddingHorizontal: 16, paddingTop: 12 },
    section: { marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
    sectionCount: { fontSize: 13, fontWeight: '600', color: '#64748B', backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
    card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 4, elevation: 1 },
    avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    avatarText: { fontSize: 20, fontWeight: '800', color: '#2563EB' },
    cardContent: { flex: 1 },
    name: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 2 },
    email: { fontSize: 12, color: '#64748B', marginBottom: 4 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    metaText: { fontSize: 12, color: '#94A3B8' },
    roleBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    roleBadgeText: { fontSize: 10, fontWeight: '600', color: '#475569' },
    loadingText: { marginTop: 12, color: '#94A3B8' },
    errorText: { marginTop: 12, color: '#EF4444', textAlign: 'center', marginHorizontal: 24 },
    retryBtn: { marginTop: 16, backgroundColor: '#2563EB', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
    retryText: { color: '#FFF', fontWeight: '600' },
    empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#64748B' },
    emptyDesc: { fontSize: 14, color: '#94A3B8', textAlign: 'center', paddingHorizontal: 32 },
});