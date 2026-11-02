import * as THREE from 'three';
import { LayherPartsBase } from './layher/LayherPartsBase.js';

/** Kratownica Alustage 53×53 cm (czarna). */
export const ALUSTAGE_TRUSS_M = 0.53;
/** Corner box / wózek — 70 cm. */
export const ALUSTAGE_CORNER_CART_M = 0.7;
/** Moduł głębokości między corner boxami. */
export const ALUSTAGE_BAY_DEPTH_M = 3.0;
/** Głębokość obwiedni (m). */
export const ALUSTAGE_ENVELOPE_DEPTH_M = 10.4;
/** Rozszerzenie boku przy podwieszeniu na rusztowaniu (brak słupów dachowych). */
export const ALUSTAGE_SIDE_EXTENSION_SUSPENDED_M = 0.7;
/** Słupy dachowe (poza Layher / podwieszeniem). */
export const ALUSTAGE_POST_SIZE_M = 0.4;

const WIDTH_OPTIONS = [12.7, 14.7, 16.7];

function snapEnvelopeWidth(w) {
    const n = parseFloat(w);
    if (!Number.isFinite(n)) return 12.7;
    let best = WIDTH_OPTIONS[0];
    let d = Math.abs(n - best);
    for (const o of WIDTH_OPTIONS) {
        const dd = Math.abs(n - o);
        if (dd < d) {
            d = dd;
            best = o;
        }
    }
    return best;
}

/** Wymiary podłogi sceny dla wybranego wariantu Alustage. */
export function getAlustageStageDimensions(envelopeW, variant) {
    const ew = snapEnvelopeWidth(envelopeW);
    const isSuspended = String(variant || '').toLowerCase() === 'suspended_scaffold';
    const ext = isSuspended ? ALUSTAGE_SIDE_EXTENSION_SUSPENDED_M : 0;
    return {
        envelopeWidth: ew,
        envelopeDepth: ALUSTAGE_ENVELOPE_DEPTH_M,
        width: ew + 2 * ext,
        depth: ALUSTAGE_ENVELOPE_DEPTH_M + 2 * ext,
        isSuspended
    };
}

/** Całkowita głębokość konstrukcji: wózek + 3×(krata 3 m + corner) + wózek. */
export function getAlustagePhysicalDepthM() {
    return 4 * ALUSTAGE_CORNER_CART_M + 3 * ALUSTAGE_BAY_DEPTH_M;
}

function addTube(group, x1, y1, z1, x2, y2, z2, r, material) {
    const v1 = new THREE.Vector3(x1, y1, z1);
    const v2 = new THREE.Vector3(x2, y2, z2);
    const dist = v1.distanceTo(v2);
    if (dist < 1e-4) return;
    const geo = new THREE.CylinderGeometry(r, r, dist, 8);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
    mesh.position.copy(mid);
    mesh.lookAt(v2);
    group.add(mesh);
}

export class AlustageRoof {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this.lp = new LayherPartsBase();

        this.matTruss = new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            metalness: 0.35,
            roughness: 0.55
        });
        this.matCorner = new THREE.MeshStandardMaterial({
            color: 0x151515,
            metalness: 0.4,
            roughness: 0.5
        });
        this.matPost = new THREE.MeshStandardMaterial({
            color: 0x222222,
            metalness: 0.25,
            roughness: 0.65
        });
        this.matScrim = new THREE.MeshBasicMaterial({
            color: 0x111111,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide
        });
        this.matCanopy = new THREE.MeshStandardMaterial({
            color: 0x666666,
            side: THREE.DoubleSide,
            roughness: 0.65,
            metalness: 0.08
        });
        this.matScaffold = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.5,
            roughness: 0.4
        });
    }

    clear() {
        this.group.traverse((c) => {
            if (c.isMesh && c.geometry) c.geometry.dispose();
        });
        this.group.clear();
    }

    /** Krata 53×53 cm, oś wzdłuż X. */
    _createTrussAlongX(length) {
        const g = new THREE.Group();
        const half = ALUSTAGE_TRUSS_M / 2;
        const rMain = 0.022;
        const rBrace = 0.012;
        const chordGeo = new THREE.CylinderGeometry(rMain, rMain, length, 12);
        const corners = [
            [-half, half],
            [half, half],
            [-half, -half],
            [half, -half]
        ];
        corners.forEach(([y, z]) => {
            const chord = new THREE.Mesh(chordGeo, this.matTruss);
            chord.rotation.z = Math.PI / 2;
            chord.position.set(length / 2, y, z);
            g.add(chord);
        });
        const step = 0.45;
        const count = Math.max(2, Math.ceil(length / step));
        const dx = length / count;
        for (let i = 0; i < count; i++) {
            const x1 = i * dx;
            const x2 = (i + 1) * dx;
            const flip = i % 2 === 0;
            addTube(
                g,
                x1,
                flip ? -half : half,
                flip ? half : -half,
                x2,
                flip ? half : -half,
                flip ? -half : half,
                rBrace,
                this.matTruss
            );
        }
        return g;
    }

    /** Krata 53×53 cm, oś wzdłuż Z. */
    _createTrussAlongZ(length) {
        const t = this._createTrussAlongX(length);
        t.rotation.y = Math.PI / 2;
        return t;
    }

    _createCornerOrCart(depthAlongZ) {
        const g = new THREE.Group();
        const w = ALUSTAGE_CORNER_CART_M;
        const h = ALUSTAGE_TRUSS_M * 1.1;
        const box = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, depthAlongZ || w),
            this.matCorner
        );
        box.position.y = h / 2;
        g.add(box);
        return g;
    }

    _createRoofPost(height) {
        const g = new THREE.Group();
        const s = ALUSTAGE_POST_SIZE_M;
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(s, height, s),
            this.matPost
        );
        mesh.position.y = height / 2;
        g.add(mesh);
        return g;
    }

    _getTransverseLineZs(rearZ) {
        const step = ALUSTAGE_CORNER_CART_M + ALUSTAGE_BAY_DEPTH_M;
        return [rearZ, rearZ - step, rearZ - 2 * step, rearZ - 3 * step];
    }

    _buildRoofGrid(envelopeW, physicalDepth, gridY, rearZ) {
        const lineZs = this._getTransverseLineZs(rearZ);
        for (const z of lineZs) {
            const truss = this._createTrussAlongX(envelopeW);
            truss.position.set(-envelopeW / 2, gridY, z);
            this.group.add(truss);
        }

        const longZs = [];
        let z = rearZ;
        longZs.push(z);
        z -= ALUSTAGE_CORNER_CART_M;
        for (let bay = 0; bay < 3; bay++) {
            z -= ALUSTAGE_BAY_DEPTH_M / 2;
            longZs.push(z);
            z -= ALUSTAGE_BAY_DEPTH_M / 2;
            z -= ALUSTAGE_CORNER_CART_M;
        }
        longZs.push(z);

        const halfW = envelopeW / 2;
        const longPositions = [-halfW, halfW];
        for (const x of longPositions) {
            for (let i = 0; i < longZs.length - 1; i++) {
                const len = Math.abs(longZs[i + 1] - longZs[i]);
                if (len < 0.2) continue;
                const truss = this._createTrussAlongZ(len);
                truss.position.set(
                    x,
                    gridY,
                    Math.min(longZs[i], longZs[i + 1]) + len / 2
                );
                this.group.add(truss);
            }
        }

        let cz = rearZ - ALUSTAGE_CORNER_CART_M / 2;
        for (let bay = 0; bay < 3; bay++) {
            const corner = this._createCornerOrCart(ALUSTAGE_CORNER_CART_M);
            corner.position.set(-halfW - ALUSTAGE_CORNER_CART_M / 2, gridY, cz);
            this.group.add(corner);
            const cornerR = corner.clone();
            cornerR.position.x = halfW + ALUSTAGE_CORNER_CART_M / 2;
            this.group.add(cornerR);
            cz -= ALUSTAGE_BAY_DEPTH_M + ALUSTAGE_CORNER_CART_M;
        }

        const cartRear = this._createCornerOrCart(ALUSTAGE_CORNER_CART_M);
        cartRear.position.set(0, gridY, rearZ + ALUSTAGE_CORNER_CART_M / 2);
        this.group.add(cartRear);
        const cartFront = cartRear.clone();
        cartFront.position.z = rearZ - physicalDepth - ALUSTAGE_CORNER_CART_M / 2;
        this.group.add(cartFront);
    }

    _buildCanopy(envelopeW, physicalDepth, gridY, rearZ) {
        const pitch = 0.22;
        const rearY = gridY + 0.35;
        const frontZ = rearZ - physicalDepth;
        const verts = new Float32Array([
            -envelopeW / 2,
            rearY,
            rearZ,
            envelopeW / 2,
            rearY,
            rearZ,
            envelopeW / 2,
            rearY - physicalDepth * pitch,
            frontZ,
            -envelopeW / 2,
            rearY - physicalDepth * pitch,
            frontZ
        ]);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, this.matCanopy);
        this.group.add(mesh);
    }

    _buildScrims(envelopeW, physicalDepth, gridY, rearZ, height) {
        const scrimH = Math.max(2, height - 0.3);
        const scrimY = gridY - scrimH / 2 + 0.1;
        const halfW = envelopeW / 2;
        const frontZ = rearZ - physicalDepth;

        const mk = (w, h, x, y, z) => {
            const m = new THREE.Mesh(
                new THREE.PlaneGeometry(w, h),
                this.matScrim
            );
            m.position.set(x, y, z);
            this.group.add(m);
            return m;
        };

        mk(envelopeW, scrimH, 0, scrimY, rearZ + 0.02);
        mk(envelopeW, scrimH, 0, scrimY, frontZ - 0.02).rotation.y = Math.PI;
        const sideW = physicalDepth;
        const sL = mk(sideW, scrimH, -halfW - 0.02, scrimY, (rearZ + frontZ) / 2);
        sL.rotation.y = -Math.PI / 2;
        const sR = mk(sideW, scrimH, halfW + 0.02, scrimY, (rearZ + frontZ) / 2);
        sR.rotation.y = Math.PI / 2;
    }

    _buildPosts(envelopeW, physicalDepth, gridY, rearZ, stageHeight) {
        const postH = Math.max(1.5, gridY - (parseFloat(stageHeight) || 0));
        const halfW = envelopeW / 2;
        const frontZ = rearZ - physicalDepth;
        const corners = [
            [-halfW, rearZ],
            [halfW, rearZ],
            [-halfW, frontZ],
            [halfW, frontZ]
        ];
        corners.forEach(([x, z]) => {
            const p = this._createRoofPost(postH);
            p.position.set(x, 0, z);
            this.group.add(p);
        });
    }

    _buildLayherBases(envelopeW, physicalDepth, rearZ, stageHeight) {
        if (!this.lp?.createStandard) return;
        const size = 2.07;
        const stageY = parseFloat(stageHeight) || 1.5;
        const halfW = envelopeW / 2;
        const frontZ = rearZ - physicalDepth;
        const corners = [
            [-halfW, rearZ],
            [halfW, rearZ],
            [-halfW, frontZ],
            [halfW, frontZ]
        ];
        const bayH = 2.0;
        const levels = Math.max(1, Math.ceil(stageY / bayH));
        corners.forEach(([cx, cz]) => {
            for (let li = 0; li < levels; li++) {
                const y0 = li * bayH;
                [-size / 2, size / 2].forEach((ox) => {
                    [-size / 2, size / 2].forEach((oz) => {
                        const std = this.lp.createStandard(bayH);
                        std.position.set(cx + ox, y0, cz + oz);
                        this.group.add(std);
                    });
                });
            }
        });
    }

    _buildSuspendedScaffold(envelopeW, physicalDepth, gridY, mode, rearZ) {
        const full = String(mode || 'partial').toLowerCase() === 'full';
        const halfW = envelopeW / 2;
        const frontZ = rearZ - physicalDepth;
        const towerH = gridY + 1.5;
        const spread = full ? 2.5 : 1.2;

        const towerXs = full
            ? [-halfW - spread, -halfW / 2, halfW / 2, halfW + spread]
            : [-halfW - spread, halfW + spread];
        const towerZs = full
            ? [rearZ + spread * 0.3, frontZ - spread * 0.3]
            : [rearZ + spread * 0.5, frontZ - spread * 0.5];

        if (!this.lp?.createStandard) return;

        const size = 2.07;
        towerXs.forEach((tx) => {
            towerZs.forEach((tz) => {
                const levels = Math.max(2, Math.ceil(towerH / 2));
                for (let li = 0; li < levels; li++) {
                    const y0 = li * 2;
                    [-size / 2, size / 2].forEach((ox) => {
                        [-size / 2, size / 2].forEach((oz) => {
                            const std = this.lp.createStandard(2);
                            std.position.set(tx + ox, y0, tz + oz);
                            this.group.add(std);
                        });
                    });
                }
                const hook = new THREE.Mesh(
                    new THREE.SphereGeometry(0.08, 8, 8),
                    this.matScaffold
                );
                hook.position.set(tx, towerH, tz);
                this.group.add(hook);
                const targets = [
                    [tx > 0 ? halfW : -halfW, rearZ],
                    [tx > 0 ? halfW : -halfW, frontZ]
                ];
                targets.forEach(([rx, rz]) => {
                    const start = new THREE.Vector3(tx, towerH, tz);
                    const end = new THREE.Vector3(rx, gridY, rz);
                    const dist = start.distanceTo(end);
                    const chain = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.012, 0.012, dist),
                        this.matScaffold
                    );
                    chain.position.copy(start).lerp(end, 0.5);
                    chain.lookAt(end);
                    chain.rotateX(Math.PI / 2);
                    this.group.add(chain);
                });
            });
        });
    }

    build(config) {
        this.clear();

        const variant = String(
            config.alustageVariant ?? config.AlustageVariant ?? 'standard'
        )
            .toLowerCase()
            .trim();
        const suspensionMode = String(
            config.alustageSuspensionMode ??
                config.AlustageSuspensionMode ??
                'partial'
        )
            .toLowerCase()
            .trim();

        const dims = getAlustageStageDimensions(
            config.alustageEnvelopeWidth ?? config.AlustageEnvelopeWidth,
            variant
        );
        const envelopeW = dims.envelopeWidth;
        const physicalDepth = getAlustagePhysicalDepthM();
        const clearance = parseFloat(config.roofClearance) || 8.0;
        const stageHeight = parseFloat(config.stageHeight ?? config.StageHeight) || 1.5;
        const gridY = clearance;
        const showScrim =
            config.hasScrim === true ||
            config.alustageScrim === true ||
            config.AlustageScrim === true;

        const halfPhysical = physicalDepth / 2;
        const rearZ = halfPhysical;

        this._buildRoofGrid(envelopeW, physicalDepth, gridY, rearZ);
        this._buildCanopy(envelopeW, physicalDepth, gridY, rearZ);

        if (showScrim) {
            this._buildScrims(envelopeW, physicalDepth, gridY, rearZ, gridY);
        }

        const isSuspended = variant === 'suspended_scaffold';
        const isLayherBase = variant === 'layher_base';
        const isFrame = variant === 'frame';

        if (isSuspended) {
            this._buildSuspendedScaffold(
                envelopeW,
                physicalDepth,
                gridY,
                suspensionMode,
                rearZ
            );
        } else if (isLayherBase) {
            this._buildLayherBases(envelopeW, physicalDepth, rearZ, stageHeight);
        } else if (!isFrame) {
            this._buildPosts(envelopeW, physicalDepth, gridY, rearZ, stageHeight);
        }
    }
}
