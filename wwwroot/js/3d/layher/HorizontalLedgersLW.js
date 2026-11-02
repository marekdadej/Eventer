import * as THREE from 'three';
import { LayherPartsBase } from './LayherCore.js';

export class HorizontalLedgersLW extends LayherPartsBase {
    constructor(fieldLength, fieldWidth) {
        super();
        this.fieldLength = fieldLength; 
        this.fieldWidth = fieldWidth;  
        
        this.data = this._getData();
        
        this.group = this._build();
        
        this.group.userData = {
            type: 'HorizontalLedgerLW',
            lengthField: this.fieldLength,
            widthField: this.fieldWidth,
            actualLength: this.data.actualLength,
            weight: this.data.weight,
            catalogNumber: this.data.catalogNumber
        };
    }

    _getData() {
        const dataMap = {
            0.73: { actualLength: 0.73, weight: 3.2, catalogNumber: '2603.073' },
            1.04: { actualLength: 1.04, weight: 4.0, catalogNumber: '2603.103' },
            1.09: { actualLength: 1.09, weight: 4.2, catalogNumber: '2603.109' },
            1.40: { actualLength: 1.40, weight: 5.1, catalogNumber: '2603.140' },
            1.57: { actualLength: 1.57, weight: 5.6, catalogNumber: '2603.157' },
            2.07: { actualLength: 2.07, weight: 7.2, catalogNumber: '2603.207' },
            2.57: { actualLength: 2.57, weight: 8.8, catalogNumber: '2603.257' },
            3.07: { actualLength: 3.07, weight: 10.3, catalogNumber: '2603.307' },
            4.14: { actualLength: 4.14, weight: 13.7, catalogNumber: '2603.414' }
        };

        if (dataMap[this.fieldLength]) {
            return dataMap[this.fieldLength];
        }
        
        return { 
            actualLength: this.fieldLength, 
            weight: this.fieldLength * 3.5, 
            catalogNumber: 'CUSTOM' 
        };
    }

    _build() {
        const group = new THREE.Group();
        const len = this.data.actualLength;
        const rPipe = 0.02415; 

        const standOffset = 0.025;

        const headConstructionOffset = 0.048;
 
        const totalStart = standOffset + headConstructionOffset;
        const totalEnd = len - (standOffset + headConstructionOffset);
        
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