/**
 * Scena festiwalowa Sobel 2025 (Świdnica / Poznań / Gdańsk):
 * podłoga Layher 14×12 m (segmenty 2,07), dach Alustage ~14×10 m,
 * rusztowanie z przodu (2 oczka głębokości), most LED 16 m (trójkąt w powietrzu).
 */
import * as THREE from 'three';
import { StageFloorSystem } from './StageFloorSystem.js';
import { AlustageRoof } from './AlustageRoof.js';
import { FohSystem } from './FohSystem.js?v=tower-oledger-dedupe-20260522';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';
import { HorizontalLedgersLW } from './layher/LayherPartsBase.js';
import {
    buildColCoords,
    addGridsAndBracingLikeStage,
    FIRST_LEVEL_TRANSOM_DOWN_M
} from './layher/LayherSameAsStageFloorLayer.js';
import { getStageFloorStackConfig } from './StageFloorSystem.js';
import {
    getLayherTowerFloorLevelsY,
    filterTowerRingLevelsAwayFromGridY
} from './layher/LayherVerticalStack.js?v=tower-oledger-dedupe-20260522';

export const SOBEL_FLOOR_WIDTH_M = 14;
export const SOBEL_FLOOR_DEPTH_M = 12;
export const SOBEL_BRIDGE_WIDTH_M = 16;
export const SOBEL_FRONT_WALL_DEPTH_M = 4.14;
export const SOBEL_ALUSTAGE_ENVELOPE_W = 14.7;
export const SOBEL_DEFAULT_CLEARANCE_M = 8;

const BAY = 2.07;
const FOH_RING_X = -1.04;
const FOH_RING_Y = 0.28;
const FOH_RING_Z = 1.04;

function truthy(v) {
    return v === true || v === 'true' || String(v || '').toLowerCase() === 'on';
}

/** Wysokość słupa rusztowania — trójkąt od zewnątrz (nisko) do środka (most). */
function wingColumnTopY(x, bridgeHalf, clearance, stageHeight) {
    const t = Math.max(0, 1 - Math.abs(x) / bridgeHalf);
    return stageHeight + t * (clearance - stageHeight);
}

export class SobelFestivalStage {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.floorGroup = new THREE.Group();
        this.floorGroup.name = 'SobelFloor';
        this.scaffoldGroup = new THREE.Group();
        this.scaffoldGroup.name = 'SobelScaffold';
        this.roofGroup = new THREE.Group();
        this.roofGroup.name = 'SobelRoof';
        this.bridgeGroup = new THREE.Group();
        this.bridgeGroup.name = 'SobelBridge';
        this.extrasGroup = new THREE.Group();
        this.extrasGroup.name = 'SobelExtras';

        this.group.add(
            this.floorGroup,
            this.scaffoldGroup,
            this.roofGroup,
            this.bridgeGroup,
            this.extrasGroup
        );

        this._matSteel = new THREE.MeshStandardMaterial({
            color: 0x999999,
            roughness: 0.6,
            metalness: 0.5
        });
        this._matWedge = new THREE.MeshStandardMaterial({
            color: 0x666666,
            roughness: 0.7,
            metalness: 0.4
        });
        this._matLed = new THREE.MeshBasicMaterial({
            color: 0x2244aa,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide
        });
        this._matPa = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.5,
            metalness: 0.3
        });
        this._matMauzerShell = new THREE.MeshStandardMaterial({
            color: 0x3366cc,
            roughness: 0.45,
            metalness: 0.15
        });
        this._matMauzerCage = new THREE.MeshStandardMaterial({
            color: 0x88aacc,
            roughness: 0.55,
            metalness: 0.35,
            wireframe: true
        });
    }

    clear() {
        this.group.traverse((c) => {
            if (c.isMesh && c.geometry) c.geometry.dispose();
        });
        this.floorGroup.clear();
        this.scaffoldGroup.clear();
        this.roofGroup.clear();
        this.bridgeGroup.clear();
        this.extrasGroup.clear();
        this._floorSys = null;
        this._roofSys = null;
        this._fohHelper = null;
    }

    build(config = {}) {
        this.clear();

        const stageHeight = parseFloat(config.stageHeight ?? config.StageHeight) || 1.5;
        const clearance =
            parseFloat(config.roofClearance ?? config.RoofClearance) ||
            SOBEL_DEFAULT_CLEARANCE_M;

        const showFloor = config.sobelShowFloor !== false;
        const showScaffold = config.sobelShowScaffold !== false;
        const showRoof = config.sobelShowRoof !== false;
        const showBridge = config.sobelShowBridge !== false;
        const showMauzers = truthy(
            config.sobelShowMauzers ?? config.SobelShowMauzers
        );
        const showTelebim = truthy(
            config.sobelShowTelebim ?? config.SobelShowTelebim
        );
        const showPa = truthy(config.sobelShowPa ?? config.SobelShowPa);
        const showScrim = truthy(
            config.alustageScrim ?? config.AlustageScrim ?? config.hasScrim
        );

        const floorLayout = computeLayherLayout(
            SOBEL_FLOOR_WIDTH_M,
            SOBEL_FLOOR_DEPTH_M
        );
        const { startZ, actualW, actualD } = floorLayout;
        const floorFrontZ = startZ + actualD;
        const bridgeHalf = SOBEL_BRIDGE_WIDTH_M / 2;

        if (showFloor) {
            this._floorSys = new StageFloorSystem(this.scene);
            this._floorSys.group.removeFromParent();
            this.floorGroup.add(this._floorSys.group);
            this._floorSys.build({
                width: SOBEL_FLOOR_WIDTH_M,
                depth: SOBEL_FLOOR_DEPTH_M,
                height: stageHeight,
                floorType: 'layher',
                showStageMannequins:
                    config.showStageMannequins ?? config.ShowStageMannequins,
                riserCount: 0
            });
        }

        if (showScaffold) {
            this._buildFrontWall(stageHeight, floorFrontZ, bridgeHalf);
            this._buildWingScaffolds(
                stageHeight,
                clearance,
                actualW,
                floorFrontZ,
                bridgeHalf
            );
        }

        if (showRoof) {
            this._roofSys = new AlustageRoof(this.scene);
            this._roofSys.group.removeFromParent();
            this.roofGroup.add(this._roofSys.group);
            this._roofSys.build({
                alustageVariant: 'standard',
                alustageEnvelopeWidth: SOBEL_ALUSTAGE_ENVELOPE_W,
                roofClearance: clearance,
                stageHeight,
                stageWidth: actualW,
                stageDepth: actualD,
                hasScrim: showScrim,
                alustageScrim: showScrim
            });
        }

        if (showBridge) {
            this._buildTriangleBridge(clearance, bridgeHalf, floorFrontZ, actualW);
        }

        if (showMauzers) {
            this._addWingMauzers(stageHeight, actualW, floorFrontZ, bridgeHalf);
        }
        if (showTelebim) {
            this._addBridgeTelebim(clearance, bridgeHalf, floorFrontZ);
        }
        if (showPa) {
            this._addPaColumns(stageHeight, actualW, floorFrontZ, bridgeHalf);
        }

        this.floorGroup.visible = showFloor;
        this.scaffoldGroup.visible = showScaffold;
        this.roofGroup.visible = showRoof;
        this.bridgeGroup.visible = showBridge;
        this.extrasGroup.visible = showMauzers || showTelebim || showPa;
    }

    _ensureFohHelper() {
        if (!this._fohHelper) {
            this._fohHelper = new FohSystem(this.scene);
            this._fohHelper.group.removeFromParent();
            this.scaffoldGroup.add(this._fohHelper.group);
        }
        return this._fohHelper;
    }

    /** Rusztowanie przy ziemi z przodu — 2 oczka (4,14 m) głębokości na szerokości mostu. */
    _buildFrontWall(stageHeight, floorFrontZ, bridgeHalf) {
        const foh = this._ensureFohHelper();
        const baysXFront = [];
        let w = 0;
        while (w + BAY <= SOBEL_BRIDGE_WIDTH_M + 0.05) {
            baysXFront.push(BAY);
            w += BAY;
        }
        const baysZFront = [BAY, BAY];
        const startXFront = -w / 2;
        const coords = buildColCoords(baysXFront, baysZFront, startXFront, floorFrontZ);
        const stack = getStageFloorStackConfig(stageHeight);
        const topY = stack
            ? stack.firstStdY + stack.standards.reduce((s, l) => s + l, 0) - 0.1
            : stageHeight;

        for (let j = 0; j <= baysZFront.length; j++) {
            for (let i = 0; i <= baysXFront.length; i++) {
                const { x, z } = coords[i][j];
                foh._buildColumnStack(x, z, topY, stack);
            }
        }

        const yGrid = stack ? stack.baseStartY + 0.17 : 0.36;
        if (topY > yGrid + 0.1) {
            addGridsAndBracingLikeStage(
                this.scaffoldGroup,
                baysXFront,
                baysZFront,
                coords,
                yGrid,
                true,
                this._matSteel,
                this._matWedge,
                { transomYOffsetM: -FIRST_LEVEL_TRANSOM_DOWN_M }
            );
        }

        const starterRefY = stack ? stack.baseStartY : topY - stageHeight;
        const ringYs = filterTowerRingLevelsAwayFromGridY(
            getLayherTowerFloorLevelsY(
                stack?.firstStdY ?? 0.39,
                topY,
                false,
                stack?.standards ?? [],
                starterRefY
            ),
            [yGrid - FIRST_LEVEL_TRANSOM_DOWN_M],
            FOH_RING_Y
        );
        this._addRingLedgers(baysXFront, baysZFront, coords, ringYs);
    }

    /** Skrzydła boczne — schodzący trójkąt rusztowania po bokach podłogi. */
    _buildWingScaffolds(stageHeight, clearance, actualW, floorFrontZ, bridgeHalf) {
        const foh = this._ensureFohHelper();
        const floorHalf = actualW / 2;
        const wingCols = Math.max(1, Math.round((bridgeHalf - floorHalf) / BAY));
        const baysZ = [BAY, BAY];
        const stack = getStageFloorStackConfig(stageHeight);
        const firstStdY = stack?.firstStdY ?? 0.39;
        const starterRefY = stack?.baseStartY ?? firstStdY - 0.2;

        const buildWingSide = (side) => {
            const sign = side === 'left' ? -1 : 1;
            const baysX = Array(wingCols).fill(BAY);
            const wingW = baysX.reduce((a, b) => a + b, 0);
            const outerX = sign * (floorHalf + wingW);
            const innerX = sign * floorHalf;
            const startXW = Math.min(outerX, innerX);
            const coords = buildColCoords(baysX, baysZ, startXW, floorFrontZ);

            for (let j = 0; j <= baysZ.length; j++) {
                for (let i = 0; i <= baysX.length; i++) {
                    const { x, z } = coords[i][j];
                    const topY = wingColumnTopY(x, bridgeHalf, clearance, stageHeight);
                    if (topY <= stageHeight + 0.15) continue;
                    foh._buildColumnStack(x, z, topY, stack);
                }
            }

            const maxTop = wingColumnTopY(
                sign * (floorHalf + wingW * 0.5),
                bridgeHalf,
                clearance,
                stageHeight
            );
            const ringYs = getLayherTowerFloorLevelsY(
                firstStdY,
                maxTop,
                false,
                stack?.standards ?? [],
                starterRefY
            );
            this._addRingLedgers(baysX, baysZ, coords, ringYs);
        };

        buildWingSide('left');
        buildWingSide('right');
    }

    _addRingLedgers(baysX, baysZ, coords, levelsY) {
        const seen = new Set();
        for (const yL of levelsY) {
            const key = yL.toFixed(3);
            if (seen.has(key)) continue;
            seen.add(key);
            for (let j = 0; j <= baysZ.length; j++) {
                for (let i = 0; i < baysX.length; i++) {
                    const xMid = coords[i][j].x + baysX[i] / 2;
                    const zz = coords[i][j].z;
                    const leg = new HorizontalLedgersLW(baysX[i]);
                    leg.group.position.set(xMid + FOH_RING_X, yL + FOH_RING_Y, zz);
                    this.scaffoldGroup.add(leg.group);
                }
            }
            for (let j = 0; j < baysZ.length; j++) {
                for (let i = 0; i <= baysX.length; i++) {
                    const x0 = coords[i][j].x;
                    const zMid = coords[i][j].z + baysZ[j] / 2;
                    const leg = new HorizontalLedgersLW(baysZ[j]);
                    leg.group.rotation.y = Math.PI / 2;
                    leg.group.position.set(
                        x0 + FOH_RING_X + FOH_RING_Z,
                        yL + FOH_RING_Y,
                        zMid + FOH_RING_Z
                    );
                    this.scaffoldGroup.add(leg.group);
                }
            }
        }
    }

    /** Most LED 16 m — trójkąt w powietrzu (Sobel 2025). */
    _buildTriangleBridge(clearance, bridgeHalf, floorFrontZ, floorWidth) {
        const yTop = clearance - 0.35;
        const yBot = clearance - 2.2;
        const floorHalf = floorWidth / 2;
        const segX = 8;
        const positions = [];
        const indices = [];

        for (let ix = 0; ix <= segX; ix++) {
            const t = ix / segX;
            const x = -bridgeHalf + t * SOBEL_BRIDGE_WIDTH_M;
            const outer = Math.abs(x) > floorHalf + 0.05;
            const yLow = outer
                ? yBot + (yTop - yBot) * (1 - Math.abs(x) / bridgeHalf)
                : yBot;
            positions.push(x, yLow, floorFrontZ + 0.5);
            positions.push(x, yTop, floorFrontZ - 1.5);
        }

        for (let ix = 0; ix < segX; ix++) {
            const a = ix * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            indices.push(a, b, c, b, d, c);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, this._matLed);
        mesh.name = 'SobelBridgeLed';
        this.bridgeGroup.add(mesh);

        const trussY = yTop + 0.15;
        const barGeo = new THREE.BoxGeometry(SOBEL_BRIDGE_WIDTH_M, 0.08, 0.12);
        const bar = new THREE.Mesh(
            barGeo,
            new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.4, roughness: 0.5 })
        );
        bar.position.set(0, trussY, floorFrontZ - 0.5);
        this.bridgeGroup.add(bar);
    }

    _addMauzerAt(x, y, z) {
        const shell = new THREE.Mesh(
            new THREE.BoxGeometry(1.0, 1.15, 1.2),
            this._matMauzerShell
        );
        shell.position.set(x, y + 0.58, z);
        this.extrasGroup.add(shell);
        const cage = new THREE.Mesh(
            new THREE.BoxGeometry(1.02, 1.17, 1.22),
            this._matMauzerCage
        );
        cage.position.copy(shell.position);
        this.extrasGroup.add(cage);
    }

    _addWingMauzers(stageHeight, actualW, floorFrontZ, bridgeHalf) {
        const floorHalf = actualW / 2;
        const z = floorFrontZ + BAY * 1.5;
        for (let i = 0; i < 5; i++) {
            const dx = floorHalf + 1.0 + i * BAY;
            this._addMauzerAt(-dx, stageHeight, z);
            this._addMauzerAt(dx, stageHeight, z);
        }
    }

    _addBridgeTelebim(clearance, bridgeHalf, floorFrontZ) {
        const w = Math.min(12, SOBEL_BRIDGE_WIDTH_M - 2);
        const h = 2.0;
        const plane = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide })
        );
        plane.position.set(0, clearance - 1.2, floorFrontZ - 0.8);
        this.extrasGroup.add(plane);
    }

    _addPaColumns(stageHeight, actualW, floorFrontZ, bridgeHalf) {
        const floorHalf = actualW / 2;
        const z = floorFrontZ + BAY * 2.5;
        const mkStack = (x) => {
            const g = new THREE.Group();
            for (let i = 0; i < 3; i++) {
                const box = new THREE.Mesh(
                    new THREE.BoxGeometry(0.55, 0.45, 0.4),
                    this._matPa
                );
                box.position.set(0, stageHeight + 0.5 + i * 0.5, 0);
                g.add(box);
            }
            g.position.set(x, 0, z);
            this.extrasGroup.add(g);
        };
        mkStack(-floorHalf - 1.5);
        mkStack(floorHalf + 1.5);
    }
}
