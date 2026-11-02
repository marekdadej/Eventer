import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ProlyteMPT } from './ProlyteMPT.js?v=layher-base-scrim-top-below-outline-20260418';
import { StageFloorSystem } from './StageFloorSystem.js?v=stage-height-fix-20260605';
import { CatwalkSystem, computeCatwalkForwardExtent } from './CatwalkSystem.js?v=catwalk-island-fix-20260516b';
import { FohSystem } from './FohSystem.js?v=stage-height-fix-20260605';
import { BramaSystem } from './BramaSystem.js?v=brama-initial-20260401';
// ?v= wymusza nowe pobranie modułu (importy względne bez query często z cache); podbij po większych zmianach dachu Layher.
import { LayherRoof } from './layher/LayherRoof.js?v=layher-roof-stage-yaw-20260418';
import {
    AlustageRoof,
    getAlustageStageDimensions
} from './AlustageRoof.js?v=alustage-roof-20260516';
import { classifyTelebimMediaUrl } from './prolyte/ProlyteRigExtras.js';
import {
    createSharedTelebimVideoSession,
    createSharedTelebimImageSession
} from './TelebimMediaSync.js';
import {
    StageFrontPaTowerSystem,
    PROLYTE_STANDARD_ROOF_W_M,
    PROLYTE_STANDARD_ROOF_D_M,
    snapStageFrontTowerWidthM,
    computeStageFrontTowerGridY
} from './StageFrontPaTowerSystem.js?v=stage-height-fix-20260605';

/** Opóźnienie między klatkami — stabilny zrzut WebGL. */
function waitFrames(n = 2) {
    return new Promise((resolve) => {
        let c = 0;
        const step = () => {
            c++;
            if (c >= n) resolve();
            else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}

/**
 * Odległość środka obiektu od kamery, by sfera o promieniu r zmieściła się w kadrze (FOV + aspect).
 */
function distanceForSphereInView(fovDeg, aspect, radius, margin = 1.22) {
    const vHalf = THREE.MathUtils.degToRad(fovDeg) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const r = Math.max(radius, 0.5) * margin;
    const dV = r / Math.sin(vHalf);
    const dH = r / Math.sin(hHalf);
    return Math.max(dV, dH, 1.5);
}

/** Obniżenie grupy dachu Layher względem wysokości sceny (m); mniejsza wartość = dach wyżej (było 0,25; −0,1 = podniesienie o 10 cm). */
const LAYHER_ROOF_LOWER_M = 0.15;

let app = null;

const RENDER_SETTINGS = {
    antialias: true,
    shadowMapType: THREE.PCFSoftShadowMap,
    outputColorSpace: THREE.SRGBColorSpace,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.2,
    clearColor: 0xe0e0e0 
};

class App3D {
    constructor(containerId) {
        /** @type {ReturnType<createSharedTelebimVideoSession> | null} */
        this._telebimSharedVideoSession = null;
        /** @type {ReturnType<createSharedTelebimImageSession> | null} */
        this._telebimSharedImageSession = null;
        this.container = document.getElementById(containerId);
        if (!this.container) throw new Error(`Container ${containerId} not found`);

        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight;

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.lights = {};
        this.ground = null;
        this.grid = null;

        this.systems = {
            floor: null,
            catwalk: null,
            roof: null,
            stageFrontTowers: null,
            foh: null,
            brama: null
        };

        this.currentEnv = 'mono';

        this.init();
        this.animate();
    }

    init() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, this.width / this.height, 0.1, 1000);
        this.camera.position.set(30, 20, 40);

        this.renderer = new THREE.WebGLRenderer({ 
            antialias: RENDER_SETTINGS.antialias, 
            preserveDrawingBuffer: true,
            alpha: true
        });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = false;
        this.renderer.shadowMap.type = RENDER_SETTINGS.shadowMapType;
        this.renderer.outputColorSpace = RENDER_SETTINGS.outputColorSpace;
        this.renderer.toneMapping = RENDER_SETTINGS.toneMapping;
        this.renderer.toneMappingExposure = RENDER_SETTINGS.toneMappingExposure;

        this.container.innerHTML = '';
        this.container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.minDistance = 5;
        this.controls.maxDistance = 300;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.05;

        this.setupEnvironment('mono');

        this.resizeObserver = new ResizeObserver(() => this.onResize());
        this.resizeObserver.observe(this.container);
    }

    setupEnvironment(mode = 'mono') {
        this.currentEnv = mode;

        if (this.ground) {
            this.scene.remove(this.ground);
            if (this.ground.geometry) this.ground.geometry.dispose();
            if (this.ground.material) this.ground.material.dispose();
            this.ground = null;
        }
        if (this.grid) {
            this.scene.remove(this.grid);
            this.grid = null;
        }
        
        if (this.lights.hemi) this.scene.remove(this.lights.hemi);
        if (this.lights.dir) this.scene.remove(this.lights.dir);

        const planeGeo = new THREE.PlaneGeometry(400, 400);

        if (mode === 'natural') {
            this.scene.background = new THREE.Color(0x87ceeb);
            this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.0015);

            const groundMat = new THREE.MeshStandardMaterial({
                color: 0x228940,
                roughness: 0.9,
                metalness: 0.0
            });
            this.ground = new THREE.Mesh(planeGeo, groundMat);
            this.ground.rotation.x = -Math.PI / 2;
            this.ground.position.y = -0.01;
            this.ground.receiveShadow = false;
            this.scene.add(this.ground);

            const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
            this.scene.add(hemi);
            this.lights.hemi = hemi;

            const dir = new THREE.DirectionalLight(0xffeebb, 2.5);
            dir.position.set(60, 100, 60);
            dir.castShadow = false;
            this.scene.add(dir);
            this.lights.dir = dir;

        } else {
            this.scene.background = new THREE.Color(RENDER_SETTINGS.clearColor);
            this.scene.fog = new THREE.Fog(RENDER_SETTINGS.clearColor, 30, 200);

            const groundMat = new THREE.MeshStandardMaterial({
                color: 0xdddddd,
                roughness: 0.8,
                metalness: 0.1
            });
            this.ground = new THREE.Mesh(planeGeo, groundMat);
            this.ground.rotation.x = -Math.PI / 2;
            this.ground.position.y = -0.01;
            this.ground.receiveShadow = false;
            this.scene.add(this.ground);

            this.grid = new THREE.GridHelper(200, 100, 0x888888, 0xbbbbbb);
            this.grid.position.y = 0.01;
            this.scene.add(this.grid);

            const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
            this.scene.add(hemi);
            this.lights.hemi = hemi;

            const dir = new THREE.DirectionalLight(0xffdfba, 1.5);
            dir.position.set(30, 50, 20);
            dir.castShadow = false;
            this.scene.add(dir);
            this.lights.dir = dir;
        }
    }

    resetSystems() {
        Object.values(this.systems).forEach(system => {
            if (system) {
                if (typeof system.clear === 'function') system.clear();
                if (system.group) this.scene.remove(system.group);
            }
        });
        this.systems = {
            floor: null,
            catwalk: null,
            roof: null,
            stageFrontTowers: null,
            foh: null,
            sobel: null,
            brama: null
        };
    }

    updateScene(data) {
        this.resetSystems();

        if (this._telebimSharedVideoSession) {
            this._telebimSharedVideoSession.dispose();
            this._telebimSharedVideoSession = null;
        }
        if (this._telebimSharedImageSession) {
            this._telebimSharedImageSession.dispose();
            this._telebimSharedImageSession = null;
        }

        const getVal = (key) => {
            return data[key] !== undefined ? data[key] : data[key.charAt(0).toLowerCase() + key.slice(1)];
        };

        const getBool = (key) => {
            const truthy = (v) =>
                v === true || v === 'true' || v === 'on' || v === 'True';
            let val = getVal(key);
            if (truthy(val)) return true;
            const alt =
                key.charAt(0).toLowerCase() === key.charAt(0)
                    ? key.charAt(0).toUpperCase() + key.slice(1)
                    : key.charAt(0).toLowerCase() + key.slice(1);
            if (alt !== key) {
                val = getVal(alt);
                if (truthy(val)) return true;
            }
            return false;
        };

        const mainType = getVal('MainType') || 'stageWithRoof';

        const env = getVal('EnvMode') || 'mono';
        if (env !== this.currentEnv) {
            this.setupEnvironment(env);
        }

        const stageHeightRaw = parseFloat(
            getVal('StageHeight') ?? getVal('stageHeight')
        );
        const stageConfig = {
            width: parseFloat(getVal('StageWidth')) || 12.42,
            depth: parseFloat(getVal('StageDepth')) || 10.35,
            height: Number.isFinite(stageHeightRaw) ? stageHeightRaw : 1.5,
            floorType: String(getVal('FloorType') || getVal('floorType') || 'layher').toLowerCase().trim(),
            showStageMannequins:
                getBool('showStageMannequins') ||
                getBool('ShowStageMannequins'),
            riserCount: (() => {
                const raw = getVal('RiserCount') ?? getVal('riserCount');
                const n = parseInt(String(raw ?? '0'), 10);
                return Number.isFinite(n) ? n : 0;
            })(),
            riserSide: (
                getVal('RiserSide') ??
                getVal('riserSide') ??
                'left'
            )
                .toString()
                .trim(),
            riserWidth: parseFloat(
                getVal('RiserWidth') ?? getVal('riserWidth')
            ),
            riserDepth: parseFloat(
                getVal('RiserDepth') ?? getVal('riserDepth')
            ),
            riserWallGrid:
                getBool('riserWallGrid') || getBool('RiserWallGrid'),
            disableRiserRoof:
                getBool('disableRiserRoof') || getBool('DisableRiserRoof'),
            includeRoof: getBool('IncludeRoof'),
            roofType: String(getVal('RoofType') || 'prolyte').toLowerCase().trim(),
            prolyteVariant: String(
                getVal('ProlyteVariant') || getVal('prolyteVariant') || 'standard'
            )
                .toLowerCase()
                .trim()
        };

        const roofTypeNorm = String(getVal('RoofType') || 'prolyte').toLowerCase().trim();
        const layherRoofActive =
            mainType === 'stageWithRoof' &&
            getBool('IncludeRoof') &&
            roofTypeNorm === 'layher';
        if (layherRoofActive) {
            stageConfig.riserCount = 0;
            stageConfig.riserWallGrid = false;
        }

        if (
            mainType === 'stageWithRoof' &&
            getBool('IncludeRoof') &&
            roofTypeNorm === 'alustage'
        ) {
            const aluDims = getAlustageStageDimensions(
                getVal('AlustageEnvelopeWidth') ?? getVal('alustageEnvelopeWidth'),
                getVal('AlustageVariant') ?? getVal('alustageVariant') ?? 'standard'
            );
            stageConfig.width = aluDims.width;
            stageConfig.depth = aluDims.depth;
        }

        if (stageConfig.riserCount > 0) {
            stageConfig.floorType = 'layher';
        }

        if (mainType === 'stageWithRoof' || mainType === 'stageNoRoof') {
            const includeRoof = mainType === 'stageWithRoof' && getBool('IncludeRoof');

            this.systems.floor = new StageFloorSystem(this.scene);
            this.systems.floor.build(stageConfig);

            const catwalkType = String(
                getVal('CatwalkType') ?? getVal('catwalkType') ?? 'none'
            )
                .toLowerCase()
                .trim();
            const catwalkConfig = {
                catwalkType,
                catwalkDepth:
                    parseFloat(getVal('CatwalkDepth') ?? getVal('catwalkDepth')) || 4.14,
                catwalkWidth:
                    parseFloat(getVal('CatwalkWidth') ?? getVal('catwalkWidth')) || 2.07,
                catwalkGap:
                    parseFloat(getVal('CatwalkGap') ?? getVal('catwalkGap')) || 2.07,
                catwalkAngleDeg:
                    parseFloat(getVal('CatwalkAngleDeg') ?? getVal('catwalkAngleDeg')) || 0,
                showCatwalkIsland:
                    getBool('ShowCatwalkIsland') || getBool('showCatwalkIsland')
            };
            const catwalkActive = catwalkType !== 'none';
            const catwalkForwardExtent = catwalkActive
                ? computeCatwalkForwardExtent(catwalkConfig)
                : 0;
            if (catwalkActive) {
                this.systems.catwalk = new CatwalkSystem(this.scene);
                this.systems.catwalk.build({
                    ...catwalkConfig,
                    stageDepth: stageConfig.depth,
                    stageWidth: stageConfig.width,
                    stageHeight: stageConfig.height
                });
            }

            const showTelebimFoh =
                getBool('showTelebim') || getBool('ShowTelebim');
            const telebimUrlGlobal = (
                getVal('telebimVideoUrl') ||
                getVal('TelebimVideoUrl') ||
                ''
            )
                .toString()
                .trim();
            const roofProlyteWithTelebimBeam =
                includeRoof &&
                (getVal('RoofType') || 'prolyte') === 'prolyte' &&
                (getBool('prolyteRigTelebimBeam') ||
                    getBool('ProlyteRigTelebimBeam'));
            const fohWithTower =
                !layherRoofActive &&
                getBool('includeFoh') &&
                (getBool('fohTower') || getBool('FohTower'));
            const showTelebimRoof = roofProlyteWithTelebimBeam;
            const showTelebimOnTower = fohWithTower && showTelebimFoh;
            const prolyteVariantForTowers = String(
                getVal('ProlyteVariant') || getVal('prolyteVariant') || 'standard'
            )
                .toLowerCase()
                .trim();
            const showStageFrontPaTowers =
                includeRoof &&
                !layherRoofActive &&
                String(getVal('RoofType') || 'prolyte').toLowerCase() === 'prolyte' &&
                (prolyteVariantForTowers === 'standard' ||
                    prolyteVariantForTowers === 'frame' ||
                    prolyteVariantForTowers === 'layher_base') &&
                (data.showStageFrontPaTowers === true ||
                    data.ShowStageFrontPaTowers === true ||
                    getBool('ShowStageFrontPaTowers') ||
                    getBool('showStageFrontPaTowers'));
            const showStageFrontTowerTelebim =
                showStageFrontPaTowers &&
                (data.showStageFrontTowerTelebim === true ||
                    data.ShowStageFrontTowerTelebim === true ||
                    getBool('showStageFrontTowerTelebim') ||
                    getBool('ShowStageFrontTowerTelebim'));
            const mediaCls = classifyTelebimMediaUrl(
                (showTelebimRoof ||
                    showTelebimOnTower ||
                    showStageFrontTowerTelebim) &&
                    telebimUrlGlobal
                    ? telebimUrlGlobal
                    : ''
            );
            const anyTelebimContextShown =
                showTelebimRoof ||
                showTelebimOnTower ||
                showStageFrontTowerTelebim;
            const useSharedTelebimMedia =
                anyTelebimContextShown &&
                !!telebimUrlGlobal &&
                (mediaCls.treatAsVideo || mediaCls.treatAsImage);
            if (useSharedTelebimMedia && mediaCls.treatAsVideo) {
                this._telebimSharedVideoSession =
                    createSharedTelebimVideoSession(telebimUrlGlobal);
            }
            if (useSharedTelebimMedia && mediaCls.treatAsImage) {
                this._telebimSharedImageSession =
                    createSharedTelebimImageSession(telebimUrlGlobal);
            }

            if (includeRoof) {
                const roofType = getVal('RoofType') || 'prolyte';

                const showScrim = data.hasScrim !== undefined 
                    ? (data.hasScrim === true || data.hasScrim === 'true')
                    : (
                        getBool('prolyteScrim') ||
                        getBool('layherScrim') ||
                        getBool('alustageScrim') ||
                        getBool('AlustageScrim')
                    );

                if (roofType === 'alustage') {
                    this.systems.roof = new AlustageRoof(this.scene);
                    const clearance = parseFloat(getVal('RoofClearance')) || 8.0;
                    this.systems.roof.build({
                        alustageVariant:
                            getVal('AlustageVariant') || getVal('alustageVariant') || 'standard',
                        alustageSuspensionMode:
                            getVal('AlustageSuspensionMode') ||
                            getVal('alustageSuspensionMode') ||
                            'partial',
                        alustageEnvelopeWidth:
                            parseFloat(
                                getVal('AlustageEnvelopeWidth') ??
                                    getVal('alustageEnvelopeWidth')
                            ) || 12.7,
                        roofClearance: clearance,
                        stageHeight: stageConfig.height,
                        stageWidth: stageConfig.width,
                        stageDepth: stageConfig.depth,
                        hasScrim: showScrim,
                        alustageScrim: showScrim
                    });
                } else if (roofType === 'prolyte') {
                    this.systems.roof = new ProlyteMPT(this.scene);
                    const prolyteVariant = getVal('ProlyteVariant') || 'standard';
                    const isLayherBase = prolyteVariant === 'layher_base';
                    const clearanceDefault = isLayherBase ? 8.0 : 7.0;
                    const clearance = prolyteVariant === 'standard' || prolyteVariant === 'frame'
                        ? 8.0
                        : isLayherBase
                            ? 8.0
                            : (parseFloat(getVal('RoofClearance')) || clearanceDefault);
                    const tvhRoof = getVal('telebimVideoUrl') || getVal('TelebimVideoUrl') || '';
                    this.systems.roof.build({
                        width: stageConfig.width + 2,
                        depth: stageConfig.depth + 2,
                        height: clearance,
                        roofClearance: clearance,
                        stageHeight: stageConfig.height,
                        stageWidth: stageConfig.width,
                        stageDepth: stageConfig.depth,
                        variant: prolyteVariant,
                        prolyteVariant,
                        showTelebim: showTelebimRoof,
                        hasScrim: showScrim,
                        addBallast: prolyteVariant === 'standard' || isLayherBase ? false : getBool('addBallast'),
                        paSpeakerWingMode: (() => {
                            let m = (
                                getVal('paSpeakerWingMode') ||
                                getVal('PaSpeakerWingMode') ||
                                'none'
                            )
                                .toString()
                                .toLowerCase()
                                .trim();
                            if (showStageFrontPaTowers) {
                                const towerPaOn =
                                    getBool('showStageFrontTowerPa') ||
                                    getBool('ShowStageFrontTowerPa');
                                if (towerPaOn) {
                                    m = 'none';
                                } else if (m === 'sides' || m === 'both') {
                                    m = 'none';
                                }
                            }
                            return m;
                        })(),
                        prolyteRigTelebimBeam: getBool('prolyteRigTelebimBeam') || getBool('ProlyteRigTelebimBeam'),
                        prolyteRigLightBeam1: getBool('prolyteRigLightBeam1') || getBool('ProlyteRigLightBeam1'),
                        prolyteRigLightBeam2: getBool('prolyteRigLightBeam2') || getBool('ProlyteRigLightBeam2'),
                        prolyteRigLightBeamFront:
                            getBool('prolyteRigLightBeamFront') ||
                            getBool('ProlyteRigLightBeamFront'),
                        telebimVideoUrl: tvhRoof,
                        telebimSharedVideo: this._telebimSharedVideoSession,
                        telebimSharedImage: this._telebimSharedImageSession,
                        riserCount: stageConfig.riserCount,
                        riserSide: stageConfig.riserSide,
                        riserWidth: stageConfig.riserWidth
                    });

                    if (showStageFrontPaTowers) {
                        const gridY = computeStageFrontTowerGridY(
                            stageConfig.height,
                            prolyteVariant,
                            clearance
                        );
                        const towerPaOn =
                            getBool('showStageFrontTowerPa') ||
                            getBool('ShowStageFrontTowerPa');
                        const towerWidthRaw = parseFloat(
                            getVal('StageFrontPaTowerWidth') ??
                                getVal('stageFrontPaTowerWidth')
                        );
                        const towerWidthM = snapStageFrontTowerWidthM(
                            towerWidthRaw,
                            showStageFrontTowerTelebim,
                            towerPaOn
                        );
                        this.systems.stageFrontTowers = new StageFrontPaTowerSystem(
                            this.scene
                        );
                        const roofSpanW = stageConfig.width + 2;
                        const roofSpanD = stageConfig.depth + 2;
                        this.systems.stageFrontTowers.build({
                            roofWidth: roofSpanW,
                            roofDepth: roofSpanD,
                            prolyteVariant,
                            roofClearance: clearance,
                            stageFrontPaTowerWidth: towerWidthM,
                            riserCount: stageConfig.riserCount,
                            RiserCount: stageConfig.riserCount,
                            riserSide: stageConfig.riserSide,
                            RiserSide: stageConfig.riserSide,
                            showStageFrontTowerPa:
                                getBool('showStageFrontTowerPa') ||
                                getBool('ShowStageFrontTowerPa'),
                            stageFloorY: stageConfig.height,
                            stageHeight: stageConfig.height,
                            gridY,
                            showStageFrontTowerTelebim,
                            showStageFrontTowerBallast:
                                getBool('showStageFrontTowerBallast') ||
                                getBool('ShowStageFrontTowerBallast'),
                            telebimVideoUrl: showStageFrontTowerTelebim
                                ? telebimUrlGlobal
                                : '',
                            telebimSharedVideo: this._telebimSharedVideoSession,
                            telebimSharedImage: this._telebimSharedImageSession
                        });
                    }
                } else if (roofType === 'layher') {
                    this.systems.roof = new LayherRoof(this.scene);
                    this.systems.roof.group.position.y = stageConfig.height - LAYHER_ROOF_LOWER_M;

                    this.systems.roof.build({
                        width: stageConfig.width,
                        depth: stageConfig.depth,
                        height: stageConfig.height,
                        hasScrim: showScrim
                    });
                }
            }

            if (getBool('includeFoh') && !layherRoofActive) {
                try {
                    this.systems.foh = new FohSystem(this.scene);
                    const fohTowerOn =
                        !layherRoofActive &&
                        (getBool('fohTower') || getBool('FohTower'));
                    const fohTowerSpk = (() => {
                        if (layherRoofActive) return false;
                        const spk = getVal('showTowerSpeakers');
                        const Spk = getVal('ShowTowerSpeakers');
                        if (
                            spk === true ||
                            spk === 'true' ||
                            spk === 1 ||
                            spk === '1'
                        ) {
                            return true;
                        }
                        if (
                            Spk === true ||
                            Spk === 'true' ||
                            Spk === 1 ||
                            Spk === '1'
                        ) {
                            return true;
                        }
                        const tw = parseFloat(getVal('TowerWidthBays'));
                        return Number.isFinite(tw) && tw > 0;
                    })();
                    this.systems.foh.build({
                        width: parseFloat(getVal('FohWidth')) || 4.14,
                        depth: parseFloat(getVal('FohDepth')) || 4.14,
                        stageDepth: stageConfig.depth,
                        level: (() => {
                            const t = getVal('FohType') ?? getVal('fohType');
                            if (t === undefined || t === null || t === '') return 'ground';
                            return String(t).trim();
                        })(),
                        dist: parseFloat(getVal('FohDist')) || 20,
                        catwalkForwardExtent,
                        hasTower: fohTowerOn,
                        towerDepth: parseFloat(getVal('TowerDepth')) || 4.14,
                        towerHeight: parseFloat(getVal('TowerHeight')) || 10,
                        showTowerMauzers:
                            !layherRoofActive &&
                            (getBool('showTowerMauzers') ||
                                getBool('ShowTowerMauzers') ||
                                getBool('ShowMausery')),
                        showTowerSpeakers: fohTowerSpk,
                        stageWidth: stageConfig.width,
                        showTelebim: layherRoofActive
                            ? false
                            : showTelebimOnTower,
                        telebimVideoUrl: (
                            getVal('telebimVideoUrl') ||
                            getVal('TelebimVideoUrl') ||
                            ''
                        ).toString(),
                        showTowerLighting:
                            !layherRoofActive &&
                            (getBool('showTowerLighting') ||
                                getBool('ShowTowerLighting')),
                        telebimSharedVideo: this._telebimSharedVideoSession,
                        telebimSharedImage: this._telebimSharedImageSession,
                        showFohMannequins:
                            getBool('showFohMannequins') ||
                            getBool('ShowFohMannequins')
                    });
                } catch (err) {
                    console.error('FOH build failed:', err);
                    if (this.systems.foh?.group) this.scene.remove(this.systems.foh.group);
                    this.systems.foh = null;
                }
            }
        } else if (mainType === 'sobelFestival') {
            const sobelChk = (id, def = true) => {
                const el = document.getElementById(id);
                if (!el) return def;
                return el.checked;
            };
            // Dynamiczny import — błąd modułu Sobel nie blokuje zwykłej sceny.
            import('./SobelFestivalStage.js?v=sobel-festival-20260605b')
                .then(({ SobelFestivalStage }) => {
                    if (this.systems.sobel?.group) {
                        this.scene.remove(this.systems.sobel.group);
                    }
                    this.systems.sobel = new SobelFestivalStage(this.scene);
                    const sh = parseFloat(
                        getVal('StageHeight') ?? getVal('stageHeight')
                    );
                    const rc = parseFloat(
                        getVal('RoofClearance') ?? getVal('roofClearance')
                    );
                    this.systems.sobel.build({
                        stageHeight: Number.isFinite(sh)
                            ? sh
                            : stageConfig.height,
                        roofClearance: Number.isFinite(rc) ? rc : 8.0,
                        sobelShowFloor: sobelChk('sobelShowFloor'),
                        sobelShowScaffold: sobelChk('sobelShowScaffold'),
                        sobelShowRoof: sobelChk('sobelShowRoof'),
                        sobelShowBridge: sobelChk('sobelShowBridge'),
                        sobelShowMauzers: sobelChk('sobelShowMauzers', false),
                        sobelShowTelebim: sobelChk('sobelShowTelebim', false),
                        sobelShowPa: sobelChk('sobelShowPa', false),
                        alustageScrim:
                            sobelChk('sobelAlustageScrim', false) ||
                            getBool('AlustageScrim') ||
                            getBool('alustageScrim'),
                        showStageMannequins:
                            sobelChk('sobelShowStageMannequins', false) ||
                            getBool('showStageMannequins') ||
                            getBool('ShowStageMannequins')
                    });
                    this.fitCameraToScene();
                })
                .catch((err) => {
                    console.error('SobelFestivalStage load/build failed:', err);
                });
        } else if (mainType === 'gate') {
            this.systems.brama = new BramaSystem(this.scene);
            this.systems.brama.build({
                gateTowerWidth: parseFloat(getVal('GateTowerWidth')) || 4.14,
                gateTowerDepth: parseFloat(getVal('GateTowerDepth')) || 4.14,
                gateTowerHeight: parseFloat(getVal('GateTowerHeight')) || 10.0,
                gateTowerGap: parseFloat(getVal('GateTowerGap')) || 4.14,
                gateConnectionType: String(getVal('GateConnectionType') || 'none')
                    .toLowerCase()
                    .trim(),
                gateShowMauzers:
                    getBool('GateShowMauzers') || getBool('gateShowMauzers'),
                gateShowBanner:
                    getBool('GateShowBanner') || getBool('gateShowBanner'),
                gateBannerUrl:
                    (getVal('GateBannerUrl') || getVal('gateBannerUrl') || '')
                        .toString()
                        .trim()
            });
        }

        this.fitCameraToScene();
    }

    fitCameraToScene() {
        const box = new THREE.Box3();
        let hasObjects = false;
        
        Object.values(this.systems).forEach(sys => {
            if (sys && sys.group) {
                box.expandByObject(sys.group);
                hasObjects = true;
            }
        });

        if (!hasObjects) {
            this.camera.position.set(30, 20, 40);
            this.controls.target.set(0, 0, 0);
            this.controls.update();
            return;
        }

        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        const maxDim = Math.max(size.x, size.y, size.z);
        if (!isFinite(maxDim) || maxDim <= 0) {
            this.camera.position.set(30, 20, 40);
            this.controls.target.set(0, 0, 0);
            this.controls.update();
            return;
        }

        const fov = this.camera.fov * (Math.PI / 180);
        let distance = Math.abs(maxDim / (2 * Math.tan(fov / 2)));
        distance *= 1.5;

        const direction = new THREE.Vector3(1, 0.6, 1).normalize();
        const newPos = center.clone().add(direction.multiplyScalar(distance));

        const vecOk = (v) =>
            [v.x, v.y, v.z].every((n) => typeof n === 'number' && isFinite(n));
        if (!vecOk(newPos) || !vecOk(center)) {
            this.camera.position.set(30, 20, 40);
            this.controls.target.set(0, 0, 0);
            this.controls.update();
            return;
        }

        this.controls.target.copy(center);
        this.camera.position.copy(newPos);
        this.controls.update();
    }

    toggleGrid() {
        if (this.grid) {
            this.grid.visible = !this.grid.visible;
        }
    }

    onResize() {
        if (!this.container) return;
        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight;
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.width, this.height);
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    getScreenshot() {
        this.renderer.render(this.scene, this.camera);
        return this.renderer.domElement.toDataURL('image/jpeg', 0.95);
    }

    /**
     * Zrzut techniczny (widok całej sceny lub tylko FOH / sceny).
     * @param {'iso'|'front'|'back'|'side'|'top'} kind
     * @param {{ frame?: 'all'|'stage'|'foh', jpegQuality?: number }} [opts]
     * @returns {Promise<string|null>} data URL JPEG lub null
     */
    async captureView(kind, opts = {}) {
        const frame = opts.frame || 'all';
        const q = opts.jpegQuality ?? 0.92;
        const outW = Math.min(1920, Math.max(800, this.width * 2));
        const outH = Math.min(1080, Math.max(600, this.height * 2));
        const captureFov = 40;

        const box = new THREE.Box3();
        const addGrp = (g) => {
            if (g) box.expandByObject(g);
        };
        if (frame === 'foh') {
            addGrp(this.systems.foh?.group);
        } else if (frame === 'stage') {
            addGrp(this.systems.floor?.group);
            addGrp(this.systems.roof?.group);
        } else {
            addGrp(this.systems.floor?.group);
            addGrp(this.systems.roof?.group);
            addGrp(this.systems.foh?.group);
        }

        if (box.isEmpty()) return null;

        const size0 = box.getSize(new THREE.Vector3());
        // Margines kadru — więcej w pionie przy dachu, żeby góra konstrukcji nie była obcięta
        const padX = size0.x * 0.06 + 0.15;
        const padZ = size0.z * 0.06 + 0.15;
        const padY = size0.y * (this.systems.roof?.group && (frame === 'stage' || frame === 'all') ? 0.22 : 0.1) + 0.25;
        box.expandByVector(new THREE.Vector3(padX, padY, padZ));

        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);
        const fitCenter = sphere.center;
        const sphereR = sphere.radius;

        const fohGroup = this.systems.foh?.group;
        const fohWasVisible = fohGroup ? fohGroup.visible : undefined;
        if (frame === 'stage' && fohGroup) fohGroup.visible = false;

        const bak = {
            pos: this.camera.position.clone(),
            quat: this.camera.quaternion.clone(),
            target: this.controls.target.clone(),
            fov: this.camera.fov,
            near: this.camera.near,
            far: this.camera.far,
            w: this.width,
            h: this.height,
            ctrl: this.controls.enabled,
            bg: this.scene.background,
            fog: this.scene.fog,
            gridV: this.grid?.visible,
            groundV: this.ground?.visible
        };

        let dataUrl = null;
        try {
            this.controls.enabled = false;
            this.scene.background = new THREE.Color(0xffffff);
            this.scene.fog = null;
            if (this.grid) this.grid.visible = false;
            if (this.ground) this.ground.visible = false;

            this.renderer.setSize(outW, outH, false);
            this.camera.aspect = outW / outH;
            this.camera.near = 0.1;
            this.camera.fov = captureFov;
            this.camera.updateProjectionMatrix();

            const aspect = outW / outH;
            const margin = this.systems.roof?.group && (frame === 'stage' || frame === 'all') ? 1.28 : 1.18;
            const dist = distanceForSphereInView(captureFov, aspect, sphereR, margin);
            this.camera.far = Math.max(8000, dist * 12);

            let dir = new THREE.Vector3(1, 0.52, 1).normalize();
            if (kind === 'front') dir.set(0, 0.22, 1).normalize();
            else if (kind === 'back') dir.set(0, 0.22, -1).normalize();
            else if (kind === 'side') dir.set(1, 0.2, 0).normalize();
            else if (kind === 'top') dir.set(0, 1, 0);

            if (kind === 'top') {
                this.camera.position.set(fitCenter.x, fitCenter.y + dist, fitCenter.z);
                this.camera.up.set(0, 0, -1);
                this.camera.lookAt(fitCenter);
            } else {
                this.camera.up.set(0, 1, 0);
                this.camera.position.copy(fitCenter.clone().add(dir.multiplyScalar(dist)));
                this.camera.lookAt(fitCenter);
            }

            this.renderer.render(this.scene, this.camera);
            await waitFrames(2);
            this.renderer.render(this.scene, this.camera);
            dataUrl = this.renderer.domElement.toDataURL('image/jpeg', q);
        } finally {
            if (frame === 'stage' && fohGroup && fohWasVisible !== undefined) {
                fohGroup.visible = fohWasVisible;
            }

            this.scene.background = bak.bg;
            this.scene.fog = bak.fog;
            if (this.grid) this.grid.visible = bak.gridV;
            if (this.ground) this.ground.visible = bak.groundV;

            this.camera.position.copy(bak.pos);
            this.camera.quaternion.copy(bak.quat);
            this.camera.fov = bak.fov;
            this.camera.near = bak.near;
            this.camera.far = bak.far;
            this.camera.up.set(0, 1, 0);
            this.controls.target.copy(bak.target);
            this.controls.enabled = bak.ctrl;
            this.renderer.setSize(bak.w, bak.h, false);
            this.camera.aspect = bak.w / bak.h;
            this.camera.updateProjectionMatrix();
            this.controls.update();
            this.renderer.render(this.scene, this.camera);
        }

        return dataUrl;
    }
}

export function initApp(containerId) {
    if (app) return;
    try {
        app = new App3D(containerId);
    } catch (e) {
        console.error("3D Engine Init Error:", e);
    }
}

export function updateSceneData(data) {
    if (!app) return;
    app.updateScene(data);
}

export function getScreenshot() {
    return app ? app.getScreenshot() : null;
}

/**
 * Zrzut widoku do PDF (białe tło, bez siatki).
 * @param {'iso'|'front'|'back'|'side'|'top'} kind
 * @param {{ frame?: 'all'|'stage'|'foh', jpegQuality?: number }} [opts]
 */
export async function captureView(kind, opts) {
    return app ? app.captureView(kind, opts) : null;
}

export function setEnvironment(mode) {
    if (!app) return;
    app.setupEnvironment(mode);
}

export function resetCamera() {
    if (app) app.fitCameraToScene();
}

export function toggleGrid() {
    if (app) app.toggleGrid();
}