/* MI IA · tus propias API Keys (Claude, ChatGPT, Gemini, OpenRouter, Groq).
   Solo se usan si tú pegas una. Cada llave va directo de tu aparato al servicio de esa IA, nunca pasa por otro servidor.
   Aquí solo está la parte que habla con cada servicio; guardarlas y elegirlas vive en app.js
   (Firestore: users/{uid}/brains/_core/llaves/{servicio}, que por reglas solo puede leer tu cuenta). */
(function (root) {
  'use strict';
  const PROV = {
    claude: {name: 'Claude', by: 'Anthropic', url: 'https://platform.claude.com/settings/keys', use: 'https://platform.claude.com/usage', ph: 'sk-ant-…', kind: 'claude'},
    openai: {name: 'ChatGPT', by: 'OpenAI', url: 'https://platform.openai.com/api-keys', use: 'https://platform.openai.com/usage', ph: 'sk-…', kind: 'openai'},
    gemini: {name: 'Gemini', by: 'Google', url: 'https://aistudio.google.com/apikey', use: 'https://aistudio.google.com/usage', ph: 'Pega tu llave de Google AI Studio', kind: 'gemini'},
    openrouter: {name: 'OpenRouter', by: 'Grok, DeepSeek, Mistral y más con una sola llave', url: 'https://openrouter.ai/keys', use: 'https://openrouter.ai/activity', ph: 'sk-or-…', kind: 'compat', base: 'https://openrouter.ai/api/v1'},
    groq: {name: 'Groq', by: 'Modelos abiertos, muy rápida', url: 'https://console.groq.com/keys', use: 'https://console.groq.com/dashboard/usage', ph: 'gsk_…', kind: 'compat', base: 'https://api.groq.com/openai/v1'}
  };
  const OA = 'https://api.openai.com/v1', AN = 'https://api.anthropic.com/v1', GE = 'https://generativelanguage.googleapis.com/v1beta';
  const NOT_CHAT = /embed|whisper|tts|audio|realtime|transcri|image|imagen|veo|dall-e|sora|moderation|guard|orpheus|aqa|live|lyria|robotics|computer-use|deep-research|instruct|babbage|davinci|video|music/i;

  const MSG = {auth: 'la llave no es válida o fue borrada', credit: 'esa cuenta no tiene saldo', rate: 'llegó a su límite por ahora', model: 'ese modelo no está disponible con tu llave', net: 'no hubo conexión con el servicio', empty: 'contestó vacío', other: 'el servicio falló'};
  class KeyError extends Error { constructor(kind, detail, status) { super(MSG[kind] || MSG.other); this.kind = kind; this.detail = detail || ''; this.status = status || 0; } }
  function kindOf(status, t) {
    if (status === 402 || /credit balance|insufficient_quota|insufficient credits|exceeded your current quota|billing/i.test(t) && !/free_tier|per ?minute|per ?day/i.test(t)) return 'credit';
    if (status === 401 || status === 403 || /api key not valid|invalid.{0,12}api.?key|API_KEY_INVALID/i.test(t)) return 'auth';
    return status === 429 ? 'rate' : status === 404 || status === 400 ? 'model' : 'other';
  }
  async function http(url, o, ms, f) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 20000); let r, raw;
    try { r = await (f || root.fetch.bind(root))(url, Object.assign({signal: c.signal}, o)); raw = await r.text(); } catch { throw new KeyError('net'); } finally { clearTimeout(t); }
    let j = null; try { j = JSON.parse(raw); } catch {}
    if (!r.ok) { const e = j && (Array.isArray(j) ? j[0] : j).error, d = String((e && (e.message || e)) || raw || '').slice(0, 300); throw new KeyError(kindOf(r.status, d + ' ' + ((e && (e.code || e.type || e.status)) || '')), d, r.status); }
    if (!j) throw new KeyError('other'); return j;
  }
  const heads = (p, key) => p.kind === 'claude' ? {'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true'} : p.kind === 'gemini' ? {'x-goog-api-key': key} : {authorization: 'Bearer ' + key};

  /* Modelos que puede usar esa llave. Sirve también para comprobar que la llave es buena. */
  async function models(id, key, f) {
    const p = PROV[id], h = {headers: heads(p, key)}; let out = [];
    if (p.kind === 'claude') out = ((await http(AN + '/models?limit=1000', h, 0, f)).data || []).map(m => ({id: m.id, name: m.display_name || m.id}));
    else if (p.kind === 'gemini') out = ((await http(GE + '/models?pageSize=1000', h, 0, f)).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => ({id: String(m.name).replace(/^models\//, ''), name: m.displayName || m.name})).filter(m => !NOT_CHAT.test(m.id)).reverse();
    else if (p.kind === 'openai') {
      const all = ((await http(OA + '/models', h, 0, f)).data || []).filter(m => /^(gpt-|chatgpt-|o\d)/.test(m.id) && !NOT_CHAT.test(m.id)).sort((a, b) => (b.created || 0) - (a.created || 0)), ids = new Set(all.map(m => m.id));
      out = all.filter(m => !ids.has(m.id.replace(/-\d{4}-\d{2}-\d{2}$/, '')) || !/-\d{4}-\d{2}-\d{2}$/.test(m.id)).map(m => ({id: m.id, name: m.id.replace(/^gpt-/, 'GPT-')})); // sin las copias con fecha
    } else {
      if (id === 'openrouter') await http(p.base + '/key', h, 0, f); // su lista de modelos es pública: la llave se comprueba aparte
      out = ((await http(p.base + '/models', h, 0, f)).data || []).filter(m => !NOT_CHAT.test(m.id.replace(/instruct/gi, '')) && m.active !== false).map(m => ({id: m.id, name: m.name || m.id.split('/').pop()}));
    }
    if (!out.length) throw new KeyError('model', 'La llave no tiene modelos de chat'); return out;
  }

  /* Los servicios piden que la plática empiece con el usuario y que se alternen los turnos. */
  function split(messages) {
    const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n'), turns = [];
    for (const m of messages) { if (m.role === 'system' || !String(m.content || '').trim() || (!turns.length && m.role !== 'user')) continue; const l = turns[turns.length - 1]; if (l && l.role === m.role) l.content += '\n\n' + m.content; else turns.push({role: m.role, content: m.content}); }
    return {system, turns};
  }
  async function chat(id, key, model, messages, o) {
    o = o || {}; const p = PROV[id], {system, turns} = split(messages), max = 8192; // con margen: varios modelos «piensan» y eso cuenta en el límite
    let raw = null; const post = async (url, body) => raw = await http(url, {method: 'POST', headers: Object.assign({'content-type': 'application/json'}, heads(p, key)), body: JSON.stringify(body)}, o.timeout || 100000, o.fetch);
    let text = '';
    if (p.kind === 'claude') text = ((await post(AN + '/messages', {model, max_tokens: max, system, messages: turns})).content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    else if (p.kind === 'gemini') { const c = ((await post(`${GE}/models/${encodeURIComponent(model)}:generateContent`, {systemInstruction: {parts: [{text: system}]}, contents: turns.map(t => ({role: t.role === 'user' ? 'user' : 'model', parts: [{text: t.content}]})), generationConfig: {maxOutputTokens: max}})).candidates || [])[0]; text = ((c && c.content && c.content.parts) || []).filter(x => !x.thought).map(x => x.text || '').join(''); }
    else if (p.kind === 'openai') text = ((await post(OA + '/responses', {model, instructions: system, input: turns, max_output_tokens: max, store: false})).output || []).filter(x => x.type === 'message').flatMap(x => x.content || []).map(x => x.text || '').join('');
    else { const c = ((await post(p.base + '/chat/completions', {model, messages: [{role: 'system', content: system}, ...turns], max_tokens: id === 'groq' ? 2000 : max})).choices || [])[0]; text = String((c && c.message && c.message.content) || '').replace(/<think>[\s\S]*?<\/think>/g, ''); }
    if (o.onUsage) { const u = usageOf(p, raw); if (u) o.onUsage(u); } // también si contestó vacío: esos tokens se cobran
    text = text.trim(); if (!text) throw new KeyError('empty'); return {text, model};
  }
  /* Consumo: lo que reporta cada respuesta. {in, out, usd?} (OpenRouter ya dice el costo real) */
  function usageOf(p, j) {
    const u = j && (j.usage || j.usageMetadata); if (!u) return null; const n = x => +x || 0;
    if (p.kind === 'claude') return {in: n(u.input_tokens) + n(u.cache_creation_input_tokens) + n(u.cache_read_input_tokens), out: n(u.output_tokens)};
    if (p.kind === 'gemini') return {in: n(u.promptTokenCount), out: n(u.candidatesTokenCount) + n(u.thoughtsTokenCount)};
    if (p.kind === 'openai') return {in: n(u.input_tokens), out: n(u.output_tokens)};
    return Object.assign({in: n(u.prompt_tokens), out: n(u.completion_tokens)}, typeof u.cost === 'number' ? {usd: u.cost} : {});
  }
  /* Precios públicos por token (lista abierta de OpenRouter, se renueva cada día). Sin precio conocido → null, nunca se inventa. */
  const PK = 'mi_ia_precios', BRAND = {claude: 'anthropic', openai: 'openai', gemini: 'google'};
  const norm = s => String(s).toLowerCase().replace(/\./g, '-').replace(/-(\d{8}|\d{4}-\d{2}-\d{2}|latest)$/, '');
  async function prices(f) {
    let c = null; try { c = JSON.parse(localStorage.getItem(PK)); } catch {} if (c && Date.now() - c.at < 864e5) return c.p;
    try {
      const p = {}; for (const m of (await http('https://openrouter.ai/api/v1/models', {}, 20000, f)).data || []) { const [b, id] = String(m.id).split('/'); if (!id || id.includes(':') || !Object.values(BRAND).includes(b) || !m.pricing) continue; const i = +m.pricing.prompt, o = +m.pricing.completion; if (i >= 0 && o >= 0) p[b + '/' + norm(id)] = [i, o]; }
      if (Object.keys(p).length) { try { localStorage.setItem(PK, JSON.stringify({at: Date.now(), p})); } catch {} return p; }
    } catch {} return (c && c.p) || {};
  }
  async function cost(id, model, u, f) { if (u.usd != null) return u.usd; if (!BRAND[id]) return null; const p = (await prices(f))[BRAND[id] + '/' + norm(model)]; return p ? u.in * p[0] + u.out * p[1] : null; }
  const api = {PROV, models, chat, cost, KeyError};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MisLlaves = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
