/**
 * Siatka, stężenia i podesty Layher Event — dokładnie te same reguły co StageFloorSystem
 * (HorizontalLedgersLW, U, O-orygle, przekątne wieży, podesty wg W×D).
 */
import * as THREE from 'three';
import {
    HorizontalLedgersLW,
    ULedgers,
    OLedgersLWAutoLock,
    Decks
} from './LayherPartsBase.js';

/** Na I poziomie siatki: obniżenie trawersów poziomych i orygli O (m w dół). */
export const FIRST_LEVEL_TRANSOM_DOWN_M = 0.01;

/** Jak StageFloorSystem — stężenia poziome O. */
const BRACE_HORIZONTAL_SHIFT_ALONG_RF_TO_BL_M = 0.05;
const BRACE_HORIZONTAL_SHIFT_WORLD_X_M = 0.05;
const BRACE_HORIZONTAL_SHIFT_WORLD_Z_M = 0.05;

export function buildColCoords(baysX, baysZ, startX, startZ) {
    const colCoords = [];
    let curX = startX;
    for (let i = 0; i <= baysX.length; i++) {
        colCoords[i] = [];
        let curZ = startZ;
        for (let j = 0; j <= baysZ.length; j++) {
            colCoords[i][j] = { x: curX, z: curZ };
            if (j < baysZ.length) curZ += baysZ[j];
        }
        if (i < baysX.length) curX += baysX[i];
    }
    return colCoords;
}

function addULedgerToGroup(group, x, y, z, len, isRotated) {
    const u = new ULedgers(len, 'event');
    u.group.position.set(x, y, z);
    if (isRotated) u.group.rotation.y = Math.PI / 2;
    group.add(u.group);
}

function placeDeck(group, x, y, z, len, width) {
    const d = new Decks(len - 0.01, width, 'eventT16');
    d.group.position.set(x, y, z);
    if (d.setCorners) d.setCorners(false, false, false, false);
    group.add(d.group);
}

function placeDeckVertical(group, x, y, z, len, width) {
    const d = new Decks(len - 0.01, width, 'eventT16');
    d.group.rotation.y = Math.PI / 2;
    d.group.position.set(x, y, z);
    if (d.setCorners) d.setCorners(false, false, false, false);
    group.add(d.group);
}

function addHorizontalDiagonal(group, x, z, y, width, depth, flip) {
    const len = Math.sqrt(width * width + depth * depth);
    if (len < 0.2) return;

    const o = new OLedgersLWAutoLock(len);

    let sx = x;
    let sz = z;
    let dx = width;
    let dz = depth;
    if (!flip) {
        sx = x + width;
        sz = z;
        dx = -width;
        dz = depth;
    }

    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    const invLen = 1 / len;
    const ox = -width * invLen * BRACE_HORIZONTAL_SHIFT_ALONG_RF_TO_BL_M;
    const oz = -depth * invLen * BRACE_HORIZONTAL_SHIFT_ALONG_RF_TO_BL_M;
    o.group.position.set(
        sx + ox + BRACE_HORIZONTAL_SHIFT_WORLD_X_M,
        y,
        sz + oz + BRACE_HORIZONTAL_SHIFT_WORLD_Z_M
    );
    o.group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);

    group.add(o.group);
}

/**
 * Siatka pozioma + stężenia O na poziomie dolnym (jak _buildGridsAndBracing).
 * @param {object} [options]
 * @param {number} [options.transomYOffsetM] — dodatkowe przesunięcie Y nominalu siatki (np. -0.01 na I piętrze).
 * @param {number} [options.ledgerExtraYOffsetM] — **tylko trawersy poziome** (HorizontalLedgersLW między sąsiednimi stojakami); bez wpływu na przekątne O w komórce.
 * @param {number} [options.orglaExtraYOffsetM] — **tylko orygła O** (przekątna komórki): dodatkowe Y względem nominalu siatki `yy` (ujemne = niżej).
 * @param {number} [options.orglaExtraYOffsetFor207BayM] — **tylko orygła O** w komórkach z głęb. przęsła Z ≈ 2,07 m: dodatkowe Y (ujemne = niżej).
 * @param {boolean} [options.skipHorizontalBracing] — bez przekątnych O (np. FOH bez stężeń poziomych).
 * @param {number} [options.riserSceneJunctionInnerLineI] — rejzer: indeks linii słupów przy styku ze sceną; bez trawersów/O na tej „ścianie” (pozostałe ściany bez zmian).
 * @param {boolean} [options.rotate90Y] — orygła O w komórce obrócona o 90° wokół osi Y (zamiana szer./głęb. przęsła).
 */
const ORGLA_BAY_DEPTH_207_TOL_M = 0.08;

/** Tolerancja Z przy wycinaniu styku scena–riser (m). */
const STAGE_JUNCTION_Z_EPS_M = 0.06;

function zIntervalsOverlap(z0, z1, zMin, zMax) {
    const a = Math.min(z0, z1);
    const b = Math.max(z0, z1);
    return !(b < zMin - STAGE_JUNCTION_Z_EPS_M || a > zMax + STAGE_JUNCTION_Z_EPS_M);
}

/**
 * Czy komórka siatki (przęsło i,j) wpada w prostokątne wycięcie styku (od strony sceny).
 * @param {{ side: 'left'|'right', zMin: number, zMax: number, cutBaysX?: number }} junction — `cutBaysX` domyślnie 1.
 */
export function stageBayCellInJunctionCut(
    i,
    j,
    baysX,
    baysZ,
    colCoords,
    junction
) {
    const cut = junction.cutBaysX ?? 1;
    const z0 = colCoords[i][j].z;
    const z1 = colCoords[i][j + 1].z;
    if (!zIntervalsOverlap(z0, z1, junction.zMin, junction.zMax)) return false;
    if (junction.side === 'left') {
        return i < cut;
    }
    return i >= baysX.length - cut;
}

export function addGridsAndBracingLikeStage(
    group,
    baysX,
    baysZ,
    colCoords,
    y,
    isBaseLevel,
    matSteel,
    matWedgeHead,
    options = {}
) {
    const dy = options.transomYOffsetM ?? 0;
    const ledgerDy = options.ledgerExtraYOffsetM ?? 0;
    const orglaDy = options.orglaExtraYOffsetM ?? 0;
    const orgla207 = options.orglaExtraYOffsetFor207BayM ?? 0;
    const skipHorizBrace = options.skipHorizontalBracing === true;
    const rotate90Y = options.rotate90Y === true;
    const stageJunctionCuts = options.stageJunctionCuts ?? [];
    const riserSceneJunctionInnerI = Number(options.riserSceneJunctionInnerLineI);
    const hasRiserJunctionFace =
        Number.isFinite(riserSceneJunctionInnerI) &&
        options.riserSceneJunctionInnerLineI !== undefined &&
        options.riserSceneJunctionInnerLineI !== null;
    const yy = y + dy;
    const yyLedger = yy + ledgerDy;

    const omitRiserSceneFaceXLedger = (i) => {
        if (!hasRiserJunctionFace) return false;
        const il = riserSceneJunctionInnerI;
        if (il === baysX.length) return i === baysX.length - 1;
        if (il === 0) return i === 0;
        return false;
    };

    const omitRiserSceneFaceZLedger = (i) => {
        if (!hasRiserJunctionFace) return false;
        return i === riserSceneJunctionInnerI;
    };

    const omitRiserSceneFaceDiagonal = (i) => {
        if (!hasRiserJunctionFace) return false;
        const il = riserSceneJunctionInnerI;
        if (il === baysX.length) return i === baysX.length - 1;
        if (il === 0) return i === 0;
        return false;
    };

    const omitXLedger = (i, j) => {
        if (i >= baysX.length || j >= baysZ.length) return false;
        return stageJunctionCuts.some((cut) =>
            stageBayCellInJunctionCut(i, j, baysX, baysZ, colCoords, cut)
        );
    };

    const omitZLedgerAtCorner = (i, j) => {
        if (j >= baysZ.length) return false;
        const p = colCoords[i][j];
        const zA = p.z;
        const zB = p.z + baysZ[j];
        for (const cut of stageJunctionCuts) {
            if (!zIntervalsOverlap(zA, zB, cut.zMin, cut.zMax)) continue;
            if (cut.side === 'left' && i === 0) return true;
            if (cut.side === 'right' && i === baysX.length) return true;
        }
        return false;
    };

    const omitDiagonalCell = (i, j) =>
        stageJunctionCuts.some((cut) =>
            stageBayCellInJunctionCut(i, j, baysX, baysZ, colCoords, cut)
        );

    for (let i = 0; i <= baysX.length; i++) {
        for (let j = 0; j <= baysZ.length; j++) {
            const p = colCoords[i][j];

            if (
                i < baysX.length &&
                !omitXLedger(i, j) &&
                !omitRiserSceneFaceXLedger(i)
            ) {
                const l = new HorizontalLedgersLW(baysX[i]);
                l.group.position.set(p.x, yyLedger, p.z);
                group.add(l.group);
            }

            if (
                j < baysZ.length &&
                !omitZLedgerAtCorner(i, j) &&
                !omitRiserSceneFaceZLedger(i)
            ) {
                const l = new HorizontalLedgersLW(baysZ[j]);
                l.group.rotation.y = -Math.PI / 2;
                l.group.position.set(p.x, yyLedger, p.z);
                group.add(l.group);
            }

            if (
                !skipHorizBrace &&
                isBaseLevel &&
                i < baysX.length &&
                j < baysZ.length &&
                !omitDiagonalCell(i, j) &&
                !omitRiserSceneFaceDiagonal(i)
            ) {
                const isFrontRow = j === baysZ.length - 1;
                const isMiddleCol = i === Math.floor(baysX.length / 2);

                if (isFrontRow || isMiddleCol) {
                    const W = baysX[i];
                    const D = baysZ[j];
                    const yOrg =
                        yy +
                        orglaDy +
                        (Math.abs(D - 2.07) < ORGLA_BAY_DEPTH_207_TOL_M
                            ? orgla207
                            : 0);
                    addHorizontalDiagonal(
                        group,
                        p.x,
                        p.z,
                        yOrg,
                        W,
                        D,
                        rotate90Y ? (i + j) % 2 !== 0 : (i + j) % 2 === 0
                    );
                }
            }
        }
    }
}

function isBracedColumn(idx, count) {
    if (idx === 0) return true;
    if (idx === count - 1) return true;
    if (idx % 2 === 0) {
        if (idx === count - 2) return false;
        return true;
    }
    return false;
}

function addDiagonalSmart(group, matSteel, matWedgeHead, p1, p2) {
    const vec = new THREE.Vector3().subVectors(p2, p1);
    const len = vec.length();
    if (len < 0.15) return;
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const headSpace = 0.08;
    const tubeLen = len - 2 * headSpace;
    const g = new THREE.Group();
    g.position.copy(mid);
    g.lookAt(p2);
    const tubeGeo = new THREE.CylinderGeometry(0.024, 0.024, tubeLen, 8);
    tubeGeo.rotateX(Math.PI / 2);
    const tube = new THREE.Mesh(tubeGeo, matSteel);
    g.add(tube);

    const headGeo = new THREE.BoxGeometry(0.03, 0.06, 0.08);
    const h1 = new THREE.Mesh(headGeo, matWedgeHead);
    h1.position.z = -len / 2 + 0.02;
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.015), matWedgeHead);
    w1.position.y = 0.04;
    h1.add(w1);
    g.add(h1);
    const h2 = h1.clone();
    h2.rotation.z = Math.PI;
    h2.position.z = len / 2 - 0.02;
    g.add(h2);

    for (const m of [tube, h1, h2]) {
        m.castShadow = false;
        m.receiveShadow = false;
    }

    group.add(g);
}

export function addDiagonalBetweenCols(group, matSteel, matWedgeHead, base1, base2, yBottom, yTop, reversed = false) {
    const b1 = base1.clone();
    const b2 = base2.clone();
    if (reversed) {
        b1.y = yTop;
        b2.y = yBottom;
    } else {
        b1.y = yBottom;
        b2.y = yTop;
    }
    addDiagonalSmart(group, matSteel, matWedgeHead, b1, b2);
}

/**
 * Stężenia pionowe między kondygnacjami (jak _buildTowerBracing).
 * @param {object} [options]
 * @param {number} [options.braceExtraYOffsetFor207DepthBayM] — dodatkowe Y w komórkach z głęb. przęsła Z ≈ 2,07 m (np. 1,04×2,07; ujemne = niżej).
 * @param {number} [options.braceExtraYOffsetFor207x207BayM] — jak wyżej, ale tylko gdy **X i Z** przęsła ≈ 2,07 m (komórka kwadratowa 2,07×2,07).
 * @param {boolean} [options.brace207DepthOffsetBottomOnly] — jeśli `true`, offset Z≈2,07 m tylko na **dolnym** końcu stężenia (`yBottom`); górny (`yTop`) bez offsetu (np. ostatni segment do czopu wieży).
 * @param {boolean} [options.reverseDirection] — odwraca kierunek wszystkich przekątnych w komórce (lustrzane odbicie stron stężeń).
 * @param {string[]} [options.reverseDirectionCells] — lista komórek `"i,j"` z lokalnym odwróceniem kierunku (np. tylko wybrane klatki).
 * @param {boolean} [options.rotate90Y] — obrót wszystkich 4 stężeń w komórce o 90° wokół osi Y (odwrócony zwrot każdej przekątnej).
 */
export function addTowerBracingLikeStage(
    group,
    baysX,
    baysZ,
    colCoords,
    yBottom,
    yTop,
    matSteel,
    matWedgeHead,
    options = {}
) {
    const extraDepth207 = options.braceExtraYOffsetFor207DepthBayM ?? 0;
    const extraSq207 = options.braceExtraYOffsetFor207x207BayM ?? 0;
    const depth207BottomOnly = options.brace207DepthOffsetBottomOnly === true;
    const reverseDir = options.reverseDirection === true;
    const reverseCells = new Set(options.reverseDirectionCells ?? []);
    const rotate90Y = options.rotate90Y === true;
    const stageJunctionCuts = options.stageJunctionCuts ?? [];

    for (let i = 0; i < baysX.length; i++) {
        for (let j = 0; j < baysZ.length; j++) {
            if (
                stageJunctionCuts.some((cut) =>
                    stageBayCellInJunctionCut(i, j, baysX, baysZ, colCoords, cut)
                )
            ) {
                continue;
            }
            const braceX = isBracedColumn(i, baysX.length);
            const braceZ = isBracedColumn(j, baysZ.length);

            if (braceX && braceZ) {
                const c1 = colCoords[i][j];
                const c2 = colCoords[i + 1][j];
                const c3 = colCoords[i][j + 1];
                const c4 = colCoords[i + 1][j + 1];

                const p1 = new THREE.Vector3(c1.x, 0, c1.z);
                const p2 = new THREE.Vector3(c2.x, 0, c2.z);
                const p3 = new THREE.Vector3(c3.x, 0, c3.z);
                const p4 = new THREE.Vector3(c4.x, 0, c4.z);
                const reverseCell = reverseCells.has(`${i},${j}`);
                const revA = reverseCell ? reverseDir : !reverseDir;
                const revB = reverseCell ? !reverseDir : reverseDir;

                const W = baysX[i];
                const D = baysZ[j];
                const isZ207 =
                    Math.abs(D - 2.07) < ORGLA_BAY_DEPTH_207_TOL_M;
                const is207x207 =
                    Math.abs(W - 2.07) < ORGLA_BAY_DEPTH_207_TOL_M && isZ207;
                let dyB = 0;
                let dyT = 0;
                if (is207x207 && extraSq207 !== 0) {
                    dyB = extraSq207;
                    dyT = extraSq207;
                } else if (isZ207 && extraDepth207 !== 0) {
                    dyB = extraDepth207;
                    dyT = depth207BottomOnly ? 0 : extraDepth207;
                }

                const yB = yBottom + dyB;
                const yT = yTop + dyT;

                const revX1 = rotate90Y ? !revA : revA;
                const revX2 = rotate90Y ? !revB : revB;
                const revZ1 = rotate90Y ? !revA : revA;
                const revZ2 = rotate90Y ? !revB : revB;
                addDiagonalBetweenCols(group, matSteel, matWedgeHead, p1, p2, yB, yT, revX1);
                addDiagonalBetweenCols(group, matSteel, matWedgeHead, p3, p4, yB, yT, revX2);
                addDiagonalBetweenCols(group, matSteel, matWedgeHead, p1, p3, yB, yT, revZ1);
                addDiagonalBetweenCols(group, matSteel, matWedgeHead, p2, p4, yB, yT, revZ2);
            }
        }
    }
}

/**
 * Czy na ścianie o numBays przęsłach stawiamy stężenie na odcinku segIdx (między linią segIdx a segIdx+1).
 * - 6+ przęseł: co drugi odcinek (0–1, 2–3, 4–5…) — łącznie 3 na bok przy 6; ×3 ściany ×2 przerwy między piętrami = 18 przy 6×6 i 3 kondygnacjach.
 * - 4 przęsła: wszystkie odcinki (bez „dziury”).
 * - 2 przęsła: **oba** odcinki (FOH szer./głęb. ~4 m, 2×2,07 — boki i tył: dwa stężenia na piętro jak przy ~6 m).
 * - 1 przęsło: jeden odcinek.
 */
function fohWallSegmentBraced(numBays, segIdx) {
    if (numBays < 1 || segIdx < 0 || segIdx >= numBays) return false;
    if (numBays === 1) return true;
    if (numBays === 2) return true;
    if (numBays === 4) return true;
    if (numBays >= 6) return segIdx % 2 === 0;
    return segIdx % 2 === 0;
}

/** Ile stężeń jest na ścianie przed odcinkiem segIdx (wyłącznie), żeby nadać 0,1,2… kolejność. */
function fohBraceOrdinalOnWall(numBays, segIdx) {
    let n = 0;
    for (let s = 0; s < segIdx; s++) {
        if (fohWallSegmentBraced(numBays, s)) n++;
    }
    return n;
}

/**
 * Zwrot na bokach w głąb (lewy i prawy — tak samo): ordinal 0,2,4… → pierwszy góra, drugi dół; 1,3… odwrotnie.
 * Tył: pozostałe odcinki lewy dół → prawy góra (false); tylko **lewe** (pierwsze w X) stężenie — obrócone (true).
 */
function fohEdgeReversedFromOrdinal(ordinal) {
    return ordinal % 2 === 0;
}

/**
 * Stężenia pionowe FOH: pojedyncze przekątne tylko wzdłuż krawędzi zewnętrznych (lewy, prawy, tył).
 * Brak „X” w komórkach wewnętrznych — zero stężeń w środku kubatu.
 * Lewy i prawy bok w głąb: ten sam zwrot (ordinal). Tył: lewe stężenie obrócone, reszta lewy dół → prawy góra.
 */
export function addTowerBracingFohWalls(
    group,
    baysX,
    baysZ,
    colCoords,
    yBottom,
    yTop,
    matSteel,
    matWedgeHead
) {
    const ni = baysX.length;
    const nj = baysZ.length;
    if (ni < 1 || nj < 1) return;

    const addEdge = (ax, az, bx, bz, reversed) => {
        const p1 = new THREE.Vector3(ax, 0, az);
        const p2 = new THREE.Vector3(bx, 0, bz);
        addDiagonalBetweenCols(group, matSteel, matWedgeHead, p1, p2, yBottom, yTop, reversed);
    };

    // Lewy i prawy bok w głąb (Z): identyczny zwrot — zmiany tylko na tylnej ścianie poniżej
    for (let j = 0; j < nj; j++) {
        if (!fohWallSegmentBraced(nj, j)) continue;
        const ord = fohBraceOrdinalOnWall(nj, j);
        const revSide = fohEdgeReversedFromOrdinal(ord);
        const aL = colCoords[0][j];
        const bL = colCoords[0][j + 1];
        addEdge(aL.x, aL.z, bL.x, bL.z, revSide);
        const aR = colCoords[ni][j];
        const bR = colCoords[ni][j + 1];
        addEdge(aR.x, aR.z, bR.x, bR.z, revSide);
    }

    // Tył (X): jak przy szer. ~6 m (2 stężenia przy ni=3) — przy szer. ~4 m (ni=2) też **dwa** odcinki, bez wyjątku 2×2.
    let leftmostBracedI = -1;
    for (let ii = 0; ii < ni; ii++) {
        if (fohWallSegmentBraced(ni, ii)) {
            leftmostBracedI = ii;
            break;
        }
    }
    for (let i = 0; i < ni; i++) {
        if (!fohWallSegmentBraced(ni, i)) continue;
        const a = colCoords[i][nj];
        const b = colCoords[i + 1][nj];
        const revBack = i === leftmostBracedI;
        addEdge(a.x, a.z, b.x, b.z, revBack);
    }
}

/**
 * U-trawersy + podesty Event (część Layher z _buildFloor, bez Peri).
 * @param {object} [floorOptions]
 * @param {Array<{ side: 'left'|'right', zMin: number, zMax: number, cutBaysX?: number }>} [floorOptions.stageJunctionCuts]
 */
export function addEventLayherFloorLikeStage(
    group,
    baysX,
    baysZ,
    colCoords,
    topRosetteLevel,
    floorOptions = {}
) {
    const stageJunctionCuts = floorOptions.stageJunctionCuts ?? [];
    const deckY = topRosetteLevel + 0.06;
    const uLevel = topRosetteLevel;

    for (let i = 0; i < baysX.length; i++) {
        for (let j = 0; j < baysZ.length; j++) {
            if (
                stageJunctionCuts.some((cut) =>
                    stageBayCellInJunctionCut(i, j, baysX, baysZ, colCoords, cut)
                )
            ) {
                continue;
            }
            const p = colCoords[i][j];
            const W = baysX[i];
            const D = baysZ[j];

            if (W >= 2.0 && D >= 2.0) {
                addULedgerToGroup(group, p.x, uLevel, p.z + D, D, true);
                addULedgerToGroup(group, p.x + W, uLevel, p.z + D, D, true);
                placeDeck(group, p.x, deckY, p.z + 0.52, 2.07, 1.04);
                placeDeck(group, p.x, deckY, p.z + 1.56, 2.07, 1.04);
            } else if (W >= 2.0 && D < 2.0) {
                addULedgerToGroup(group, p.x, uLevel, p.z + D, D, true);
                addULedgerToGroup(group, p.x + W, uLevel, p.z + D, D, true);
                placeDeck(group, p.x, deckY, p.z + D / 2, 2.07, 1.04);
            } else if (W < 2.0 && D >= 2.0) {
                addULedgerToGroup(group, p.x, uLevel, p.z, W, false);
                addULedgerToGroup(group, p.x, uLevel, p.z + D, W, false);
                placeDeckVertical(group, p.x + W / 2, deckY, p.z + D, 2.07, 1.04);
            } else {
                addULedgerToGroup(group, p.x, uLevel, p.z + D, D, true);
                addULedgerToGroup(group, p.x + W, uLevel, p.z + D, D, true);
                placeDeck(group, p.x, deckY, p.z + D / 2, 1.04, 1.04);
            }
        }
    }
}

/**
 * Pełna siatka orygł O na jednej wysokości — każde przęsło między sąsiednimi stojakami (X i Z),
 * jak trawersy na całej powierzchni; bez przekątnych w pole.
 * Długość = moduł Layher (2,07 / 1,04 / …). Użycie: górne piętro FOH pod dachem (~2 m nad deską).
 */
export function addRoofLevelFullGridOLedgersAtColumns(group, baysX, baysZ, colCoords, yWorld) {
    const ni = baysX.length;
    const nj = baysZ.length;
    if (ni < 1 || nj < 1) return;

    const addAlongX = (i, j) => {
        const p = colCoords[i][j];
        const len = baysX[i];
        const o = new OLedgersLWAutoLock(len);
        o.group.position.set(p.x, yWorld, p.z);
        group.add(o.group);
    };
    const addAlongZ = (i, j) => {
        const p = colCoords[i][j];
        const len = baysZ[j];
        const o = new OLedgersLWAutoLock(len);
        o.group.position.set(p.x, yWorld, p.z);
        o.group.rotation.y = -Math.PI / 2;
        group.add(o.group);
    };

    for (let j = 0; j <= nj; j++) {
        for (let i = 0; i < ni; i++) addAlongX(i, j);
    }
    for (let i = 0; i <= ni; i++) {
        for (let j = 0; j < nj; j++) addAlongZ(i, j);
    }
}
