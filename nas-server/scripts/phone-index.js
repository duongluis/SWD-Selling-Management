// Kiểm tra SĐT của toàn bộ tài khoản và đổ dữ liệu vào bảng tra phoneIndex
// (để người dùng hiện có đăng nhập được bằng SĐT).
//
// Chạy trong container trên NAS:
//   docker exec swd-backup-server node scripts/phone-index.js           → chỉ báo cáo, KHÔNG ghi gì
//   docker exec swd-backup-server node scripts/phone-index.js --apply   → ghi phoneIndex
//
// Chỉ ghi cho SĐT hợp lệ và không trùng. Tài khoản thiếu SĐT / sai định dạng / trùng số
// được liệt kê để admin sửa tay ở màn "Chỉnh sửa" người dùng (lưu lại là tự ghi phoneIndex).

const { initFirebase, normalizePhone, SA_PATH } = require('../firebase');

async function main() {
    const apply = process.argv.includes('--apply');
    const fb = initFirebase();
    if (!fb) {
        console.error(`Không tìm thấy service account tại ${SA_PATH}`);
        process.exit(1);
    }

    const [usersSnap, indexSnap] = await Promise.all([
        fb.db.collection('users').get(),
        fb.db.collection('phoneIndex').get(),
    ]);
    const indexed = new Map(indexSnap.docs.map(d => [d.id, d.data().email]));

    const missing = [];   // không có SĐT
    const invalid = [];   // có nhưng sai định dạng
    const byPhone = new Map(); // sđt → [email]

    for (const d of usersSnap.docs) {
        const u = d.data();
        const email = d.id;
        const label = `${email} (${u.name || u.companyName || 'không tên'})`;
        if (!u.phone || !String(u.phone).trim()) { missing.push(label); continue; }
        const phone = normalizePhone(u.phone);
        if (!phone) { invalid.push(`${label} — "${u.phone}"`); continue; }
        if (!byPhone.has(phone)) byPhone.set(phone, []);
        byPhone.get(phone).push({ email, label });
    }

    const duplicates = [...byPhone].filter(([, list]) => list.length > 1);
    const toWrite = [];
    const conflicts = [];
    let alreadyOk = 0;
    for (const [phone, list] of byPhone) {
        if (list.length > 1) continue;
        const { email, label } = list[0];
        const owner = indexed.get(phone);
        if (owner === email) alreadyOk++;
        else if (owner) conflicts.push(`${phone}: phoneIndex trỏ tới ${owner}, nhưng ${label} cũng dùng số này`);
        else toWrite.push({ phone, email });
    }

    console.log(`\n=== Báo cáo SĐT — ${usersSnap.size} tài khoản ===`);
    console.log(`Đã có trong bảng tra:       ${alreadyOk}`);
    console.log(`Sẽ ghi vào bảng tra:        ${toWrite.length}`);
    console.log(`Thiếu SĐT:                  ${missing.length}`);
    console.log(`SĐT sai định dạng:          ${invalid.length}`);
    console.log(`SĐT trùng nhiều tài khoản:  ${duplicates.length}`);
    console.log(`Xung đột với bảng tra:      ${conflicts.length}`);

    if (missing.length) console.log('\n— Thiếu SĐT (chưa đăng nhập bằng SĐT được, vẫn dùng Gmail):\n  ' + missing.join('\n  '));
    if (invalid.length) console.log('\n— SĐT sai định dạng:\n  ' + invalid.join('\n  '));
    if (duplicates.length) {
        console.log('\n— SĐT trùng (KHÔNG ghi, cần sửa để mỗi số chỉ thuộc 1 tài khoản):');
        for (const [phone, list] of duplicates) console.log(`  ${phone}: ${list.map(x => x.label).join(' | ')}`);
    }
    if (conflicts.length) console.log('\n— Xung đột:\n  ' + conflicts.join('\n  '));

    if (!apply) {
        console.log('\n(Chế độ xem trước — chưa ghi gì. Thêm --apply để ghi.)');
        return;
    }
    if (!toWrite.length) { console.log('\nKhông có gì để ghi.'); return; }

    const now = new Date().toISOString();
    for (let i = 0; i < toWrite.length; i += 400) {
        const batch = fb.db.batch();
        for (const { phone, email } of toWrite.slice(i, i + 400)) {
            batch.set(fb.db.collection('phoneIndex').doc(phone), { email, updatedAt: now });
        }
        await batch.commit();
    }
    console.log(`\nĐã ghi ${toWrite.length} SĐT vào phoneIndex.`);
}

main().catch(e => { console.error(e); process.exit(1); });
