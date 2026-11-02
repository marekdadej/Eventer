import * as THREE from 'three';
import { LayherPartsBase } from './layher/LayherCore.js';
import {
    VerticalStandardsLW,
    BaseJacks,
    BaseCollarNormal,
    HorizontalLedgersLW,
    ULedgers,
    AntiSlipWoodPad,
    Decks
} from './layher/LayherPartsBase.js';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';
import {
    buildColCoords,
    addGridsAndBracingLikeStage,
    addTowerBracingLikeStage,
    addDiagonalBetweenCols,
    FIRST_LEVEL_TRANSOM_DOWN_M
} from './layher/LayherSameAsStageFloorLayer.js';
import { ProlyteH40V } from './prolyte/ProlyteH40V.js';

const COLUMN_PAD_H = 0.045;
const COLUMN_JACK_EXT = 0.30;
const COLUMN_COLLAR_H = 0.24;
const FIRST_STD_BASE_Y = COLUMN_PAD_H + COLUMN_JACK_EXT + COLUMN_COLLAR_H;
const FIRST_GRID_ABOVE_GROUND = 0.36;
const STANDARDS_RAISE_M = 0.0;
const STARTER_LEDGER_AND_BRACE_RAISE_M = 0.0;
const STARTER_BRACE_RAISE_M = 0.35;
const STARTER_ON_JACK_DROP_M = 0.15;
const JACK_KNOB_DROP_M = 0.15;
const JACK_PAD_EMBED_M = 0.03;
const RING_LEDGER_DROP_M = 0.1;
const STANDARDS_TOP_TRIM_M = 0.0;
const DEPTH_OLEDGER_FORWARD_SHIFT_M = 2.07;
const BRIDGE_LEDGER_RAISE_M = 0.1;
const BRIDGE_OLEDGER_DROP_M = 0.05;
const BRIDGE_DEPTH_OLEDGER_FORWARD_M = 2.07;
const BRIDGE_POST_RAISE_M = 0.05;
const BRIDGE_STARTER_DROP_M = 0.02;
const BRIDGE_BRACE_DROP_M = 0.05;
const BRIDGE_POST_BOTTOM_EXTEND_M = 0.05;
const TOP_RING_RAISE_M = 0.1;

function normalizeDepthModuleLen(len) {
    const v = Number(len);
    if (!Number.isFinite(v)) return 1.04;
    if (Math.abs(v - 1.04) < 0.08) return 1.04;
    if (Math.abs(v - 2.07) < 0.08) return 2.07;
    return v;
}

export class BramaSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this._lpBase = new LayherPartsBase();
        this._textureLoader = new THREE.TextureLoader();
        this._bannerTextures = [];
        this._matSteel = new THREE.MeshStandardMaterial({
            color: 0x999999,
            roughness: 0.62,
            metalness: 0.45
        });
        this._matWedge = new THREE.MeshStandardMaterial({
            color: 0x666666,
            roughness: 0.72,
            metalness: 0.35
        });
        this._matMauzerShell = new THREE.MeshStandardMaterial({
            color: 0xe8ecef,
            roughness: 0.82,
            metalness: 0.03
        });
        this._matMauzerCage = new THREE.MeshStandardMaterial({
            color: 0x8a949d,
            roughness: 0.65,
            metalness: 0.25
        });
    }

    clear() {
        this.group.traverse((child) => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (Array.isArray(child.material)) {
                    child.material.forEach((m) => m?.dispose?.());
                } else if (child.material?.dispose) {
                    child.material.dispose();
                }
            }
        });
        this._bannerTextures.forEach((t) => t?.dispose?.());
        this._bannerTextures = [];
        this.group.clear();
    }

    build(config = {}) {
        this.clear();
        this.group.position.y = 0;

        const towerWidthReq = parseFloat(config.gateTowerWidth) || 4.14;
        const towerDepthReq = parseFloat(config.gateTowerDepth) || 4.14;
        const towerHeight = Math.max(2.0, Math.min(16.0, parseFloat(config.gateTowerHeight) || 10.0));
        const towerGap = Math.max(1.04, Math.min(20.7, parseFloat(config.gateTowerGap) || 4.14));
        const connectionType = String(config.gateConnectionType || 'none').toLowerCase().trim();
        const showMauzers = config.gateShowMauzers === true || config.gateShowMauzers === 'true';
        const showBanner = config.gateShowBanner === true || config.gateShowBanner === 'true';
        const bannerImageUrl = String(config.gateBannerUrl || '').trim();

        const leftTower = this._buildTower(towerWidthReq, towerDepthReq, towerHeight);
        const rightTower = this._buildTower(towerWidthReq, towerDepthReq, towerHeight);

        const leftCenterX = -(towerGap / 2 + leftTower.actualW / 2);
        const rightCenterX = towerGap / 2 + rightTower.actualW / 2;

        this._addTowerMeshes(leftTower, leftCenterX);
        this._addTowerMeshes(rightTower, rightCenterX);

        this._buildConnection(
            connectionType,
            leftTower,
            rightTower,
            leftCenterX,
            rightCenterX,
            Math.min(leftTower.towerTopY, rightTower.towerTopY)
        );

        if (showMauzers) {
            this._addMauzersForTower(leftTower, leftCenterX, 1.2);
            this._addMauzersForTower(rightTower, rightCenterX, 1.2);
        }

        if (showBanner && bannerImageUrl) {
            const innerLeftX = leftCenterX + leftTower.actualW / 2;
            const innerRightX = rightCenterX - rightTower.actualW / 2;
            const span = Math.max(1.04, innerRightX - innerLeftX);
            this._addBannerPlanes(
                bannerImageUrl,
                span,
                Math.max(2.5, towerHeight - 0.8),
                (innerLeftX + innerRightX) / 2,
                Math.max(1.8, towerHeight / 2),
                Math.max(leftTower.actualD, rightTower.actualD) / 2 + 0.08
            );
        }
    }

    _buildTower(reqW, reqD, towerHeight) {
        const { baysX, baysZ, startX, startZ, actualW, actualD } = computeLayherLayout(reqW, reqD);
        const colCoords = buildColCoords(baysX, baysZ, startX, startZ);
        // Requested height is measured from the starter element level.
        const starterRefY = FIRST_STD_BASE_Y + STANDARDS_RAISE_M - STARTER_ON_JACK_DROP_M;
        const towerTopY = starterRefY + towerHeight - STANDARDS_TOP_TRIM_M;
        return {
            baysX,
            baysZ,
            colCoords,
            actualW,
            actualD,
            towerTopY,
            requestedHeight: towerHeight
        };
    }

    _addTowerMeshes(t, centerX) {
        const { baysX, baysZ, colCoords, towerTopY, requestedHeight } = t;
        const starterRefY = FIRST_STD_BASE_Y - STARTER_ON_JACK_DROP_M;
        const cornerRotateCells = [];
        if (baysX.length > 0 && baysZ.length > 0) {
            // Front-right cell
            cornerRotateCells.push(`${baysX.length - 1},0`);
            // Back-left cell
            cornerRotateCells.push(`0,${baysZ.length - 1}`);
        }
        for (let j = 0; j <= baysZ.length; j++) {
            for (let i = 0; i <= baysX.length; i++) {
                const p = colCoords[i][j];
                this._buildColumnStack(p.x + centerX, p.z, towerTopY);
            }
        }

        if (towerTopY > FIRST_GRID_ABOVE_GROUND + 0.1) {
            addGridsAndBracingLikeStage(
                this.group,
                baysX,
                baysZ,
                this._offsetCoords(colCoords, centerX),
                FIRST_GRID_ABOVE_GROUND +
                    STARTER_LEDGER_AND_BRACE_RAISE_M +
                    FIRST_LEVEL_TRANSOM_DOWN_M,
                true,
                this._matSteel,
                this._matWedge,
                { transomYOffsetM: -FIRST_LEVEL_TRANSOM_DOWN_M }
            );
        }

        const topRingY = towerTopY - 0.2 + TOP_RING_RAISE_M;
        for (let y = starterRefY + 2.0 - RING_LEDGER_DROP_M; y < towerTopY - 0.05; y += 2.0) {
            // Avoid duplicate pair near tower top: keep only the highest ring.
            if (y > topRingY - 0.25) continue;
            this._addRingLedgers(t, centerX, y);
        }
        this._addRingLedgers(t, centerX, topRingY);

        const topBraceSpanRaw = ((requestedHeight % 2) + 2) % 2;
        const topBraceSpan = topBraceSpanRaw < 0.01 ? 0 : topBraceSpanRaw;
        let yBrace = STARTER_BRACE_RAISE_M;
        while (yBrace < towerTopY - 0.01) {
            const yNext = Math.min(yBrace + 2.0, towerTopY);
            const isTopMostSegment = yNext >= towerTopY - 0.01;
            let yBot = yBrace;
            if (isTopMostSegment) {
                if (topBraceSpan <= 0.01) break;
                yBot = Math.max(yBrace, towerTopY - topBraceSpan);
            }
            addTowerBracingLikeStage(
                this.group,
                baysX,
                baysZ,
                this._offsetCoords(colCoords, centerX),
                yBot,
                yNext,
                this._matSteel,
                this._matWedge,
                { reverseDirectionCells: cornerRotateCells }
            );
            if (isTopMostSegment) break;
            yBrace = yNext;
        }

    }

    _addRingLedgers(t, centerX, yLevel) {
        const { baysX, baysZ, colCoords } = t;
        for (let j = 0; j <= baysZ.length; j++) {
            for (let i = 0; i < baysX.length; i++) {
                const p = colCoords[i][j];
                const lg = new HorizontalLedgersLW(baysX[i]);
                lg.group.position.set(p.x + centerX, yLevel, p.z);
                this.group.add(lg.group);
            }
        }
        for (let j = 0; j < baysZ.length; j++) {
            for (let i = 0; i <= baysX.length; i++) {
                const p = colCoords[i][j];
                const depthLen = normalizeDepthModuleLen(baysZ[j]);
                const lg = new HorizontalLedgersLW(depthLen);
                lg.group.rotation.y = Math.PI / 2;
                lg.group.position.set(
                    p.x + centerX,
                    yLevel,
                    p.z + DEPTH_OLEDGER_FORWARD_SHIFT_M
                );
                this.group.add(lg.group);
            }
        }

        // Hard guarantee: keep 1.04-depth ledgers visible on upper rings as well.
        // Some layouts/offsets can make them visually disappear; this pass ensures they exist.
        for (let j = 0; j < baysZ.length; j++) {
            const depthLen = normalizeDepthModuleLen(baysZ[j]);
            if (Math.abs(depthLen - 1.04) >= 0.08) continue;
            for (let i = 0; i <= baysX.length; i++) {
                const p = colCoords[i][j];
                const lg104 = new HorizontalLedgersLW(1.04);
                lg104.group.rotation.y = Math.PI / 2;
                lg104.group.position.set(
                    p.x + centerX,
                    yLevel,
                    p.z + DEPTH_OLEDGER_FORWARD_SHIFT_M - 1.04
                );
                this.group.add(lg104.group);
            }
        }
    }

    _buildConnection(type, left, right, leftCx, rightCx, towerTopY) {
        if (type === 'none') return;
        const innerLeftX = leftCx + left.actualW / 2;
        const innerRightX = rightCx - right.actualW / 2;
        const span = Math.max(1.04, innerRightX - innerLeftX);
        const midX = (innerLeftX + innerRightX) / 2;
        const zNear = -Math.min(left.actualD, right.actualD) / 2 + 0.08;

        if (type === 'truss') {
            const yTop = towerTopY - 0.15;
            const yLower = Math.max(0.6, yTop - 2.0);
            this._addTopDepthULedgers(left, leftCx, yTop);
            this._addTopDepthULedgers(right, rightCx, yTop);
            this._addTopDepthULedgers(left, leftCx, yLower);
            this._addTopDepthULedgers(right, rightCx, yLower);
            const tr1 = new ProlyteH40V(span);
            tr1.group.position.set(midX - span / 2, yTop, zNear);
            this.group.add(tr1.group);
            const tr2 = new ProlyteH40V(span);
            tr2.group.position.set(midX - span / 2, yLower, zNear);
            this.group.add(tr2.group);
            return;
        }

        if (type === 'bridge') {
            const yTop = towerTopY - 0.15 + BRIDGE_LEDGER_RAISE_M;
            const yBottom = Math.max(0.8, yTop - 2.0);
            const modules = this._bridgeWidthModules(span);
            const xStart = innerLeftX;
            const zLines = this._bridgeDepthLines(left, leftCx);
            zLines.forEach((z) => {
                this._addBridgeWidthLedgers(modules, xStart, yTop, z);
                this._addBridgeWidthLedgers(modules, xStart, yBottom, z);
            });

            const postXs = this._bridgePostXLines(xStart, modules);
            postXs.forEach((x) => {
                zLines.forEach((z) => this._addBridgeJunctionPostWithStarter(x, yBottom, yTop, z));
                this._addBridgeDepthLedgersAtX(x, zLines, yTop);
                this._addBridgeDepthLedgersAtX(x, zLines, yBottom);
            });

            const zBays = this._bridgeDepthBays(zLines);
            const zStart = zLines.length ? zLines[0] : zNear - 0.52;
            const bridgeCols = buildColCoords(modules, zBays, xStart, zStart);
            const braceYBottom = yBottom - BRIDGE_BRACE_DROP_M;
            const braceYTop = yTop - BRIDGE_BRACE_DROP_M;
            const bridgeReverseCells = [];
            if (modules.length > 0 && zBays.length > 0) {
                // Front-right
                bridgeReverseCells.push(`${modules.length - 1},0`);
                // Back-left
                bridgeReverseCells.push(`0,${zBays.length - 1}`);
            }
            addTowerBracingLikeStage(
                this.group,
                modules,
                zBays,
                bridgeCols,
                braceYBottom,
                braceYTop,
                this._matSteel,
                this._matWedge,
                { reverseDirectionCells: bridgeReverseCells }
            );
        }
    }

    _bridgeWidthModules(span) {
        const S = Math.round(Math.max(1.04, span) * 100) / 100;
        const n207 = Math.floor((S + 1e-6) / 2.07);
        const rem = Math.round((S - n207 * 2.07) * 100) / 100;
        const has104 = Math.abs(rem - 1.04) < 0.08;
        const out = [];
        if (!has104) {
            for (let i = 0; i < Math.max(1, n207); i++) out.push(2.07);
            return out;
        }
        const left = Math.floor(n207 / 2);
        const right = n207 - left;
        for (let i = 0; i < left; i++) out.push(2.07);
        out.push(1.04);
        for (let i = 0; i < right; i++) out.push(2.07);
        return out;
    }

    _addBridgeWidthLedgers(modules, xStart, y, z) {
        const yEff = y - BRIDGE_OLEDGER_DROP_M;
        let acc = 0;
        for (const m of modules) {
            const lg = new HorizontalLedgersLW(m);
            lg.group.position.set(xStart + acc, yEff, z);
            this.group.add(lg.group);
            acc += m;
        }
    }

    _addBridgeJunctionPostWithStarter(x, yBottom, yTop, z) {
        const h = Math.max(0.5, yTop - yBottom + BRIDGE_POST_BOTTOM_EXTEND_M);
        const std = new VerticalStandardsLW(h, 'withSpigot');
        std.group.position.set(
            x,
            yBottom + BRIDGE_POST_RAISE_M - BRIDGE_POST_BOTTOM_EXTEND_M,
            z
        );
        this.group.add(std.group);

        const starter = new BaseCollarNormal();
        starter.group.position.set(
            x,
            yBottom - COLUMN_COLLAR_H + BRIDGE_POST_RAISE_M - BRIDGE_STARTER_DROP_M,
            z
        );
        this.group.add(starter.group);
    }

    _bridgeDepthLines(leftTower, leftCx) {
        const iInner = leftTower.colCoords.length - 1;
        const lines = [];
        for (let j = 0; j < leftTower.colCoords[iInner].length; j++) {
            lines.push(leftTower.colCoords[iInner][j].z);
        }
        return lines;
    }

    _bridgePostXLines(xStart, modules) {
        const xs = [];
        let acc = xStart;
        for (let i = 0; i < modules.length; i++) {
            const m = modules[i];
            acc += m;
            // Only floating/internal posts in bridge span (no side posts on tower edges).
            if (i < modules.length - 1) xs.push(acc);
        }
        return xs;
    }

    _bridgeDepthBays(zLines) {
        const bays = [];
        for (let i = 0; i < zLines.length - 1; i++) {
            bays.push(Math.abs(zLines[i + 1] - zLines[i]));
        }
        return bays;
    }

    _addBridgeDepthLedgersAtX(x, zLines, y) {
        const yEff = y - BRIDGE_OLEDGER_DROP_M;
        for (let i = 0; i < zLines.length - 1; i++) {
            const len = Math.abs(zLines[i + 1] - zLines[i]);
            const depthLen = normalizeDepthModuleLen(len);
            const lg = new HorizontalLedgersLW(depthLen);
            lg.group.rotation.y = Math.PI / 2;
            lg.group.position.set(
                x,
                yEff,
                Math.min(zLines[i], zLines[i + 1]) + BRIDGE_DEPTH_OLEDGER_FORWARD_M
            );
            this.group.add(lg.group);
        }
    }

    _addBridgeWidthOnlyBracing(modules, zBays, bridgeCols, yBottom, yTop) {
        if (!modules.length || !bridgeCols.length) return;
        const zLineCount = zBays.length + 1;
        for (let i = 0; i < modules.length; i++) {
            for (let j = 0; j < zLineCount; j++) {
                const a = bridgeCols[i][j];
                const b = bridgeCols[i + 1][j];
                addDiagonalBetweenCols(
                    this.group,
                    this._matSteel,
                    this._matWedge,
                    new THREE.Vector3(a.x, 0, a.z),
                    new THREE.Vector3(b.x, 0, b.z),
                    yBottom,
                    yTop,
                    (i + j) % 2 === 1
                );
            }
        }
    }


    _addBridgeThreeBayBracing(modules, zBays, bridgeCols, yBottom, yTop) {
        const zCells = zBays.length;
        for (let i = 0; i < modules.length; i++) {
            for (let j = 0; j < zCells; j++) {
                const c1 = bridgeCols[i][j];
                const c2 = bridgeCols[i + 1][j];
                const c3 = bridgeCols[i][j + 1];
                const c4 = bridgeCols[i + 1][j + 1];
                const p1 = new THREE.Vector3(c1.x, 0, c1.z);
                const p2 = new THREE.Vector3(c2.x, 0, c2.z);
                const p3 = new THREE.Vector3(c3.x, 0, c3.z);
                const p4 = new THREE.Vector3(c4.x, 0, c4.z);

                // Middle bay: no width braces.
                if (i !== 1) {
                    const revW = i === 0 ? false : true;
                    addDiagonalBetweenCols(this.group, this._matSteel, this._matWedge, p1, p2, yBottom, yTop, revW);
                    addDiagonalBetweenCols(this.group, this._matSteel, this._matWedge, p3, p4, yBottom, yTop, !revW);
                }

                // Depth braces kept in all bays.
                const revD = (i + j) % 2 === 1;
                addDiagonalBetweenCols(this.group, this._matSteel, this._matWedge, p1, p3, yBottom, yTop, revD);
                addDiagonalBetweenCols(this.group, this._matSteel, this._matWedge, p2, p4, yBottom, yTop, !revD);
            }
        }
    }

    _bridgeReverseCellsForWide(xCells, zCells) {
        const out = [];
        for (let i = 0; i < xCells; i++) {
            for (let j = 0; j < zCells; j++) {
                if (i > 0 && i < xCells - 1) {
                    out.push(`${i},${j}`);
                }
            }
        }
        return out;
    }

    _addTopDepthULedgers(tower, centerX, y) {
        const { baysZ, colCoords } = tower;
        const iInner = centerX < 0 ? colCoords.length - 1 : 0;
        for (let j = 0; j < baysZ.length; j++) {
            const p = colCoords[iInner][j];
            const depthLen = normalizeDepthModuleLen(baysZ[j]);
            const u = new ULedgers(depthLen, 'event');
            u.group.rotation.y = Math.PI / 2;
            u.group.position.set(p.x + centerX, y, p.z);
            this.group.add(u.group);
        }
    }

    _addMauzersForTower(tower, centerX, yDeck) {
        const { baysX, baysZ, colCoords } = tower;
        for (let i = 0; i < baysX.length; i++) {
            for (let j = 0; j < baysZ.length; j++) {
                const x = colCoords[i][j].x + centerX + baysX[i] / 2;
                const z = colCoords[i][j].z + baysZ[j] / 2;
                this._addMauzerAt(x, yDeck, z);
            }
        }
    }

    _addMauzerAt(x, yDeck, z) {
        const g = new THREE.Group();
        const shell = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 1.0, 1.0),
            this._matMauzerShell
        );
        shell.position.y = yDeck + 0.5;
        g.add(shell);

        const cage = new THREE.Mesh(
            new THREE.BoxGeometry(1.24, 1.04, 1.04),
            this._matMauzerCage
        );
        cage.position.y = yDeck + 0.52;
        g.add(cage);

        g.position.set(x, 0, z);
        this.group.add(g);
    }

    _addBannerPlanes(url, width, height, x, y, zOffset) {
        this._textureLoader.load(url, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            this._bannerTextures.push(tex);
            const mat = new THREE.MeshBasicMaterial({
                map: tex,
                side: THREE.DoubleSide,
                transparent: true
            });
            const geo = new THREE.PlaneGeometry(width, height);
            const front = new THREE.Mesh(geo, mat);
            front.position.set(x, y, zOffset);
            this.group.add(front);
            const back = new THREE.Mesh(geo, mat.clone());
            back.position.set(x, y, -zOffset);
            back.rotation.y = Math.PI;
            this.group.add(back);
        });
    }

    _buildColumnStack(x, z, topY) {
        const pad = new AntiSlipWoodPad();
        pad.group.position.set(x, 0, z);
        this.group.add(pad.group);

        const jack = new BaseJacks('normal', COLUMN_JACK_EXT);
        jack.group.position.set(x, COLUMN_PAD_H - JACK_PAD_EMBED_M, z);
        const jackNut = jack.group.children?.[2];
        if (jackNut?.position) {
            jackNut.position.y -= JACK_KNOB_DROP_M;
        }
        this.group.add(jack.group);

        const collar = new BaseCollarNormal();
        collar.group.position.set(
            x,
            COLUMN_PAD_H + COLUMN_JACK_EXT - STARTER_ON_JACK_DROP_M,
            z
        );
        this.group.add(collar.group);

        let y = FIRST_STD_BASE_Y + STANDARDS_RAISE_M - STARTER_ON_JACK_DROP_M;
        let remaining = Math.max(0.5, topY - y);
        const segments = [4.0, 3.0, 2.0, 1.5, 1.0, 0.5];
        while (remaining > 0.49) {
            let seg = segments.find((v) => v <= remaining + 1e-6);
            if (!seg) seg = 0.5;
            const std = new VerticalStandardsLW(seg, 'withSpigot');
            std.group.position.set(x, y, z);
            this.group.add(std.group);
            y += seg;
            remaining = topY - y;
        }
    }

    _offsetCoords(colCoords, dx) {
        return colCoords.map((col) =>
            col.map((p) => ({ x: p.x + dx, z: p.z }))
        );
    }
}
