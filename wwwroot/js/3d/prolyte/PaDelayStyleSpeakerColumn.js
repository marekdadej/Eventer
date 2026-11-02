/**
 * Kolumna PA: pełna konsola jak na wieży delay (FOH) **lub** sam stos głośników pod zawieszenie na kratę (bez konsoli).
 */
import * as THREE from 'three';
import { OLedgersLWAutoLock } from '../layher/LayherPartsBase.js';

const CONSOLE_LEN_M = 1.04;
const HOIST_DROP_M = 1.9;
const COLUMN_LIFT_M = 1.0;
const ARRAY_COUNT = 10;
const BOX_W_M = 0.8;
const BOX_D_M = 0.4;
const BOX_H_M = 0.3;
const BOX_GAP_M = 0.01;
const CONSOLE_DOWN_M = 0.12;
const PIPE_R_M = 0.02415;
const CONSOLE_VERTICAL_M = 1.0;
const OLEDGER_SHIFT_X_M = 0.57;
const LEFT_EXTRA_RIGHT_M = 0.04;
const DIAG_BACK_Z_M = 0.06;
const VERT_PIPE_DEPTH_Z_M = 0.06;
const VERT_PIPE_OFFSET_X_M = 0;
const DIAG_TUBE_FORWARD_Z_M = 0.06;
const DIAG_TUBE_LEFT_X_M = -0.42;
const BOTTOM_WEDGE_UP_M = 0.01;
const BOTTOM_WEDGE_RIGHT_X_M = 0.09;
const BOTTOM_WEDGE_ROT_Z_RAD = -Math.PI / 2;

/** Odstęp pod punktem zaczepu na kratę do środka stosu (m) — bez konsoli Layher. */
const ROOF_GAP_BELOW_ATTACH_M = 0.06;
/** Dodatkowe obniżenie stosu względem zaczepu na kratę (m). */
const PA_ROOF_SPEAKER_EXTRA_DROP_M = 0.3;
const WINCH_BODY_H_M = 0.09;
const WINCH_GAP_BELOW_ATTACH_M = 0.015;
const WINCH_ROPE_R_M = 0.007;
const WINCH_PAIR_SPACING_X_M = 0.1;

function addSpeakerStack(speakerColParent, matSpeaker) {
    const stepY = BOX_H_M + BOX_GAP_M;
    const totalStackH = ARRAY_COUNT * BOX_H_M + (ARRAY_COUNT - 1) * BOX_GAP_M;
    const speakerCol = new THREE.Group();
    speakerCol.rotation.y = Math.PI;
    for (let i = 0; i < ARRAY_COUNT; i++) {
        const cab = new THREE.Mesh(
            new THREE.BoxGeometry(BOX_W_M, BOX_H_M, BOX_D_M),
            matSpeaker
        );
        cab.position.set(
            0,
            -totalStackH / 2 + BOX_H_M / 2 + i * stepY,
            0
        );
        speakerCol.add(cab);
    }
    speakerColParent.add(speakerCol);
    return { speakerCol, totalStackH };
}

/**
 * @param {{
 *   isLeft: boolean,
 *   matSteel?: THREE.Material,
 *   matSpeaker: THREE.Material,
 *   lpBase?: object,
 *   speakersOnly?: boolean
 * }} p — przy `speakersOnly`: stos + wyciągarki (wymaga `matSteel`).
 */
export function createPaDelayStyleSpeakerColumnGroup(p) {
    const { matSpeaker, speakersOnly = false } = p;

    if (speakersOnly) {
        const matSteel = p.matSteel;
        const g = new THREE.Group();
        g.name = 'PaRoofSpeakerTrussHang';
        const { speakerCol, totalStackH } = addSpeakerStack(g, matSpeaker);
        speakerCol.position.set(
            0,
            -totalStackH / 2 -
                ROOF_GAP_BELOW_ATTACH_M -
                PA_ROOF_SPEAKER_EXTRA_DROP_M,
            0
        );

        if (matSteel) {
            const stackTopY =
                -ROOF_GAP_BELOW_ATTACH_M - PA_ROOF_SPEAKER_EXTRA_DROP_M;
            const winchCenterY =
                -WINCH_GAP_BELOW_ATTACH_M - WINCH_BODY_H_M / 2;
            const winchBottomY = winchCenterY - WINCH_BODY_H_M / 2;
            const ropeLen = Math.max(0.08, winchBottomY - stackTopY);
            const ropeMidY = (winchBottomY + stackTopY) / 2;
            for (const sx of [-WINCH_PAIR_SPACING_X_M, WINCH_PAIR_SPACING_X_M]) {
                const winch = new THREE.Mesh(
                    new THREE.BoxGeometry(0.11, WINCH_BODY_H_M, 0.1),
                    matSteel
                );
                winch.position.set(sx, winchCenterY, 0);
                g.add(winch);
                const rope = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        WINCH_ROPE_R_M,
                        WINCH_ROPE_R_M,
                        ropeLen,
                        8
                    ),
                    matSteel
                );
                rope.position.set(sx, ropeMidY, 0);
                g.add(rope);
            }
        }

        return g;
    }

    const { isLeft, matSteel, matSpeaker: matSpk, lpBase } = p;
    const dirX = -1;
    const sideShiftX = OLEDGER_SHIFT_X_M + LEFT_EXTRA_RIGHT_M;

    const g = new THREE.Group();
    g.name = 'PaDelayStyleSpeakerColumn';

    const inner = new THREE.Group();
    inner.scale.x = isLeft ? 1 : -1;
    g.add(inner);

    const addTube = (a, b, r = PIPE_R_M) => {
        const vec = new THREE.Vector3().subVectors(b, a);
        const len = vec.length();
        if (len < 0.05) return;
        const m = new THREE.Mesh(
            new THREE.CylinderGeometry(r, r, len, 10),
            matSteel
        );
        m.position.copy(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5));
        m.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            vec.clone().normalize()
        );
        inner.add(m);
    };

    const topO = new OLedgersLWAutoLock(CONSOLE_LEN_M);
    topO.group.rotation.y = Math.PI;
    topO.group.position.set(
        dirX * (CONSOLE_LEN_M / 2) + sideShiftX,
        0,
        0
    );
    inner.add(topO.group);

    const zBack = -DIAG_BACK_Z_M;
    const zVert = zBack + VERT_PIPE_DEPTH_Z_M;
    const vx = VERT_PIPE_OFFSET_X_M;
    const pVertTop = new THREE.Vector3(vx, 0, zVert);
    const pVertBot = new THREE.Vector3(
        vx,
        -CONSOLE_VERTICAL_M,
        zVert
    );
    addTube(pVertTop, pVertBot);

    const pBottomWedge = new THREE.Vector3(
        pVertBot.x + BOTTOM_WEDGE_RIGHT_X_M,
        pVertBot.y + BOTTOM_WEDGE_UP_M,
        pVertBot.z
    );
    const bottomHeadMount = new THREE.Group();
    bottomHeadMount.position.copy(pBottomWedge);
    const qVert = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, -1, 0)
    );
    bottomHeadMount.quaternion.copy(qVert);
    const flipY = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.PI
    );
    bottomHeadMount.quaternion.premultiply(flipY);
    bottomHeadMount.rotateZ(BOTTOM_WEDGE_ROT_Z_RAD);
    const towardTower = new THREE.Vector3(-dirX, 0, 0).normalize();
    const wasUp = new THREE.Vector3(0, 1, 0);
    const qTowardTower = new THREE.Quaternion().setFromUnitVectors(
        wasUp,
        towardTower
    );
    bottomHeadMount.quaternion.premultiply(qTowardTower);
    bottomHeadMount.rotateZ(Math.PI / 2);
    inner.add(bottomHeadMount);
    const standO = 0.025;
    lpBase._addOledgerWedgeHeadAtX(bottomHeadMount, CONSOLE_LEN_M, standO);

    const pDiagTop = new THREE.Vector3(
        dirX * CONSOLE_LEN_M +
            sideShiftX +
            DIAG_TUBE_LEFT_X_M,
        0,
        zBack + DIAG_TUBE_FORWARD_Z_M
    );
    addTube(pVertBot, pDiagTop);

    const liftY = COLUMN_LIFT_M;
    const hoist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, HOIST_DROP_M, 8),
        matSteel
    );
    hoist.position.set(
        dirX * CONSOLE_LEN_M + sideShiftX,
        -CONSOLE_VERTICAL_M - HOIST_DROP_M / 2 + liftY,
        0
    );
    inner.add(hoist);

    const xSpk = dirX * CONSOLE_LEN_M + sideShiftX;
    const yAttach =
        -CONSOLE_VERTICAL_M - HOIST_DROP_M + liftY;
    const totalStackH = ARRAY_COUNT * BOX_H_M + (ARRAY_COUNT - 1) * BOX_GAP_M;
    const speakerCol = new THREE.Group();
    speakerCol.position.set(xSpk, yAttach - totalStackH / 2, 0);
    speakerCol.rotation.y = Math.PI;
    const stepY = BOX_H_M + BOX_GAP_M;
    for (let i = 0; i < ARRAY_COUNT; i++) {
        const cab = new THREE.Mesh(
            new THREE.BoxGeometry(BOX_W_M, BOX_H_M, BOX_D_M),
            matSpk
        );
        cab.position.set(
            0,
            -totalStackH / 2 + BOX_H_M / 2 + i * stepY,
            0
        );
        speakerCol.add(cab);
    }
    inner.add(speakerCol);

    return g;
}

/** Jak na wieży (pełna konsola): Y grupy = poziom zaczepu − offset (m). */
export const PA_DELAY_SPEAKER_ROOF_ANCHOR_DOWN_M = CONSOLE_DOWN_M;

/**
 * Wing dachu — tylko głośniki: punkt zaczepu na kratę = poziom wózka winga − ten offset (m).
 */
export const PA_ROOF_SPEAKER_TRUSS_ATTACH_DOWN_M = 0.1;
