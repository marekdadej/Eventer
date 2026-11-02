/**
 * Sztywne reguły stojaków Layher Event (0,5 m moduły, rozety, stopy, element początkowy).
 */
import { STANDARD_TOP_ROSETTE_OFFSET_FROM_END } from './VerticalStandardsLW.js';

/** Dostępne długości stojaków (m) — każdy to połączone segmenty po 0,5 m; góra: 10 cm rury pod czopem. */
export const LAYHER_STANDARD_LENGTHS_M = Object.freeze([
    0.5, 1, 1.5, 2, 2.5, 3, 4
]);

export const LAYHER_WOOD_PAD_H_M = 0.045;
/** Stopa śrubowa — zakres podkręcenia (m). */
export const LAYHER_SCREW_JACK_MAX_M = 0.55;
export const LAYHER_SCREW_JACK_MIN_M = 0.05;
/** Element początkowy (obejma / collar). */
export const LAYHER_STARTER_COLLAR_H_M = 0.24;

/** Nakładka czopa między stojakami (planowanie wysokości: 3 + 0,5 = 3,5 m). */
export const LAYHER_STACK_HEIGHT_EQUALS_SUM_LENGTHS = true;

/** Pierwsza siatka pozioma sceny — jak StageFloorSystem nodeLevels[0]. */
export const LAYHER_FIRST_HORIZONTAL_GRID_ABOVE_COLLAR_M = 0.17;

/** O-ledger wieży: co 2 m od elementu początkowego (obejmy). */
export const LAYHER_TOWER_OLEDGER_STEP_M = 2;
/** Korekta wizualna O-ledgerów wieży w dół (m). */
export const LAYHER_TOWER_OLEDGER_LOWER_M = 0.2;
/** @deprecated alias */
export const LAYHER_TOWER_FLOOR_STEP_M = LAYHER_TOWER_OLEDGER_STEP_M;

const _STD_SET = new Set(LAYHER_STANDARD_LENGTHS_M.map((v) => round3(v)));

function round3(v) {
    return Math.round(Number(v) * 1000) / 1000;
}

export function isLayherCatalogStandardLength(lenM) {
    return _STD_SET.has(round3(lenM));
}

/**
 * Rozbija wymaganą wysokość stojaków (suma długości) na katalogowe odcinki.
 * Np. 3,5 → [3, 0,5] (mniejszy u góry), 4,5 → [4, 0,5].
 * @param {number} totalStdHeightM
 * @returns {number[]|null} od dołu do góry
 */
export function decomposeLayherStandardHeights(totalStdHeightM) {
    const target = round3(totalStdHeightM);
    if (target < 0.5 - 1e-6) return [];

    if (_STD_SET.has(target)) return [target];

    const sizesDesc = [...LAYHER_STANDARD_LENGTHS_M].sort((a, b) => b - a);
    for (const big of sizesDesc) {
        if (target > big + 1e-6) {
            const rest = round3(target - big);
            const tail = decomposeLayherStandardHeights(rest);
            if (tail) return [big, ...tail];
        }
    }

    return null;
}

/**
 * Stos podłogi sceny / baz Layher (MPT na bazach) — poprzedni algorytm: obejma 20 cm, stopa do 65 cm.
 * @param {number} totalH — wysokość posadzki sceny [m]
 */
export function calculateLegacyLayherStageFloorStack(totalH) {
    const deckThickness = 0.086;
    const deckSink = 0.05;
    const transomH = 0.22;
    const transomCenter = transomH / 2;
    const woodPadH = LAYHER_WOOD_PAD_H_M;
    const baseCollarEffH = 0.2;
    const topRosetteOffset = STANDARD_TOP_ROSETTE_OFFSET_FROM_END;

    const targetRosetteY =
        totalH - (deckThickness - deckSink) - transomCenter;

    const availableSpace = targetRosetteY - woodPadH;
    const heightToFill = availableSpace - baseCollarEffH + topRosetteOffset;

    const standardLens = [4.0, 3.0, 2.0, 1.5, 1.0, 0.5];
    let stack = [];
    let remaining = heightToFill;
    let bestJack = 0.3;

    while (remaining > 2.6) {
        stack.push(2.0);
        remaining -= 2.0;
    }

    let found = false;
    for (const std of standardLens) {
        const neededJack = remaining - std;
        if (neededJack >= 0.05 && neededJack <= 0.65) {
            stack.push(std);
            bestJack = neededJack;
            found = true;
            break;
        }
    }
    if (!found) {
        stack.push(0.5);
        bestJack = Math.max(0.05, remaining - 0.5);
    }

    return {
        jackEx: bestJack,
        standards: stack,
        baseStartY: woodPadH + bestJack,
        firstStdY: woodPadH + bestJack + baseCollarEffH
    };
}

/**
 * Stos podłogi sceny: podkład + stopa (0…55 cm) + element początkowy (24 cm) + stojaki katalogowe.
 * @param {number} totalH — wysokość posadzki sceny (górna krawędź podestu) [m]
 */
export function calculateLayherStageFloorStack(totalH) {
    const deckThickness = 0.086;
    const deckSink = 0.05;
    const transomH = 0.22;
    const transomCenter = transomH / 2;
    const topRosetteOffset = STANDARD_TOP_ROSETTE_OFFSET_FROM_END;

    const targetRosetteY =
        totalH - (deckThickness - deckSink) - transomCenter;

    const woodPadH = LAYHER_WOOD_PAD_H_M;
    const collarH = LAYHER_STARTER_COLLAR_H_M;

    const maxStdPlusJack =
        targetRosetteY -
        woodPadH -
        collarH +
        topRosetteOffset;

    if (maxStdPlusJack < 0.5 - 1e-6) {
        return {
            jackEx: LAYHER_SCREW_JACK_MIN_M,
            standards: [0.5],
            baseStartY: woodPadH + LAYHER_SCREW_JACK_MIN_M,
            firstStdY: woodPadH + LAYHER_SCREW_JACK_MIN_M + collarH
        };
    }

    let best = null;
    for (let step = 0; step <= 550; step++) {
        const jackEx = round3((550 - step) / 1000);
        if (jackEx < LAYHER_SCREW_JACK_MIN_M - 1e-6) break;
        const stdTotal = round3(maxStdPlusJack - jackEx);
        const standards = decomposeLayherStandardHeights(stdTotal);
        if (!standards?.length) continue;
        best = {
            jackEx,
            standards,
            baseStartY: woodPadH + jackEx,
            firstStdY: woodPadH + jackEx + collarH
        };
        break;
    }

    if (!best) {
        const jackEx = LAYHER_SCREW_JACK_MAX_M;
        const stdTotal = round3(Math.max(0.5, maxStdPlusJack - jackEx));
        const standards =
            decomposeLayherStandardHeights(stdTotal) ?? [0.5];
        best = {
            jackEx,
            standards,
            baseStartY: woodPadH + jackEx,
            firstStdY: woodPadH + jackEx + collarH
        };
    }

    return best;
}

/**
 * Dopasowuje stojaki od `firstStdY` do `columnTopWorldY` (świat Y).
 * @param {number} firstStdY
 * @param {number} columnTopWorldY
 * @param {number[]} [baseStandards] — już ustawione segmenty od sceny (od dołu)
 */
export function planLayherStandardsToColumnTop(
    firstStdY,
    columnTopWorldY,
    baseStandards = []
) {
    const top = parseFloat(columnTopWorldY);
    const first = parseFloat(firstStdY);
    if (!Number.isFinite(top) || !Number.isFinite(first)) return [...baseStandards];

    let used = 0;
    for (const len of baseStandards) {
        used += len;
    }
    const needTotal = round3(top - first);
    const extraTotal = round3(needTotal - used);
    if (extraTotal < 0.5 - 1e-6) return [...baseStandards];

    const extra = decomposeLayherStandardHeights(extraTotal);
    if (!extra) {
        return [...baseStandards, 0.5];
    }
    return [...baseStandards, ...extra];
}

/**
 * Poziomy O-ledgerów wieży — zasady rusztowania:
 * co 2 m liczone od elementu początkowego (obejma); przy krótszym stojaku na górze — zawsze roseta u szczytu.
 * @param {number} firstStdY — dół pierwszego stojaka nad obejmą [m]
 * @param {number} columnTopY — czop / góra kolumny [m]
 * @param {number[]} [baseStandards] — segmenty od podłogi sceny
 * @param {number|null} [starterRefY] — dół elementu początkowego (obejma); domyślnie firstStdY − 0,2 m
 */
export function getLayherTowerOLedgerLevelsY(
    firstStdY,
    columnTopY,
    baseStandards = [],
    starterRefY = null
) {
    const first = parseFloat(firstStdY);
    const top = parseFloat(columnTopY);
    if (!Number.isFinite(first) || !Number.isFinite(top) || top <= first + 1e-6) {
        return [];
    }

    const starter = Number.isFinite(parseFloat(starterRefY))
        ? parseFloat(starterRefY)
        : first - 0.2;

    const standards = planLayherStandardsToColumnTop(first, top, baseStandards);
    let columnPhysicalTop = first;
    for (const len of standards) {
        columnPhysicalTop += len;
    }
    columnPhysicalTop = round3(columnPhysicalTop);
    const topRosetteY =
        columnPhysicalTop - STANDARD_TOP_ROSETTE_OFFSET_FROM_END;

    const levels = [];
    for (
        let h = LAYHER_TOWER_OLEDGER_STEP_M;
        h < columnPhysicalTop - 0.05;
        h += LAYHER_TOWER_OLEDGER_STEP_M
    ) {
        const y = starter + h;
        if (y > starter + 0.05 && y <= topRosetteY + 1e-6) {
            levels.push(round3(y));
        }
    }

    const lastLen =
        standards.length > 0 ? round3(standards[standards.length - 1]) : 0;
    if (lastLen > 1e-6 && lastLen < LAYHER_TOWER_OLEDGER_STEP_M - 1e-6) {
        if (topRosetteY > starter + 0.05) {
            levels.push(round3(topRosetteY));
        }
    }

    levels.sort((a, b) => a - b);
    const minY = first + 0.05;
    const lowered = levels
        .map((y) => round3(y - LAYHER_TOWER_OLEDGER_LOWER_M))
        .filter((y) => y >= minY - 1e-6);
    return dedupeLayherTowerLevelsY(lowered);
}

/** Usuwa poziomy O-ledgerów zdublowane po korekcie (−20 cm, krótki stojak u góry). */
export function dedupeLayherTowerLevelsY(levels, tolM = 0.14) {
    const tol = Math.max(0.05, parseFloat(tolM) || 0.14);
    const sorted = [...levels]
        .filter((y) => Number.isFinite(y))
        .sort((a, b) => a - b);
    const out = [];
    for (const y of sorted) {
        if (!out.length || y - out[out.length - 1] > tol) {
            out.push(round3(y));
        }
    }
    return out;
}

/**
 * Pomija poziomy pierścienia, jeśli trawers już jest na siatce wieży (I / górny poziom).
 * @param {number[]} levels — nominal Y (przed + ringOffsetY)
 * @param {number[]} gridLedgerWorldYs — faktyczne Y trawersów siatki
 * @param {number} ringOffsetY — np. 0,28 m
 */
export function filterTowerRingLevelsAwayFromGridY(
    levels,
    gridLedgerWorldYs,
    ringOffsetY = 0.28,
    tolM = 0.14
) {
    const tol = Math.max(0.05, parseFloat(tolM) || 0.14);
    const grids = (gridLedgerWorldYs || []).filter((y) => Number.isFinite(y));
    return levels.filter((yL) => {
        const ringY = yL + ringOffsetY;
        return !grids.some((gy) => Math.abs(ringY - gy) < tol);
    });
}

/** @param {number[]} [baseStandards] — segmenty od podłogi sceny (od dołu kolumny) */
export function getLayherTowerFloorLevelsY(
    firstStdY,
    columnTopY,
    _includeTopCap = true,
    baseStandards = [],
    starterRefY = null
) {
    return getLayherTowerOLedgerLevelsY(
        firstStdY,
        columnTopY,
        baseStandards,
        starterRefY
    );
}

export function sumStandardLengths(standards) {
    return (standards || []).reduce((s, l) => s + Number(l), 0);
}
