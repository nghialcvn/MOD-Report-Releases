(() => {
  const key = 'mod-report.install-hint.seen';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)');
  if (!ios || navigator.standalone || standalone.matches) return;
  const hint = document.querySelector('#installHint');
  const sheet = document.querySelector('#installSheet');
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch { /* Storage may be disabled in this browser. */ }
  hint.hidden = false;
  function dismiss() {
    hint.hidden = true;
    if (sheet.open) sheet.close();
  }
  document.querySelector('#installHow').onclick = () => sheet.showModal();
  document.querySelector('#installMute').onclick = dismiss;
  document.querySelector('#installDone').onclick = dismiss;
  standalone.addEventListener('change', event => { if (event.matches) dismiss(); });
  window.addEventListener('storage', event => { if (event.key === key && event.newValue) dismiss(); });
})();
