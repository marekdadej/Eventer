import * as THREE from 'three';
import {
    StageFloorSystem,
    getLayherTopRosetteLevelY
} from './StageFloorSystem.js?v=riser-layher-floor-lock-20260418';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';
import { LayherPartsBase } from './layher/LayherCore.js';

const CATWALK_WIDTH_OPTIONS = [2.07, 3.11];
const CATWALK_GAP_MIN_M = 1.04;
const CATWALK_GAP_MAX_M = 4.14;
const CATWALK_LENGTH_MAX_PROLYTE_M = 10.35;
const MAX_ANGLE_DEG = 45;
const MIN_ANGLE_WITH_ISLAND_DEG = 10;
const DECK_ABOVE_TOP_ROSETTE_M = 0.06;
const GAP_FILL_MIN_ANGLE_DEG = 0.35;
/** Jak {@link Decks} variant `eventT16`. */
const DECK_FRAME_H_M = 0.086;
const DECK_PLY_H_M = 0.012;
const DECK_TOTAL_H_M = DECK_FRAME_H_M + DECK_PLY_H_M;

function snapCatwalkWidth(w) {
    const v = parseFloat(w);
    if (!Number.isFinite(v)) return 2.07;
    return CATWALK_WIDTH_OPTIONS.reduce((best, cur) =>
        Math.abs(cur - v) < Math.abs(best - v) ? cur : best
    );
}

function clampCatwalkLength(lengthM, maxM = CATWALK_LENGTH_MAX_PROLYTE_M) {
    const v = parseFloat(lengthM);
    if (!Number.isFinite(v)) return 4.14;
    return Math.max(2.07, Math.min(maxM, v));
}

function clampCatwalkGap(g) {
    const v = parseFloat(g);
    if (!Number.isFinite(v)) return 2.07;
    return Math.max(CATWALK_GAP_MIN_M, Math.min(CATWALK_GAP_MAX_M, v));
}

function clampAngleDeg(deg, config = {}) {
    const v = parseFloat(deg);
    const min = readShowCatwalkIsland(config) ? MIN_ANGLE_WITH_ISLAND_DEG : 0;
    if (!Number.isFinite(v)) return min;
    return Math.max(min, Math.min(MAX_ANGLE_DEG, v));
}

/** Kwadratowa wyspa na końcu wybiegu (nominał Layher), zależna od szerokości wybiegu. */
export function catwalkIslandSizeM(widthReq) {
    return snapCatwalkWidth(widthReq) >= 3.11 - 0.02 ? 6.21 : 4.14;
}

function readShowCatwalkIsland(config) {
    const v = config.showCatwalkIsland ?? config.ShowCatwalkIsland;
    if (v === false || v === 'false' || v === 'False') return false;
    return v === true || v === 'true' || v === 'True' || v === 'on' || v === 1 || v === '1';
}

function deckBottomY(stageHeight) {
    return getLayherTopRosetteLevelY(stageHeight) + DECK_ABOVE_TOP_ROSETTE_M;
}

/** Trójkątny klin — ta sama grubość i materiał co podest Layher Event T16. */
function addStageGapDeckWedge(group, frameMat, plyMat, ax, az, bx, bz, cx, cz, bottomY) {
    const y0 = bottomY;
    const yFrame = bottomY + DECK_FRAME_H_M;
    const yTop = bottomY + DECK_TOTAL_H_M;

    const makePrism = (yA, yB, material) => {
        const pos = new Float32Array([
            ax, yB, az, bx, yB, bz, cx, yB, cz,
            ax, yA, az, bx, yA, bz, cx, yA, cz
        ]);
        const idx = [
            0, 1, 2, 3, 5, 4,
            0, 3, 4, 0, 4, 1,
            1, 4, 5, 1, 5, 2,
            2, 5, 3, 2, 3, 0
        ];
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geom.setIndex(idx);
        geom.computeVertexNormals();
        const mesh = new THREE.Mesh(geom, material);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        group.add(mesh);
    };

    makePrism(y0, yFrame, frameMat);
    makePrism(yFrame, yTop, plyMat);
}

/**
 * Długość wybiegu w osi +Z (od przedniej krawędzi sceny), po uwzględnieniu kąta V.
 * @returns {number} 0 gdy brak wybiegu
 */
export function computeCatwalkForwardExtent(config = {}) {
    const type = String(config.catwalkType || config.CatwalkType || 'none')
        .toLowerCase()
        .trim();
    if (!type || type === 'none') return 0;

    const lengthReq = clampCatwalkLength(config.catwalkDepth ?? config.CatwalkDepth);
    const widthReq = snapCatwalkWidth(config.catwalkWidth ?? config.CatwalkWidth);
    const { actualW, actualD: length } = computeLayherLayout(widthReq, lengthReq);
    const angleDeg = clampAngleDeg(config.catwalkAngleDeg ?? config.CatwalkAngleDeg, config);
    const angleRad = THREE.MathUtils.degToRad(angleDeg);

    if (type === 'double' && angleDeg > GAP_FILL_MIN_ANGLE_DEG) {
        const rot = THREE.MathUtils.degToRad(angleDeg);
        const corners = [
            new THREE.Vector3(actualW, 0, length),
            new THREE.Vector3(0, 0, length)
        ];
        let maxZ = 0;
        for (const c of corners) {
            c.applyAxisAngle(new THREE.Vector3(0, 1, 0), -rot);
            maxZ = Math.max(maxZ, c.z);
        }
        let extent = maxZ;
        if (readShowCatwalkIsland(config)) {
            const islandReq = catwalkIslandSizeM(widthReq);
            const { actualD: islandD } = computeLayherLayout(islandReq, islandReq);
            extent += islandD;
        }
        return extent;
    }
    let extent = length * Math.cos(angleRad);
    if (readShowCatwalkIsland(config)) {
        const islandReq = catwalkIslandSizeM(widthReq);
        const { actualD: islandD } = computeLayherLayout(islandReq, islandReq);
        extent += islandD;
    }
    return extent;
}

/**
 * Wybiegi Layher od przedniej krawędzi sceny (+Z), na wysokości podłogi sceny.
 *
 * Tryb podwójny (patrząc od widowni):
 * — lewy wybieg: lewy narożnik na scenie, prawy (wewnętrzny) na klinie podestowym;
 * — prawy wybieg: prawy narożnik na scenie, lewy (wewnętrzny) na klinie podestowym;
 * — obrót tylko w stronę widowni (+Z), bez wchodzenia w objętość sceny.
 */
export class CatwalkSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this._floorHelper = new StageFloorSystem(scene);
        if (this._floorHelper.group.parent) {
            this.scene.remove(this._floorHelper.group);
        }
        this._islandHelper = new StageFloorSystem(scene);
        if (this._islandHelper.group.parent) {
            this.scene.remove(this._islandHelper.group);
        }
        const lp = new LayherPartsBase();
        this._deckFrameMat = lp.matAlu;
        this._deckPlyMat = lp.matPlywoodEvent;
    }

    clear() {
        this.group.traverse((child) => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (child.material && child.material !== this._deckFrameMat && child.material !== this._deckPlyMat) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach((m) => m?.dispose?.());
                    } else if (child.material.dispose) {
                        child.material.dispose();
                    }
                }
            }
        });
        this.group.clear();
    }

    /**
     * @param {number} contentOffsetX — przesuwa siatkę tak, by narożnik przy scenie był w (0,0,0) grupy pivot.
     */
    _buildRunwayAtPivot(pivotX, stageFrontZ, rotationY, baysX, baysZ, startX, stageHeight, contentOffsetX) {
        const pivotGroup = new THREE.Group();
        pivotGroup.position.set(pivotX, 0, stageFrontZ);
        pivotGroup.rotation.y = rotationY;

        const contentGroup = new THREE.Group();
        contentGroup.position.set(contentOffsetX, 0, 0);
        pivotGroup.add(contentGroup);

        this._floorHelper.buildStructure(baysX, baysZ, startX, 0, stageHeight, {
            targetGroup: contentGroup,
            skipGuardrails: true
        });

        this.group.add(pivotGroup);
        return contentGroup;
    }

    /** Wyspa dokładnie za końcem wybiegu (lokalne +Z w grupie wybiegu). */
    _attachIsland(parentGroup, endLocalZ, islandSizeReq, stageHeight) {
        const { baysX, baysZ, startX } = computeLayherLayout(islandSizeReq, islandSizeReq);
        const islandGroup = new THREE.Group();
        islandGroup.position.set(0, 0, endLocalZ);
        parentGroup.add(islandGroup);

        this._islandHelper.buildStructure(baysX, baysZ, startX, 0, stageHeight, {
            targetGroup: islandGroup,
            skipGuardrails: true
        });
    }

    _addInnerGapPlate(isLeft, pivotX, stageFrontZ, actualW, rotationY, bottomY) {
        if (Math.abs(rotationY) < THREE.MathUtils.degToRad(GAP_FILL_MIN_ANGLE_DEG)) return;

        const stageInnerX = isLeft ? pivotX + actualW : pivotX - actualW;
        const innerLocal = new THREE.Vector3(isLeft ? actualW : -actualW, 0, 0);
        innerLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotationY);

        addStageGapDeckWedge(
            this.group,
            this._deckFrameMat,
            this._deckPlyMat,
            pivotX,
            stageFrontZ,
            stageInnerX,
            stageFrontZ,
            pivotX + innerLocal.x,
            stageFrontZ + innerLocal.z,
            bottomY
        );
    }

    build(config = {}) {
        this.clear();

        const type = String(config.catwalkType || config.CatwalkType || 'none')
            .toLowerCase()
            .trim();
        if (!type || type === 'none') return;

        const stageDepthReq = parseFloat(config.stageDepth ?? config.StageDepth) || 10.35;
        const stageWidthReq = parseFloat(config.stageWidth ?? config.StageWidth) || 12.42;
        const stageHeight = parseFloat(config.stageHeight ?? config.StageHeight) || 1.5;
        const lengthReq = clampCatwalkLength(config.catwalkDepth ?? config.CatwalkDepth);
        const widthReq = snapCatwalkWidth(config.catwalkWidth ?? config.CatwalkWidth);
        const gapReq = clampCatwalkGap(config.catwalkGap ?? config.CatwalkGap);
        const angleDeg = clampAngleDeg(config.catwalkAngleDeg ?? config.CatwalkAngleDeg, config);
        const showIsland = readShowCatwalkIsland(config);
        const bottomY = deckBottomY(stageHeight);

        const { baysX, baysZ, startX, actualW, actualD: length } = computeLayherLayout(widthReq, lengthReq);
        const { actualD: stageActualD } = computeLayherLayout(stageWidthReq, stageDepthReq);
        const stageFrontZ = stageActualD / 2;
        const islandSizeReq = catwalkIslandSizeM(widthReq);

        if (type === 'double') {
            const halfGap = gapReq / 2;
            const angleRad = THREE.MathUtils.degToRad(angleDeg);

            // Lewy: pivot = lewy tylny narożnik na scenie. Prawy: pivot = prawy tylny narożnik na scenie.
            const leftPivotX = -halfGap - actualW;
            const rightPivotX = halfGap + actualW;

            // Lewy: -θ (w lewo od widowni), prawy: +θ (w prawo). Zewnętrzny narożnik na scenie — bez cofania w głąb sceny.
            const leftRot = -angleRad;
            const rightRot = angleRad;

            const leftContent = this._buildRunwayAtPivot(
                leftPivotX,
                stageFrontZ,
                leftRot,
                baysX,
                baysZ,
                startX,
                stageHeight,
                actualW / 2
            );
            const rightContent = this._buildRunwayAtPivot(
                rightPivotX,
                stageFrontZ,
                rightRot,
                baysX,
                baysZ,
                startX,
                stageHeight,
                -actualW / 2
            );

            this._addInnerGapPlate(true, leftPivotX, stageFrontZ, actualW, leftRot, bottomY);
            this._addInnerGapPlate(false, rightPivotX, stageFrontZ, actualW, rightRot, bottomY);

            if (showIsland) {
                this._attachIsland(leftContent, length, islandSizeReq, stageHeight);
                this._attachIsland(rightContent, length, islandSizeReq, stageHeight);
            }
        } else {
            const runwayGroup = new THREE.Group();
            runwayGroup.position.set(0, 0, stageFrontZ);

            this._floorHelper.buildStructure(baysX, baysZ, startX, 0, stageHeight, {
                targetGroup: runwayGroup,
                skipGuardrails: true
            });

            this.group.add(runwayGroup);

            if (showIsland) {
                this._attachIsland(runwayGroup, length, islandSizeReq, stageHeight);
            }
        }
    }
}
