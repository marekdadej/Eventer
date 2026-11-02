import * as THREE from 'three';
import { LayherPartsBase } from './LayherPartsBase.js';
import { VerticalStandardsLW } from './LayherPartsBase.js';

function addTube(group, x1, y1, z1, x2, y2, z2, r, material) {
    const v1 = new THREE.Vector3(x1, y1, z1);
    const v2 = new THREE.Vector3(x2, y2, z2);
    const dist = v1.distanceTo(v2);
    const geo = new THREE.CylinderGeometry(r, r, dist, 8);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
    mesh.position.copy(mid);
    mesh.lookAt(v2);
    group.add(mesh);
}

function placeCornerRoofColumns(parentGroup, halfW, halfD) {
    const corners = [
        [halfW, halfD, false],
        [-halfW, halfD, false],
        [halfW, -halfD, true],
        [-halfW, -halfD, true]
    ];
    for (const [x, z, isBack] of corners) {
        const stdLen = isBack ? 2.0 : 3.0;
        const std = new VerticalStandardsLW(stdLen, 'withoutSpigot', { layherRoofPost: true });
        std.group.position.set(x, 0, z);
        parentGroup.add(std.group);
    }
}

function buildLatticeGirderO(parentGroup, matAlu, len, yPosBottomChord, zPos) {
    const group = new THREE.Group();
    const trussH = 0.5;
    const rChord = 0.024;
    const rBrace = 0.015;

    const effectiveLen = len - 0.1;
    const botChord = new THREE.Mesh(new THREE.CylinderGeometry(rChord, rChord, effectiveLen, 16), matAlu);
    botChord.rotation.z = Math.PI / 2;
    group.add(botChord);

    const topChord = botChord.clone();
    topChord.position.y = trussH;
    group.add(topChord);

    const step = 0.5;
    const count = Math.ceil(len / step);
    const dx = len / count;
    const startX = -len / 2;

    for (let i = 0; i < count; i++) {
        const x1 = startX + i * dx;
        const x2 = startX + (i + 1) * dx;
        addTube(group, x1, 0, 0, x2, trussH, 0, rBrace, matAlu);
        addTube(group, x2, 0, 0, x2, trussH, 0, rBrace, matAlu);
    }

    group.position.set(0, yPosBottomChord, zPos);
    parentGroup.add(group);
}

function buildRafters(parentGroup, matAlu, w, d, startY, endY) {
    const spacingRef = 6.21 / 6;
    const count = Math.max(2, Math.round(w / spacingRef) + 1);
    const spacing = w / (count - 1);
    const startX = -w / 2;
    const halfD = d / 2;
    const rPipe = 0.024;

    for (let i = 0; i < count; i++) {
        const x = startX + i * spacing;
        addTube(parentGroup, x, startY, halfD, x, endY, -halfD, rPipe, matAlu);
    }
}

function buildCanopy(parentGroup, matCanvas, w, d, startY, endY) {
    const group = new THREE.Group();
    const offsetOut = 0.03;
    const CANOPY_LIFT_M = 0.01;
    const BACK_VALANCE_SHIFT_TOWARD_BACK_M = 0.16;
    const FRONT_VALANCE_SHIFT_TOWARD_FRONT_M = 0.17;
    const SIDE_VALANCE_OUTWARD_M = 0.03;
    const CANOPY_TOP_SHORTEN_ALONG_SLOPE_M = 0.06;
    const CANOPY_TOP_SHIFT_TOWARD_BACK_M = 0.02;

    const zFront = d / 2 + offsetOut;
    const zBack = -d / 2 - offsetOut;
    const xLeft = -w / 2 - offsetOut;
    const xRight = w / 2 + offsetOut;

    const drop = startY - endY;
    const angle = Math.atan2(drop, d);
    const slopeRun = Math.sqrt(d * d + drop * drop);
    const roofLen = slopeRun + 2 * offsetOut;
    const midY = (startY + endY) / 2;
    const canopyY = midY + 0.03 + CANOPY_LIFT_M;

    const widthTotal = w + 2 * offsetOut;
    const canopyWidthX = widthTotal + 2 * SIDE_VALANCE_OUTWARD_M;
    const planeAlongSlopeLen = roofLen + 0.4 - CANOPY_TOP_SHORTEN_ALONG_SLOPE_M;
    const planeGeo = new THREE.PlaneGeometry(canopyWidthX, planeAlongSlopeLen);
    const roofPlane = new THREE.Mesh(planeGeo, matCanvas);
    roofPlane.rotation.x = -Math.PI / 2 - angle;
    const shortenHalf = CANOPY_TOP_SHORTEN_ALONG_SLOPE_M / 2;
    const alongSlope = shortenHalf - CANOPY_TOP_SHIFT_TOWARD_BACK_M;
    const invRun = slopeRun > 1e-6 ? 1 / slopeRun : 0;
    roofPlane.position.set(
        0,
        canopyY + alongSlope * drop * invRun,
        alongSlope * d * invRun
    );
    group.add(roofPlane);

    const valanceH = 0.6;

    const yAtFront = canopyY + (d / 2) * Math.tan(angle);
    const yAtBack = canopyY - (d / 2) * Math.tan(angle);

    const localZFront = d / 2 + 0.2;
    const localZBack = -d / 2 - 0.2;
    const localYFront = localZFront * Math.tan(angle);
    const localYBack = localZBack * Math.tan(angle);

    const sideShape = new THREE.Shape();
    sideShape.moveTo(localZFront, localYFront);
    sideShape.lineTo(localZBack, localYBack);
    sideShape.lineTo(localZBack, localYBack - valanceH);
    sideShape.lineTo(localZFront, localYFront - valanceH);
    sideShape.closePath();

    const sideGeo = new THREE.ShapeGeometry(sideShape);
    const leftVal = new THREE.Mesh(sideGeo, matCanvas);
    leftVal.rotation.y = -Math.PI / 2;
    leftVal.position.set(xLeft - SIDE_VALANCE_OUTWARD_M, canopyY, 0);
    group.add(leftVal);

    const rightVal = new THREE.Mesh(sideGeo, matCanvas);
    rightVal.rotation.y = -Math.PI / 2;
    rightVal.position.set(xRight + SIDE_VALANCE_OUTWARD_M, canopyY, 0);
    group.add(rightVal);

    const frontValGeo = new THREE.PlaneGeometry(canopyWidthX, valanceH);
    const frontVal = new THREE.Mesh(frontValGeo, matCanvas);
    const zFrontValance = zFront + FRONT_VALANCE_SHIFT_TOWARD_FRONT_M;
    const zSpan = zBack - zFront;
    const yOnSlopeAtFront =
        zSpan !== 0
            ? yAtFront + ((yAtBack - yAtFront) * (zFrontValance - zFront)) / zSpan
            : yAtFront;
    frontVal.position.set(0, yOnSlopeAtFront - valanceH / 2, zFrontValance);
    group.add(frontVal);

    const zBackValance = zBack - BACK_VALANCE_SHIFT_TOWARD_BACK_M;
    const yOnSlopeAtBack =
        zSpan !== 0
            ? yAtFront + ((yAtBack - yAtFront) * (zBackValance - zFront)) / zSpan
            : yAtBack;

    const backVal = frontVal.clone();
    backVal.position.set(0, yOnSlopeAtBack - valanceH / 2, zBackValance);
    backVal.rotation.y = Math.PI;
    group.add(backVal);

    parentGroup.add(group);
}

function buildScrims(parentGroup, matScrim, w, d, hFront, hBack) {
    const offset = 0.05;

    const backW = w + 2 * offset;
    const backGeo = new THREE.PlaneGeometry(backW, hBack);
    const backScrim = new THREE.Mesh(backGeo, matScrim);

    backScrim.position.set(0, hBack / 2, -d / 2 - offset);
    backScrim.rotation.y = Math.PI;
    parentGroup.add(backScrim);

    const sideShape = new THREE.Shape();

    sideShape.moveTo(d / 2 + offset, 0);

    sideShape.lineTo(d / 2 + offset, hFront);

    sideShape.lineTo(-d / 2 - offset, hBack);

    sideShape.lineTo(-d / 2 - offset, 0);

    sideShape.closePath();

    const sideGeo = new THREE.ShapeGeometry(sideShape);

    const leftScrim = new THREE.Mesh(sideGeo, matScrim);
    leftScrim.rotation.y = -Math.PI / 2;
    leftScrim.position.set(-w / 2 - offset, 0, 0);
    parentGroup.add(leftScrim);

    const rightScrim = new THREE.Mesh(sideGeo, matScrim);
    rightScrim.rotation.y = -Math.PI / 2;
    rightScrim.position.set(w / 2 + offset, 0, 0);
    parentGroup.add(rightScrim);
}

/**
 * Wysokości scrimów jak {@link buildScrims}: dół przy y=0 grupy dachu, góra przy dolnej krawędzi plandeki (startY/endY + korekta).
 * Użyte na rejzerze: podłoga = `topRosetteLevel + 0,06`, góra ściany = `roofBaseY + scrimFrontH` (przód +Z) / `+ scrimBackH` (tył −Z).
 *
 * @param {number} [frontH]
 * @param {number} [backH]
 * @returns {{ scrimFrontH: number, scrimBackH: number }}
 */
export function getKederRoofScrimHeightsAboveRoofOrigin(frontH, backH) {
    const fh = Number(frontH) >= 2 ? Number(frontH) : 3.0;
    const bh = Number(backH) >= 1.2 ? Number(backH) : 2.0;
    const rPipe = 0.024;
    const startY = fh + rPipe;
    const endY = bh + rPipe;
    return {
        scrimFrontH: startY + 0.02,
        scrimBackH: endY + 0.02
    };
}

/**
 * Dach Layher Keder XL: 4 słupy narożne, kratownice przód/tył, krokwie, plandeka z pasami, opcjonalnie scrim.
 * Układ lokalny: środek prostokąta w (0,0,0), +Z = przód (wyżej), −Z = tył.
 *
 * @param {THREE.Group} parentGroup
 * @param {object} options
 * @param {number} options.width — szerokość X [m]
 * @param {number} options.depth — głębokość Z [m]
 * @param {boolean} [options.capWidth621=true] — jak na scenie: max 6,21 m szer.; false dla rejzera (pełny rzut)
 * @param {number} [options.frontH=3] [options.backH=2]
 * @param {boolean} [options.hasScrim]
 * @param {boolean} [options.applyKederYawMinus90=true] — gdy `false` (dach Layher na scenie): bez obrotu −90°,
 *   żeby +Z modelu (= przód dachu) szedł z +Z widowni. Na rejzerze zostaw domyślne `true`.
 * @param {{ lpBase: LayherPartsBase, matCanvas: THREE.Material, matScrim: THREE.Material }} deps
 */
export function buildLayherKederRoofIntoGroup(parentGroup, options, deps) {
    const cap621 = options.capWidth621 !== false;
    let width = parseFloat(options.width) || 6.21;
    if (cap621 && width > 6.21) width = 6.21;

    const depth = parseFloat(options.depth) || 4.14;

    const frontH = Number(options.frontH) >= 2 ? Number(options.frontH) : 3.0;
    const backH = Number(options.backH) >= 1.2 ? Number(options.backH) : 2.0;

    const frontGirderBottomY = frontH - 0.5;
    const backGirderBottomY = backH - 0.5;

    const halfW = width / 2;
    const halfD = depth / 2;

    const { lpBase, matCanvas, matScrim } = deps;
    const matAlu = lpBase.matAlu;

    const applyKederYawMinus90 = options.applyKederYawMinus90 !== false;
    const oriented = new THREE.Group();
    oriented.name = applyKederYawMinus90
        ? 'LayherKederRoofYaw90'
        : 'LayherKederRoofStageAlign';
    if (applyKederYawMinus90) {
        oriented.rotation.y = -Math.PI / 2;
    }
    parentGroup.add(oriented);

    placeCornerRoofColumns(oriented, halfW, halfD);

    buildLatticeGirderO(oriented, matAlu, width, frontGirderBottomY, halfD);
    buildLatticeGirderO(oriented, matAlu, width, backGirderBottomY, -halfD);

    const rPipe = 0.024;
    const startY = frontH + rPipe;
    const endY = backH + rPipe;
    buildRafters(oriented, matAlu, width, depth, startY, endY);

    buildCanopy(oriented, matCanvas, width, depth, startY, endY);

    const hasScrim =
        options.hasScrim === true ||
        options.hasScrim === 'true' ||
        options.layherScrim === true ||
        options.layherScrim === 'true';

    if (hasScrim) {
        const { scrimFrontH, scrimBackH } = getKederRoofScrimHeightsAboveRoofOrigin(
            frontH,
            backH
        );
        buildScrims(oriented, matScrim, width, depth, scrimFrontH, scrimBackH);
    }
}

export class LayherRoof {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.lpBase = new LayherPartsBase();

        this.initMaterials();
    }

    initMaterials() {
        this.matCanvas = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.7,
            metalness: 0.1,
            side: THREE.DoubleSide
        });

        this.matScrim = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            wireframe: false
        });
    }

    clear() {
        this.group.traverse((child) => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
                    else child.material.dispose();
                }
            }
        });
        this.group.clear();
    }

    build(config) {
        this.clear();

        buildLayherKederRoofIntoGroup(
            this.group,
            {
                width: config.width,
                depth: config.depth,
                capWidth621: true,
                hasScrim: config.layherScrim || config.hasScrim,
                layherScrim: config.layherScrim,
                applyKederYawMinus90: false
            },
            {
                lpBase: this.lpBase,
                matCanvas: this.matCanvas,
                matScrim: this.matScrim
            }
        );
    }
}
