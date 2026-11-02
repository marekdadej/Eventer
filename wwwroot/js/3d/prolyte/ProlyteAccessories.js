import * as THREE from 'three';
import { TrussFactory } from './TrussFactory.js'; 

export class ProlyteAccessories {
    constructor() {
        this.initMaterials();
        this.tf = new TrussFactory(); 
    }

    initMaterials() {
        this.matAlu = new THREE.MeshStandardMaterial({
            color: 0xdddddd,
            metalness: 0.6,
            roughness: 0.4
        });
        this.matSteelBlack = new THREE.MeshStandardMaterial({
            color: 0x222222,
            metalness: 0.3,
            roughness: 0.7
        });
        this.matCoupler = new THREE.MeshStandardMaterial({
            color: 0xaaaaaa, 
            metalness: 0.5,
            roughness: 0.5
        });
    }

    // Metoda tworząca BoxCorner 40V
    createBoxCorner40(faces = { xp: true, xm: true, yp: true, ym: true, zp: true, zm: true }) {
        const group = new THREE.Group();
        const size = 0.39; 
        const plateThick = 0.01; 

        const plateGeo = new THREE.BoxGeometry(size, size, plateThick);
        
        // Płyty (Faces)
        const p1 = new THREE.Mesh(plateGeo, this.matAlu); p1.position.z = size/2; group.add(p1);  
        const p2 = new THREE.Mesh(plateGeo, this.matAlu); p2.position.z = -size/2; group.add(p2); 
        
        const p3 = new THREE.Mesh(plateGeo, this.matAlu); p3.rotation.y = Math.PI/2; p3.position.x = size/2; group.add(p3); 
        const p4 = new THREE.Mesh(plateGeo, this.matAlu); p4.rotation.y = Math.PI/2; p4.position.x = -size/2; group.add(p4); 

        const p5 = new THREE.Mesh(plateGeo, this.matAlu); p5.rotation.x = Math.PI/2; p5.position.y = size/2; group.add(p5); 
        const p6 = new THREE.Mesh(plateGeo, this.matAlu); p6.rotation.x = Math.PI/2; p6.position.y = -size/2; group.add(p6); 

        // Łączniki Standardowe
        if (faces.zp) this._addConnectorsToFace(group, size, 'z+'); 
        if (faces.zm) this._addConnectorsToFace(group, size, 'z-'); 
        if (faces.xp) this._addConnectorsToFace(group, size, 'x+'); 
        if (faces.xm) this._addConnectorsToFace(group, size, 'x-'); 
        if (faces.yp) this._addConnectorsToFace(group, size, 'y+'); 
        if (faces.ym) this._addConnectorsToFace(group, size, 'y-'); 

        group.userData = { type: 'BoxCorner40V' };
        return group;
    }

    _addConnectorsToFace(group, size, face) {
        const offset = size / 2 + 0.04; 
        const ax = size / 2; 

        const positions = [
            [-ax, -ax], [ax, -ax],
            [-ax, ax],  [ax, ax]
        ];

        const couplerGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.08, 12);

        positions.forEach(pos => {
            const c = new THREE.Mesh(couplerGeo, this.matCoupler);
            
            if (face === 'z+') { c.rotation.x = Math.PI/2; c.position.set(pos[0], pos[1], offset); }
            if (face === 'z-') { c.rotation.x = Math.PI/2; c.position.set(pos[0], pos[1], -offset); }
            
            if (face === 'x+') { c.rotation.z = Math.PI/2; c.position.set(offset, pos[1], pos[0]); }
            if (face === 'x-') { c.rotation.z = Math.PI/2; c.position.set(-offset, pos[1], pos[0]); }

            if (face === 'y+') { c.position.set(pos[0], offset, pos[1]); }
            if (face === 'y-') { c.position.set(pos[0], -offset, pos[1]); }

            group.add(c);
        });
    }

    // --- GÓRNY WĘZEŁ (RIDGE NODE) ---
    createRidgeNode(boxFaces = { xp:false, xm:false, yp:false, ym:true, zp:true, zm:false }) {
        const group = new THREE.Group();
        const size = 0.39;
        
        // Rdzeń kostki
        const core = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), this.matAlu);
        group.add(core);

        // Łączniki standardowe: Tylko DÓŁ (ym) i TYŁ (zp)
        if (boxFaces.ym) this._addConnectorsToFace(group, size, 'y-');
        if (boxFaces.zp) this._addConnectorsToFace(group, size, 'z+');
        
        // --- NOWE ŁĄCZNIKI KĄTOWE (ZGODNIE Z CZERWONYM SZKICEM) ---
        // Tylko u góry, skierowane w dół po skosie
        this._addAngledHinges(group, size);

        // USUNIĘTO: _addTriangleConnectors dla ramion bocznych.
        // Dzięki temu znikają te dolne łączniki, które przekreśliłeś na niebiesko.
        
        group.userData = { type: 'RidgeNode' };
        return group;
    }

    // Nowa metoda: Łączniki w górnych rogach, pochylone w dół
    _addAngledHinges(group, size) {
        const half = size / 2;
        // Tuleja długa
        const geo = new THREE.CylinderGeometry(0.028, 0.028, 0.15, 12); 

        const roofAngle = Math.atan2(2.0, 5.0); // Kąt dachu

        // Pozycje Z (Przód i Tył kostki)
        // Odsunięte od środka o half (0.195)
        const zPos = [half - 0.04, -half + 0.04]; 

        // Pozycja Y: Górna krawędź
        const yPos = half; 

        // Pozycja X: Krawędzie boczne
        const xPosR = half;
        const xPosL = -half;

        zPos.forEach(z => {
            // --- PRAWA STRONA (X+) ---
            const cR = new THREE.Mesh(geo, this.matCoupler);
            cR.position.set(xPosR, yPos, z);
            // Obracamy: cylinder (oś Y) kładziemy (-90) i pochylamy o kąt dachu
            // Chcemy, żeby góra cylindra była w rogu, a dół celował w dół-prawo.
            // Rotacja Z: -90 (poziomo w prawo) - roofAngle (w dół)
            cR.rotation.z = -(Math.PI / 2 + roofAngle);
            // Przesunięcie lokalne, żeby cylinder "wychodził" z rogu, a nie był w nim wycentrowany
            cR.position.x += 0.04;
            cR.position.y -= 0.02;
            group.add(cR);

            // --- LEWA STRONA (X-) ---
            const cL = new THREE.Mesh(geo, this.matCoupler);
            cL.position.set(xPosL, yPos, z);
            // Rotacja w drugą stronę: 90 (poziomo w lewo) + roofAngle (w dół)
            cL.rotation.z = (Math.PI / 2 + roofAngle);
            cL.position.x -= 0.04;
            cL.position.y -= 0.02;
            group.add(cL);
        });
    }

    // Ta metoda została usunięta z createRidgeNode, aby wyczyścić dolne łączniki,
    // ale zostawiam ją w klasie, jeśli będzie potrzebna gdzie indziej.
    _addTriangleConnectors(parent) {
        const ax = 0.239 / 2;
        const h = (0.239 * Math.sqrt(3)) / 2;
        
        const couplerGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.1, 12);
        couplerGeo.rotateZ(Math.PI/2); 

        const c1 = new THREE.Mesh(couplerGeo, this.matCoupler);
        c1.position.set(-0.05, h/2, 0); 
        parent.add(c1);

        const c2 = new THREE.Mesh(couplerGeo, this.matCoupler);
        c2.position.set(-0.05, -h/2, ax);
        parent.add(c2);

        const c3 = new THREE.Mesh(couplerGeo, this.matCoupler);
        c3.position.set(-0.05, -h/2, -ax);
        parent.add(c3);
    }
     
    /**
     * @param {number} height
     * @param {{ omitBottomFoot?: boolean }} [options] — bez dolnego narożnika na obwiedni (np. dach na bazach Layher)
     */
    createRidgeSupportAssembly(height = 1.5, options = {}) {
        const { omitBottomFoot = false } = options;
        const group = new THREE.Group();

        // 1. Dolny Box Corner (metalowa „podstawa” na kracie obwiedni)
        const bottomCorner = this.createBoxCorner40({
            xp: true, xm: true, 
            yp: true,           
            ym: false,          // WYŁĄCZONE
            zp: true,           
            zm: false           // WYŁĄCZONE
        });
        bottomCorner.position.y = -0.20;
        if (omitBottomFoot) {
            bottomCorner.visible = false;
        }
        group.add(bottomCorner);

        // 2. Krata pionowa 1m
        const trussLen = 1.0; 
        const spacer = this.tf.createTrussSegment(trussLen, 'H40V'); 
        spacer.rotation.z = Math.PI / 2; 
        spacer.position.y = (0.39/2 + trussLen/2) - 0.60; 
        group.add(spacer);

        // 3. Górny Węzeł (Top Node)
        const topNode = this.createRidgeNode({
            xp: false, xm: false, // Boki standardowe WYŁĄCZONE
            yp: false,            
            ym: true,             // Dół TAK (do słupka)
            zp: true,             // Tył TAK (do kalenicy)
            zm: false             
        });
        
        topNode.position.y = 0.39/2 + trussLen + 0.39/2;
        group.add(topNode);

        return group;
    }
}