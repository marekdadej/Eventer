import * as THREE from 'three';
import { LayherPartsBase } from './LayherCore.js';

/** Górna rozeta: 10 cm poniżej górnego końca rury → nad ostatnią rozetą wystaje dokładnie 10 cm rurki. */
export const STANDARD_TOP_ROSETTE_OFFSET_FROM_END = 0.10;

/** Od dołu stojaka do pierwszej rozety: 40 cm samej rury. */
export const STANDARD_FIRST_ROSETTE_ABOVE_BASE_M = 0.4;

/** Od pierwszej rozety w górę: kolejne rozety co 50 cm (50 cm rury między rozetami). */
export const STANDARD_ROSETTE_SPACING_M = 0.5;

/** Ostatnia rozeta z pętli tuż pod górną (krótki moduł) → podwójna rozeta; scal jeśli odstęp < tego (m). */
const MIN_GAP_LAST_INTERMEDIATE_TO_TOP_ROSETTE_M = 0.15;

/**
 * Pozycje Y rozet na standardzie Layher: 40 cm rury, pierwsza rozeta, potem co 50 cm,
 * ostatnia na (długość − 10 cm) — nad nią 10 cm czopa.
 */
export function getDefaultVerticalStandardRosetteHeights(lengthM) {
    const L = Number(lengthM);
    const topY = L - STANDARD_TOP_ROSETTE_OFFSET_FROM_END;
    const heights = [];
    let y = STANDARD_FIRST_ROSETTE_ABOVE_BASE_M;
    while (y < topY - 1e-6) {
        heights.push(y);
        y += STANDARD_ROSETTE_SPACING_M;
    }
    if (
        heights.length > 0 &&
        topY - heights[heights.length - 1] < MIN_GAP_LAST_INTERMEDIATE_TO_TOP_ROSETTE_M
    ) {
        heights.pop();
    }
    heights.push(topY);
    return heights;
}

/** Orygle / rozety barierki: 40 cm, 90 cm, 140 cm od dołu stojaka (metry). Stojak 1 m: tylko 0,4 i 0,9. */
export const GUARDRAIL_OROGLE_HEIGHTS_1M_M = Object.freeze([0.4, 0.9]);
export const GUARDRAIL_OROGLE_HEIGHTS_1P5M_M = Object.freeze([0.4, 0.9, 1.4]);

export function getGuardrailRosetteHeights(lengthM) {
    const x = Number(lengthM);
    if (x >= 1.45 && x <= 1.55) return [...GUARDRAIL_OROGLE_HEIGHTS_1P5M_M];
    if (x >= 0.95 && x <= 1.05) return [...GUARDRAIL_OROGLE_HEIGHTS_1M_M];
    return null;
}

/** Stojaki dachu Layher — ten sam układ co zwykły standard (40 cm + co 50 cm + górna 10 cm pod czopem). */
export function getLayherRoofStandardRosetteHeights(lengthM) {
    return getDefaultVerticalStandardRosetteHeights(lengthM);
}

export class VerticalStandardsLW extends LayherPartsBase {
    /**
     * @param {number} length
     * @param {string} [variant]
     * @param {{ guardrailPost?: boolean, layherRoofPost?: boolean }} [options] barierka / dach Layher
     */
    constructor(length, variant = 'withSpigot', options = {}) {
        super();
        this.length = length;
        this.variant = variant;
        this.options = options;
        this.data = this._getData();
        this.group = this._build();
        this.group.userData = {
            type: 'VerticalStandardLW',
            variant: this.variant,
            length: this.length,
            weight: this.data.weight,
            catalogNumber: this.data.catalogNumber
        };
    }

    _getData() {
        const withSpigotData = {
            0.50: { weight: 2.7, catalogNumber: '2617.050' },
            1.00: { weight: 4.9, catalogNumber: '2617.100' },
            1.50: { weight: 7.1, catalogNumber: '2617.150' },
            2.00: { weight: 9.3, catalogNumber: '2617.200' },
            2.50: { weight: 11.5, catalogNumber: '2617.250' },
            3.00: { weight: 13.7, catalogNumber: '2617.300' },
            4.00: { weight: 18.1, catalogNumber: '2617.400' }
        };
        const withoutSpigotData = {
            0.50: { weight: 2.2, catalogNumber: '2619.050' },
            1.00: { weight: 4.4, catalogNumber: '2619.100' },
            1.50: { weight: 6.6, catalogNumber: '2619.150' },
            2.00: { weight: 8.8, catalogNumber: '2619.200' },
            2.50: { weight: 11.0, catalogNumber: '2619.250' },
            3.00: { weight: 13.2, catalogNumber: '2619.300' },
            4.00: { weight: 17.6, catalogNumber: '2619.400' }
        };

        const map = this.variant === 'withSpigot' ? withSpigotData : withoutSpigotData;
        return map[this.length] || { weight: 5.0, catalogNumber: 'UNKNOWN' };
    }

    _build() {
        const group = new THREE.Group();
        const rPipe = 0.02415;

        const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(rPipe, rPipe, this.length, 16),
            this.matGalvNew
        );
        tube.position.y = this.length / 2;
        tube.castShadow = false;
        tube.receiveShadow = false;
        group.add(tube);

        const capGeo = new THREE.CylinderGeometry(rPipe, rPipe, 0.005, 16);
        const cap = new THREE.Mesh(capGeo, this.matGalvNew);
        cap.position.y = this.length;
        group.add(cap);

        const guardrailHeights = this.options.guardrailPost ? getGuardrailRosetteHeights(this.length) : null;
        const layherRoofHeights = this.options.layherRoofPost ? getLayherRoofStandardRosetteHeights(this.length) : null;

        const addRosetteAt = (y) => {
            const ros = new THREE.Mesh(this.geoRosette, this.matGalvNew);
            ros.position.y = y;
            ros.castShadow = false;
            ros.receiveShadow = false;
            group.add(ros);
        };

        if (guardrailHeights) {
            guardrailHeights.forEach((y) => addRosetteAt(y));
        } else if (layherRoofHeights) {
            layherRoofHeights.forEach((y) => addRosetteAt(y));
        } else {
            getDefaultVerticalStandardRosetteHeights(this.length).forEach((y) => addRosetteAt(y));
        }

        return group;
    }
}


export class BaseJacks extends LayherPartsBase {
    constructor(type, extension = 0.3) {
        super();
        this.type = type; 
        this.extension = extension;
        this.group = this._build();
    }

    _build() {
        const group = new THREE.Group();
        const totalLen = 0.60;
        const plateW = 0.15;

        const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, 0.01, plateW), this.matGalvNew);
        plate.position.y = 0.005;
        group.add(plate);

        const rThread = 0.019;
        const thread = new THREE.Mesh(new THREE.CylinderGeometry(rThread, rThread, totalLen, 12), this.matGalvNew);
        thread.position.y = totalLen / 2;
        group.add(thread);

        const nut = new THREE.Mesh(this.geoWingNut, this.matCastSteel);
        nut.position.y = this.extension; 
        group.add(nut);

        return group;
    }
}

export class SpigotConnector extends LayherPartsBase {
    constructor() { super(); this.group = this._build(); }
    _build() {
        const group = new THREE.Group();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 12), this.matGalvNew);
        tube.position.y = 0.26;
        group.add(tube);
        return group;
    }
}

export class StandGuard extends LayherPartsBase {
    constructor() { super(); this.group = this._build(); }
    _build() {
        const group = new THREE.Group();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.5, 12), this.matGalvNew);
        tube.position.y = 0.25;
        group.add(tube);
        return group;
    }
}

export class RedPlug extends LayherPartsBase {
    constructor() { super(); this.group = this._build(); }
    _build() {
        return new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 12), this.matGalvNew);
    }
}

export class AntiSlipWoodPad extends LayherPartsBase {
    constructor() { super(); this.group = this._build(); }
    _build() {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.25), this.matPlywoodEvent);
        mesh.position.y = 0.0225;
        mesh.receiveShadow = false;
        return mesh;
    }
}

export class BaseCollarNormal extends LayherPartsBase {
    constructor() {
        super();
        this.group = this._build();
        this.group.userData = { type: 'BaseCollar' };
    }

    _build() {
        const group = new THREE.Group();
        const length = 0.24;
        const rCollar = 0.0265;

        const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(rCollar, rCollar, length, 24),
            this.matGalvNew
        );
        tube.position.y = length / 2;
        group.add(tube);

        const rimH = 0.04;
        const rimGeo = new THREE.CylinderGeometry(rCollar + 0.008, rCollar + 0.002, rimH, 24);
        const rim = new THREE.Mesh(rimGeo, this.matCastSteel);
        rim.position.y = 0.02 + rimH / 2;
        group.add(rim);

        const ros = new THREE.Mesh(this.geoRosette, this.matGalvNew);
        ros.position.y = 0.17;
        group.add(ros);

        return group;
    }
}