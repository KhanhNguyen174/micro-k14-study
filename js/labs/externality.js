// Externality Lab (chapter 6): private versus efficient activity, Pigouvian tax, quota, permits.
import { pigou, policy, permits, publicGood } from '../models/externality.js';
import { frame, f, frac, slider, bind, notice, readout, line, point, legend, niceMax } from './kit.js';

const PRESETS = {
  ch6: { mode: 'pigou', A: 40, b: 1, d: 1, t: 0, quota: 40, useQuota: false, why: 'Chương 6: π = 40q − q²/2, D = q²/2' },
  p9: { mode: 'pigou', A: 80, b: 1, d: 1, t: 0, quota: 80, useQuota: false, why: 'Bài 9: B = 100q − q²/2, C = 20q, D = q²/2 (MB ròng = 80 − q)' },
  permits: { mode: 'permits', A1: 30, B1: 1, A2: 20, B2: 2, E: 20, own1: 10, why: 'Chương 6: MB₁ = 30 − e, MB₂ = 20 − 2e, tổng permit 20' },
  p10: { mode: 'public', beta: 2, h1: 1, why: 'Bài 10: u_i = 10 − h_i + 2 ln(h_i + h_j)' },
};
const SPECS = [
  { k: 'A', label: 'MB ròng tư nhân = A − bq: A', min: 10, max: 120, step: 5, modes: ['pigou'] },
  { k: 'b', label: 'b', min: 0.5, max: 3, step: 0.5, modes: ['pigou'] },
  { k: 'd', label: 'Thiệt hại biên MD = d·q: d', min: 0, max: 3, step: 0.25, modes: ['pigou'] },
  { k: 't', label: 'Thuế trên mỗi đơn vị t', min: 0, max: 80, step: 1, modes: ['pigou'] },
  { k: 'quota', label: 'Quota q̄', min: 0, max: 120, step: 1, modes: ['pigou'] },
  { k: 'A1', label: 'Hãng 1: MB₁ = A₁ − B₁e, A₁', min: 5, max: 60, step: 1, modes: ['permits'] },
  { k: 'B1', label: 'B₁', min: 0.5, max: 4, step: 0.5, modes: ['permits'] },
  { k: 'A2', label: 'Hãng 2: A₂', min: 5, max: 60, step: 1, modes: ['permits'] },
  { k: 'B2', label: 'B₂', min: 0.5, max: 4, step: 0.5, modes: ['permits'] },
  { k: 'E', label: 'Tổng permit Ē', min: 1, max: 60, step: 1, modes: ['permits'] },
  { k: 'own1', label: 'Permit cấp ban đầu cho hãng 1', min: 0, max: 60, step: 1, modes: ['permits'] },
  { k: 'beta', label: 'u_i = 10 − h_i + β ln(h_i + h_j): β', min: 0.5, max: 4, step: 0.5, modes: ['public'] },
  { k: 'h1', label: 'Người 1 dọn h₁ (người 2 đáp lại bằng best response)', min: 0, max: 8, step: 0.25, modes: ['public'] },
];

export function mountExternalityLab(root, { idPrefix = 'ex' } = {}) {
  let S = { A1: 30, B1: 1, A2: 20, B2: 2, E: 20, own1: 10, beta: 2, h1: 1, ...PRESETS.ch6 };
  root.innerHTML = `
    <div class="lab">
      <div><svg class="plot ext" viewBox="0 0 560 420" role="img" aria-label="Đồ thị ngoại ứng"><g></g></svg><div class="lg"></div></div>
      <div class="panel">
        <div class="seg three">${[['pigou', 'Thuế, quota'], ['permits', 'Permit'], ['public', 'Hàng hoá công']].map(([v, t]) => `<button type="button" data-seg="mode" data-val="${v}" aria-pressed="false">${t}</button>`).join('')}</div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">${Object.keys(PRESETS).map((k) => `<button type="button" class="btn small" data-preset="${k}">${{ ch6: 'Chương 6', p9: 'Bài 9', permits: 'Permit', p10: 'Bài 10' }[k]}</button>`).join('')}
          <button type="button" class="btn small quiet" data-pigou>Đặt t = t*</button></div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <label class="toggle" data-mode-only="pigou"><input type="checkbox" data-k="useQuota"><span>Áp quota q ≤ q̄</span></label>
        <dl class="readout" aria-live="polite"></dl>
        <div class="nt"></div>
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function drawPigou() {
    const P = { A: S.A, b: S.b, d: S.d }, base = pigou(P);
    const r = policy(P, { t: S.t, quota: S.useQuota ? S.quota : null });
    const QX = niceMax(base.qP * 1.15), YM = niceMax(Math.max(S.A, S.d * base.qP) * 1.05);
    const F = frame({ H: 420, x: [0, QX], y: [0, YM], xLabel: 'q', yLabel: '$' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    // Loss relative to efficient q: triangle between MD and MB from qE to chosen q.
    const q0 = Math.min(base.qE, r.q), q1 = Math.max(base.qE, r.q);
    if (q1 - q0 > 1e-9) {
      const mb = (x) => S.A - S.b * x, md = (x) => S.d * x;
      g += `<polygon class="area-orange" points="${[[q0, mb(q0)], [q1, mb(q1)], [q1, md(q1)], [q0, md(q0)]].map(([x, y]) => `${F.sx(x)},${F.sy(y)}`).join(' ')}"/>`;
      g += `<text class="lbl" x="${F.sx((q0 + q1) / 2)}" y="${F.sy((mb((q0 + q1) / 2) + md((q0 + q1) / 2)) / 2) + 4}" text-anchor="middle">DWL</text>`;
    }
    g += line(0, S.A, S.A / S.b, 0, 'l-blue', F.sx, F.sy);
    g += line(0, 0, QX, S.d * QX, 'l-orange dash', F.sx, F.sy);
    if (S.t > 0) g += line(0, S.A - S.t, (S.A - S.t) / S.b, 0, 'l-blue dot', F.sx, F.sy);
    if (S.useQuota) g += line(S.quota, 0, S.quota, YM, 'l-ink dot', F.sx, F.sy);
    g += '</g>';
    g += point(base.qP, 0, 'p-ink', 'q_P', `Tư nhân: q = ${f(base.qP)}`, F.sx, F.sy, 6, -10);
    g += point(base.qE, S.d * base.qE, 'p-green', 'q_E', `Hiệu quả: q = ${f(base.qE)}`, F.sx, F.sy);
    g += point(r.q, Math.max(0, S.A - S.b * r.q - S.t), 'p-blue', 'chọn', `Hãng chọn q = ${f(r.q)}`, F.sx, F.sy, 8, 16);
    q('.ext g').innerHTML = g;
    q('.lg').innerHTML = legend([['l-blue', 'MB ròng tư nhân'], ['l-orange', 'Thiệt hại biên MD', true], ['l-blue', 'MB ròng sau thuế', true], ['l-ink', 'Quota', true], ['area-orange', 'Mất mát so với q_E']]);
    q('.readout').innerHTML = readout([
      ['q tư nhân, q hiệu quả', `${frac(base.qP)}, ${frac(base.qE)}`],
      ['Thuế Pigou t* = MD(q_E)', frac(base.tStar)],
      ['Hãng chọn', frac(r.q)],
      ['Thặng dư xã hội W(q)', frac(r.W)],
      ['Mất mát so với q_E', frac(r.dwl), r.dwl > 1e-9 ? 'warn' : 'ok'],
      ['Thiệt hại, thu thuế', `${frac(r.damage)}, ${frac(r.taxRev)}`],
      ...(S.useQuota ? [['Giá bóng của quota', frac(r.shadow)]] : []),
    ]);
    q('.nt').innerHTML = notice(['Đoán hướng trước khi tính: ngoại ứng âm → hoạt động quá nhiều (Session 9, theo WEB_VIDEO_MAPPING).', 'Thuế đúng bằng thiệt hại <b>biên</b> tại q_E, không phải tổng hay trung bình thiệt hại (bài 9).', 'Quota q̄ = q_E cho cùng sản lượng với thuế t*, nhưng ai nhận phần chênh lệch thì khác.']);
  }

  function drawPermits() {
    const firms = [{ A: S.A1, B: S.B1 }, { A: S.A2, B: S.B2 }];
    const r = permits(firms, S.E);
    const W = S.E, YM = niceMax(Math.max(S.A1, S.A2) * 1.05);
    const F = frame({ H: 420, x: [0, W], y: [0, YM], xLabel: 'e₁ (trái → phải) · e₂ (phải → trái)', yLabel: '$' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += line(0, S.A1, S.A1 / S.B1, 0, 'l-blue', F.sx, F.sy);
    g += line(W, S.A2, W - S.A2 / S.B2, 0, 'l-orange dash', F.sx, F.sy);
    g += line(0, r.p, W, r.p, 'grid', F.sx, F.sy);
    g += line(Math.min(S.own1, W), 0, Math.min(S.own1, W), YM, 'l-ink dot', F.sx, F.sy);
    g += '</g>';
    g += point(r.e[0], r.p, 'p-green', `p = ${frac(r.p)}`, `Giá permit ${f(r.p)}, e₁ = ${f(r.e[0])}`, F.sx, F.sy);
    q('.ext g').innerHTML = g;
    q('.lg').innerHTML = legend([['l-blue', 'MB₁ (đo từ trái)'], ['l-orange', 'MB₂ (đo từ phải)', true], ['l-ink', 'Phân bổ ban đầu', true]]);
    const buy = r.e[0] - S.own1;
    q('.readout').innerHTML = readout([
      ['Giá permit', frac(r.p)], ['e₁, e₂', `${frac(r.e[0])}, ${frac(r.e[1])}`],
      ['MB₁ = MB₂ tại nghiệm', `${frac(Math.max(0, S.A1 - S.B1 * r.e[0]))}, ${frac(Math.max(0, S.A2 - S.B2 * r.e[1]))}`],
      ['Hãng 1 mua (+) / bán (−)', frac(buy)], ['Tiền trả cho hãng 2', frac(buy * r.p)],
    ]);
    q('.nt').innerHTML = notice(['Đổi phân bổ ban đầu (đường chấm): giá và lượng phát thải không đổi, chỉ đổi ai trả tiền cho ai.', 'Permit dùng cũng có chi phí cơ hội p, kể cả khi được cấp miễn phí.', 'Thị trường permit tìm cách đạt Ē rẻ nhất; Ē có hiệu quả hay không cần thêm thiệt hại biên.']);
  }

  function drawPublic() {
    const r = publicGood({ beta: S.beta });
    const M = Math.max(2.5 * S.beta, 4);
    const F = frame({ H: 420, x: [0, M], y: [0, M], xLabel: 'h₁', yLabel: 'h₂' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += line(0, S.beta, S.beta, 0, 'l-blue', F.sx, F.sy) + line(S.beta, 0, M, 0, 'l-blue', F.sx, F.sy) + line(0, S.beta, 0, M, 'l-blue', F.sx, F.sy);
    g += line(0, S.beta, S.beta, 0, 'l-orange dash', F.sx, F.sy);
    g += line(0, r.HE, r.HE, 0, 'l-green dot', F.sx, F.sy);
    g += '</g>';
    const h2 = r.br(S.h1);
    g += point(S.h1, h2, 'p-ink', '', `h₁ = ${f(S.h1)}, người 2 đáp lại h₂ = ${f(h2)}`, F.sx, F.sy);
    g += point(r.symN, r.symN, 'p-blue', 'Nash đối xứng', `(${f(r.symN)}, ${f(r.symN)})`, F.sx, F.sy, -96, -10);
    g += point(r.symE, r.symE, 'p-green', 'Hiệu quả đối xứng', `(${f(r.symE)}, ${f(r.symE)})`, F.sx, F.sy);
    q('.ext g').innerHTML = g;
    q('.lg').innerHTML = legend([['l-blue', 'BR của người 1 (h₁ theo h₂)'], ['l-orange', 'BR của người 2: trùng đoạn h₁ + h₂ = β', true], ['l-green', 'Tổng hiệu quả h₁ + h₂ = 2β', true]]);
    const isNash = Math.abs(r.br(h2) - S.h1) < 1e-9;
    q('.readout').innerHTML = readout([
      ['Tổng Nash', frac(r.HN)], ['Tổng hiệu quả (planner)', frac(r.HE)],
      ['Đáp lại h₁ = ' + f(S.h1), `h₂ = ${frac(h2)}`], ['(h₁, h₂) là Nash?', isNash ? 'có' : 'không', isNash ? 'ok' : 'warn'],
      ['Lợi ích mỗi người: Nash đối xứng', f(r.U(r.symN, r.symN), 4)], ['Lợi ích mỗi người: hiệu quả đối xứng', f(r.U(r.symE, r.symE), 4)],
    ]);
    q('.nt').innerHTML = notice(['Hai đường best response trùng nhau trên đoạn h₁ + h₂ = β: mọi điểm trên đoạn đó đều là Nash, đối xứng chỉ là một trường hợp (đính chính chương 6).', 'Lợi ích biên của hàng hoá công cộng theo chiều dọc: planner tính lợi ích của cả hai người nên dọn gấp đôi.', 'Kéo h₁ quá β: người 2 không dọn nữa (best response bị cắt ở 0).']);
  }

  function draw() {
    root.querySelectorAll('.ctl[data-k]').forEach((c) => (c.hidden = !SPECS.find((s) => s.k === c.dataset.k).modes.includes(S.mode)));
    root.querySelectorAll('[data-mode-only]').forEach((el) => (el.hidden = el.dataset.modeOnly !== S.mode));
    q('[data-pigou]').hidden = S.mode !== 'pigou';
    const own = q(`#${idPrefix}-own1`); if (own) own.max = S.E;
    ({ pigou: drawPigou, permits: drawPermits, public: drawPublic })[S.mode]();
    q('.why').textContent = S.why || '';
  }

  const sync = bind(root, S, SPECS, () => { S.why = ''; draw(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset],[data-pigou]');
    if (!b) return;
    if (b.dataset.pigou != null) S.t = Math.round(pigou(S).tStar * 100) / 100; else Object.assign(S, PRESETS[b.dataset.preset]);
    q(`#${idPrefix}-h1`).max = Math.max(2.5 * S.beta, 4);
    sync(); draw();
  });
  sync(); draw();
}
