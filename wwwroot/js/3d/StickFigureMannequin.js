import * as THREE from 'three';

/** Docelowa wysokość sylwetki od podłoża (m). */
export const MANNEQUIN_HEIGHT_M = 1.8;

function makeYellowMaterialTemplate() {
    return new THREE.MeshStandardMaterial({
        color: 0xffdd33,
        roughness: 0.52,
        metalness: 0.03,
        emissive: 0x221100,
        emissiveIntensity: 0.06
    });
}

/**
 * Jedna sylwetka typu patyczak (~ludzka), żółta, skalowana do {@link MANNEQUIN_HEIGHT_M}.
 * Lokalne odniesienie: dół stóp na y = 0 (środek między stopami).
 */
export function createStickFigureMannequinGroup() {
    const root = new THREE.Group();
    root.name = 'StickFigureMannequin';

    const template = makeYellowMaterialTemplate();
    const mat = () => template.clone();
    const legR = 0.024;
    const legX = 0.075;
    const hipY = 0.9;
    const legLen = hipY;

    for (const sx of [-1, 1]) {
        const g = new THREE.CylinderGeometry(legR, legR, legLen, 8);
        const m = new THREE.Mesh(g, mat());
        m.position.set(sx * legX, legLen * 0.5, 0);
        root.add(m);
    }

    const torsoH = 0.58;
    const torsoR = 0.044;
    const torsoY = hipY + torsoH * 0.5;
    {
        const g = new THREE.CylinderGeometry(torsoR, torsoR * 0.92, torsoH, 10);
        const m = new THREE.Mesh(g, mat());
        m.position.set(0, torsoY, 0);
        root.add(m);
    }

    const shoulderY = hipY + torsoH - 0.02;
    const armLen = 0.54;
    const armR = 0.02;
    {
        const g = new THREE.CylinderGeometry(armR, armR, armLen, 8);
        const m = new THREE.Mesh(g, mat());
        m.rotation.z = Math.PI / 2;
        m.position.set(0, shoulderY, 0);
        root.add(m);
    }

    const neckH = 0.065;
    const neckY = hipY + torsoH + neckH * 0.5;
    {
        const g = new THREE.CylinderGeometry(0.022, 0.022, neckH, 8);
        const m = new THREE.Mesh(g, mat());
        m.position.set(0, neckY, 0);
        root.add(m);
    }

    const headR = 0.13;
    {
        const g = new THREE.SphereGeometry(headR, 14, 12);
        const m = new THREE.Mesh(g, mat());
        m.position.set(0, hipY + torsoH + neckH + headR, 0);
        root.add(m);
    }

    template.dispose();

    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const h = size.y;
    if (h > 1e-5) {
        const s = MANNEQUIN_HEIGHT_M / h;
        root.scale.setScalar(s);
        root.updateMatrixWorld(true);
        const b2 = new THREE.Box3().setFromObject(root);
        root.position.y -= b2.min.y;
    }

    return root;
}

/**
 * Trzy patyczaki w rzędzie wzdłuż X, wyśrodkowane na środku siatki kolumn (scena / FOH).
 * @param {string} [rowName]
 */
export function addThreeStickMannequinsRow(
    parentGroup,
    colCoords,
    baysX,
    baysZ,
    deckTopY,
    spacing = 0.78,
    rowName = 'StickMannequinsRow'
) {
    const ni = baysX.length;
    const nj = baysZ.length;
    if (ni < 1 || nj < 1) return;

    const x0 = colCoords[0][0].x;
    const x1 = colCoords[ni][0].x;
    const z0 = colCoords[0][0].z;
    const z1 = colCoords[0][nj].z;
    const xMid = (x0 + x1) * 0.5;
    const zMid = (z0 + z1) * 0.5;

    const row = new THREE.Group();
    row.name = rowName;
    const xs = [xMid - spacing, xMid, xMid + spacing];
    const eps = 0.02;

    for (let i = 0; i < 3; i++) {
        const fig = createStickFigureMannequinGroup();
        fig.position.set(xs[i], deckTopY + eps, zMid);
        fig.name = `StickMannequin_${i + 1}`;
        row.add(fig);
    }

    parentGroup.add(row);
}
