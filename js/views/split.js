// Smart Split Bill: bagi tagihan per item pesanan, pajak & servis proporsional, via foto/suara/teks.
import * as db from '../db.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, avatarColor, initials } from '../ui.js';
import { esc, rp, sum, fmtDate, addDays, ymd, blobToBase64 } from '../util.js';
import { ai, aiAvailable, speechSupported, listen, recordAudio } from '../ai.js';
import { kindOf } from '../personas.js';

const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

export function openSplit(init = {}) {
  const sub0 = sum(init.items || [], i => i.qty * i.price) || 1;
  const S = {
    title: init.title || '',
    items: (init.items || []).map(i => ({ name: i.name, qty: Number(i.qty) || 1, price: Number(i.price) || 0, people: [] })),
    people: [t('Saya')],
    tax: init.tax ? Math.round((init.tax / sub0) * 1000) / 10 : 0,
    service: init.service ? Math.round((init.service / sub0) * 1000) / 10 : 0,
    discount: Number(init.discount) || 0,
    receipt: init.receipt || null,
  };
  let el, close, setBody;

  const compute = () => {
    const per = Object.fromEntries(S.people.map(p => [p, { items: [], sub: 0 }]));
    let unassigned = 0;
    for (const it of S.items) {
      const tot = it.qty * it.price;
      const who = it.people.filter(p => per[p]);
      if (!who.length) { unassigned += tot; continue; }
      for (const p of who) { per[p].sub += tot / who.length; per[p].items.push(`${it.name}${who.length > 1 ? ` (1/${who.length})` : ''}`); }
    }
    const subtotal = sum(Object.values(per), x => x.sub);
    const out = S.people.map(p => {
      const x = per[p], share = subtotal ? x.sub / subtotal : 0;
      const tax = x.sub * S.tax / 100, svc = x.sub * S.service / 100, disc = S.discount * share;
      return { name: p, sub: x.sub, tax, svc, disc, total: Math.round((x.sub + tax + svc - disc) / 100) * 100, items: x.items };
    });
    return { out, unassigned, subtotal, grand: sum(out, x => x.total) };
  };

  const view = () => {
    const c = compute();
    return `<div class="stack">
      <div class="cols-2"><label class="field"><span>${t('Judul')}</span><input class="input" data-title value="${esc(S.title)}" placeholder="${t('mis. Makan malam di Warung Sate')}"></label>
        <div class="field"><span>${t('Isi item dari')}</span><div class="row"><button class="btn sm grow" data-scan>${icon('camera', 15)} ${t('Foto struk')}</button><button class="btn sm grow" data-additem>${icon('plus', 15)} ${t('Manual')}</button></div></div></div>

      <div><div class="caps" style="margin-bottom:6px">${t('Orang')} (${S.people.length})</div>
        <div class="people">${S.people.map((p, i) => `<span class="person"><span class="av" style="background:${avatarColor(p)}">${esc(initials(p))}</span>${esc(p)}${i ? `<button class="btn sm ghost" style="padding:0 4px" data-rmp="${i}" aria-label="${t('Hapus')}">${icon('close', 12)}</button>` : ''}</span>`).join('')}
        <form data-addp class="row" style="gap:6px"><input class="input" name="p" placeholder="${t('Tambah nama')}" style="padding:6px 10px;width:130px"><button class="btn sm">${icon('plus', 14)}</button></form></div></div>

      <div><div class="row" style="margin-bottom:4px"><div class="caps grow">${t('Siapa pesan apa')}</div><button class="btn sm ghost" data-even>${t('Bagi rata semua')}</button></div>
        ${S.items.length ? S.items.map((it, i) => `<div class="split-item"><div class="row"><input class="input" style="padding:6px 9px" data-in="${i}" data-k="name" value="${esc(it.name)}">
          <input class="input num" style="padding:6px 8px;width:54px" data-in="${i}" data-k="qty" value="${it.qty}" inputmode="decimal"><input class="input num" style="padding:6px 8px;width:100px" data-in="${i}" data-k="price" value="${it.price.toLocaleString('id-ID')}" inputmode="numeric">
          <button class="btn sm ghost" data-rmi="${i}" aria-label="${t('Hapus')}">${icon('trash', 14)}</button></div>
          <div class="people mt" style="margin-top:6px">${S.people.map(p => `<button class="person ${it.people.includes(p) ? 'on' : ''}" data-tog="${i}|${esc(p)}"><span class="av" style="background:${avatarColor(p)}">${esc(initials(p))}</span>${esc(p)}</button>`).join('')}</div></div>`).join('')
          : `<p class="muted">${t('Belum ada item. Foto struk atau tambah manual.')}</p>`}
      </div>

      ${S.items.length ? `<div class="card flat" style="background:var(--surface-2)"><div class="caps" style="margin-bottom:6px">${icon('spark', 13)} ${t('Bagi dengan instruksi')}</div>
        <div class="row"><input class="input grow" data-instr placeholder="${t('mis. Andi ayam bakar & es teh, nasi berdua sama Sari, sisanya Saya')}">
        ${speechSupported() || aiAvailable() ? `<button class="btn" data-mic aria-label="${t('Rekam suara')}">${icon('mic', 16)}</button>` : ''}<button class="btn primary" data-ai>${icon('send', 16)}</button></div>
        ${!aiAvailable() ? `<p class="note">${t('Butuh AI aktif (akun cloud atau API key Gemini).')}</p>` : ''}</div>` : ''}

      <div class="cols-3"><label class="field"><span>${t('Pajak (%)')}</span><input class="input" data-pct="tax" value="${S.tax}" inputmode="decimal"></label>
        <label class="field"><span>${t('Servis (%)')}</span><input class="input" data-pct="service" value="${S.service}" inputmode="decimal"></label>
        <label class="field"><span>${t('Diskon (Rp)')}</span><input class="input" data-disc value="${S.discount ? S.discount.toLocaleString('id-ID') : ''}" inputmode="numeric"></label></div>

      <div class="card flat"><div class="row"><b class="grow">${t('Hasil pembagian')}</b><b class="num">${rp(c.grand)}</b></div>
        ${c.unassigned ? `<div class="alert" style="margin:10px 0 0">${icon('alert', 18)}<div><p>${t('{v} belum dibagi ke siapa pun.', { v: rp(c.unassigned) })}</p></div></div>` : ''}
        <div class="list">${c.out.map(x => `<div class="li"><span class="av" style="background:${avatarColor(x.name)};border-radius:50%">${esc(initials(x.name))}</span><span class="mid"><b>${esc(x.name)}</b><small>${esc(x.items.join(', ') || '—')}${x.tax + x.svc ? ` · +${rp(x.tax + x.svc)} ${t('pajak/servis')}` : ''}${x.disc ? ` · −${rp(x.disc)}` : ''}</small></span><span class="amt num">${rp(x.total)}</span></div>`).join('')}</div></div>

      <label class="row"><span class="toggle"><input type="checkbox" data-rec checked><span></span></span><span>${t('Catat bagianku sebagai pengeluaran')}</span></label>
      <label class="row"><span class="toggle"><input type="checkbox" data-recv checked><span></span></span><span>${t('Buat pengingat tagih ke teman (kalender)')}</span></label>
      <div class="row"><button class="btn" data-share>${icon('share', 16)} ${t('Bagikan')}</button><button class="btn primary grow" data-save>${icon('check', 18)} ${t('Simpan split bill')}</button></div>
    </div>`;
  };

  // dijadwalkan agar tidak mengganti DOM di tengah event 'change'/'blur'
  let pending = false;
  let focusSel = null;
  const redraw = (focus) => {
    if (focus) focusSel = focus;
    if (pending) return; pending = true;
    setTimeout(() => {
      pending = false; const y = el.scrollTop; setBody(view()); bind(); el.scrollTop = y;
      if (focusSel) { el.querySelector(focusSel)?.focus(); focusSel = null; }
    }, 0);
  };
  const bind = () => {
    const $ = (s) => el.querySelector(s);
    $('[data-title]').oninput = (e) => { S.title = e.target.value; };
    $('[data-scan]').onclick = async () => { close(); (await import('./input.js')).openScan({ forSplit: true }); };
    $('[data-additem]').onclick = () => { S.items.push({ name: '', qty: 1, price: 0, people: [] }); redraw(`[data-in="${S.items.length - 1}"]`); };
    $('[data-addp]').onsubmit = (e) => { e.preventDefault(); const v = e.target.elements.p.value.trim(); if (v && !S.people.includes(v)) S.people.push(v); redraw('[data-addp] input'); };
    el.querySelectorAll('[data-rmp]').forEach(x => x.onclick = () => { const p = S.people[x.dataset.rmp]; S.people.splice(x.dataset.rmp, 1); S.items.forEach(i => { i.people = i.people.filter(q => q !== p); }); redraw(); });
    el.querySelectorAll('[data-rmi]').forEach(x => x.onclick = () => { S.items.splice(x.dataset.rmi, 1); redraw(); });
    el.querySelectorAll('[data-in]').forEach(x => x.onchange = () => { const it = S.items[x.dataset.in], k = x.dataset.k; it[k] = k === 'name' ? x.value : k === 'price' ? unfmt(x.value) : Number(x.value.replace(',', '.')) || 1; redraw(); });
    el.querySelectorAll('[data-tog]').forEach(x => x.onclick = () => { const [i, p] = x.dataset.tog.split('|'); const it = S.items[i]; it.people = it.people.includes(p) ? it.people.filter(q => q !== p) : [...it.people, p]; redraw(); });
    $('[data-even]').onclick = () => { S.items.forEach(i => { i.people = [...S.people]; }); redraw(); };
    el.querySelectorAll('[data-pct]').forEach(x => x.onchange = () => { S[x.dataset.pct] = Number(x.value.replace(',', '.')) || 0; redraw(); });
    $('[data-disc]').onchange = (e) => { S.discount = unfmt(e.target.value); redraw(); };
    const runAI = async (payload) => {
      const btn = $('[data-ai]'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
      try {
        const r = await ai('split', { people: S.people, items: S.items, ...payload });
        for (const n of r.new_people || []) if (n && !S.people.includes(n)) S.people.push(n);
        for (const a of r.assign || []) if (S.items[a.item]) S.items[a.item].people = (a.people || []).filter(p => S.people.includes(p));
        if (r.note) toast(r.note);
        redraw();
      } catch (e) { toast(e.message === 'NO_AI' ? t('AI belum aktif') : e.message, 'err'); btn.disabled = false; btn.innerHTML = icon('send', 16); }
    };
    $('[data-ai]')?.addEventListener('click', () => { const v = $('[data-instr]').value.trim(); if (v) runAI({ text: v }); });
    let rec = null, recorder = null;
    $('[data-mic]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (rec) { rec.stop(); return; }
      if (recorder) { const blob = await recorder.stop(); recorder = null; b.classList.remove('primary'); runAI({ audio: await blobToBase64(blob), mime: blob.type }); return; }
      b.classList.add('primary');
      if (speechSupported()) rec = listen({ lang: getLang() === 'en' ? 'en-US' : 'id-ID', onText: (s) => { $('[data-instr]').value = s; }, onEnd: (s) => { rec = null; b.classList.remove('primary'); if (s) runAI({ text: s }); } });
      else recorder = await recordAudio();
    });
    const summary = () => {
      const c = compute();
      return `🧾 ${S.title || t('Split bill')} · ${fmtDate(new Date())}\n` + c.out.map(x => `• ${x.name}: ${rp(x.total)}${x.items.length ? ` (${x.items.join(', ')})` : ''}`).join('\n') + `\n${t('Total')}: ${rp(c.grand)}\n— Moneva`;
    };
    $('[data-share]').onclick = async () => {
      const text = summary();
      if (navigator.share) { try { await navigator.share({ text }); return; } catch { /* dibatalkan */ } }
      try { await navigator.clipboard.writeText(text); toast(t('Ringkasan disalin. Tempel di grup chat.')); } catch { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); }
    };
    $('[data-save]').onclick = async () => {
      if (!S.items.length) { toast(t('Belum ada item'), 'err'); return; }
      const c = compute(); const b = db.book();
      const me = c.out[0];
      await db.add('splits', { date: new Date().toISOString(), title: S.title || t('Split bill'), people: S.people, items: S.items, tax_pct: S.tax, service_pct: S.service, discount: S.discount, result: c.out.map(x => ({ name: x.name, total: x.total })) });
      if ($('[data-rec]').checked && me?.total) {
        const w = db.rows('wallets').find(w => w.kind === 'ewallet') || db.rows('wallets')[0];
        await db.add('transactions', { type: 'expense', amount: me.total, category: b.mode === 'personal' ? 'Makan & Minum' : 'Konsumsi', kind: b.mode === 'personal' ? kindOf(b, 'Makan & Minum', []) : null, wallet_id: w?.id, date: new Date().toISOString(), note: t('Bagianku: {s}', { s: S.title || t('split bill') }), merchant: S.title, items: S.items.filter(i => i.people.includes(S.people[0])).map(i => ({ name: i.name, qty: i.qty / Math.max(1, i.people.length), price: i.price })), source: 'split' });
      }
      if ($('[data-recv]').checked) for (const x of c.out.slice(1)) if (x.total > 0) await db.add('bills', { title: t('Tagih {n}: {s}', { n: x.name, s: S.title || t('split bill') }), amount: x.total, due_date: ymd(addDays(new Date(), 3)), repeat: 'none', kind: 'receivable', counterpart: x.name, remind_days: 1, paid: [], note: x.items.join(', ') });
      toast(t('Split bill tersimpan')); close();
    };
  };

  close = openSheet({ title: t('Split bill'), wide: true, body: view(), onMount: (e, c, sb) => { el = e; setBody = sb; bind(); } });
}
