(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('changesDialog');
  const registration = navigator.serviceWorker?.register('./sw.js').catch(() => null);
  const bridge = {
    getInstalledVersion: () => '1.5 PWA',
    async checkUpdate(id) {
      try {
        const reg = await registration;
        if (!reg) throw Error();
        await reg.update();
        const worker = reg.installing;
        if (worker) await new Promise(resolve => {
          function done() { if (['installed','redundant','activated'].includes(worker.state)) resolve(); }
          worker.addEventListener('statechange', done);
          done();
        });
        window.modUpdateResult(id, reg.waiting ? {status:'available',version:'PWA',notes:'Đóng tất cả cửa sổ MOD Report rồi mở lại để dùng bản mới.'} : {status:'current'});
      } catch { window.modUpdateResult(id, {status:'error'}); }
    },
    openUpdate: () => dialog.close()
  };
  const version = bridge.getInstalledVersion();
  const currentNotes = 'Theo dõi tiến độ, tìm khu vực thiếu ảnh, tiếp tục ca và giữ ngày qua 0h. Xem trước, cảnh báo ảnh trùng, lưu lịch sử 7 hoặc 30 ngày và chia sẻ Excel. Chỉ tải về máy khi chọn trong Lịch sử. Khung Excel 4:3, tự cắt ảnh chụp dọc và vuông, giữ nguyên ảnh ngang và ảnh chèn.';
  const title = byId('changesTitle');
  const body = byId('changesList');
  const actions = byId('versionActions');
  let request = 0;

  function reset(label) {
    title.replaceChildren();
    title.textContent = label;
    body.replaceChildren();
    actions.replaceChildren();
    if (!dialog.open) dialog.showModal();
  }
  function add(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }
  function button(parent, label, action, primary = false) {
    const element = add(parent, 'button', label);
    element.type = 'button';
    if (primary) element.className = 'primary';
    element.onclick = action;
  }
  function branded(parent, number) {
    const line = add(parent, 'span', '');
    line.className = 'mod-brand';
    const logo = add(line, 'img', '');
    logo.src = 'mod-logo.png';
    logo.alt = '';
    add(line, 'span', 'MOD Version ' + number);
  }
  function openVersion() {
    ++request;
    reset('Version');
    add(body, 'p', 'Phiên bản đang dùng: ' + version);
    button(body, 'Kiểm tra cập nhật', () => check(true), true);
    add(body, 'h3', 'Có gì mới');
    add(body, 'p', currentNotes);
    button(actions, 'Đóng', () => dialog.close());
  }
  function check(manual) {
    const id = ++request;
    if (manual) {
      reset('Đang kiểm tra cập nhật…');
      button(actions, 'Đóng', () => dialog.close());
    }
    window.modUpdateResult = (responseId, result) => {
      if (request !== id || responseId !== id) return;
      if (result.status !== 'available' && !manual) return;
      if (result.status === 'available') {
        reset('Có bản cập nhật mới');
        branded(body, result.version);
        add(body, 'p', result.notes);
        button(actions, 'Để sau', () => dialog.close());
        button(actions, 'Đã hiểu', () => bridge.openUpdate());
      } else {
        reset('');
        if (result.status === 'current') {
          branded(title, version);
          add(body, 'p', 'Phần mềm của bạn đã được cập nhật');
        } else {
          title.textContent = 'Chưa kiểm tra được cập nhật';
          add(body, 'p', 'Kiểm tra kết nối mạng rồi thử lại.');
          button(actions, 'Thử lại', () => check(true), true);
        }
        button(actions, 'Đóng', () => dialog.close());
      }
    };
    bridge.checkUpdate(id);
  }
  for (const id of ['versionInfoLink', 'versionLink']) {
    byId(id).textContent = 'Version: ' + version;
    byId(id).onclick = openVersion;
  }
  dialog.addEventListener('close', () => ++request);
  check(false);
})();
