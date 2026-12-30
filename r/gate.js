// قفل الصفحة: المفتاح يُشتق من الكود في المتصفح، وما ينكتب الكود في أي ملف
const B = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const base = new URL('.', import.meta.url);
export const LEN = 8;
// يقبل الحرف الصغير، والأرقام العربية، والحرف نفسه لو الكيبورد عربي
export const norm = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[شاأإآ]/g, 'A').replace(/[^0-9a-z]/gi, '').toUpperCase().slice(0, LEN);
async function open(key, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: B(o.i) }, key, B(o.c))); }
const imp = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
let head; const meta = () => head || (head = fetch(new URL('k.json', base), { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error('net'); return r.json(); }).catch(e => { head = null; throw e; }));
export const warm = () => { meta().catch(() => {}); };
// يرجع true لو الكود صح، ويحفظ المفتاح لهذي الجلسة بس
export async function tryCode(code) {
  const m = await meta(), pw = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: B(m.s), iterations: m.n }, pw, 256));
  try { await open(await imp(raw), m); } catch (e) { return false; }
  try { sessionStorage.setItem('r-key', btoa(String.fromCharCode(...raw))); } catch (e) {}
  return raw;
}
export const saved = () => { try { const k = sessionStorage.getItem('r-key'); return k ? B(k) : null; } catch (e) { return null; } };
export async function page(raw) { const d = await (await fetch(new URL('d.json', base), { cache: 'no-cache' })).json(); return new TextDecoder().decode(await open(await imp(raw), d)); }
// يربط خانة كتابة: أول ما يكتمل الكود يتحقق ويدخل
export function bind(input, box, ok) {
  let busy = false;
  input.addEventListener('focus', warm, { once: true });
  input.addEventListener('input', async () => {
    const v = norm(input.value); if (input.value !== v) input.value = v; box.classList.remove('bad');
    if (v.length < LEN || busy) return; busy = true; box.classList.add('wait'); let r = false, net = false;
    try { r = await tryCode(v); } catch (e) { net = true; }
    busy = false; box.classList.remove('wait'); if (r) { box.classList.add('ok'); return ok(r); }
    box.classList.add('bad'); if (!net) input.value = ''; input.focus();
  });
}
