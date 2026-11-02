import * as THREE from 'three';
import { MPTStandard } from './prolyte/MPTStandard.js?v=prolyte-side-scrim-align-rear-20260418c';
import { MPTFrame } from './prolyte/MPTFrame.js';
import { MPTLayherBase } from './prolyte/MPTLayherBase.js?v=layher-base-scrim-top-below-outline-20260418';
import { MPTSuspended } from './prolyte/MPTSuspended.js';

export class ProlyteMPT {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        
        // Strategie podpinają swoje grupy do this.group w swoich konstruktorach
        this.strategies = {
            'standard': new MPTStandard(this.group),
            'frame': new MPTFrame(this.group),
            'layher_base': new MPTLayherBase(this.group),
            'suspended': new MPTSuspended(this.group)
        };
        
        this.currentStrategy = null;
    }

    clear() {
        // UWAGA: Usunięto this.group.clear(), aby nie odłączać grup strategii od sceny!
        
        // Czyścimy tylko zawartość (geometrię/meshe) wewnątrz każdej strategii
        Object.values(this.strategies).forEach(s => {
            if (s.clear) s.clear();
        });
    }

    build(config) {
        // Najpierw czyścimy stare elementy
        this.clear();
        
        let variant = config.variant || 'standard';
        
        // Mapowanie nazw z formularza
        if (config.prolyteVar === 'frame' || config.aluVar === 'frame') variant = 'frame';
        if (config.aluVar === 'layher') variant = 'layher_base';

        if (this.strategies[variant]) {
            console.log(`Budowanie Prolyte wariant: ${variant}`);
            this.currentStrategy = this.strategies[variant];
            
            // Budujemy nową geometrię w wybranej strategii
            // (Jej grupa jest cały czas podpięta do this.group, więc zmiany będą widoczne)
            this.currentStrategy.build(config);
        } else {
            console.warn(`Nieznany wariant: ${variant}, używam standard.`);
            this.strategies['standard'].build(config);
        }
    }
}