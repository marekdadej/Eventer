/**
 * Układ przęseł 2,07 / 1,04 m — te same reguły co StageFloorSystem.build().
 */

const EPS = 0.08;

export function layherDecompose(total) {
    let t = Math.round(total * 100) / 100;
    let n207 = 0;
    let n104 = 0;
    while (t + 1e-6 >= 2.07) {
        n207++;
        t -= 2.07;
        t = Math.round(t * 100) / 100;
    }
    while (t + 1e-6 >= 1.04) {
        n104++;
        t -= 1.04;
        t = Math.round(t * 100) / 100;
    }
    if (Math.abs(t) > EPS) return null;
    return { n207, n104 };
}

function layherSplitCounts(n, parts) {
    if (parts <= 0) return [n];
    const base = Math.floor(n / parts);
    const extra = n % parts;
    const arr = [];
    for (let i = 0; i < parts; i++) {
        arr.push(base + (i < extra ? 1 : 0));
    }
    return arr;
}

export function layherOrderBaysX(n207, n104) {
    if (n104 === 0) return Array(n207).fill(2.07);
    if (n104 === 1) {
        const L = Math.floor(n207 / 2);
        const R = n207 - L;
        return [...Array(L).fill(2.07), 1.04, ...Array(R).fill(2.07)];
    }
    const blocks = layherSplitCounts(n207, n104 + 1);
    const out = [];
    for (let i = 0; i < blocks.length; i++) {
        for (let j = 0; j < blocks[i]; j++) out.push(2.07);
        if (i < blocks.length - 1) out.push(1.04);
    }
    return out;
}

export function layherOrderBaysZ(n207, n104) {
    if (n104 === 0) return Array(n207).fill(2.07);
    if (n104 === 1) {
        if (n207 === 0) return [1.04];
        return [...Array(n207 - 1).fill(2.07), 1.04, 2.07];
    }
    const blocks = layherSplitCounts(n207, n104 + 1);
    const out = [];
    for (let i = 0; i < blocks.length; i++) {
        for (let j = 0; j < blocks[i]; j++) out.push(2.07);
        if (i < blocks.length - 1) out.push(1.04);
    }
    return out;
}

export function layherGetBaysFallback(total) {
    const bays = [];
    let remaining = total;
    while (remaining >= 2.06) {
        bays.push(2.07);
        remaining -= 2.07;
    }
    if (remaining > 0.5) {
        bays.push(1.04);
    }
    return bays;
}

/**
 * @returns {{ baysX: number[], baysZ: number[], startX: number, startZ: number, actualW: number, actualD: number }}
 */
export function computeLayherLayout(requestedW, requestedD) {
    const decW = layherDecompose(requestedW);
    const decD = layherDecompose(requestedD);
    const baysX =
        decW != null ? layherOrderBaysX(decW.n207, decW.n104) : layherGetBaysFallback(requestedW);
    const baysZ =
        decD != null ? layherOrderBaysZ(decD.n207, decD.n104) : layherGetBaysFallback(requestedD);

    const actualW = baysX.reduce((a, b) => a + b, 0);
    const actualD = baysZ.reduce((a, b) => a + b, 0);

    const startX = -actualW / 2;
    const startZ = -actualD / 2;

    return { baysX, baysZ, startX, startZ, actualW, actualD };
}
