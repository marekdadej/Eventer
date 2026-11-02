import * as THREE from 'three';
import { LayherPartsBase } from './layher/LayherCore.js';
import { addThreeStickMannequinsRow } from './StickFigureMannequin.js';

import { 
    VerticalStandardsLW,
    STANDARD_TOP_ROSETTE_OFFSET_FROM_END,
    getGuardrailRosetteHeights,
    BaseJacks, 
    BaseCollarNormal, 
    ULedgers, 
    HorizontalLedgersLW,
    Decks, 
    AntiSlipWoodPad
} from './layher/LayherPartsBase.js';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';
import {
    buildLayherKederRoofIntoGroup,
    getKederRoofScrimHeightsAboveRoofOrigin
} from './layher/LayherRoof.js?v=layher-roof-stage-yaw-20260418';
import {
    buildColCoords,
    addGridsAndBracingLikeStage,
    addTowerBracingLikeStage,
    addEventLayherFloorLikeStage,
    FIRST_LEVEL_TRANSOM_DOWN_M
} from './layher/LayherSameAsStageFloorLayer.js';
import {
    calculateLegacyLayherStageFloorStack,
    LAYHER_FIRST_HORIZONTAL_GRID_ABOVE_COLLAR_M
} from './layher/LayherVerticalStack.js';

/**
 * Przesunięcie rejzerów w stronę tyłu sceny (−Z), m — zależnie od szerokości wzdłuż krawędzi (oś Z po złożeniu Layher).
 * Moduł ~6,21 m: jak niżej + tylko dla niego dodatkowo +2,07 m do przodu (+Z). Moduł ~8 m: 1,6 m w tył; +5 cm do przodu dla obu.
 */
const STAGE_RISER_SHIFT_BACK_NARROW_ALONG_Z_M = 2.6;
/** Dodatkowe cofnięcie tylko dla szerokości ~6 m wzdłuż krawędzi (oś Z), m. */
const STAGE_RISER_EXTRA_BACK_NARROW_6M_M = 0.05;
const STAGE_RISER_SHIFT_BACK_WIDE_ALONG_Z_M = 1.6;
/** Korekta w stronę widowni (+Z), m — wspólna. */
const STAGE_RISER_SHIFT_FORWARD_FINE_M = 0.05;
/** Dodatkowo do przodu (+Z) wyłącznie dla modułu ~6,21 m wzdłuż krawędzi, m. */
const STAGE_RISER_FORWARD_ONLY_NARROW_621_M = 2.07;
/** Szerokość rzeczywista Layher (suma przęseł Z) od której traktujemy rejzer jako „~8 m”. */
const STAGE_RISER_WIDE_WIDTH_THRESHOLD_M = 7.5;
/** Tolerancja dopasowania szerokości rejzera wzdłuż krawędzi (6,21 m / 8,28 m). */
const STAGE_RISER_WIDTH_Z_TOL_M = 0.25;

/**
 * Nominalny dach Keder (m) — pola to **szerokość** i **głębokość** w opisie użytkownika.
 * Do `buildLayherKederRoofIntoGroup` przekazujemy je **zamienione**: Layher `width` ← głębokość, `depth` ← szerokość.
 * — Rejzer 6,21×4,14: szer. dachu 4,14, głęb. 6,21.
 * — Rejzer 6,21×8,28: szer. 6,21, głęb. 8,28.
 */
const RISER_KEDER_NOMINAL_621 = { width: 4.14, depth: 6.21 };
const RISER_KEDER_NOMINAL_828 = { width: 6.21, depth: 8.28 };

export class StageFloorSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        
        this.lpBase = new LayherPartsBase();
        this.initMaterials();
    }

    initMaterials() {
        this.matSteel = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.6, metalness: 0.5 });
        this.matWedgeHead = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7, metalness: 0.4 });
    }

    clear() {
        this.group.traverse(child => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                else if (child.material) child.material.dispose();
            }
        });
        this.group.clear();
    }

    build(config) {
        this.clear();
        const requestedW = parseFloat(config.width) || 10.35;
        const requestedD = parseFloat(config.depth) || 8.28;
        const totalH = parseFloat(config.height) || 1.5;
        const floorType = (config.floorType || config.FloorType || 'layher').toString().toLowerCase().trim();

        const { baysX, baysZ, startX, startZ, actualW, actualD } =
            computeLayherLayout(requestedW, requestedD);

        this.isPeri = (floorType === 'peri');

        /**
         * Barierka sceny przy styku: pełna ściana jak zwykle; usuwane są tylko słupki i belki Z
         * ze środka odcinka styku (otwarty przedział po Z) — skrajne barierki rejzera/sceny zostają.
         */
        const stageGuardrailJunctionCuts = [];
        const riserPlan = this._planStageRisers(config, {
            stageBaysX: baysX,
            stageBaysZ: baysZ,
            stageStartX: startX,
            stageStartZ: startZ,
            actualW,
            actualD
        });
        for (const j of riserPlan.junctions) {
            stageGuardrailJunctionCuts.push(j);
        }

        this.buildStructure(baysX, baysZ, startX, startZ, totalH, {
            stageGuardrailJunctionCuts
        });

        const riserKederScrim =
            config.layherScrim === true ||
            config.hasScrim === true ||
            String(config.layherScrim || '').toLowerCase() === 'true' ||
            String(config.hasScrim || '').toLowerCase() === 'true';

        const riserWallGridRaw =
            config.riserWallGrid === true ||
            config.RiserWallGrid === true ||
            String(config.riserWallGrid || '').toLowerCase() === 'true' ||
            String(config.RiserWallGrid || '').toLowerCase() === 'true';
        const disableRiserRoof =
            config.disableRiserRoof === true ||
            config.DisableRiserRoof === true ||
            String(config.disableRiserRoof || '').toLowerCase() === 'true' ||
            String(config.DisableRiserRoof || '').toLowerCase() === 'true';
        const riserWallGrid = riserWallGridRaw && !disableRiserRoof;

        /** Rejzery: podłoga jak scena; przy włączonych rejzerach konfigurator wymusza Layher. {@link structOpts.riserLayherFloor} — siatki/styk/dach Keder. */
        if (riserPlan.groups.length > 0) {
            for (const rg of riserPlan.groups) {
                this.group.add(rg.group);
                this.buildStructure(
                    rg.baysX,
                    rg.baysZ,
                    rg.startX,
                    rg.startZ,
                    totalH,
                    {
                        targetGroup: rg.group,
                        riserLayherFloor: true,
                        riserJunctionStrip: rg.riserJunctionStrip,
                        riserKederScrim,
                        riserSide: rg.riserSide,
                        riserKederNominal: rg.riserKederNominal,
                        riserWallGrid,
                        disableRiserRoof
                    }
                );
            }
        }

        const showStageMannequins =
            config.showStageMannequins === true ||
            config.showStageMannequins === 'true' ||
            String(config.showStageMannequins).toLowerCase() === 'on';
        if (showStageMannequins) {
            const colCoords = buildColCoords(baysX, baysZ, startX, startZ);
            const topR = getLayherTopRosetteLevelY(totalH);
            const deckTopY = this.isPeri ? topR + 0.11 : topR + 0.06;
            addThreeStickMannequinsRow(
                this.group,
                colCoords,
                baysX,
                baysZ,
                deckTopY,
                0.78,
                'StageStickMannequins'
            );
        }
    }

    _calculateVerticalStack(totalH) {
        return calculateLegacyLayherStageFloorStack(totalH);
    }

    /**
     * @param {object} [structOpts]
     * @param {THREE.Group} [structOpts.targetGroup] — domyślnie `this.group`
     * @param {Array<{ side: 'left'|'right', zMin: number, zMax: number, cutBaysX?: number }>} [structOpts.stageGuardrailJunctionCuts] — tylko pominięcie słupków i belek barierki przy styku z rejzerem (scena)
     * @param {Set<number>|null} [structOpts.skipGuardrailColumnLines] — pełne pominięcie linii (legacy)
     * @param {boolean} [structOpts.riserLayherFloor] — konstrukcja „jak rejzer Layher”: siatki, styk, dach Keder (podłoga w grupie `targetGroup`).
     * @param {{ innerLineI: number, kind: '621'|'828' }|null} [structOpts.riserJunctionStrip] — styk ze sceną: 6,21 (2 środkowe słupki + belki Z) / 8,28 (3 środkowe + belki Z)
     * @param {boolean} [structOpts.riserKederScrim] — scrim na dachu Keder rejzera (jak LayherRoof)
     * @param {'left'|'right'|null} [structOpts.riserSide] — obrót dachu Keder: lewy +180° wokół Y
     * @param {{ width: number, depth: number }|null} [structOpts.riserKederNominal] — 4,14×6,21 / 6,21×8,28 zamiast sumy przęseł
     * @param {boolean} [structOpts.riserWallGrid] — siatka na ścianach zewnętrznych rejzera bez płaszczyzny styku ze sceną
     * @param {boolean} [structOpts.disableRiserRoof] — wyłącz dach Keder nad rejzerem
     * @param {boolean} [structOpts.skipGuardrails] — bez słupków i belek barierkowych (np. wybieg)
     */
    buildStructure(baysX, baysZ, startX, startZ, totalH, structOpts = {}) {
        const targetGroup = structOpts.targetGroup ?? this.group;
        const stageGuardrailJunctionCuts =
            structOpts.stageGuardrailJunctionCuts ?? [];
        const skipGuardrailColumnLines =
            structOpts.skipGuardrailColumnLines ?? null;
        const riserLayherFloor = structOpts.riserLayherFloor === true;
        const riserJunctionStrip = structOpts.riserJunctionStrip ?? null;
        const riserKederScrim =
            structOpts.riserKederScrim === true ||
            structOpts.riserKederScrim === 'true';
        const riserSide = structOpts.riserSide ?? null;
        const riserKederNominal = structOpts.riserKederNominal ?? null;
        const riserWallGridRaw =
            structOpts.riserWallGrid === true ||
            structOpts.riserWallGrid === 'true';
        const disableRiserRoof =
            structOpts.disableRiserRoof === true ||
            structOpts.disableRiserRoof === 'true';
        const riserWallGrid = riserWallGridRaw && !disableRiserRoof;
        const skipGuardrails = structOpts.skipGuardrails === true;

        let riserSceneJunctionInnerLineI = null;
        if (riserLayherFloor && riserWallGrid) {
            if (
                riserJunctionStrip &&
                Number.isFinite(riserJunctionStrip.innerLineI)
            ) {
                riserSceneJunctionInnerLineI = riserJunctionStrip.innerLineI;
            } else if (riserSide === 'left') {
                riserSceneJunctionInnerLineI = baysX.length;
            } else if (riserSide === 'right') {
                riserSceneJunctionInnerLineI = 0;
            }
        }
        const riserGridFaceOpts =
            riserSceneJunctionInnerLineI !== null
                ? { riserSceneJunctionInnerLineI: riserSceneJunctionInnerLineI }
                : {};

        const stackConfig = this._calculateVerticalStack(totalH);

        const colCoords = buildColCoords(baysX, baysZ, startX, startZ);
        for (let i = 0; i <= baysX.length; i++) {
            for (let j = 0; j <= baysZ.length; j++) {
                const p = colCoords[i][j];
                this._placeColumn(p.x, p.z, stackConfig, targetGroup);
            }
        }

        const nodeLevels = [
            stackConfig.baseStartY + LAYHER_FIRST_HORIZONTAL_GRID_ABOVE_COLLAR_M
        ];
        let currentY = stackConfig.firstStdY;
        stackConfig.standards.forEach((len, idx) => {
            const topRosette = currentY + len - STANDARD_TOP_ROSETTE_OFFSET_FROM_END;
            if (idx < stackConfig.standards.length - 1) nodeLevels.push(topRosette);
            currentY += len;
        });

        const floorColumnTopY = currentY;
        const topRosetteLevel =
            floorColumnTopY - STANDARD_TOP_ROSETTE_OFFSET_FROM_END;

        const allLevels = [...nodeLevels, topRosetteLevel];

        for (let k = 0; k < allLevels.length - 1; k++) {
            const yBottom = allLevels[k];
            const yTop = allLevels[k + 1];
            const heightDiff = yTop - yBottom;
            const isBaseLevel = (k === 0);

            const gridOpts = {
                ...riserGridFaceOpts,
                ...(isBaseLevel
                    ? { transomYOffsetM: -FIRST_LEVEL_TRANSOM_DOWN_M }
                    : {})
            };
            addGridsAndBracingLikeStage(
                targetGroup,
                baysX,
                baysZ,
                colCoords,
                yBottom,
                isBaseLevel,
                this.matSteel,
                this.matWedgeHead,
                gridOpts
            );

            if (heightDiff >= 0.4) {
                addTowerBracingLikeStage(
                    targetGroup,
                    baysX,
                    baysZ,
                    colCoords,
                    yBottom,
                    yTop,
                    this.matSteel,
                    this.matWedgeHead
                );
            }
        }

        addGridsAndBracingLikeStage(
            targetGroup,
            baysX,
            baysZ,
            colCoords,
            topRosetteLevel,
            false,
            this.matSteel,
            this.matWedgeHead,
            riserGridFaceOpts
        );
        this._buildFloor(baysX, baysZ, colCoords, topRosetteLevel, targetGroup, {
            riserLayherFloor
        });

        if (!skipGuardrails) {
            this._buildGuardrails(
                baysX,
                baysZ,
                colCoords,
                floorColumnTopY,
                totalH,
                targetGroup,
                {
                    stageJunctionCuts: stageGuardrailJunctionCuts,
                    skipGuardrailColumnLines,
                    riserForceFrontGuardrail: riserLayherFloor,
                    riserJunctionStrip: riserLayherFloor ? riserJunctionStrip : null
                }
            );
        }

        if (riserLayherFloor && riserWallGrid && !disableRiserRoof) {
            this._buildRiserLayherWallScrims(
                targetGroup,
                colCoords,
                baysX,
                baysZ,
                topRosetteLevel,
                riserSide,
                riserKederNominal
            );
        }

        if (riserLayherFloor && !disableRiserRoof) {
            this._buildRiserLayherRoofCover(
                targetGroup,
                baysX,
                baysZ,
                colCoords,
                topRosetteLevel,
                riserKederScrim,
                riserSide,
                riserKederNominal
            );
        }
    }

    /**
     * Pionowe scrimy jak LayherRoof {@link buildScrims}: od **podłogi rejzera** (`topRosetteLevel + 0,06` jak podesty)
     * do **góry scrimu przy plandece** (`roofBaseY + scrimFrontH` / `scrimBackH` — te same co dach Keder).
     * Ściany wzdłuż Z mają ukośną górną krawędź jak boczne scrimy dachu.
     * @param {'left'|'right'|null} riserSide
     * @param {{ width: number, depth: number }|null} riserKederNominal
     */
    _buildRiserLayherWallScrims(
        targetGroup,
        colCoords,
        baysX,
        baysZ,
        topRosetteLevel,
        riserSide,
        riserKederNominal
    ) {
        let xMin = Infinity;
        let xMax = -Infinity;
        let zMin = Infinity;
        let zMax = -Infinity;
        for (let i = 0; i <= baysX.length; i++) {
            for (let j = 0; j <= baysZ.length; j++) {
                const p = colCoords[i][j];
                xMin = Math.min(xMin, p.x);
                xMax = Math.max(xMax, p.x);
                zMin = Math.min(zMin, p.z);
                zMax = Math.max(zMax, p.z);
            }
        }
        const cx = (xMin + xMax) * 0.5;
        const cz = (zMin + zMax) * 0.5;
        const wActual = baysX.reduce((a, b) => a + b, 0);
        const dActual = baysZ.reduce((a, b) => a + b, 0);
        const wRoof = riserKederNominal ? riserKederNominal.width : wActual;
        const dRoof = riserKederNominal ? riserKederNominal.depth : dActual;
        if (wRoof < 0.2 || dRoof < 0.2) return;
        const xMinRoof = cx - wRoof / 2;
        const xMaxRoof = cx + wRoof / 2;
        const zMinRoof = cz - dRoof / 2;
        const zMaxRoof = cz + dRoof / 2;

        const DECK_ABOVE_TOP_ROSETTE_M = 0.01;
        /** Jak {@link addEventLayherFloorLikeStage}: górna powierzchnia podestu. */
        const RISER_FLOOR_DECK_Y_M = 0.06;
        const yFloor = topRosetteLevel + RISER_FLOOR_DECK_Y_M;
        const roofBaseY = topRosetteLevel + DECK_ABOVE_TOP_ROSETTE_M;
        const { scrimFrontH, scrimBackH } =
            getKederRoofScrimHeightsAboveRoofOrigin();
        // Lewy rejzer ma dach obrócony o 180° w _buildRiserLayherRoofCover,
        // więc "front/back" dachu względem świata Z są zamienione.
        const yTopAtZMax =
            roofBaseY +
            (riserSide === 'left' ? scrimBackH : scrimFrontH);
        const yTopAtZMin =
            roofBaseY +
            (riserSide === 'left' ? scrimFrontH : scrimBackH);
        const DEPTH_SCRIM_EXTRA_UP_M = 0.5;

        const OFFSET = 0.06;

        const matScrim = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            wireframe: false,
            depthWrite: false
        });

        const scrimGroup = new THREE.Group();
        scrimGroup.name = 'RiserWallScrimsGroup';
        scrimGroup.position.set(cx, 0, cz);
        scrimGroup.rotation.y = Math.PI;
        targetGroup.add(scrimGroup);

        const addVerticalPlane = (px, py, pz, rotY, planeW, planeH) => {
            const geo = new THREE.PlaneGeometry(planeW, planeH);
            const mesh = new THREE.Mesh(geo, matScrim);
            mesh.name = 'RiserWallScrim';
            mesh.position.set(
                px - scrimGroup.position.x,
                py,
                pz - scrimGroup.position.z
            );
            mesh.rotation.y = rotY;
            scrimGroup.add(mesh);
        };

        /** Ściany po szerokości (Z=const): trapezy. */
        const addWidthTrapezoidAtZ = (zWall, outwardSignZ) => {
            const z = zWall + outwardSignZ * OFFSET;
            const xL = xMinRoof - OFFSET;
            const xR = xMaxRoof + OFFSET;
            const geo = new THREE.BufferGeometry();
            const v = new Float32Array([
                xL,
                yFloor,
                z,
                xR,
                yFloor,
                z,
                xL,
                yTopAtZMin,
                z,
                xR,
                yTopAtZMax,
                z
            ]);
            geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
            geo.setIndex([0, 2, 1, 1, 2, 3]);
            geo.computeVertexNormals();
            const mesh = new THREE.Mesh(geo, matScrim);
            mesh.name = 'RiserWallScrim';
            mesh.position.set(
                -scrimGroup.position.x,
                0,
                -scrimGroup.position.z
            );
            scrimGroup.add(mesh);
        };

        addWidthTrapezoidAtZ(zMinRoof, -1);
        addWidthTrapezoidAtZ(zMaxRoof, 1);

        /** Ściana po głębokości (X=const): prostokąt. */
        const addDepthRectangleAtX = (xWall, outwardSign) => {
            const x = xWall + outwardSign * OFFSET;
            const DEPTH_SCRIM_TRIM_BOTTOM_M = 1.0;
            const DEPTH_SCRIM_LOWER_M = 1.0;
            const DEPTH_SCRIM_SHIFT_DOWN_M = 1.0;
            const yTopRect =
                Math.max(yTopAtZMin, yTopAtZMax) + DEPTH_SCRIM_EXTRA_UP_M;
            const yFloorDepth =
                yFloor +
                DEPTH_SCRIM_TRIM_BOTTOM_M -
                DEPTH_SCRIM_SHIFT_DOWN_M;
            const yTopDepth =
                yTopRect - DEPTH_SCRIM_LOWER_M - DEPTH_SCRIM_SHIFT_DOWN_M;
            const h = Math.max(0.08, yTopDepth - yFloorDepth);
            const cy = yFloorDepth + h * 0.5;
            addVerticalPlane(
                x,
                cy,
                cz,
                outwardSign > 0 ? Math.PI / 2 : -Math.PI / 2,
                dRoof + 2 * OFFSET,
                h
            );
        };

        if (riserSide === 'left') {
            addDepthRectangleAtX(xMaxRoof, 1);
        } else if (riserSide === 'right') {
            addDepthRectangleAtX(xMinRoof, -1);
        } else {
            addDepthRectangleAtX(xMinRoof, -1);
            addDepthRectangleAtX(xMaxRoof, 1);
        }
    }

    /**
     * Keder jak {@link LayherRoof}. Wymiary nominalne jak użytkownik: przy 6,21×4,14 rejzer → dach 4,14×6,21;
     * przy 6,21×8,28 → dach 6,21×8,28. Lewy rejzer: +180° wokół Y.
     */
    _buildRiserLayherRoofCover(
        targetGroup,
        baysX,
        baysZ,
        colCoords,
        topRosetteLevel,
        hasScrim,
        riserSide,
        riserKederNominal
    ) {
        const DECK_ABOVE_TOP_ROSETTE_M = 0.01;
        const baseY = topRosetteLevel + DECK_ABOVE_TOP_ROSETTE_M;

        const wActual = baysX.reduce((a, b) => a + b, 0);
        const dActual = baysZ.reduce((a, b) => a + b, 0);
        const w = riserKederNominal ? riserKederNominal.width : wActual;
        const d = riserKederNominal ? riserKederNominal.depth : dActual;
        const cx =
            (colCoords[0][0].x + colCoords[baysX.length][baysZ.length].x) * 0.5;
        const cz =
            (colCoords[0][0].z + colCoords[baysX.length][baysZ.length].z) * 0.5;

        const roofGrp = new THREE.Group();
        roofGrp.name = 'RiserLayherKederRoof';
        roofGrp.position.set(cx, baseY, cz);
        if (riserSide === 'left') {
            roofGrp.rotation.y = Math.PI;
        }
        targetGroup.add(roofGrp);

        const lpRoof = new LayherPartsBase();
        const matCanvas = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.7,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        const matScrim = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            wireframe: false
        });

        buildLayherKederRoofIntoGroup(
            roofGrp,
            {
                width: d,
                depth: w,
                capWidth621: false,
                hasScrim
            },
            { lpBase: lpRoof, matCanvas, matScrim }
        );
    }

    _placeColumn(x, z, config, targetGroup = this.group) {
        const colGrp = new THREE.Group();
        colGrp.position.set(x, 0, z);
        colGrp.add(new AntiSlipWoodPad().group);
        
        const jack = new BaseJacks('60a', config.jackEx);
        jack.group.position.y = 0.045; 
        colGrp.add(jack.group);
        
        const collar = new BaseCollarNormal();
        collar.group.position.y = config.baseStartY;
        colGrp.add(collar.group);

        let localY = config.firstStdY;
        config.standards.forEach((len, idx) => {
            const std = new VerticalStandardsLW(len, 'withoutSpigot');
            std.group.position.y = localY;
            colGrp.add(std.group);
            localY += len;
        });
        targetGroup.add(colGrp);
    }

    _buildFloor(baysX, baysZ, colCoords, topLevel, targetGroup = this.group, floorOpts = {}) {
        const usePeri = this.isPeri;
        if (usePeri) {
            const U_TRAVERSE_TOP = topLevel + 0.22 / 2;
            const deckYPeri = U_TRAVERSE_TOP;
            const uLevel = topLevel;

            for (let i = 0; i < baysX.length; i++) {
                for (let j = 0; j < baysZ.length; j++) {
                    const p = colCoords[i][j];
                    const W = baysX[i];
                    const D = baysZ[j];
                    this._addULedger(p.x, uLevel, p.z + D, D, true, targetGroup);
                    this._addULedger(p.x + W, uLevel, p.z + D, D, true, targetGroup);
                    this._placePeriDeck(p.x, deckYPeri, p.z, W, D, targetGroup);
                }
            }
        } else {
            const fj = {};
            if (floorOpts.stageJunctionCuts?.length > 0) {
                fj.stageJunctionCuts = floorOpts.stageJunctionCuts;
            }
            addEventLayherFloorLikeStage(
                targetGroup,
                baysX,
                baysZ,
                colCoords,
                topLevel,
                fj
            );
        }
    }

    _addULedger(x, y, z, len, isRotated, targetGroup = this.group) {
        const u = new ULedgers(len, 'event');
        u.group.position.set(x, y, z);
        if (isRotated) u.group.rotation.y = Math.PI/2;
        targetGroup.add(u.group);
    }

    _placePeriDeck(x, y, z, bayW, bayD, targetGroup = this.group) {
        const bay = new Decks(bayW, bayD, 'periBay');
        bay.group.position.set(x, y, z + bayD/2);
        if (bay.setCorners) bay.setCorners(false, false, false, false);
        targetGroup.add(bay.group);
    }

    _buildGuardrails(
        baysX,
        baysZ,
        colCoords,
        guardrailPostBaseY,
        totalH,
        targetGroup = this.group,
        railOpts = {}
    ) {
        const stageJunctionCuts = railOpts.stageJunctionCuts ?? [];
        const skipLines = railOpts.skipGuardrailColumnLines;
        const riserForceFront = railOpts.riserForceFrontGuardrail === true;
        const junctionStrip = railOpts.riserJunctionStrip ?? null;
        const isHigh = totalH > 2.5;
        /** Belki na rozety stojaka barierki — od dołu stojaka (koniec stojaka podłogi). */
        const ledgerY = (lvl) => guardrailPostBaseY + lvl;
        const levelsForPostH = (h) => getGuardrailRosetteHeights(h) || [0.5, 1.0];

        const jZeps = 0.06;
        /** Na scenie: bez słupka tylko jeśli Z jest ściśle między skrajami styku rejzera (narożniki zostają). */
        const postInStageJunctionInteriorOnly = (i, j) => {
            const z = colCoords[i][j].z;
            for (const cut of stageJunctionCuts) {
                if (cut.side === 'left' && i === 0) {
                    if (z > cut.zMin + jZeps && z < cut.zMax - jZeps) return true;
                }
                if (cut.side === 'right' && i === baysX.length) {
                    if (z > cut.zMin + jZeps && z < cut.zMax - jZeps) return true;
                }
            }
            return false;
        };

        /** Belki barierkowe wzdłuż Z na scenie: pomijamy tylko odcinki w całości w środku styku (nie przy skrajach). */
        const sideZLedgerOmittedInteriorOnly = (i, j) => {
            if (j >= baysZ.length) return false;
            const p = colCoords[i][j];
            const zA = p.z;
            const zB = p.z + baysZ[j];
            for (const cut of stageJunctionCuts) {
                if (cut.side === 'left' && i === 0) {
                    if (zA > cut.zMin + jZeps && zB < cut.zMax - jZeps) return true;
                }
                if (cut.side === 'right' && i === baysX.length) {
                    if (zA > cut.zMin + jZeps && zB < cut.zMax - jZeps) return true;
                }
            }
            return false;
        };

        /**
         * Belki Z od skrajnego słupka w głąb otwartego styku — drugi koniec bez słupka (2 odcinki × 2 poziomy ≈ 4 belki).
         */
        const sideZLedgerOmittedJunctionCantileverOnly = (i, j) => {
            if (j >= baysZ.length) return false;
            const p = colCoords[i][j];
            const zA = p.z;
            const zB = p.z + baysZ[j];
            for (const cut of stageJunctionCuts) {
                const lo = cut.zMin + jZeps;
                const hi = cut.zMax - jZeps;
                if (hi <= lo) continue;
                if (cut.side === 'left' && i === 0) {
                    if (
                        (zA <= lo && zB > lo && zB < hi) ||
                        (zA > lo && zA < hi && zB >= hi)
                    ) {
                        return true;
                    }
                }
                if (cut.side === 'right' && i === baysX.length) {
                    if (
                        (zA <= lo && zB > lo && zB < hi) ||
                        (zA > lo && zA < hi && zB >= hi)
                    ) {
                        return true;
                    }
                }
            }
            return false;
        };

        const skipRiserJunctionPost = (i, j) => {
            if (!junctionStrip || i !== junctionStrip.innerLineI) return false;
            if (junctionStrip.kind === '621') {
                return baysZ.length === 3 && (j === 1 || j === 2);
            }
            if (junctionStrip.kind === '828') {
                return baysZ.length === 4 && j >= 1 && j <= 3;
            }
            return false;
        };

        const omitRiserJunctionInnerZLedger = (i, j) =>
            !!(
                junctionStrip &&
                i === junctionStrip.innerLineI &&
                j < baysZ.length &&
                ((junctionStrip.kind === '621' && baysZ.length === 3) ||
                    (junctionStrip.kind === '828' && baysZ.length === 4))
            );

        for (let i = 0; i <= baysX.length; i++) {
            for (let j = 0; j <= baysZ.length; j++) {
                const p = colCoords[i][j];
                const isFront = j === baysZ.length;
                const isBack = j === 0;
                const isSide = i === 0 || i === baysX.length;

                if (skipLines && skipLines.has(i)) {
                    /* pełna linia bez barierki */
                } else if (
                    isSide ||
                    isBack ||
                    (isHigh && isFront) ||
                    (riserForceFront && isFront)
                ) {
                    if (!skipRiserJunctionPost(i, j) && !postInStageJunctionInteriorOnly(i, j)) {
                        let h = 1.0;
                        if (isSide || isBack) h = isHigh ? 1.5 : 1.0;
                        else if ((isHigh && isFront) || (riserForceFront && isFront)) {
                            h = 1.0;
                        }
                        this._addGuardrailPost(
                            p.x,
                            p.z,
                            h,
                            guardrailPostBaseY,
                            targetGroup
                        );
                    }
                }

                if (
                    i < baysX.length &&
                    (isBack ||
                        (isHigh && isFront) ||
                        (riserForceFront && isFront))
                ) {
                    let hLedger = 1.0;
                    if (isBack) hLedger = isHigh ? 1.5 : 1.0;
                    else hLedger = 1.0;
                    const levels = levelsForPostH(hLedger);
                    levels.forEach((lvlY) => {
                        const r = new HorizontalLedgersLW(baysX[i]);
                        r.group.position.set(p.x, ledgerY(lvlY), p.z);
                        targetGroup.add(r.group);
                    });
                }

                if (
                    j < baysZ.length &&
                    isSide &&
                    !(skipLines && skipLines.has(i)) &&
                    !omitRiserJunctionInnerZLedger(i, j) &&
                    !sideZLedgerOmittedInteriorOnly(i, j) &&
                    !sideZLedgerOmittedJunctionCantileverOnly(i, j)
                ) {
                    const hLedger = isHigh ? 1.5 : 1.0;
                    const levels = levelsForPostH(hLedger);
                    levels.forEach((lvlY) => {
                        const r = new HorizontalLedgersLW(baysZ[j]);
                        r.group.rotation.y = -Math.PI / 2;
                        r.group.position.set(p.x, ledgerY(lvlY), p.z);
                        targetGroup.add(r.group);
                    });
                }
            }
        }
    }

    _addGuardrailPost(x, z, h, yPos, targetGroup = this.group) {
        const group = new THREE.Group();
        group.position.set(x, yPos, z);
        const post = new VerticalStandardsLW(h, 'withoutSpigot', { guardrailPost: true });
        group.add(post.group);
        targetGroup.add(group);
    }

    /**
     * @returns {{ junctions: Array<object>, groups: Array<{ group: THREE.Group, baysX: number[], baysZ: number[], startX: number, startZ: number, riserJunctionStrip: { innerLineI: number, kind: '621'|'828' }|null }> }}
     */
    _planStageRisers(config, stage) {
        const out = { junctions: [], groups: [] };
        const n = parseInt(
            String(config.riserCount ?? config.RiserCount ?? '0'),
            10
        );
        if (!Number.isFinite(n) || n <= 0) return out;

        const sideRaw = (
            config.riserSide ??
            config.RiserSide ??
            'left'
        ).toString();
        const side = sideRaw.toLowerCase().trim();
        const both = side === 'both';
        const wantLeft = both || side === 'left' || side === 'lewa';
        const wantRight = both || side === 'right' || side === 'prawa';

        const roofType = String(config.roofType ?? config.RoofType ?? '')
            .toLowerCase()
            .trim();
        const prolyteVariant = String(
            config.prolyteVariant ?? config.ProlyteVariant ?? ''
        )
            .toLowerCase()
            .trim();
        const forceSmallRiserForProlyteRoof =
            (config.includeRoof === true ||
                config.includeRoof === 'true' ||
                config.IncludeRoof === true ||
                config.IncludeRoof === 'true') &&
            roofType === 'prolyte' &&
            (prolyteVariant === 'standard' || prolyteVariant === 'frame');

        const rw = parseFloat(config.riserWidth ?? config.RiserWidth);
        const rd = parseFloat(config.riserDepth ?? config.RiserDepth);
        const alongZ = forceSmallRiserForProlyteRoof
            ? 6.21
            : Number.isFinite(rw) && rw > 0
              ? rw
              : 6.21;
        const alongX = forceSmallRiserForProlyteRoof
            ? 4.14
            : Number.isFinite(rd) && rd > 0
              ? rd
              : 4.14;

        const { baysX: rx, baysZ: rz, actualW: riserW, actualD: riserAlongZ } =
            computeLayherLayout(alongX, alongZ);

        const shiftBackM =
            riserAlongZ >= STAGE_RISER_WIDE_WIDTH_THRESHOLD_M
                ? STAGE_RISER_SHIFT_BACK_WIDE_ALONG_Z_M
                : STAGE_RISER_SHIFT_BACK_NARROW_ALONG_Z_M +
                  STAGE_RISER_EXTRA_BACK_NARROW_6M_M;
        /** W stronę tyłu (−Z), potem wspólna korekta do przodu; ~6,21 m: jeszcze +2,07 m do przodu. */
        let gz = -shiftBackM + STAGE_RISER_SHIFT_FORWARD_FINE_M;
        if (riserAlongZ < STAGE_RISER_WIDE_WIDTH_THRESHOLD_M) {
            gz += STAGE_RISER_FORWARD_ONLY_NARROW_621_M;
        }
        const zMin = gz - riserAlongZ / 2;
        const zMax = gz + riserAlongZ / 2;
        const cutSpec = { zMin, zMax, cutBaysX: 1 };
        const riserStartZ = -riserAlongZ / 2 + gz;

        const is621Module =
            rz.length === 3 &&
            Math.abs(riserAlongZ - 6.21) < STAGE_RISER_WIDTH_Z_TOL_M;
        const is828Module =
            rz.length === 4 &&
            Math.abs(riserAlongZ - 8.28) < STAGE_RISER_WIDTH_Z_TOL_M;

        const riserJunctionStripLeft =
            is621Module ? { innerLineI: rx.length, kind: '621' } :
            is828Module ? { innerLineI: rx.length, kind: '828' } :
            null;
        const riserJunctionStripRight =
            is621Module ? { innerLineI: 0, kind: '621' } :
            is828Module ? { innerLineI: 0, kind: '828' } :
            null;

        const riserKederNominal = is621Module
            ? RISER_KEDER_NOMINAL_621
            : is828Module
              ? RISER_KEDER_NOMINAL_828
              : null;

        if (wantLeft) {
            out.junctions.push({ side: 'left', ...cutSpec });
            const g = new THREE.Group();
            g.name = 'StageRiserLeft';
            const gx = stage.stageStartX - riserW / 2;
            g.position.set(gx, 0, 0);
            out.groups.push({
                group: g,
                baysX: rx,
                baysZ: rz,
                startX: -riserW / 2,
                startZ: riserStartZ,
                riserJunctionStrip: riserJunctionStripLeft,
                riserSide: 'left',
                riserKederNominal
            });
        }

        if (wantRight) {
            out.junctions.push({ side: 'right', zMin, zMax, cutBaysX: 1 });
            const g = new THREE.Group();
            g.name = 'StageRiserRight';
            const stageRightX = stage.stageStartX + stage.actualW;
            const gx = stageRightX + riserW / 2;
            g.position.set(gx, 0, 0);
            out.groups.push({
                group: g,
                baysX: rx,
                baysZ: rz,
                startX: -riserW / 2,
                startZ: riserStartZ,
                riserJunctionStrip: riserJunctionStripRight,
                riserSide: 'right',
                riserKederNominal
            });
        }

        return out;
    }
}

/**
 * Poziom górnej rozety (siatka orygłów O pod podestem) dla wysokości sceny — jak w {@link StageFloorSystem.buildStructure}.
 * @param {number} totalH — wysokość sceny [m] (StageHeight / MPT baseH)
 * @returns {number}
 */
export function getLayherTopRosetteLevelY(totalH) {
    const dummyScene = { add() {}, remove() {} };
    const helper = new StageFloorSystem(dummyScene);
    const stackConfig = helper._calculateVerticalStack(totalH);
    let currentY = stackConfig.firstStdY;
    for (let i = 0; i < stackConfig.standards.length; i++) {
        currentY += stackConfig.standards[i];
    }
    return currentY - STANDARD_TOP_ROSETTE_OFFSET_FROM_END;
}

/** Jak {@link StageFloorSystem.buildStructure} — pierwszy poziom siatki (nodeLevels[0]). */
export const STAGE_FLOOR_FIRST_GRID_ABOVE_BASE_START_M =
    LAYHER_FIRST_HORIZONTAL_GRID_ABOVE_COLLAR_M;

/**
 * Stos pionowy podłogi sceny Layher (jack, obejma, segmenty) dla danej wysokości sceny.
 * @param {number} totalH — StageHeight [m]
 */
export function getStageFloorStackConfig(totalH) {
    const h = parseFloat(totalH);
    if (!Number.isFinite(h)) return null;
    return calculateLegacyLayherStageFloorStack(h);
}