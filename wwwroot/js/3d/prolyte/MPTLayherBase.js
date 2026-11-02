import * as THREE from 'three';
import { MPTStandard } from './MPTStandard.js?v=prolyte-side-scrim-align-rear-20260418c';
import {
    LayherAccessories,
    LAYHER_EVENT_BAY_MODULE_M,
    LAYHER_EVENT_BASE_BEAM_SPAN_M,
    LAYHER_EVENT_TRUSS_TRAVERS_HEIGHT_M
} from '../layher/LayherAccessories.js';
import { getLayherTopRosetteLevelY } from '../StageFloorSystem.js?v=riser-layher-floor-lock-20260418';

/** Dodatkowe podniesienie wózków (sleeve) względem poziomu standardowego MPT na bazach Layher. */
const LAYHER_BASE_SLEEVE_LIFT_M = 0.4;
/** Obniżenie wózków przy obwiedni (sleeve) przy dachu na bazach Layher — w dół względem poprzedniego ułożenia, m. */
const LAYHER_ROOF_SLEEVE_EXTRA_DROP_M = 0.1;
/** Podniesienie obwiedni z wózkami ({@link MPTStandard} gridY) na bazach Layher względem prześwitu, m. */
const LAYHER_ENVELOPE_GRID_LIFT_M = 0.2;

/** Obniżenie samych słupów względem nominalu — dach bez zmiany (grupa −d, dolny odcinek d, wózek +d). */
const LAYHER_BASE_COLUMN_DROP_M = 0.6;
/** Dodatkowe obniżenie grupy słupa względem góry płyty (m). */
const LAYHER_BASE_TOWER_EXTRA_DROP_M = 0.3;

/** Wysokość trawersu truss — zsynchronizowana z {@link LAYHER_EVENT_TRUSS_TRAVERS_HEIGHT_M}. */
const LAYHER_EVENT_TRUSS_H = LAYHER_EVENT_TRUSS_TRAVERS_HEIGHT_M;
/** Grubość płyty w createBasePlateType1. */
const LAYHER_EVENT_PLATE_T = 0.02;
/**
 * Od wierzchu podłoża (baseH) do góry płyty pod wieżą: trawers + płyta (belki są pod deskami).
 */
const LAYHER_EVENT_FOOT_TOP_Y = LAYHER_EVENT_TRUSS_H + LAYHER_EVENT_PLATE_T;

/** Podniesienie płyty podstawy (i stopy słupa) względem trawersów — nad wierzch stosu (m). */
const LAYHER_BASE_PLATE_LIFT_M = 0.1;
/**
 * Dodatkowe przesunięcie płyty: lewo −X, Y (m) — ta sama korekta stopy słupa / wózka / scrim.
 * +Z = do przodu widowni — tylko geometria płyty (słupy zostają w narożnikach).
 */
const LAYHER_BASE_PLATE_SHIFT_X = -1.04;
const LAYHER_BASE_PLATE_SHIFT_Y = -0.05;
const LAYHER_BASE_PLATE_SHIFT_Z = 1.04;

/** Belki bazowe (pod deskami): przesunięcie w świecie — +X = prawo, +Z = przód widowni. */
const LAYHER_BASE_BEAM_OFFSET_X = -0.7;
/** W stronę przodu (+Z), m. */
const LAYHER_BASE_BEAM_OFFSET_Z = 0.7;
/** Prawy przedni róg (+X, +Z widowni): belki bazowe — przesunięcie w prawo (+X), m. */
const LAYHER_RF_BASE_BEAM_SHIFT_X = 1.4;
/** Prawy przedni róg: płyta i słup dodatkowo w prawo (+X), m — 2,07. */
const LAYHER_RF_PLATE_SHIFT_X = LAYHER_EVENT_BAY_MODULE_M;
/** Prawy przedni róg: trawersy truss dodatkowo w prawo (+X), m. */
const LAYHER_RF_TRUSS_SHIFT_X = LAYHER_EVENT_BAY_MODULE_M;
/** Prawy tylny róg (+X, −Z): trawersy — w prawo (+X), w tył (−Z), w dół (−Y), m. */
const LAYHER_RR_TRUSS_SHIFT_X = 1.0;
const LAYHER_RR_TRUSS_SHIFT_Z = -0.75;
const LAYHER_RR_TRUSS_LOWER_Y = -0.25;
/** Lewy tylny róg (−X, −Z): trawersy — w lewo (−X), w tył (−Z), w dół (−Y), m. */
const LAYHER_LR_TRUSS_SHIFT_X = -1.0;
const LAYHER_LR_TRUSS_SHIFT_Z = -0.75;
const LAYHER_LR_TRUSS_LOWER_Y = -0.25;
/** Tylne naroża (z<0): płyta i słup dodatkowo w tył sceny (−Z), m. */
const LAYHER_REAR_PLATE_SHIFT_Z = LAYHER_EVENT_BAY_MODULE_M;
/** Tylne naroża (z<0): belki bazowe dodatkowo w tył (−Z), m. */
const LAYHER_REAR_BASE_BEAM_SHIFT_Z = -1.4;
/** Prawy tylny róg (+X, −Z): belki bazowe dodatkowo w prawo (+X), m. */
const LAYHER_RR_BASE_BEAM_SHIFT_X = 1.4;
/** Prawy tylny róg: płyta i słup dodatkowo w prawo (+X), m — moduł 2,07. */
const LAYHER_RR_PLATE_SHIFT_X = LAYHER_EVENT_BAY_MODULE_M;

/**
 * Rozstaw środków dwóch trawersów Event ustawionych **obok siebie** w planie (oś X klatki),
 * między linią słupa dachowego (węzeł w rogu) a wnętrzem pola 2,07 m.
 */
const LAYHER_EVENT_TRUSS_PAIR_GAP_M = 0.32;

/** Przednie naroża (+Z widowni): tylko trawersy — lewo −X, przód +Z (m). */
const LAYHER_FRONT_TRUSS_OFFSET_X = -1.05;
const LAYHER_FRONT_TRUSS_OFFSET_Z = 0.75;
/** Przednie naroża: obniżenie trawersów + płyty względem wierzchu podłoża (m, ujemne = w dół). */
const LAYHER_FRONT_TRUSS_LOWER_Y = -0.25;

export class MPTLayherBase extends MPTStandard {
    constructor(scene) {
        super(scene);
        this.baseH = 1.0;
        this.layherAcc = new LayherAccessories();
        /** Ustawiane przed super.build — podniesienie stopy słupa nad posadzkę. */
        this._layherEventFootTopY = 0;
        /** Poziom górnej rozety (orygły pod podestem) — z StageFloorSystem. */
        this._layherTopRosetteY = 0;
    }
    
    build(config) {
        this.baseH = parseFloat(config.stageHeight) || 1.0;
        this._layherEventFootTopY = LAYHER_EVENT_FOOT_TOP_Y + LAYHER_BASE_PLATE_LIFT_M;
        this._layherTopRosetteY = getLayherTopRosetteLevelY(this.baseH);
        super.build({
            ...config,
            addBallast: false,
            omitRidgeMetalBases: true
        });
        const W = 12.0;
        const D = 10.0;
        const hx = W / 2;
        const hz = D / 2;
        this._buildLayherEventFootAt(hx, hz);
        this._buildLayherEventFootAt(-hx, hz);
        this._buildLayherEventFootAt(-hx, -hz);
        this._buildLayherEventFootAt(hx, -hz);
        /** Połowa szerokości stopy Layher (świat X) — do wysokości płyty / scrim per narożnik. */
        this._layherFootHalfW = hx;
    }

    _getEnvelopeFootY() {
        return this.baseH;
    }

    _clearanceReferenceY() {
        return this.baseH;
    }

    /** Podnosi obwiednię, dach i poziom wózków (sleeve) — {@link MPTStandard.build} `gridY`. */
    _extraGridYOffset() {
        return LAYHER_ENVELOPE_GRID_LIFT_M;
    }

    /**
     * Świat Y — **górna powierzchnia płyty** przy narożu o z wieży (przód z>0: niższy stos trawersów).
     * Grupa słupa jest niżej o {@link LAYHER_BASE_TOWER_EXTRA_DROP_M}.
     * @param {number} z — współrzędna Z narożnika stopy (świat).
     * @param {number} [x] — współrzędna X; tylne naroża: korekta Y trawersów (RR / LR).
     */
    _getPlateTopWorldYAtTowerZ(z, x) {
        let yTruss = this.baseH + (z > 0 ? LAYHER_FRONT_TRUSS_LOWER_Y : 0);
        if (x !== undefined && x > 0 && z < 0) {
            yTruss += LAYHER_RR_TRUSS_LOWER_Y;
        }
        if (x !== undefined && x < 0 && z < 0) {
            yTruss += LAYHER_LR_TRUSS_LOWER_Y;
        }
        const trussTopY = yTruss + LAYHER_EVENT_TRUSS_H;
        return (
            trussTopY +
            LAYHER_BASE_PLATE_LIFT_M +
            LAYHER_BASE_PLATE_SHIFT_Y +
            LAYHER_EVENT_PLATE_T
        );
    }

    /** Przesunięcie środka płyty względem narożnika wieży (świat XZ), jak w LayherEventFoot. */
    _getPlateCenterOffsetFromTower(x, z) {
        const sx = Math.sign(x) || 1;
        const sz = Math.sign(z) || 1;
        const half = LAYHER_EVENT_BAY_MODULE_M / 2;
        let dx = -sx * half + LAYHER_BASE_PLATE_SHIFT_X;
        if (x > 0 && z > 0) {
            dx += LAYHER_RF_PLATE_SHIFT_X;
        }
        if (x > 0 && z < 0) {
            dx += LAYHER_RR_PLATE_SHIFT_X;
        }
        let dz = -sz * half + LAYHER_BASE_PLATE_SHIFT_Z;
        if (z < 0) {
            dz -= LAYHER_REAR_PLATE_SHIFT_Z;
        }
        return { dx, dz };
    }

    /**
     * Siatka od obwiedni do górnej powierzchni płyty podstawy (min. z narożników).
     * Górna krawędź siatki w roofGrp: Y = −0,20 m (pod obwiednią), jak w {@link MPTStandard._getScrimVerticalInRoofLocal}
     * — bez tego środek przy −h/2 stawiał górę na Y=0 i siatka wchodziła w belkę obwiedni.
     */
    _getScrimVerticalInRoofLocal(gridWorldY) {
        const hx = this._layherFootHalfW ?? 6;
        const plateTopWorldMin = Math.min(
            this._getPlateTopWorldYAtTowerZ(1, 0),
            this._getPlateTopWorldYAtTowerZ(-1, -hx),
            this._getPlateTopWorldYAtTowerZ(-1, hx)
        );
        const outlineTopInsetM = 0.2;
        const h = Math.max(
            0.05,
            gridWorldY - outlineTopInsetM - plateTopWorldMin
        );
        const localTopY = -outlineTopInsetM;
        const localBottomY = plateTopWorldMin - gridWorldY;
        const centerY = (localTopY + localBottomY) / 2;
        return { height: h, centerY };
    }

    /**
     * Narożna klatka 2,07×2,07: (1) dwie belki bazowe jak orygły O **pod podestem** (poziom rozety),
     * wzdłuż X (lewo–prawo względem widowni +Z); na **deskach**: (3) trawersy + (4) płyta.
     * Lokalny układ: wieża w zewnętrznym rogu, kwadrat w stronę środka (−sx, −sz).
     */
    _buildLayherEventFootAt(cx, cz) {
        const sx = Math.sign(cx) || 1;
        const sz = Math.sign(cz) || 1;
        const acc = this.layherAcc;
        const g = new THREE.Group();
        g.name = 'LayherEventFoot';

        const L = LAYHER_EVENT_BAY_MODULE_M;
        const half = L / 2;
        const beamLen = LAYHER_EVENT_BASE_BEAM_SPAN_M;
        const beamHalf = beamLen / 2;

        const rosetteY = this._layherTopRosetteY;
        /** createBaseBeam: środek prostopadłościanu w grupie-dziecku y=0,1 → wyrównanie osi do rozety */
        const yBeamLedger = rosetteY - 0.1;

        const beamExtraX =
            (cx > 0 && cz > 0 ? LAYHER_RF_BASE_BEAM_SHIFT_X : 0) +
            (cx > 0 && cz < 0 ? LAYHER_RR_BASE_BEAM_SHIFT_X : 0);
        const rearBeamDz = cz < 0 ? LAYHER_REAR_BASE_BEAM_SHIFT_Z : 0;
        const bx = -sx * beamHalf + LAYHER_BASE_BEAM_OFFSET_X + beamExtraX;
        const bNear = acc.createBaseBeam(beamLen);
        bNear.position.set(bx, yBeamLedger, LAYHER_BASE_BEAM_OFFSET_Z + rearBeamDz);
        g.add(bNear);

        const bFar = acc.createBaseBeam(beamLen);
        bFar.position.set(bx, yBeamLedger, -sz * L + LAYHER_BASE_BEAM_OFFSET_Z + rearBeamDz);
        g.add(bFar);

        // Trawersy na deskach: para równoległych (oś Z), **obok siebie** w X — między rogiem słupa a środkiem pola.
        const midX = -sx * half;
        const pairHalf = LAYHER_EVENT_TRUSS_PAIR_GAP_M / 2;

        const onFront = sz > 0;
        const trx = onFront ? LAYHER_FRONT_TRUSS_OFFSET_X : 0;
        const trz = onFront ? LAYHER_FRONT_TRUSS_OFFSET_Z : 0;
        const yTruss = this.baseH + (onFront ? LAYHER_FRONT_TRUSS_LOWER_Y : 0);
        const trussTopY = yTruss + LAYHER_EVENT_TRUSS_H;

        const trussExtraX = cx > 0 && cz > 0 ? LAYHER_RF_TRUSS_SHIFT_X : 0;
        const isRightRear = cx > 0 && cz < 0;
        const isLeftRear = cx < 0 && cz < 0;
        const rrTrussX = isRightRear ? LAYHER_RR_TRUSS_SHIFT_X : 0;
        const rrTrussZ = isRightRear ? LAYHER_RR_TRUSS_SHIFT_Z : 0;
        const rrTrussY = isRightRear ? LAYHER_RR_TRUSS_LOWER_Y : 0;
        const lrTrussX = isLeftRear ? LAYHER_LR_TRUSS_SHIFT_X : 0;
        const lrTrussZ = isLeftRear ? LAYHER_LR_TRUSS_SHIFT_Z : 0;
        const lrTrussY = isLeftRear ? LAYHER_LR_TRUSS_LOWER_Y : 0;
        const tA = acc.createTrussTravers(L);
        tA.rotation.y = Math.PI / 2;
        tA.position.set(
            midX -
                sx * pairHalf +
                trx +
                trussExtraX +
                rrTrussX +
                lrTrussX,
            yTruss + rrTrussY + lrTrussY,
            -sz * half + trz + rrTrussZ + lrTrussZ
        );
        g.add(tA);

        const tB = acc.createTrussTravers(L);
        tB.rotation.y = Math.PI / 2;
        tB.position.set(
            midX +
                sx * pairHalf +
                trx +
                trussExtraX +
                rrTrussX +
                lrTrussX,
            yTruss + rrTrussY + lrTrussY,
            -sz * half + trz + rrTrussZ + lrTrussZ
        );
        g.add(tB);

        const plate = acc.createBasePlateType1();
        const { dx: pdx, dz: pdz } = this._getPlateCenterOffsetFromTower(cx, cz);
        const plateTopW = this._getPlateTopWorldYAtTowerZ(cz, cx);
        plate.position.set(
            pdx,
            plateTopW - LAYHER_EVENT_PLATE_T / 2,
            pdz
        );
        g.add(plate);

        g.position.set(cx, 0, cz);
        this.group.add(g);
    }

    _buildTowerAt(x, z, gridLevelY) {
        const d = LAYHER_BASE_COLUMN_DROP_M;
        const plateTopY = this._getPlateTopWorldYAtTowerZ(z, x);
        const { dx, dz } = this._getPlateCenterOffsetFromTower(x, z);
            const tGrp = new THREE.Group();
        /** Origin pod górą płyty o {@link LAYHER_BASE_TOWER_EXTRA_DROP_M} — słup obniżony względem płyty. */
        tGrp.position.set(
            x + dx,
            plateTopY - LAYHER_BASE_TOWER_EXTRA_DROP_M,
            z + dz
        );

        const mBottom = this.parts.createMast(d);
        mBottom.rotation.z = Math.PI / 2;
        mBottom.position.y = d / 2;
        tGrp.add(mBottom);

        const startSegLen = 0.6;
        let currentH = d + startSegLen / 2;
        const segStart = this.parts.createMast(startSegLen);
        segStart.rotation.z = Math.PI / 2;
        segStart.position.y = currentH;
        tGrp.add(segStart);
        currentH += startSegLen;

        const seg4m_1 = this.parts.createMast(4.0);
        seg4m_1.rotation.z = Math.PI / 2;
        seg4m_1.position.y = currentH;
        tGrp.add(seg4m_1);
        currentH += 4.0;

        const seg4m_2 = this.parts.createMast(4.0);
        seg4m_2.rotation.z = Math.PI / 2;
        seg4m_2.position.y = currentH;
        tGrp.add(seg4m_2);
        currentH += 4.0;

            const sleeve = this.parts.createSleeve();
        sleeve.position.y =
            gridLevelY -
            0.60 +
            LAYHER_BASE_SLEEVE_LIFT_M -
            plateTopY +
            LAYHER_BASE_TOWER_EXTRA_DROP_M -
            LAYHER_ROOF_SLEEVE_EXTRA_DROP_M;
            tGrp.add(sleeve);

            const top = this.parts.createTop();
        top.position.y = currentH;
            tGrp.add(top);

            this.group.add(tGrp);
    }
}
