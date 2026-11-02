import * as THREE from 'three';
import { LayherPartsBase } from './LayherCore.js';

export class OLedgersLWAutoLock extends LayherPartsBase {
    constructor(length) {
        super();
        this.length = length;
        
        this.data = this._getData();
        this.group = this._build();
        this.group.userData = {
            type: 'OLedgerLWAutoLock',
            nominalLength: this.length,
            actualLength: this.data.actualLength || this.length,
            weight: this.data.weight,
            catalogNumber: this.data.catalogNumber,
            packQuantity: this.data.packQuantity
        };
    }

    _getData() {
        const dataMap = {
            0.39: { weight: 1.9, packQuantity: 250, catalogNumber: '2601.039' },
            0.45: { weight: 2.1, packQuantity: 250, catalogNumber: '2601.045' },
            0.73: { weight: 2.9, packQuantity: 400, catalogNumber: '2601.073' },
            0.86: { weight: 3.3, packQuantity: 50, catalogNumber: '2601.086' },
            0.90: { weight: 3.4, packQuantity: 50, catalogNumber: '2601.090' },
            1.04: { weight: 3.8, packQuantity: 50, catalogNumber: '2601.103' },
            1.09: { weight: 4.0, packQuantity: 50, catalogNumber: '2601.109' },
            1.29: { weight: 4.6, packQuantity: 50, catalogNumber: '2601.129' },
            1.40: { weight: 5.0, packQuantity: 50, catalogNumber: '2601.140' },
            1.57: { weight: 5.5, packQuantity: 50, catalogNumber: '2601.157' },
            2.07: { weight: 7.0, packQuantity: 50, catalogNumber: '2601.207' },
            2.57: { weight: 8.5, packQuantity: 50, catalogNumber: '2601.257' },
            3.07: { weight: 10.1, packQuantity: 50, catalogNumber: '2601.307' },
            4.14: { weight: 13.4, packQuantity: 50, catalogNumber: '2601.414' }
        };

        if (!dataMap[this.length]) {
            return { 
                weight: this.length * 3.3, 
                packQuantity: 50, 
                catalogNumber: 'CUSTOM' 
            };
        }

        return dataMap[this.length];
    }

    _build() {
        const group = new THREE.Group();
        const len = this.length;
        const rPipe = 0.02415; 

        const standOffset = 0.025;
        const headOffset = 0.048;

        const totalStart = standOffset + headOffset;
        const totalEnd = len - (standOffset + headOffset);
        const tubeLen = totalEnd - totalStart;

        const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(rPipe, rPipe, tubeLen, 24),
            this.matGalvNew
        );
        tube.rotation.z = Math.PI / 2;
        tube.position.x = len / 2;
        group.add(tube);

        this._addOledgerWedgeConnectionHeads(group, len, standOffset);

        group.castShadow = false;
        group.receiveShadow = false;

        return group;
    }
}

export class GuardRailT13 extends LayherPartsBase {
    constructor(length) {
        super();
        this.length = length; 
        this.data = this._getData();
        this.group = this._build();
        this.group.userData = {
            type: 'GuardRailT13',
            length: this.length,
            weight: this.data.weight,
            catalogNumber: this.data.catalogNumber,
            packQuantity: this.data.packQuantity
        };
    }

    _getData() {
        const dataMap = {
            1.04: { weight: 8.1, packQuantity: 40, catalogNumber: '5417.104' },
            2.07: { weight: 14.4, packQuantity: 40, catalogNumber: '5417.207' },
            2.57: { weight: 18.7, packQuantity: 40, catalogNumber: '5417.257' }
        };

        if (!dataMap[this.length]) {
            return { 
                weight: this.length * 7.0, 
                packQuantity: 40, 
                catalogNumber: 'CUSTOM-T13' 
            };
        }
        return dataMap[this.length];
    }

    _build() {
        const group = new THREE.Group();
        const len = this.length;
        const rPipe = 0.02;
        const standOffset = 0.025;
        const railLen = len - 2 * standOffset;

        const topRail = new THREE.Mesh(
            new THREE.CylinderGeometry(rPipe, rPipe, railLen, 12),
            this.matGalvNew
        );
        topRail.rotation.z = Math.PI / 2;
        topRail.position.set(len / 2, 1.0, 0);
        group.add(topRail);

        const midRail = new THREE.Mesh(
            new THREE.CylinderGeometry(rPipe, rPipe, railLen, 12),
            this.matGalvNew
        );
        midRail.rotation.z = Math.PI / 2;
        midRail.position.set(len / 2, 0.5, 0);
        group.add(midRail);

        const vHeight = 0.5;
        const vGeo = new THREE.CylinderGeometry(rPipe, rPipe, vHeight, 12);
        
        const vLeft = new THREE.Mesh(vGeo, this.matGalvNew);
        vLeft.position.set(standOffset + 0.05, 0.75, 0); 
        group.add(vLeft);

        const vRight = new THREE.Mesh(vGeo, this.matGalvNew);
        vRight.position.set(len - standOffset - 0.05, 0.75, 0);
        group.add(vRight);

        const bars = Math.floor(len / 0.12) - 1; 
        if (bars > 0) {
            const barGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6);
            const step = railLen / (bars + 1);
            const startX = standOffset;

            for(let i=1; i<=bars; i++) {
                const bx = startX + i * step;
                const barBetween = new THREE.Mesh(barGeo, this.matGalvNew);
                barBetween.position.set(bx, 0.75, 0);
                group.add(barBetween);
            }
        }

        group.castShadow = false;
        group.receiveShadow = false;
        return group;
    }
}