window.META_LOGIN = {"org": "1517045174827727", "login": "https://tvgebeumarjnwjvuffva.supabase.co/functions/v1/meta-login", "url": "https://tvgebeumarjnwjvuffva.supabase.co", "key": "sb_publishable_iRu43g7bCeuxvzPI2ac6eQ_ftaGT4PS", "back": "https://noobevil234-eng.github.io/meta/"};
// Is the login server ready? Only then do the games show their Meta buttons.
(() => {
  const M = window.META_LOGIN; try { M.ready = localStorage.getItem('meta-ready') === '1'; } catch { M.ready = false; }
  fetch(M.login).then(r => r.json()).then(j => { const was = M.ready; M.ready = !!j.ready; try { if (M.ready) localStorage.setItem('meta-ready', '1'); else localStorage.removeItem('meta-ready'); } catch { /* private window */ } if (was !== M.ready) dispatchEvent(new Event('meta-ready')); }).catch(() => {});
})();
