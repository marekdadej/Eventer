import * as THREE from 'three';
import { getLayherTopRosetteLevelY } from '../StageFloorSystem.js?v=riser-layher-floor-lock-20260418';
import { getKederRoofScrimHeightsAboveRoofOrigin } from '../layher/LayherRoof.js?v=layher-roof-stage-yaw-20260418';
import { ProlyteParts } from './ProlyteParts.js';
import {
    PROLYTE_RIG_ROPE_INSET_FROM_END_M,
    addTwinRigRopes,
    addRoofRigLightingAlongBeam,
    buildRoofRigTelebimFromBeam
} from './ProlyteRigExtras.js';
import {
    createPaDelayStyleSpeakerColumnGroup,
    PA_ROOF_SPEAKER_TRUSS_ATTACH_DOWN_M
} from './PaDelayStyleSpeakerColumn.js';
/** Dodatkowe obniżenie wingów PA (boki + przód) w dół względem poziomu wózka obwiedni, m. */
const PA_SPEAKER_WING_EXTRA_LOWER_M = 0.06;

/** Tylna belka pod telebim: szerokość (m). */
const PROLYTE_RIG_TELEBIM_SPAN_M = 11;
/** Belki pod światło (przód + 1 m i 2 m od tyłu): szerokość (m). */
const PROLYTE_RIG_LIGHT_SPAN_M = 12.2;
/** Przednia belka świetlna: odległość od przedniej obwiedni (−Z od z = +D/2), m. */
const PROLYTE_RIG_LIGHT_FRONT_INSET_FROM_OUTLINE_M = 0.6;
/** Środek belki rig poniżej poziomu osi obwiedni (gridY) — 60 cm. */
const PROLYTE_RIG_DROP_M = 0.6;
/**
 * Liny zwisają z wyciągarek u góry kraty obwiedni: kotwica Y = gridY + ten offset.
 * H40 ma bok ~0,39 m — ~połowa nad osią belki obwiedni w roofGrp (y=0).
 */
const PROLYTE_RIG_SUSPENSION_TOP_ABOVE_GRID_M = 0.22;

/** Tylna siatka / kotara: dodatkowe przesunięcie w stronę tyłu sceny (−Z), m (25 cm od bazy + offset). */
const PROLYTE_SCRIM_REAR_BACK_M = 0.25;
/** Boczne siatki / kotary: przesunięcie na zewnątrz w ±X, m. */
const PROLYTE_SCRIM_SIDE_OUTWARD_M = 0.2;

export class MPTStandard {
    constructor(scene) {
        this.scene = scene;
        this.parts = new ProlyteParts();
        this.group = new THREE.Group();
        this.scene.add(this.group);
 
        // Plandeka - szara, widoczna z obu stron, bez czarnego wnętrza
        this.matCanopy = new THREE.MeshStandardMaterial({ 
            color: 0x888888, 
            side: THREE.DoubleSide, 
            roughness: 0.6,
            metalness: 0.1,
            emissive: 0x444444,
            emissiveIntensity: 0.4
        });
        this.matScrim = new THREE.MeshBasicMaterial({
            color: 0x111111,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide
        });
        /** Ground support: kotary (przód + boki) — pełne, nieprześwitujące. */
        this.matBlackTarp = new THREE.MeshStandardMaterial({
            color: 0x060606,
            side: THREE.DoubleSide,
            roughness: 0.88,
            metalness: 0.05
        });
        /** Zwolnienie wideo / blob URL telebimu na belce rig. */
        this._roofRigTelebimDispose = null;

        /** Stos głośników na wingach dachu (zawieszenie na kratę — bez konsoli Layher). */
        this.matSpeaker = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.82,
            metalness: 0.1
        });
        /** Wyciągarki / liny przy zawieszeniu PA na kratę winga. */
        this.matPaSteel = new THREE.MeshStandardMaterial({
            color: 0x8a8a8a,
            roughness: 0.48,
            metalness: 0.55
        });
    }

    clear() {
        if (this._roofRigTelebimDispose) {
            this._roofRigTelebimDispose.dispose();
            this._roofRigTelebimDispose = null;
        }
        this.group.traverse(c => {
            if (c.isMesh && c.geometry) c.geometry.dispose();
            if (c.isLineSegments || c.isLine) {
                if (c.geometry) c.geometry.dispose();
                if (c.material?.dispose) c.material.dispose();
            }
        });
        this.group.clear();
    }

    /**
     * Poziom odniesienia dla „prześwitu” (roofClearance): 0 = grunt (słupy MPT).
     * Na bazach Layher — nadpisz na wysokość posadzki (deck), żeby prześwit był od podłogi sceny.
     */
    _clearanceReferenceY() {
        return 0;
    }

    /** Korekta pionowa poziomu obwiedni / słupów (m). Na bazach Layher: nadpisz np. −0,5. */
    _extraGridYOffset() {
        return 0;
    }

    build(config) {
        this.clear();
        this._groundSupportRoof = config.prolyteGroundSupport === true;

        // 1. WYMIARY SZTYWNE 12x10
        const W = 12.0;
        const D = 10.0;
        
        let clearance = parseFloat(config.roofClearance) || 8.0; 
        
        const showCanopy = config.showCanopy !== false;
        const showRoof = config.showRoof !== false;
        const showScrim = config.hasScrim === true || config.showScrim === true;
        const addBallast = config.addBallast === true;

        const towerX = W / 2;
        const towerZ = D / 2;
        
        const refY = this._clearanceReferenceY();
        const gridY = refY + clearance + 0.20 + this._extraGridYOffset();

        // 2. WIEŻE MPT (podklasa może nadpisać _buildTower np. na bazy Layher)
        this._buildTowerAt(-towerX, towerZ, gridY);
        this._buildTowerAt(towerX, towerZ, gridY);
        this._buildTowerAt(-towerX, -towerZ, gridY);
        this._buildTowerAt(towerX, -towerZ, gridY);

        // 3. KONSTRUKCJA DACHU
        if (showRoof) {
            const omitRidgeMetalBases = config.omitRidgeMetalBases === true;
            this._buildRoofStructure(
                W,
                D,
                gridY,
                showCanopy,
                showScrim,
                addBallast,
                omitRidgeMetalBases,
                config
            );
            if (!this._groundSupportRoof) {
                // Koperta: lewa, prawa, tył (−Z); bez krzyża na ścianie frontowej (+Z)
                this._addEnvelopeCrossLines(W, D, gridY);
            }
            const paWing = (config.paSpeakerWingMode || config.PaSpeakerWingMode || 'none').toString().toLowerCase().trim();
            if (paWing && paWing !== 'none') {
                this._buildPaSpeakerWings(W, D, gridY, paWing);
            }
            this._buildProlyteRigTrusses(W, D, gridY, config);
        }
    }

    /** Checkbox z konfiguratora (camel / Pascal). */
    _prolyteRigFlag(config, camelKey, pascalKey) {
        const v = config[camelKey] ?? config[pascalKey];
        return v === true || v === 'true' || v === 'True' || v === 'on';
    }

    /**
     * Belki rig: dwie liny pionowo nad punktami na belce (te same X,Z co zaczep na belce), w górę do kraty.
     * Telebim na beli tylnej (opcjonalnie); do 3 belek świetlnych (przód + 1 m i 2 m od tyłu); reflektory w stronę widowni (+Z).
     */
    _buildProlyteRigTrusses(W, D, gridY, config) {
        const telebim = this._prolyteRigFlag(config, 'prolyteRigTelebimBeam', 'ProlyteRigTelebimBeam');
        const light1 = this._prolyteRigFlag(config, 'prolyteRigLightBeam1', 'ProlyteRigLightBeam1');
        const light2 = this._prolyteRigFlag(config, 'prolyteRigLightBeam2', 'ProlyteRigLightBeam2');
        const lightFront = this._prolyteRigFlag(
            config,
            'prolyteRigLightBeamFront',
            'ProlyteRigLightBeamFront'
        );
        if (!telebim && !light1 && !light2 && !lightFront) return;

        const lightSpan = PROLYTE_RIG_LIGHT_SPAN_M;
        const half = lightSpan / 2;
        const zRear = -D / 2;
        const zFrontOutline = D / 2;
        const zLFront = zFrontOutline - PROLYTE_RIG_LIGHT_FRONT_INSET_FROM_OUTLINE_M;
        const zL1 = zRear + 1;
        const zL2 = zL1 + 1;
        const yBeam = gridY - PROLYTE_RIG_DROP_M;
        const yRigAnchor = gridY + PROLYTE_RIG_SUSPENSION_TOP_ABOVE_GRID_M;
        const inset = PROLYTE_RIG_ROPE_INSET_FROM_END_M;
        const stageTopY = parseFloat(config.stageHeight) || 1.5;
        const showRoofTelebim = telebim;
        const telebimUrl = (config.telebimVideoUrl ?? config.TelebimVideoUrl ?? '').toString().trim();

        const g = new THREE.Group();
        g.name = 'ProlyteRigTrusses';

        const addTrussWorld = (y, z) => {
            const t = this.parts.createMainTruss(lightSpan);
            t.position.set(-half, y, z);
            t.traverse((o) => {
                if (o.isMesh) {
                    o.castShadow = false;
                    o.receiveShadow = false;
                }
            });
            g.add(t);
        };

        if (telebim) {
            const tSpan = PROLYTE_RIG_TELEBIM_SPAN_M;
            const tHalf = tSpan / 2;
            const tTr = this.parts.createMainTruss(tSpan);
            tTr.position.set(-tHalf, yBeam, zRear);
            tTr.traverse((o) => {
                if (o.isMesh) {
                    o.castShadow = false;
                    o.receiveShadow = false;
                }
            });
            g.add(tTr);

            const xPickL = -tHalf + inset;
            const xPickR = tHalf - inset;
            addTwinRigRopes(g, xPickL, xPickR, yRigAnchor, zRear, yBeam, zRear);

            if (showRoofTelebim) {
                this._roofRigTelebimDispose = buildRoofRigTelebimFromBeam(g, {
                    x0: -tHalf,
                    spanM: tSpan,
                    yBeam,
                    zRear,
                    stageTopY,
                    clearanceAboveDeckM: 0.1,
                    videoUrl: telebimUrl,
                    telebimSharedVideo: config.telebimSharedVideo ?? null,
                    telebimSharedImage: config.telebimSharedImage ?? null
                });
            }
        }
        if (light1) {
            addTrussWorld(yBeam, zL1);
            const xPL = -half + inset;
            const xPR = half - inset;
            addTwinRigRopes(g, xPL, xPR, yRigAnchor, zL1, yBeam, zL1);
            addRoofRigLightingAlongBeam(g, -half, lightSpan, yBeam, zL1);
        }
        if (light2) {
            addTrussWorld(yBeam, zL2);
            const xPL = -half + inset;
            const xPR = half - inset;
            addTwinRigRopes(g, xPL, xPR, yRigAnchor, zL2, yBeam, zL2);
            addRoofRigLightingAlongBeam(g, -half, lightSpan, yBeam, zL2);
        }
        if (lightFront) {
            addTrussWorld(yBeam, zLFront);
            const xPL = -half + inset;
            const xPR = half - inset;
            addTwinRigRopes(g, xPL, xPR, yRigAnchor, zLFront, yBeam, zLFront);
            addRoofRigLightingAlongBeam(g, -half, lightSpan, yBeam, zLFront);
        }

        this.group.add(g);
    }

    /** Wysokość podłączenia wingów PA (świat Y) — poziom wózka przy obwiedni. */
    _getPaWingAttachY(gridY) {
        return 0.36 + gridY - 0.60 - PA_SPEAKER_WING_EXTRA_LOWER_M;
    }

    /**
     * Wingi pod nagłośnienie: krata H40 (createMainTruss) przy przednich wózkach obwiedni.
     * Przód widowni = +Z. Tył = −Z.
     * Boczne: po jednej belce 1,0 m na róg, na zewnątrz (−X / +X), +30 cm Y; dodatkowo −30 cm X (lewy), +30 cm X (prawy).
     * Front: 1 m w +Z; +30 cm Y i +30 cm Z względem rogu; both: razem.
     * Na **środku** każdego winga: **tylko stos line array** (bez konsoli Layher — zawieszenie na kratę); wing **front**:
     * obrót jak delay w stronę widowni; wing **side**: głośniki +90° Y względem front.
     */
    _buildPaSpeakerWings(W, D, gridY, mode) {
        const hx = W / 2;
        const hz = D / 2;
        const y = this._getPaWingAttachY(gridY);
        /** Dokładnie 1,0 m — wyłącznie belki boczne (front ma osobny span). */
        const sideWingSpanM = 1.0;
        const sideWingDy = 0.3;
        const sideWingDxLeft = -0.3;
        const sideWingDxRight = 0.3;
        const frontWingSpanM = 1.0;
        /** Korekta dla belek „front” (w stronę +Z): +30 cm Y, +30 cm Z. */
        const frontWingDy = 0.3;
        const frontWingDz = 0.3;
        // Przednie rogi (do widowni): z = +hz
        const corners = [
            { x: -hx, z: hz, label: 'FL' },
            { x: hx, z: hz, label: 'FR' }
        ];

        const addTruss = (cx, cz, rotY, spanM, dy = 0, dz = 0, dx = 0) => {
            const truss = this.parts.createMainTruss(spanM);
            truss.rotation.y = rotY;
            truss.position.set(cx + dx, y + dy, cz + dz);
            truss.traverse((o) => {
                if (o.isMesh) {
                    o.castShadow = false;
                    o.receiveShadow = false;
                }
            });
            truss.name = 'PaSpeakerWing';
            this.group.add(truss);
        };

        /** Środek rozpiętości winga; kolumna PA jak na wieży delay — obrót: przód = jak delay (−Z→widownia), boki = ±90° Y. */
        const wingMidEuler = new THREE.Euler(0, 0, 0);
        const spanDir = new THREE.Vector3(1, 0, 0);
        const ROT_SPEAKER_FRONT = Math.PI;

        const addSpeakerMid = (
            c,
            trussRotY,
            spanM,
            dy,
            dz,
            dx,
            isLeftCorner,
            wingKind
        ) => {
            wingMidEuler.set(0, trussRotY, 0);
            spanDir.set(1, 0, 0).applyEuler(wingMidEuler);
            const ox = c.x + dx;
            const oz = c.z + dz;
            const oy = y + dy;
            const midX = ox + spanDir.x * spanM * 0.5;
            const midZ = oz + spanDir.z * spanM * 0.5;
            const col = createPaDelayStyleSpeakerColumnGroup({
                isLeft: isLeftCorner,
                matSpeaker: this.matSpeaker,
                matSteel: this.matPaSteel,
                speakersOnly: true
            });
            col.position.set(
                midX,
                oy - PA_ROOF_SPEAKER_TRUSS_ATTACH_DOWN_M,
                midZ
            );
            let rotW = ROT_SPEAKER_FRONT;
            if (wingKind === 'side') {
                rotW = isLeftCorner
                    ? ROT_SPEAKER_FRONT - Math.PI / 2
                    : ROT_SPEAKER_FRONT + Math.PI / 2;
            }
            col.rotation.y = rotW;
            col.name = `PaRoofSpeakerMid_${c.label}_${wingKind}`;
            col.traverse((o) => {
                if (o.isMesh) {
                    o.castShadow = false;
                    o.receiveShadow = false;
                }
            });
            this.group.add(col);
        };

        const doSides = mode === 'sides' || mode === 'both';
        const doFront = mode === 'front' || mode === 'both';

        corners.forEach((c) => {
            const isFL = c.label === 'FL';
            if (doSides) {
                if (isFL) {
                    addTruss(
                        c.x,
                        c.z,
                        Math.PI,
                        sideWingSpanM,
                        sideWingDy,
                        0,
                        sideWingDxLeft
                    );
                    addSpeakerMid(
                        c,
                        Math.PI,
                        sideWingSpanM,
                        sideWingDy,
                        0,
                        sideWingDxLeft,
                        true,
                        'side'
                    );
                } else {
                    addTruss(
                        c.x,
                        c.z,
                        0,
                        sideWingSpanM,
                        sideWingDy,
                        0,
                        sideWingDxRight
                    );
                    addSpeakerMid(
                        c,
                        0,
                        sideWingSpanM,
                        sideWingDy,
                        0,
                        sideWingDxRight,
                        false,
                        'side'
                    );
                }
            }
            if (doFront) {
                addTruss(
                    c.x,
                    c.z,
                    -Math.PI / 2,
                    frontWingSpanM,
                    frontWingDy,
                    frontWingDz
                );
                addSpeakerMid(
                    c,
                    -Math.PI / 2,
                    frontWingSpanM,
                    frontWingDy,
                    frontWingDz,
                    0,
                    isFL,
                    'front'
                );
            }
        });
    }

    /** Wysokość podstawy słupa (świat) do kotwiczenia linii koperty. */
    _getEnvelopeFootY() {
        return 0.36;
    }

    /**
     * Linie koperty: obwiednia (gridY) → podstawa słupa; X na lewej, prawej i **tylnej** ścianie.
     * Przód (do widowni) = +Z; tył sceny = −Z — krzyż na płaszczyźnie z = −D/2, nie na przodzie.
     */
    _addEnvelopeCrossLines(W, D, gridY) {
        const yTop = gridY;
        const yBot = this._getEnvelopeFootY();
        const hx = W / 2;
        const hz = D / 2;

        const positions = new Float32Array([
            // Lewa (x = −hx): krzyż między rogami z = −hz (tył) i z = +hz (przód)
            -hx, yTop, -hz, -hx, yBot, hz,
            -hx, yTop, hz, -hx, yBot, -hz,
            // Prawa (x = +hx)
            hx, yTop, -hz, hx, yBot, hz,
            hx, yTop, hz, hx, yBot, -hz,
            // Tylna ściana (z = −hz), bez krzyża na z = +hz (przód)
            -hx, yTop, -hz, hx, yBot, -hz,
            hx, yTop, -hz, -hx, yBot, -hz
        ]);

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.LineBasicMaterial({ color: 0x888888 });
        const lines = new THREE.LineSegments(geo, mat);
        lines.name = 'EnvelopeCrossLines';
        this.group.add(lines);
    }

    _buildTowerAt(x, z, gridLevelY) {
        const tGrp = new THREE.Group();
        const baseLift = 0.36;
        tGrp.position.set(x, baseLift, z);

        tGrp.add(this.parts.createBase());

        let currentH = 0.05; 

        // 1. Element 60cm
        const startSegLen = 0.6;
        const segStart = this.parts.createMast(startSegLen);
        segStart.rotation.z = Math.PI / 2;
        segStart.position.y = currentH; 
        tGrp.add(segStart);
        currentH += startSegLen;

        // 2. Odcinek 4m
        const seg4m_1 = this.parts.createMast(4.0);
        seg4m_1.rotation.z = Math.PI / 2;
        seg4m_1.position.y = currentH; 
        tGrp.add(seg4m_1);
        currentH += 4.0;

        // 3. Odcinek 4m
        const seg4m_2 = this.parts.createMast(4.0);
        seg4m_2.rotation.z = Math.PI / 2;
        seg4m_2.position.y = currentH; 
        tGrp.add(seg4m_2);
        currentH += 4.0;

        // C. Wózek (obniżony o 30 cm łącznie)
        const sleeve = this.parts.createSleeve();
        sleeve.position.y = gridLevelY - 0.60; 
        tGrp.add(sleeve);

        // D. Top
        const top = this.parts.createTop();
        top.position.y = currentH; 
        tGrp.add(top);

        this.group.add(tGrp);
    }

    /**
     * Pion siatki w układzie roofGrp (oś Y: 0 = obwiednia).
     * @param {number} gridWorldY – poziom obwiedni w świecie
     */
    _getScrimVerticalInRoofLocal(gridWorldY) {
        const scrimH = gridWorldY - 0.20;
        const scrimY = -gridWorldY + scrimH / 2;
        return { height: scrimH, centerY: scrimY };
    }

    _buildRoofStructure(
        W,
        D,
        y,
        showCanopy,
        showScrim = false,
        addBallast = false,
        omitRidgeMetalBases = false,
        config = {}
    ) {
        const roofGrp = new THREE.Group();
        roofGrp.position.y = y;

        const sleeveSize = 0.55; 
        const spanX = W - sleeveSize;
        const spanZ = D - sleeveSize;

        // --- GRID (OBWIEDNIA) ---
        const beamFront = this.parts.createMainTruss(spanX);
        beamFront.position.set(-spanX / 2, 0, -D/2); 
        roofGrp.add(beamFront);

        const beamBack = beamFront.clone();
        beamBack.position.set(-spanX / 2, 0, D/2); 
        roofGrp.add(beamBack);

        const beamLeft = this.parts.createMainTruss(spanZ);
        beamLeft.rotation.y = Math.PI / 2;
        beamLeft.position.set(-W/2, 0, spanZ / 2);
        roofGrp.add(beamLeft);

        const beamRight = beamLeft.clone();
        beamRight.position.set(W/2, 0, spanZ / 2);
        roofGrp.add(beamRight);

        // --- SIATKI (standard) / kotary (ground support): to samo pole hasScrim w konfiguratorze ---
        const riserCountRaw = parseInt(
            String(config.riserCount ?? config.RiserCount ?? 0),
            10
        );
        const hasRisers = Number.isFinite(riserCountRaw) && riserCountRaw > 0;
        const riserSide = String(
            config.riserSide ?? config.RiserSide ?? 'left'
        )
            .toLowerCase()
            .trim();
        const prolyteVariant = String(
            config.prolyteVariant ??
                config.ProlyteVariant ??
                config.variant ??
                'standard'
        )
            .toLowerCase()
            .trim();
        const cutLeft = hasRisers && (riserSide === 'left' || riserSide === 'both');
        const cutRight = hasRisers && (riserSide === 'right' || riserSide === 'both');
        const stageFloorY = parseFloat(config.stageHeight ?? config.StageHeight) || 1.5;
        const isLayherBaseVariant = prolyteVariant === 'layher_base';
        /**
         * Pionowy offset siatki w roofGrp. Standard/frame: 0 (dół wg {@link _getScrimVerticalInRoofLocal} → grunt).
         * Layher na bazach: {@link MPTLayherBase._getScrimVerticalInRoofLocal} już liczy wysokość do góry płyty — nie dodajemy stageHeight (powodowało ~1 m „latania” nad deską).
         */
        const SCRIM_BASE_FROM_STAGE_FLOOR_Y_M = 0;
        /** Odniesienie „dna” przy liczeniu głębokości wcięcia (standard / ground): grunt. */
        const scrimBottomWorldForCutStandard = 0;
        const SCRIM_TOP_EXTRA_UP_M = 0.0;
        const SCRIM_TRIM_BOTTOM_M = 0.0;
        const leftYOffset = 0.0;
        const rightYOffset = 0.0;
        const REAR_SCRIM_LIFT_Y_M = 0.0;
        const { height: scrimHPre, centerY: scrimYPre } =
            this._getScrimVerticalInRoofLocal(y);
        const scrimHEffPre = scrimHPre + SCRIM_TOP_EXTRA_UP_M;
        /** Stałe okno wcięcia na bazach; standard / ground: głębokość = wysokość dachu Keder rejzera względem „dna” siatki (śledzi podniesienie sceny). */
        const LAYHER_BASE_SIDE_SCRIM_CUT_FIXED_M = 2.5;
        let PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M = 0;
        if (hasRisers) {
            if (isLayherBaseVariant) {
                PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M = LAYHER_BASE_SIDE_SCRIM_CUT_FIXED_M;
            } else {
                const topR = getLayherTopRosetteLevelY(stageFloorY);
                const roofBaseY = topR + 0.01;
                const { scrimFrontH, scrimBackH } =
                    getKederRoofScrimHeightsAboveRoofOrigin();
                const riserRoofTopWorldY =
                    roofBaseY + Math.max(scrimFrontH, scrimBackH);
                const rawCut = riserRoofTopWorldY - scrimBottomWorldForCutStandard;
                PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M = Math.max(
                    0,
                    Math.min(rawCut, scrimHEffPre - 0.08)
                );
            }
        }

        // Zakres Z styku rejzera ze sceną (jak w StageFloorSystem._planStageRisers):
        // wycinamy tylko "okno" styku, a nie całą głębokość bocznej siatki.
        const STAGE_RISER_SHIFT_BACK_NARROW_ALONG_Z_M = 2.6;
        const STAGE_RISER_EXTRA_BACK_NARROW_6M_M = 0.05;
        const STAGE_RISER_SHIFT_BACK_WIDE_ALONG_Z_M = 1.6;
        const STAGE_RISER_SHIFT_FORWARD_FINE_M = 0.05;
        const STAGE_RISER_FORWARD_ONLY_NARROW_621_M = 2.07;
        const STAGE_RISER_WIDE_WIDTH_THRESHOLD_M = 7.5;
        const rw = parseFloat(config.riserWidth ?? config.RiserWidth);
        const alongZ = Number.isFinite(rw) && rw > 0 ? rw : 6.21;
        const shiftBackM =
            alongZ >= STAGE_RISER_WIDE_WIDTH_THRESHOLD_M
                ? STAGE_RISER_SHIFT_BACK_WIDE_ALONG_Z_M
                : STAGE_RISER_SHIFT_BACK_NARROW_ALONG_Z_M +
                  STAGE_RISER_EXTRA_BACK_NARROW_6M_M;
        let gz = -shiftBackM + STAGE_RISER_SHIFT_FORWARD_FINE_M;
        if (alongZ < STAGE_RISER_WIDE_WIDTH_THRESHOLD_M) {
            gz += STAGE_RISER_FORWARD_ONLY_NARROW_621_M;
        }
        const riserZMin = gz - alongZ / 2;
        const riserZMax = gz + alongZ / 2;

        const makeSidePanel = (
            len,
            height,
            cutBottom,
            cutZMin,
            cutZMax,
            material,
            baseTrimBottom = 0
        ) => {
            const panelH = Math.max(0.05, height);
            const baseBottom = Math.max(0, Math.min(baseTrimBottom, panelH - 0.05));
            const cutH = Math.max(0, Math.min(cutBottom, Math.max(0, panelH - 0.05)));
            const halfLen = len / 2;
            const n1 = Math.max(-halfLen, Math.min(halfLen, cutZMin));
            const n2 = Math.max(-halfLen, Math.min(halfLen, cutZMax));
            if (cutH <= 0 || !(n2 - n1 > 0.05)) {
                const m = new THREE.Mesh(
                    new THREE.PlaneGeometry(len, Math.max(0.05, panelH - baseBottom)),
                    material
                );
                m.position.y += baseBottom / 2;
                return m;
            }

            const shape = new THREE.Shape();
            shape.moveTo(-halfLen, baseBottom);
            shape.lineTo(-halfLen, panelH);
            shape.lineTo(halfLen, panelH);
            shape.lineTo(halfLen, baseBottom);
            shape.lineTo(n2, baseBottom);
            shape.lineTo(n2, baseBottom + cutH);
            shape.lineTo(n1, baseBottom + cutH);
            shape.lineTo(n1, baseBottom);
            shape.closePath();
            return new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
        };
        if (this._groundSupportRoof && showScrim) {
            const scrimOffset = 0.02;
            const scrimHEff = scrimHEffPre;
            const scrimYEff = scrimYPre + SCRIM_TOP_EXTRA_UP_M / 2;
            /**
             * Przy wycięciu: Shape ma Y lokalne [baseBottom, panelH] — ustawiamy rodzica tak,
             * by góra/dół zgadzały się z tylną PlaneGeometry (środek tyłu = scrimYEff).
             * Bez wycięcia: ta sama kotwica co tył (środek płaszczyzny w scrimYEff).
             */
            const sidePanelAlignLeftY = cutLeft ? -scrimHEff / 2 : 0;
            const sidePanelAlignRightY = cutRight ? -scrimHEff / 2 : 0;
            const scrimW = 12.0 - 0.40;
            const scrimD = 10.0 - 0.40;
            const zRearScrim = -D / 2 + scrimOffset - PROLYTE_SCRIM_REAR_BACK_M;
            const xLeftScrim = -W / 2 + scrimOffset - PROLYTE_SCRIM_SIDE_OUTWARD_M;
            const xRightScrim = W / 2 - scrimOffset + PROLYTE_SCRIM_SIDE_OUTWARD_M;
            const rearTarpH = Math.max(0.05, scrimHEff - SCRIM_TRIM_BOTTOM_M);
            const frontTarp = new THREE.Mesh(
                new THREE.PlaneGeometry(scrimW, rearTarpH),
                this.matBlackTarp
            );
            frontTarp.position.set(
                0,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    SCRIM_TRIM_BOTTOM_M / 2 +
                    REAR_SCRIM_LIFT_Y_M,
                zRearScrim
            );
            roofGrp.add(frontTarp);
            const leftTarp = makeSidePanel(
                scrimD,
                scrimHEff,
                cutLeft ? PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M : 0,
                riserZMin,
                riserZMax,
                this.matBlackTarp,
                SCRIM_TRIM_BOTTOM_M
            );
            leftTarp.position.set(
                xLeftScrim,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    leftYOffset +
                    sidePanelAlignLeftY,
                0
            );
            leftTarp.rotation.y = -Math.PI / 2;
            roofGrp.add(leftTarp);
            const rightTarp = makeSidePanel(
                scrimD,
                scrimHEff,
                cutRight ? PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M : 0,
                riserZMin,
                riserZMax,
                this.matBlackTarp,
                SCRIM_TRIM_BOTTOM_M
            );
            rightTarp.position.set(
                xRightScrim,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    rightYOffset +
                    sidePanelAlignRightY,
                0
            );
            rightTarp.rotation.y = -Math.PI / 2;
            roofGrp.add(rightTarp);
        } else if (!this._groundSupportRoof && showScrim) {
            const scrimOffset = 0.02;
            const scrimHEff = scrimHEffPre;
            const scrimYEff = scrimYPre + SCRIM_TOP_EXTRA_UP_M / 2;
            const sidePanelAlignLeftY = cutLeft ? -scrimHEff / 2 : 0;
            const sidePanelAlignRightY = cutRight ? -scrimHEff / 2 : 0;
            const scrimW = 12.0 - 0.40;
            const scrimD = 10.0 - 0.40;
            const zRearScrim = -D / 2 + scrimOffset - PROLYTE_SCRIM_REAR_BACK_M;
            const xLeftScrim = -W / 2 + scrimOffset - PROLYTE_SCRIM_SIDE_OUTWARD_M;
            const xRightScrim = W / 2 - scrimOffset + PROLYTE_SCRIM_SIDE_OUTWARD_M;
            const rearScrimH = Math.max(0.05, scrimHEff - SCRIM_TRIM_BOTTOM_M);
            const frontScrim = new THREE.Mesh(
                new THREE.PlaneGeometry(scrimW, rearScrimH),
                this.matScrim
            );
            frontScrim.position.set(
                0,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    SCRIM_TRIM_BOTTOM_M / 2 +
                    REAR_SCRIM_LIFT_Y_M,
                zRearScrim
            );
            roofGrp.add(frontScrim);
            const leftScrim = makeSidePanel(
                scrimD,
                scrimHEff,
                cutLeft ? PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M : 0,
                riserZMin,
                riserZMax,
                this.matScrim,
                SCRIM_TRIM_BOTTOM_M
            );
            leftScrim.position.set(
                xLeftScrim,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    leftYOffset +
                    sidePanelAlignLeftY,
                0
            );
            leftScrim.rotation.y = -Math.PI / 2;
            roofGrp.add(leftScrim);
            const rightScrim = makeSidePanel(
                scrimD,
                scrimHEff,
                cutRight ? PROLYTE_SIDE_SCRIM_BOTTOM_CUT_M : 0,
                riserZMin,
                riserZMax,
                this.matScrim,
                SCRIM_TRIM_BOTTOM_M
            );
            rightScrim.position.set(
                xRightScrim,
                scrimYEff +
                    SCRIM_BASE_FROM_STAGE_FLOOR_Y_M +
                    rightYOffset +
                    sidePanelAlignRightY,
                0
            );
            rightScrim.rotation.y = -Math.PI / 2;
            roofGrp.add(rightScrim);
        }

        // --- MAUSERY (balasty) przy narożnikach obwiedni ---
        if (addBallast) {
            const matBallast = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.2 });
            const ballastGeo = new THREE.BoxGeometry(0.25, 0.15, 0.25);
            const corners = [
                [-spanX/2, 0, -D/2], [spanX/2, 0, -D/2],
                [-spanX/2, 0, D/2], [spanX/2, 0, D/2]
            ];
            corners.forEach(pos => {
                const b = new THREE.Mesh(ballastGeo, matBallast);
                b.position.set(pos[0], pos[1], pos[2]);
                roofGrp.add(b);
            });
        }

        if (!this._groundSupportRoof) {
            // --- KALENICA (Ridge) ---
            const trussSize = 0.39;
            const ridgeRise = 1.8;

            const ridgeAsmOpts = omitRidgeMetalBases ? { omitBottomFoot: true } : undefined;
            const supportFront = this.parts.createRidgeAssembly(ridgeRise, ridgeAsmOpts);
            supportFront.position.set(0, trussSize / 2, -D / 2);
            roofGrp.add(supportFront);

            const supportBack = this.parts.createRidgeAssembly(ridgeRise, ridgeAsmOpts);
            supportBack.position.set(0, trussSize / 2, D / 2);
            supportBack.rotation.y = Math.PI;
            roofGrp.add(supportBack);

            // --- BELKI KALENICOWE ---
            const ridgeLen = 9.4;
            const ridgeStartZ = D / 2 - 0.30;

            const ridgeY = ridgeRise + trussSize - 0.60;

            // 1. Górna kalenica
            const ridgeBeam = this.parts.createMainTruss(ridgeLen);
            ridgeBeam.rotation.y = Math.PI / 2;
            ridgeBeam.position.set(0, ridgeY, ridgeStartZ);
            roofGrp.add(ridgeBeam);

            // 2. Dolna kalenica
            const ridgeBeamBot = this.parts.createMainTruss(ridgeLen);
            ridgeBeamBot.rotation.y = Math.PI / 2;
            ridgeBeamBot.position.set(0, ridgeY - 1.59, ridgeStartZ);
            roofGrp.add(ridgeBeamBot);

            // Obliczamy koniec kalenicy
            const ridgeTipZ = ridgeStartZ - ridgeLen;

            // --- KROKWIE (RAFTERS) ---
            const dropOffset = 0.79;

            // StartY (przy kalenicy)
            const startY = ridgeY - dropOffset;

            // EndY (przy obwiedni)
            const endY = ((0.20 + 0.12) - dropOffset);

            const dy = startY - endY;
            const dx = W / 2;

            const baseAngle = Math.atan2(dy, dx);
            const geoLen = Math.sqrt(dx * dx + dy * dy);

            const extraAngle = 3 * (Math.PI / 180);
            const finalRoofAngle = baseAngle + extraAngle;

            const rafterLen = geoLen - 0.37;
            const midY = endY + dy / 2;

            const rafterPositions = [
                D / 2, 2.5, 0.0, -2.5, -D / 2
            ];

            const swappedX = 5.75;

            rafterPositions.forEach(zPos => {
                // LEWA KROKIEW
                const rafL = this.parts.createRafter(rafterLen);
                rafL.position.set(swappedX, midY, zPos);
                rafL.rotation.z = Math.PI - finalRoofAngle;
                roofGrp.add(rafL);

                // PRAWA KROKIEW
                const rafR = this.parts.createRafter(rafterLen);
                rafR.position.set(-swappedX, midY, zPos);
                rafR.rotation.z = finalRoofAngle;
                rafR.rotateX(Math.PI);
                roofGrp.add(rafR);
            });

            // --- PLANDEKA ---
            if (showCanopy) {
                this._createCutoutCanopy(roofGrp, W, D, startY, finalRoofAngle, ridgeTipZ);
            }
        }

        roofGrp.traverse((o) => {
            if (o.castShadow !== undefined) o.castShadow = false;
            if (o.receiveShadow !== undefined) o.receiveShadow = false;
        });

        this.group.add(roofGrp);
    }

    _createCutoutCanopy(group, W, D, peakY, roofAngle, tipZ) {
        const canopyGroup = new THREE.Group();
        const overhangZ = 0.05;
        const overhangX = 0.05;
        const halfW = W / 2;
        const flatWidth = halfW + overhangX;
        const slopeWidth = flatWidth / Math.cos(roofAngle);
        const totalDepth = D + (2 * overhangZ);
        const halfSlopeWidth = slopeWidth / 2;
        const eaveY = peakY - (flatWidth * Math.tan(roofAngle));
        const eaveHeight = peakY - (flatWidth * Math.tan(roofAngle));

        const stripWidth = 0.5;
        const innerSlopeX = (stripWidth / 2) / Math.cos(roofAngle);
        const cutoutSize = 0.55;
        const cs = cutoutSize / 2;
        const holeSlopeX = (W / 2) / Math.cos(roofAngle);
        const holeZ_Front = overhangZ;
        const holeZ_Back = overhangZ + D;
        const cornerHoleSize = 0.5;
        const ch = cornerHoleSize / 2;
        const sideDropLen = 0.50;
        const cornerCut = 0.35;
        const slopeExtension = 0.40 / Math.sin(roofAngle);

        const addHoleToShape = (shape, hx, hz, halfSize = cs) => {
            const hole = new THREE.Path();
            hole.moveTo(hx - halfSize, hz - halfSize);
            hole.lineTo(hx + halfSize, hz - halfSize);
            hole.lineTo(hx + halfSize, hz + halfSize);
            hole.lineTo(hx - halfSize, hz + halfSize);
            hole.closePath();
            shape.holes.push(hole);
        };
        const cornerHoleHalf = 0.25;

        // 1. Połacie dachu – wydłużone przód–tył o 10 cm, podniesione o 10 cm; lewa (od przodu sceny) przesunięta w prawo o 3 m
        const slopeDepth = totalDepth + 0.44;
        const slopeExtensionSide = 5.0 / Math.cos(roofAngle);
        const slopeShorten = 3.0 / Math.cos(roofAngle);
        const slopeRun = halfSlopeWidth - innerSlopeX + slopeExtension + slopeExtensionSide - slopeShorten;
        const slopeShorten5 = 0.05 / Math.cos(roofAngle);
        const leftSlopeEndX = innerSlopeX + slopeRun - slopeShorten5;
        const rightSlopeStartX = halfSlopeWidth;
        const rightSlopeEndX = halfSlopeWidth + slopeRun - slopeShorten5;
        const leftSlopeDepth = slopeDepth - 0.01;
        const leftSlopeEndXExt = leftSlopeEndX + 0.02;
        const rightSlopeEndXExt = rightSlopeEndX + 0.02;
        const createShapeForSide = (isLeft) => {
            const shape = new THREE.Shape();
            if (isLeft) {
                shape.moveTo(innerSlopeX, 0);
                shape.lineTo(leftSlopeEndXExt, 0);
                shape.lineTo(leftSlopeEndXExt, leftSlopeDepth);
                shape.lineTo(innerSlopeX, leftSlopeDepth);
                shape.lineTo(innerSlopeX, 0);
                addHoleToShape(shape, leftSlopeEndXExt - cornerHoleHalf, cornerHoleHalf, cornerHoleHalf);
                addHoleToShape(shape, leftSlopeEndXExt - cornerHoleHalf, leftSlopeDepth - cornerHoleHalf, cornerHoleHalf);
            } else {
                shape.moveTo(rightSlopeStartX, 0);
                shape.lineTo(rightSlopeEndXExt, 0);
                shape.lineTo(rightSlopeEndXExt, slopeDepth);
                shape.lineTo(rightSlopeStartX, slopeDepth);
                shape.lineTo(rightSlopeStartX, 0);
                addHoleToShape(shape, rightSlopeEndXExt - cornerHoleHalf, cornerHoleHalf, cornerHoleHalf);
                addHoleToShape(shape, rightSlopeEndXExt - cornerHoleHalf, slopeDepth - cornerHoleHalf, cornerHoleHalf);
            }
            return new THREE.ShapeGeometry(shape);
        };

        const leftGeometry = createShapeForSide(true);
        const rightGeometry = createShapeForSide(false);

        const createSide = (isLeft) => {
            const sideGrp = new THREE.Group();
            const geometry = isLeft ? leftGeometry : rightGeometry;
            const mesh = new THREE.Mesh(geometry, this.matCanopy);
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            if (!isLeft) mesh.scale.z = -1; // zewnętrzna strona na zewnątrz (prawy pasek)
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.z = -(D / 2 + overhangZ) + 5.59;
            const slopeContainer = new THREE.Group();
            slopeContainer.add(mesh);
            if (isLeft) slopeContainer.rotation.z = Math.PI + roofAngle;
            else slopeContainer.rotation.z = -roofAngle;
            slopeContainer.position.y = isLeft ? peakY + 0.55 : peakY + 1.30;
            slopeContainer.position.x = isLeft ? 0.25 : -3.03;
            sideGrp.add(slopeContainer);

            // Zwis boczny – skrócony o 55 cm; przy zewnętrznej obwiedni (w bok 20 cm), przesunięty 5 cm do tyłu
            const skirtLength = totalDepth - 0.55;
            const skirtGeo = new THREE.PlaneGeometry(skirtLength, sideDropLen);
            const skirtMesh = new THREE.Mesh(skirtGeo, this.matCanopy);
            skirtMesh.castShadow = false;
            skirtMesh.receiveShadow = false;
            const skirtOutset = 0.20;
            const skirtX = isLeft ? -flatWidth - skirtOutset + 0.02 : flatWidth + skirtOutset - 0.02;
            const skirtY = eaveHeight - sideDropLen / 2 + 0.44;
            skirtMesh.position.set(skirtX, skirtY, -4.70);
            skirtMesh.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
            sideGrp.add(skirtMesh);
            return sideGrp;
        };

        canopyGroup.add(createSide(false));
        canopyGroup.add(createSide(true));

        // 3. Trójkąty przód/tył – kąt górny jak wcześniej; przy wózku pionowe obcięcie (bez szpikulca wchodzącego w wózek)
        const triangleHeight = peakY - eaveY;
        const triangleBaseY = eaveY - 0.10;
        const triangleHalfAngleRad = Math.atan((halfW * 1.15) / triangleHeight) - (1 * Math.PI / 180);
        const triangleWidthFull = triangleHeight * Math.tan(triangleHalfAngleRad);
        const cutAtWozek = halfW;
        const yAtCut = peakY + (triangleBaseY - peakY) * (cutAtWozek / triangleWidthFull);
        const createEndTriangle = (zLocalPos, zOffsetBack = 0, zOffsetExtra = 0, rotateY180 = false, flipOuterFace = false) => {
            const shapeEnd = new THREE.Shape();
            shapeEnd.moveTo(0, peakY);
            shapeEnd.lineTo(cutAtWozek, yAtCut);
            shapeEnd.lineTo(cutAtWozek, triangleBaseY);
            shapeEnd.lineTo(cutAtWozek - cornerCut, triangleBaseY);
            shapeEnd.lineTo(cutAtWozek - cornerCut, triangleBaseY - cornerCut);
            shapeEnd.lineTo(-cutAtWozek + cornerCut, triangleBaseY - cornerCut);
            shapeEnd.lineTo(-cutAtWozek + cornerCut, triangleBaseY);
            shapeEnd.lineTo(-cutAtWozek, triangleBaseY);
            shapeEnd.lineTo(-cutAtWozek, yAtCut);
            shapeEnd.lineTo(0, peakY);
            const endGeo = new THREE.ShapeGeometry(shapeEnd);
            const wallGrp = new THREE.Group();
            const meshR = new THREE.Mesh(endGeo, this.matCanopy);
            meshR.castShadow = false;
            meshR.receiveShadow = false;
            wallGrp.add(meshR);
            const meshL = new THREE.Mesh(endGeo, this.matCanopy);
            meshL.scale.x = -1;
            meshL.castShadow = false;
            meshL.receiveShadow = false;
            wallGrp.add(meshL);
            wallGrp.position.set(0, 0.49, zLocalPos - 4.95 + zOffsetBack + zOffsetExtra);
            if (rotateY180) wallGrp.rotation.y = Math.PI;
            if (flipOuterFace) wallGrp.scale.z = -1; // zewnętrzna strona na zewnątrz
            canopyGroup.add(wallGrp);
        };

        createEndTriangle(D / 2 + overhangZ, 0.44, 0, true, false);
        createEndTriangle(-(D / 2 + overhangZ), 0, 0.01, false, true);

        const zOffset = 10.0;
        const forwardOffset = 10.0;
        const yOffset = 0.40;
        canopyGroup.position.z = tipZ + zOffset - forwardOffset;
        canopyGroup.position.y += 0.20 + yOffset;
        canopyGroup.rotation.y = Math.PI;
        group.add(canopyGroup);
    }
}