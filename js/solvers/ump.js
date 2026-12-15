// Consumer problems: Cobb–Douglas with a cap (Practice 1), substitutes and complements (Practice 2).
import { n, step, ans } from './util.js';

export const umpCobbDouglas = {
  id: 'umpCobbDouglas',
  solve({ a, b, px, py, m, cap }) {
    const sa = a / (a + b), sb = b / (a + b);
    const x = (sa * m) / px, y = (sb * m) / py;
    const steps = [
      step('Tỷ phần chi tiêu', `Với $u=x^{${n(a)}}y^{${n(b)}}$, chi cho mỗi hàng bằng số mũ chuẩn hoá: $p_xx=${n(sa)}m$, $p_yy=${n(sb)}m$.`),
      step('Cầu không ràng buộc', `$x=${n(sa)}\\cdot ${n(m)}/${n(px)}=${n(x)}$, $y=${n(sb)}\\cdot ${n(m)}/${n(py)}=${n(y)}$.`),
    ];
    const out = [ans('x', 'x (không cap)', x), ans('y', 'y (không cap)', y)];
    if (cap != null) {
      const binds = cap < x;
      const xc = binds ? cap : x, yc = (m - px * xc) / py, mrs = (a * yc) / (b * xc);
      steps.push(step('Kiểm cap', binds
        ? `$x=${n(x)}>${n(cap)}$ nên cap chặt: $x=${n(cap)}$, phần còn lại mua $y=(${n(m)}-${n(px)}\\cdot${n(cap)})/${n(py)}=${n(yc)}$.`
        : `$x=${n(x)}\\le ${n(cap)}$: cap không chặt, nghiệm giữ nguyên.`));
      steps.push(step('So MRS với giá', `$MRS=\\frac{u_x}{u_y}=\\frac{${n(a)}y}{${n(b)}x}=${n(mrs)}$ so với $p_x/p_y=${n(px / py)}$. ${binds ? 'Khác nhau: tại điểm cap không được ép điều kiện tiếp xúc.' : 'Bằng nhau tại nghiệm trong.'}`));
      out.push(ans('xc', 'x (có cap)', xc), ans('yc', 'y (có cap)', yc), ans('mrs', 'MRS tại nghiệm có cap', mrs));
    }
    return { steps, answers: out };
  },
  vary(r) {
    const a = r.pick([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]), b = 1 - a;
    const px = r.int(1, 5), py = r.int(1, 5), m = 12 * px * py * r.int(1, 4);
    const x = (a * m) / px;
    const cap = Math.max(1, Math.floor(x * (0.3 + 0.4 * r.next())));
    return { a, b, px, py, m, cap };
  },
  statement: ({ a, b, px, py, m, cap }) => `Let $u(x,y)=x^{${n(a)}}y^{${n(b)}}$, prices $(p_x,p_y)=(${px},${py})$, and wealth $m=${m}$.\n\n1. Find demand and interpret expenditure shares.\n2. Find demand if $x\\leq ${n(cap)}$.\n3. Does MRS equal the price ratio in the constrained solution?`,
};

export const umpLinearLeontief = {
  id: 'umpLinearLeontief',
  solve({ a, b, px, py, m }) {
    const rx = a / px, ry = b / py;
    const tie = Math.abs(rx - ry) < 1e-12;
    const xs = tie ? NaN : rx > ry ? m / px : 0, ys = tie ? NaN : rx > ry ? 0 : m / py;
    const d = b * px + a * py, xc = (b * m) / d, yc = (a * m) / d;
    return {
      steps: [
        step('Substitutes: so lợi ích trên mỗi đồng', `$u=${n(a)}x+${n(b)}y$: $MU_x/p_x=${n(rx)}$, $MU_y/p_y=${n(ry)}$. ${tie ? 'Bằng nhau: mọi điểm trên ngân sách đều tối ưu.' : `Dồn hết tiền vào ${rx > ry ? 'x' : 'y'}: $(x,y)=(${n(xs)},${n(ys)})$.`}`),
        step('Complements: mua đúng tỷ lệ', `$u=\\min\\{${n(a)}x,${n(b)}y\\}$: không lấy đạo hàm tại góc gãy. Đặt $${n(a)}x=${n(b)}y$.`),
        step('Thay vào ngân sách', `$${n(px)}x+${n(py)}\\cdot\\frac{${n(a)}}{${n(b)}}x=${n(m)}$ cho $x=${n(xc)}$, $y=${n(yc)}$.`),
      ],
      answers: [ans('xs', 'x (substitutes)', xs), ans('ys', 'y (substitutes)', ys), ans('xc', 'x (complements)', xc), ans('yc', 'y (complements)', yc)],
    };
  },
  vary(r) {
    for (;;) {
      const a = r.int(1, 4), b = r.int(1, 4), px = r.int(1, 6), py = r.int(1, 6);
      if (a * py === b * px) continue;
      return { a, b, px, py, m: 12 * r.int(3, 10) };
    }
  },
  statement: ({ a, b, px, py, m }) => `Wealth is ${m} and prices are $(${px},${py})$.\n\n1. Solve $u=${a === 1 ? '' : a}x+${b === 1 ? '' : b}y$.\n2. Solve $u=\\min\\{${a === 1 ? '' : a}x,${b === 1 ? '' : b}y\\}$.`,
};
