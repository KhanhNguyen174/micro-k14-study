// Two-consumer, two-good exchange with Cobb–Douglas preferences u_i = x^{α_i} y^{1-α_i}.
// Prices normalized p1 = 1 (good x); p2 = price of y. r = p1/p2 is the chapter-3 price of x in units of y.

/**
 * @param {{alphaA:number, alphaB:number, eA:[number,number], eB:[number,number]}} E
 */
export function equilibrium({ alphaA, alphaB, eA, eB }) {
  const X = eA[0] + eB[0], Y = eA[1] + eB[1];
  // Clear market for x: sum_i α_i (e1 + p2 e2) = X  =>  p2 = sum (1-α_i) e1 / sum α_i e2
  const num = (1 - alphaA) * eA[0] + (1 - alphaB) * eB[0];
  const den = alphaA * eA[1] + alphaB * eB[1];
  const p2 = num / den;
  const demand = (alpha, e) => {
    const m = e[0] + p2 * e[1];
    return { m, x: alpha * m, y: ((1 - alpha) * m) / p2 };
  };
  const A = demand(alphaA, eA), B = demand(alphaB, eB);
  return {
    p1: 1, p2, r: 1 / p2, X, Y, A, B,
    excess: [A.x + B.x - X, A.y + B.y - Y],
    mrsA: mrs(alphaA, A.x, A.y), mrsB: mrs(alphaB, B.x, B.y),
  };
}

export const utility = (alpha, x, y) => x ** alpha * y ** (1 - alpha);
export const mrs = (alpha, x, y) => (alpha * y) / ((1 - alpha) * x);

/** Contract curve: A's y as a function of A's x where MRS_A = MRS_B (interior). */
export function contractY({ alphaA, alphaB }, X, Y, xA) {
  const kA = alphaA / (1 - alphaA), kB = alphaB / (1 - alphaB);
  return (kB * Y * xA) / (kA * (X - xA) + kB * xA);
}

/** Indifference curve of a consumer with share alpha through utility level u: y(x). */
export const icY = (alpha, u, x) => (u / x ** alpha) ** (1 / (1 - alpha));
