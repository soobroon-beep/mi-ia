/* MI IA · Conectar el widget «Zelda» de la pantalla de inicio.
   El widget abre la app con ?action=widget&id=<huella>. Aquí confirmas con tu sesión de Google y el servidor
   (Nova-HUB/worker/widget-ia.mjs) deja que ESE widget lea tu resumen y platique con Zelda. La llave nunca pasa por aquí. */
'use strict';
(function () {
  const API = 'https://nova-hub-push.soobroon.workers.dev/widget/ia/', KEY = 'mi_widget_pending';
  const ss = {get() { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; }}, set(v) { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} }};
  const user = () => { try { return firebase.auth().currentUser; } catch { return null; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  async function post(path, body) {
    const u = user(); if (!u) throw new Error('Inicia sesión con Google primero');
    const token = await u.getIdToken(); let r;
    try { r = await fetch(API + path, {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + token}, body: JSON.stringify(body || {})}); } catch { throw new Error('Sin conexión con el servidor'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'El servidor no respondió');
  }
  function ask(id) {
    const c = MI.core();
    c.openSheet(`<h2>Conectar tu widget de Zelda</h2>
      <p class="sub" style="line-height:1.55">El widget podrá leer tu último resumen, tus avisos sin leer y cuántas mejoras faltan por aprobar, tus citas del calendario de tatuajes y tu briefing de Nova Hub, de ${esc(user().email || 'tu cuenta')}. Cuando le escribas, Zelda contestará con lo que sabe de ti y la charla se guardará aquí. Acepta solo si acabas de tocar «Conectar» en tu widget.</p>
      <div class="row" style="margin-top:20px"><button class="btn" data-act="closeSheet" id="wlNo">Ahora no</button><button class="btn pri" style="flex:1" id="wlYes">Conectar</button></div>`);
    document.getElementById('wlNo').addEventListener('click', () => ss.set(''));
    document.getElementById('wlYes').addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Conectando…';
      try { await post('link', {id}); ss.set(''); c.closeSheet(); c.toast('Widget conectado. En él toca actualizar'); }
      catch (err) { b.disabled = false; b.textContent = 'Conectar'; c.toast(err.message); }
    });
  }
  window.unlinkZeldaWidgets = async b => {
    if (!confirm('¿Desconectar tus widgets de Zelda? Dejarán de leer tu resumen hasta que los conectes otra vez.')) return;
    b.disabled = true; try { await post('unlink'); MI.core().toast('Widgets desconectados'); } catch (e) { MI.core().toast(e.message); } b.disabled = false;
  };
  const p = new URLSearchParams(location.search);
  if (p.get('action') === 'widget') { ss.set(p.get('id') || ''); history.replaceState(null, '', location.pathname); }
  const id = ss.get(); if (!/^[0-9a-f]{64}$/.test(id)) { ss.set(''); return; }
  // Si aún no hay sesión, la app muestra su bienvenida; al entrar con Google sale la confirmación
  let shown = false; const go = () => { if (!shown && user() && window.MI) { shown = true; setTimeout(() => ask(id), 300); } };
  addEventListener('mi-auth', go); go();
})();
