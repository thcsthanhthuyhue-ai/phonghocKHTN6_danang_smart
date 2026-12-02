/* =====================================================================
   MÃ DỰ THI – chống thi hộ trong bài KIỂM TRA online
   - Giáo viên tạo mã ngẫu nhiên (6 kí tự) cho từng học sinh trong 🔐 Quản trị → Danh sách HS → 🔑 Mã dự thi,
     in phiếu / tải Excel, phát riêng cho từng em trước buổi kiểm tra.
   - Phần mềm chỉ lưu "dấu vân tay" (băm SHA-256) của mã trong danh sách học sinh (trường mh), không lưu mã gốc,
     nên xem mã nguồn hay dữ liệu cũng không biết được mã của bạn khác.
   - Khi vào Kiểm tra: em nào đã được cấp mã phải nhập đúng mã mới được làm bài. Bật "Bắt buộc mã dự thi"
     trong Cài đặt thì em chưa có mã (kể cả thí sinh tự do) cũng không vào thi được.
   ===================================================================== */
const MDT = {
  CHU: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', // bỏ I, O, 0, 1 để học sinh khỏi nhầm
  sinh() { const a = new Uint32Array(6); crypto.getRandomValues(a); return Array.from(a, x => MDT.CHU[x % MDT.CHU.length]).join(''); },
  chuan: m => String(m || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1'),
  async bam(ma, sbd) {
    const t = new TextEncoder().encode('KHTN6|' + norm(sbd || '') + '|' + MDT.chuan(ma));
    if (crypto.subtle) { const h = await crypto.subtle.digest('SHA-256', t); return Array.from(new Uint8Array(h)).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); }
    let h = 2166136261; for (const b of t) { h ^= b; h = Math.imul(h, 16777619) >>> 0; } return 'f' + h.toString(16); // dự phòng khi trình duyệt không hỗ trợ (mở file trực tiếp)
  },
  async dung(rec, ma) { return !!(rec && rec.mh && ma && (await MDT.bam(ma, rec.sbd)) === rec.mh); },
  batBuoc: () => !!(typeof SET !== 'undefined' && SET && SET.maDuThi),
  /* Kiểm tra trước khi vào thi. rec = học sinh đã chọn trong danh sách (null nếu thí sinh tự do). Trả về chuỗi lỗi hoặc '' */
  async kiem(rec, ma) {
    if (rec && rec.mh) return (await MDT.dung(rec, ma)) ? '' : (ma ? '🔑 Mã dự thi không đúng. Em kiểm tra lại phiếu mã giáo viên phát (không phân biệt chữ hoa, chữ thường).' : '🔑 Em hãy nhập mã dự thi do giáo viên cấp.');
    if (MDT.batBuoc()) return '🔑 Bài kiểm tra yêu cầu mã dự thi nhưng em chưa được cấp mã. Hãy báo giáo viên.';
    return '';
  },
  oNhap: () => `<div class="form-grid one mdt"><label>🔑 Mã dự thi <small>(giáo viên phát riêng cho từng em)</small><input id="sMa" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="Ví dụ: K7P2QX"></label></div>`,
  /* Giao diện tạo mã cho giáo viên. list = danh sách học sinh; luu(listMoi) = hàm lưu danh sách (máy này hoặc máy chủ) */
  moQuanLy(list, luu, tenTruong = '') {
    const co = list.filter(r => r.mh).length;
    modal('mdtBox', '🔑 Mã dự thi – chống thi hộ', `<p>Chọn lớp → bấm <b>Tạo mã</b>. Mỗi học sinh nhận một mã 6 kí tự ngẫu nhiên. <b>Phần mềm chỉ lưu dạng mã hoá</b>, vì vậy hãy <b>tải Excel hoặc in phiếu ngay</b> sau khi tạo (đóng cửa sổ là không xem lại được mã gốc; khi cần thì tạo lại mã mới).</p>
      <p class="note">Hiện có <b>${co}</b>/${list.length} học sinh đã có mã. Học sinh đã có mã bắt buộc phải nhập đúng mã mới vào được bài <b>Kiểm tra</b> (Luyện tập không cần mã).</p>
      <div class="lopbox" id="mdtL">${lopChecklist(list)}</div><p class="note" id="mdtN"></p>
      <div class="row"><label class="chk"><input type="checkbox" id="mdtChua"> Chỉ tạo cho em chưa có mã</label></div>
      <div class="row"><button class="btn main" id="mdtTao">🔑 Tạo mã cho các lớp đã chọn</button><button class="btn ghost" id="mdtXoa">🗑 Xoá mã của các lớp đã chọn</button></div>
      <div class="fb" id="mdtFb"></div><div id="mdtKQ"></div>`, `<button class="btn ghost" onclick="closeModal('mdtBox')">Đóng</button>`, true);
    const box = $('#mdtL'), cnt = () => { const L = lopDaChon(box); $('#mdtN').textContent = L.length ? `Đã chọn ${L.length} lớp · ${list.filter(r => L.includes(r.lop)).length} học sinh` : 'Chưa chọn lớp nào.'; };
    lopChecklistBind(box, cnt); cnt();
    $('#mdtTao').onclick = async () => {
      const L = lopDaChon(box); if (!L.length) return feedback($('#mdtFb'), 'bad', 'Hãy chọn ít nhất một lớp.');
      const chi = $('#mdtChua').checked, kq = [];
      for (const r of list) if (L.includes(r.lop) && !(chi && r.mh)) { const ma = MDT.sinh(); r.mh = await MDT.bam(ma, r.sbd); kq.push({ r, ma }); }
      if (!kq.length) return feedback($('#mdtFb'), 'info', 'Không có học sinh nào cần tạo mã.');
      try { await luu(list); } catch (e) { return feedback($('#mdtFb'), 'bad', '✘ Chưa lưu được: ' + esc(e.message)); }
      kq.sort((a, b) => String(a.r.lop).localeCompare(b.r.lop, 'vi', { numeric: true }) || String(a.r.name).localeCompare(b.r.name, 'vi'));
      feedback($('#mdtFb'), 'good', `✔ Đã tạo ${kq.length} mã. <b>Hãy tải Excel hoặc in phiếu ngay.</b>`);
      $('#mdtKQ').innerHTML = `<div class="row"><button class="btn main" id="mdtX">⬇ Tải Excel danh sách mã</button><button class="btn" id="mdtIn">🖨 In phiếu mã (cắt phát cho từng em)</button></div>
        <div class="adm-wrap"><table class="adm-table" style="min-width:0"><thead><tr><th>STT</th><th>Họ và tên</th><th>SBD</th><th>Lớp</th><th>Mã dự thi</th></tr></thead><tbody>${kq.map((x, i) => `<tr><td>${i + 1}</td><td class="l">${esc(x.r.name)}</td><td>${esc(x.r.sbd)}</td><td>${esc(x.r.lop)}</td><td class="mono">${x.ma}</td></tr>`).join('')}</tbody></table></div>`;
      $('#mdtX').onclick = () => download(buildXlsx({ name: 'MaDuThi', title: 'DANH SÁCH MÃ DỰ THI' + (tenTruong ? ' – ' + tenTruong.toUpperCase() : ''), head: ['STT', 'Họ và tên', 'Số báo danh', 'Lớp', 'Mã dự thi'], widths: [6, 28, 14, 8, 14], rows: kq.map((x, i) => [i + 1, x.r.name, x.r.sbd, x.r.lop, x.ma]) }), 'MaDuThi_' + new Date().toISOString().slice(0, 10) + '.xlsx');
      $('#mdtIn').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('Trình duyệt chặn cửa sổ in – hãy cho phép cửa sổ bật lên');
        w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu mã dự thi</title><style>body{font-family:Arial,sans-serif;margin:10mm}.g{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4mm}.p{border:1.5px dashed #555;padding:4mm;break-inside:avoid;font-size:13px}.m{font:700 22px "Courier New",monospace;letter-spacing:3px;margin:2mm 0}</style></head><body><div class="g">${kq.map(x => `<div class="p"><b>${esc(x.r.name)}</b><br>Lớp ${esc(x.r.lop)} · SBD ${esc(x.r.sbd)}<div class="m">${x.ma}</div><small>Mã dự thi – giữ bí mật, không cho bạn khác mượn.</small></div>`).join('')}</div><script>print()<\/script></body></html>`); w.document.close(); };
    };
    $('#mdtXoa').onclick = async () => {
      const L = lopDaChon(box); if (!L.length) return feedback($('#mdtFb'), 'bad', 'Hãy chọn lớp cần xoá mã.');
      if (!await confirmBox('Xoá mã dự thi?', `Học sinh ${L.length} lớp đã chọn sẽ vào Kiểm tra không cần mã (trừ khi bật “Bắt buộc mã dự thi”).`, 'Xoá mã')) return;
      list.forEach(r => { if (L.includes(r.lop)) delete r.mh; });
      try { await luu(list); feedback($('#mdtFb'), 'good', '✔ Đã xoá mã của các lớp đã chọn.'); } catch (e) { feedback($('#mdtFb'), 'bad', '✘ ' + esc(e.message)); }
    };
  }
};
