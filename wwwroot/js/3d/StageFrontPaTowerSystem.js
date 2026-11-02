import * as THREE from 'three';
import {
    FohSystem,
    FOH_DELAY_TOWER_COLUMNS_SHORTEN_TOP_M,
    FOH_DELAY_TOWER_FIRST_STD_Y_M,
    FOH_DELAY_TOWER_H_MIN_M,
    FOH_COLUMN_WOOD_PAD_H_M
} from './FohSystem.js?v=stage-height-fix-20260605';
import { getStageFloorStackConfig } from './StageFloorSystem.js?v=stage-height-fix-20260605';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';

/** Prolyte: standard, Ground support (frame), na bazach Layher — wieże z przodu sceny. */
export function isProlyteVariantWithStageFrontTowers(prolyteVariant) {
    const v = String(prolyteVariant ?? '')
        .toLowerCase()
        .trim();
    return v === 'standard' || v === 'frame' || v === 'layher_base';
}

export const STAGE_FRONT_TOWER_GAP_FROM_ROOF_COLUMN_M = 0.4;
export const STAGE_FRONT_TOWER_LATERAL_OUTSET_M = 0.2;
export const STAGE_FRONT_TOWER_BACK_OFFSET_M = 2.3;
/** Dodatkowe przesunięcie obu wież do tyłu (−Z), m. */
export const STAGE_FRONT_TOWER_SHIFT_BACK_Z_M = 1.16;
/** Przesunięcie wież w stronę środka sceny (lewa +X, prawa −X), m. */
export const STAGE_FRONT_TOWER_SHIFT_TOWARD_CENTER_X_M = 1.59;
export const STAGE_FRONT_TOWER_DEPTH_M = 2.07;
export const STAGE_FRONT_TOWER_WIDTH_OPTIONS_M = [2.07, 4.14, 6.21, 8.28];
export const STAGE_FRONT_TOWER_EXTRA_ABOVE_ROOF_M = 1.18;
/** Standard / Ground support: odsunięcie wież od osi sceny na boki, m. */
export const STAGE_FRONT_TOWER_STANDARD_FRAME_OUTWARD_X_M = 0.8;
/** Standard / Ground support: podniesienie podstawy wieży na stojakach, m. */
export const STAGE_FRONT_TOWER_STANDARD_FRAME_RAISE_Y_M = 0;
/** Standard / Ground support: dodatkowe podniesienie stojaków względem layher_base, m. */
export const STAGE_FRONT_TOWER_STANDARD_FRAME_STAND_RAISE_EXTRA_Y_M = 0.2;
/** Standard / Ground support: obniżenie wieży na stojakach (dół pierwszego standardu), m. */
export const STAGE_FRONT_TOWER_STANDARD_FRAME_STAND_LOWER_Y_M = 0.4;
/** Standard / Ground support: obniżenie stężeń w wieży, m. (nie używane). */
export const STAGE_FRONT_TOWER_STANDARD_FRAME_BRACE_LOWER_Y_M = 0;

/** Netto Y podstawy stojaków (tylko standard / frame; layher_base = 0). */
export function stageFrontStandardFrameBaseLiftY() {
    return (
        STAGE_FRONT_TOWER_STANDARD_FRAME_RAISE_Y_M +
        STAGE_FRONT_TOWER_STANDARD_FRAME_STAND_RAISE_EXTRA_Y_M -
        STAGE_FRONT_TOWER_STANDARD_FRAME_STAND_LOWER_Y_M
    );
}

/** Jak MPTStandard.build: gridY = refY + clearance + 0,2 (+ extra na bazach). */
const MPT_ROOF_GRID_ABOVE_CLEARANCE_M = 0.2;
const LAYHER_BASE_ROOF_GRID_EXTRA_Y_M = 0.2;

export function isStageFrontTowerPaEnabled(config) {
    return (
        config.showStageFrontTowerPa === true ||
        config.showStageFrontTowerPa === 'true' ||
        String(config.showStageFrontTowerPa || '').toLowerCase() === 'on' ||
        config.ShowStageFrontTowerPa === true
    );
}

/**
 * Tylna dobudówka wieży (od tyłu, −Z) zależnie od rejzerów:
 * - brak rejzerów → obie wieże
 * - oba rejzery → żadna
 * - tylko lewy rejzer → prawa wieża
 * - tylko prawy rejzer → lewa wieża
 * @param {'left'|'right'} towerSide — lewa / prawa wieża z przodu sceny
 */
export function stageFrontTowerRearExtensionForSide(towerSide, config) {
    const side = String(towerSide || '')
        .toLowerCase()
        .trim();
    const riserCount = parseInt(
        String(config.riserCount ?? config.RiserCount ?? '0'),
        10
    );
    const riserSide = String(config.riserSide ?? config.RiserSide ?? 'left')
        .toLowerCase()
        .trim();

    if (!Number.isFinite(riserCount) || riserCount < 0) {
        return false;
    }
    if (riserCount === 0) {
        return true;
    }
    if (riserCount >= 2 || riserSide === 'both') {
        return false;
    }
    if (riserSide === 'left' || riserSide === 'lewy') {
        return side === 'right';
    }
    if (riserSide === 'right' || riserSide === 'prawa') {
        return side === 'left';
    }
    return false;
}

export function isStageFrontTowerTelebimEnabled(config) {
    return (
        config.showStageFrontTowerTelebim === true ||
        config.showStageFrontTowerTelebim === 'true' ||
        String(config.showStageFrontTowerTelebim || '').toLowerCase() === 'on' ||
        config.ShowStageFrontTowerTelebim === true
    );
}

/**
 * Szerokość wieży zależnie od telebimu / PA:
 * - samo PA: 2,07 m
 * - sam telebim: 2,07–6,21 m
 * - PA + telebim: 4,14–8,28 m (PA przy scenie — pierwsze klatki)
 * - sama wieża: 2,07–6,21 m
 */
export function stageFrontTowerWidthOptions(showTelebim = false, showPa = false) {
    if (showPa && !showTelebim) return [2.07];
    if (showTelebim && !showPa) return [2.07, 4.14, 6.21];
    if (showPa && showTelebim) return [4.14, 6.21, 8.28];
    return [2.07, 4.14, 6.21];
}

export function defaultStageFrontTowerWidthM(showTelebim = false, showPa = false) {
    if (showPa && !showTelebim) return 2.07;
    if (showPa && showTelebim) return 4.14;
    if (showTelebim && !showPa) return 2.07;
    return 4.14;
}

export function snapStageFrontTowerWidthM(
    requestedM,
    showTelebim = false,
    showPa = false
) {
    const opts = stageFrontTowerWidthOptions(showTelebim, showPa);
    const v = parseFloat(requestedM);
    if (!Number.isFinite(v)) {
        return defaultStageFrontTowerWidthM(showTelebim, showPa);
    }
    return opts.reduce(
        (best, cur) => (Math.abs(cur - v) < Math.abs(best - v) ? cur : best),
        opts[0]
    );
}

/** Ile klatek szerokości to PA (przy scenie); przy samym PA — cała szerokość. */
export function resolveStageFrontTowerPaBayCount(
    widthM,
    requestedPaBays,
    showTelebim = true
) {
    const layout = computeLayherLayout(
        parseFloat(widthM) || 2.07,
        STAGE_FRONT_TOWER_DEPTH_M
    );
    const nCols = layout.baysX.length;
    if (!showTelebim) return Math.max(1, nCols);
    if (nCols < 2) return 1;
    const maxPa = Math.min(3, nCols - 1);
    let n = parseInt(String(requestedPaBays ?? 1), 10);
    if (!Number.isFinite(n)) n = 1;
    return Math.max(1, Math.min(maxPa, n));
}

/**
 * Poziom siatki obwiedni dachu (świat Y) — jak w {@link MPTStandard.build}.
 * Na bazach Layher: refY = wysokość sceny; standard/frame: refY = 0.
 */
export function computeStageFrontTowerGridY(
    stageHeightM,
    prolyteVariant,
    roofClearanceM = 8
) {
    const v = String(prolyteVariant ?? '')
        .toLowerCase()
        .trim();
    const clearance = parseFloat(roofClearanceM);
    const c = Number.isFinite(clearance) ? clearance : 8;
    if (v === 'layher_base') {
        const h = parseFloat(stageHeightM);
        const stageH = Number.isFinite(h) ? h : 1;
        return (
            stageH +
            c +
            MPT_ROOF_GRID_ABOVE_CLEARANCE_M +
            LAYHER_BASE_ROOF_GRID_EXTRA_Y_M
        );
    }
    return c + MPT_ROOF_GRID_ABOVE_CLEARANCE_M;
}

/**
 * Dół pierwszego standardu — jak podłoga sceny Layher + opcjonalna korekta (standard/frame).
 * @param {number} stageHeightM — StageHeight [m]
 * @param {number} [baseLiftY] — dodatkowa korekta (standard/frame).
 */
export function computeStageFrontTowerFirstStdY(
    stageHeightM,
    baseLiftY = 0,
    _prolyteVariant
) {
    const h = parseFloat(stageHeightM);
    const stack = Number.isFinite(h) ? getStageFloorStackConfig(h) : null;
    let y = stack?.firstStdY ?? FOH_DELAY_TOWER_FIRST_STD_Y_M;
    const lift = parseFloat(baseLiftY);
    if (Number.isFinite(lift)) {
        y += lift;
    }
    return Math.max(FOH_COLUMN_WOOD_PAD_H_M, y);
}

/**
 * Wysokość pionów od dółu pierwszego standardu do czopu nad dachem — ta sama logika co
 * `towerHeight` wieży delay FOH (`towerColumnsTopY = firstStdY + towerHeightWorld − skrócenie`).
 */
export function computeStageFrontTowerHeightWorld(
    gridY,
    stageHeightM,
    baseLiftY = 0,
    prolyteVariant
) {
    const gY = parseFloat(gridY);
    if (!Number.isFinite(gY)) return FOH_DELAY_TOWER_H_MIN_M;
    const firstStdY = computeStageFrontTowerFirstStdY(
        stageHeightM,
        baseLiftY,
        prolyteVariant
    );
    const targetTopY = gY + STAGE_FRONT_TOWER_EXTRA_ABOVE_ROOF_M;
    return Math.max(
        FOH_DELAY_TOWER_H_MIN_M,
        targetTopY - firstStdY - FOH_DELAY_TOWER_COLUMNS_SHORTEN_TOP_M
    );
}

/**
 * Przesunięcia wież zależne od wariantu dachu Prolyte.
 * layher_base — osobne XZ (bliżej sceny); wysokość startu jak podłoga sceny Layher.
 * standard + frame — odsunięcie na boki, stojaki +20 cm wyżej niż na bazach Layher.
 */
export function isProlyteStandardOrFrameVariant(prolyteVariant) {
    const v = String(prolyteVariant ?? '')
        .toLowerCase()
        .trim();
    return v === 'standard' || v === 'frame';
}

export function isLayherBaseRoofVariant(prolyteVariant) {
    return (
        String(prolyteVariant ?? '')
            .toLowerCase()
            .trim() === 'layher_base'
    );
}

export function stageFrontTowerCornerOffsets(prolyteVariant) {
    const v = String(prolyteVariant ?? '')
        .toLowerCase()
        .trim();
    const stdFrame = isProlyteStandardOrFrameVariant(v);
    const layherBase = isLayherBaseRoofVariant(v);
    if (v === 'frame') {
        return {
            shiftBackZ: 0,
            shiftTowardCenterX: 0,
            outwardFromCenterX: stdFrame
                ? STAGE_FRONT_TOWER_STANDARD_FRAME_OUTWARD_X_M
                : 0,
            baseLiftY: stdFrame ? stageFrontStandardFrameBaseLiftY() : 0,
            braceLowerY: stdFrame
                ? STAGE_FRONT_TOWER_STANDARD_FRAME_BRACE_LOWER_Y_M
                : 0
        };
    }
    if (layherBase) {
        return {
            shiftBackZ: STAGE_FRONT_TOWER_SHIFT_BACK_Z_M,
            shiftTowardCenterX: STAGE_FRONT_TOWER_SHIFT_TOWARD_CENTER_X_M,
            outwardFromCenterX: 0,
            baseLiftY: 0,
            braceLowerY: 0
        };
    }
    return {
        shiftBackZ: STAGE_FRONT_TOWER_SHIFT_BACK_Z_M,
        shiftTowardCenterX: STAGE_FRONT_TOWER_SHIFT_TOWARD_CENTER_X_M,
        outwardFromCenterX: stdFrame
            ? STAGE_FRONT_TOWER_STANDARD_FRAME_OUTWARD_X_M
            : 0,
        baseLiftY: stdFrame ? stageFrontStandardFrameBaseLiftY() : 0,
        braceLowerY: stdFrame
            ? STAGE_FRONT_TOWER_STANDARD_FRAME_BRACE_LOWER_Y_M
            : 0
    };
}

export function computeStageFrontTowerCorners(
    roofW,
    roofD,
    towerWidthM,
    towerDepthM,
    prolyteVariant
) {
    const { actualW, actualD } = computeLayherLayout(towerWidthM, towerDepthM);
    const {
        shiftBackZ,
        shiftTowardCenterX,
        outwardFromCenterX,
        baseLiftY,
        braceLowerY
    } = stageFrontTowerCornerOffsets(prolyteVariant);
    const gap = STAGE_FRONT_TOWER_GAP_FROM_ROOF_COLUMN_M;
    const colFrontZ = roofD / 2;
    const colLeftX = -roofW / 2;
    const colRightX = roofW / 2;

    return {
        actualW,
        actualD,
        baseLiftY,
        braceLowerY,
        left: {
            startX:
                colLeftX -
                gap -
                actualW -
                STAGE_FRONT_TOWER_LATERAL_OUTSET_M +
                shiftTowardCenterX -
                outwardFromCenterX,
            startZ:
                colFrontZ +
                gap -
                STAGE_FRONT_TOWER_BACK_OFFSET_M -
                shiftBackZ
        },
        right: {
            startX:
                colRightX +
                gap +
                STAGE_FRONT_TOWER_LATERAL_OUTSET_M -
                shiftTowardCenterX +
                outwardFromCenterX,
            startZ:
                colFrontZ +
                gap -
                STAGE_FRONT_TOWER_BACK_OFFSET_M -
                shiftBackZ
        }
    };
}

export const PROLYTE_STANDARD_ROOF_W_M = 12;
export const PROLYTE_STANDARD_ROOF_D_M = 10;

export class StageFrontPaTowerSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'StageFrontPaTowers';
        this.scene.add(this.group);
        this._builder = new FohSystem(this.group);
    }

    clear() {
        if (this._builder?.clear) this._builder.clear();
        const inner = this._builder?.group;
        if (inner && inner.parent !== this.group) {
            this.group.add(inner);
        }
    }

    build(config = {}) {
        this.clear();
        const inner = this._builder?.group;
        if (inner && inner.parent !== this.group) {
            this.group.add(inner);
        }

        const roofW =
            parseFloat(config.roofWidth) || PROLYTE_STANDARD_ROOF_W_M;
        const roofD =
            parseFloat(config.roofDepth) || PROLYTE_STANDARD_ROOF_D_M;
        const prolyteVariant =
            config.prolyteVariant ?? config.ProlyteVariant ?? 'standard';
        const stageHeightM = parseFloat(
            config.stageHeight ?? config.stageFloorY ?? config.StageHeight
        );
        const roofClearanceM = parseFloat(config.roofClearance ?? config.RoofClearance);
        let gridY = parseFloat(config.gridY ?? config.roofGridY);
        if (!Number.isFinite(gridY)) {
            gridY = computeStageFrontTowerGridY(
                stageHeightM,
                prolyteVariant,
                roofClearanceM
            );
        }
        if (!Number.isFinite(gridY)) return;

        const inTowerPa = isStageFrontTowerPaEnabled(config);
        const showTelebim = isStageFrontTowerTelebimEnabled(config);
        const towerWidthM = snapStageFrontTowerWidthM(
            config.stageFrontPaTowerWidth ?? config.StageFrontPaTowerWidth,
            showTelebim,
            inTowerPa
        );
        const paBayCount = inTowerPa
            ? resolveStageFrontTowerPaBayCount(
                  towerWidthM,
                  config.stageFrontTowerPaBays ?? config.StageFrontTowerPaBays,
                  showTelebim
              )
            : 0;
        const towerDepthM = STAGE_FRONT_TOWER_DEPTH_M;
        const corners = computeStageFrontTowerCorners(
            roofW,
            roofD,
            towerWidthM,
            towerDepthM,
            prolyteVariant
        );
        const towerHeightWorld = computeStageFrontTowerHeightWorld(
            gridY,
            stageHeightM,
            corners.baseLiftY ?? 0,
            prolyteVariant
        );

        const showTowerMauzers =
            config.showStageFrontTowerBallast === true ||
            config.showStageFrontTowerBallast === 'true' ||
            String(config.showStageFrontTowerBallast || '').toLowerCase() ===
                'on';
        const telebimVideoUrl = (config.telebimVideoUrl ?? config.TelebimVideoUrl ?? '')
            .toString()
            .trim();

        const towerOpts = {
            towerWidthM,
            towerDepthM,
            towerHeightWorld,
            stageFrontBaseLiftY: corners.baseLiftY ?? 0,
            stageFrontBraceLowerY: corners.braceLowerY ?? 0,
            prolyteVariant,
            stageHeight: stageHeightM,
            stageFloorY: stageHeightM,
            layherBaseRoof: isLayherBaseRoofVariant(prolyteVariant),
            showTelebim,
            showSpeakers: false,
            showTowerMauzers,
            stageFrontInTowerPa: inTowerPa,
            stageFrontPaBayCount: paBayCount,
            telebimVideoUrl,
            stageWidthForTelebimM: towerWidthM,
            telebimScreenBottomY: parseFloat(
                config.stageFloorY ?? config.stageHeight ?? config.StageHeight
            ),
            telebimSharedVideo: config.telebimSharedVideo ?? null,
            telebimSharedImage: config.telebimSharedImage ?? null
        };

        this._builder.buildStageFrontTower({
            ...towerOpts,
            stageFrontTowerSide: 'left',
            stageFrontRearExtensions: stageFrontTowerRearExtensionForSide(
                'left',
                config
            ),
            startX: corners.left.startX,
            startZ: corners.left.startZ
        });
        this._builder.buildStageFrontTower({
            ...towerOpts,
            stageFrontTowerSide: 'right',
            stageFrontRearExtensions: stageFrontTowerRearExtensionForSide(
                'right',
                config
            ),
            startX: corners.right.startX,
            startZ: corners.right.startZ
        });
    }
}
