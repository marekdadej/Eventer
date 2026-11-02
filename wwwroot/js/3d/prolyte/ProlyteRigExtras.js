import * as THREE from 'three';

/** Od końców belki rig do punktu zaczepu liny / wyciągarki (m). */
export const PROLYTE_RIG_ROPE_INSET_FROM_END_M = 0.1;

/** Średnica liny zawieszenia rig (wizualizacja jako walec), m — 1 cm. */
export const PROLYTE_RIG_ROPE_DIAMETER_M = 0.01;

const H40_SECTION_M = 0.39;
const GAP_BELOW_TRUSS_M = 0.08;
const CABINET_DEPTH_M = 0.05;
const LIGHT_BOX_M = 0.4;
const LIGHT_DROP_BELOW_TRUSS_M = 0.3;
const LIGHT_EXTRA_UP_Y_M = 0.4;
/** Dodatkowe obniżenie lamp pod kreską rig (m). */
const ROOF_RIG_LIGHT_FIXTURE_EXTRA_LOWER_M = 0.02;
const LIGHT_CYL_LEN_M = 0.1;
const LIGHT_CYL_R_M = 0.175;
const LIGHT_RING_TUBE_M = 0.018;

function telebimDecodeDataUrlBase64Prefix(url, maxB64Len = 800) {
    const u = (url || '').trim();
    const comma = u.indexOf(';base64,');
    if (comma < 0) return null;
    let b64 = u.slice(comma + 8, comma + 8 + maxB64Len);
    const pad = b64.length % 4;
    if (pad) b64 += '='.repeat(4 - pad);
    try {
        return atob(b64);
    } catch {
        return null;
    }
}

function sniffTelebimDataUrlKind(url) {
    const mime = sniffTelebimDataUrlMime(url);
    if (!mime) return null;
    return mime.startsWith('image/') ? 'image' : 'video';
}

export function sniffTelebimDataUrlMime(url) {
    const bin = telebimDecodeDataUrlBase64Prefix(url);
    if (!bin || bin.length < 12) return null;
    const b = (i) => bin.charCodeAt(i);
    if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
    if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return 'image/png';
    if (bin.slice(0, 6) === 'GIF89a' || bin.slice(0, 6) === 'GIF87a') return 'image/gif';
    if (bin.slice(0, 4) === 'RIFF' && bin.slice(8, 12) === 'WEBP') return 'image/webp';
    if (b(0) === 0x42 && b(1) === 0x4d) return 'image/bmp';
    for (let i = 0; i <= 64 && i + 8 <= bin.length; i++) {
        if (bin.slice(i, i + 4) === 'ftyp') {
            const brand = bin.slice(i + 4, i + 8);
            if (brand === 'qt  ' || brand === 'QT  ') return 'video/quicktime';
            return 'video/mp4';
        }
    }
    if (b(0) === 0x1a && b(1) === 0x45 && b(2) === 0xdf && b(3) === 0xa3) return 'video/webm';
    if (bin.slice(0, 4) === 'OggS') return 'video/ogg';
    return null;
}

export function telebimFixDataUrlMimeIfSniffed(url) {
    const u = (url || '').trim();
    if (!u.startsWith('data:') || !/;base64,/i.test(u)) return u;
    const sniffed = sniffTelebimDataUrlMime(u);
    if (!sniffed) return u;
    const m = /^data:([^;,]*)(;base64,.+)/i.exec(u);
    if (!m) return u;
    const declared = (m[1] || '').toLowerCase().trim();
    if (declared === sniffed) return u;
    if (sniffed.startsWith('image/') && declared.startsWith('image/')) return u;
    if (sniffed.startsWith('video/') && declared.startsWith('video/')) {
        return `data:${sniffed}${m[2]}`;
    }
    return `data:${sniffed}${m[2]}`;
}

function telebimImageUrlLooksLoadable(url) {
    const u = (url || '').trim();
    if (!u) return false;
    if (/^data:image\//i.test(u)) return true;
    if (/^data:/i.test(u) && sniffTelebimDataUrlKind(u) === 'image') return true;
    if (
        /^https?:\/\//i.test(u) &&
        /\.(jpe?g|png|gif|webp|bmp|svg)(\?|#|$)/i.test(u)
    ) {
        return true;
    }
    return false;
}

function telebimVideoUrlLooksPlayable(url) {
    const u = (url || '').trim();
    if (!u) return false;
    if (/^data:image\//i.test(u)) return false;
    if (/^data:/i.test(u) && sniffTelebimDataUrlKind(u) === 'image') return false;
    if (u.startsWith('blob:')) return true;
    if (u.startsWith('http://') || u.startsWith('https://')) return true;
    if (!u.startsWith('data:')) return false;
    const m = /^data:([^;,]*)/i.exec(u);
    const mime = (m && m[1] != null ? String(m[1]) : '').toLowerCase().trim();
    if (mime.startsWith('video/')) return true;
    return sniffTelebimDataUrlKind(u) === 'video';
}

/** Telebim na belce rig: przesunięcie w stronę widowni (+Z), m. */
export const ROOF_RIG_TELEBIM_FORWARD_Z_M = 0.1;

/**
 * Klasyfikacja URL telebimu (obraz / wideo / brak).
 * @param {string} videoUrl
 * @returns {{ url: string, treatAsImage: boolean, treatAsVideo: boolean }}
 */
export function classifyTelebimMediaUrl(videoUrl) {
    const url = (videoUrl || '').trim();
    const dataSniff = url.startsWith('data:') ? sniffTelebimDataUrlKind(url) : null;
    const treatAsImage =
        !!url && (telebimImageUrlLooksLoadable(url) || dataSniff === 'image');
    const treatAsVideo =
        !!url &&
        !treatAsImage &&
        (dataSniff === 'video' || telebimVideoUrlLooksPlayable(url));
    return { url, treatAsImage, treatAsVideo };
}

/**
 * Kadrowanie jak object-fit: cover — to samo na każdym telebimie w jego proporcji ekranu.
 * @param {THREE.Texture} texture
 * @param {number} elementW
 * @param {number} elementH
 */
export function applyTelebimTextureCover(texture, elementW, elementH) {
    if (!texture || !elementW || !elementH) return;
    const run = () => {
        const im = texture.image;
        if (!im) return;
        const iw = im.videoWidth || im.naturalWidth || im.width || 0;
        const ih = im.videoHeight || im.naturalHeight || im.height || 0;
        if (!iw || !ih) return;
        const elA = elementW / elementH;
        const imA = iw / ih;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        if (imA > elA) {
            const r = elA / imA;
            texture.repeat.set(r, 1);
            texture.offset.set((1 - r) / 2, 0);
        } else {
            const r = imA / elA;
            texture.repeat.set(1, r);
            texture.offset.set(0, (1 - r) / 2);
        }
        texture.needsUpdate = true;
    };
    run();
}

const _ropeUp = new THREE.Vector3(0, 1, 0);
const _ropeA = new THREE.Vector3();
const _ropeB = new THREE.Vector3();
const _ropeDir = new THREE.Vector3();

/**
 * Dwie liny zawieszenia (walec Ø {@link PROLYTE_RIG_ROPE_DIAMETER_M}) od belki (yBot) do góry kraty (yTop).
 * Dla pionu: zTop = zBot; ogólnie odcinek prostoliniowy między (x, yTop, zTop) a (x, yBot, zBot).
 */
export function addTwinRigRopes(group, xL, xR, yTop, zTop, yBot, zBot) {
    const radius = PROLYTE_RIG_ROPE_DIAMETER_M / 2;
    const ropeMat = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        roughness: 0.88,
        metalness: 0.12
    });
    const addOne = (x) => {
        _ropeA.set(x, yTop, zTop);
        _ropeB.set(x, yBot, zBot);
        _ropeDir.subVectors(_ropeA, _ropeB);
        const height = _ropeDir.length();
        if (height < 1e-6) return;

        const geo = new THREE.CylinderGeometry(radius, radius, height, 10);
        const mesh = new THREE.Mesh(geo, ropeMat);
        mesh.position.lerpVectors(_ropeA, _ropeB, 0.5);
        mesh.quaternion.setFromUnitVectors(_ropeUp, _ropeDir.normalize());
        mesh.name = 'ProlyteRigRope';
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        group.add(mesh);
    };

    addOne(xL);
    addOne(xR);
}

/**
 * Reflektor jak na wieży FOH, obrócony o 180° wokół Y — „przód” (−Z lokalne) w stronę widowni (+Z świata).
 */
export function createRoofRigParFixtureFacingAudience() {
    const boxS = LIGHT_BOX_M;
    const cylLen = LIGHT_CYL_LEN_M;
    const cylR = LIGHT_CYL_R_M;
    const ringTube = LIGHT_RING_TUBE_M;
    const ringMaj = cylR + ringTube * 0.52;

    const matHousing = new THREE.MeshStandardMaterial({
        color: 0x070707,
        roughness: 0.92,
        metalness: 0.06
    });
    const matLens = new THREE.MeshStandardMaterial({
        color: 0xfff3e6,
        roughness: 0.38,
        metalness: 0,
        emissive: 0x4a3528,
        emissiveIntensity: 0.42
    });

    const g = new THREE.Group();
    g.name = 'RoofRigParFixture';

    const box = new THREE.Mesh(new THREE.BoxGeometry(boxS, boxS, boxS), matHousing);
    g.add(box);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(ringMaj, ringTube, 14, 40),
        matHousing
    );
    ring.position.z = -boxS / 2 + ringTube * 0.4;
    g.add(ring);

    const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(cylR, cylR, cylLen, 28),
        matLens
    );
    cyl.rotation.x = Math.PI / 2;
    cyl.position.z = -boxS / 2 - cylLen / 2;
    g.add(cyl);

    g.rotation.y = Math.PI;
    return g;
}

/**
 * Reflektory wzdłuż belki świetlnej (oś X), zwis pod kratą, skierowane do widowni.
 */
export function addRoofRigLightingAlongBeam(group, x0, spanM, yBeam, zLine) {
    const yTrussBottom = yBeam - H40_SECTION_M / 2 - GAP_BELOW_TRUSS_M;
    const yFixture =
        yTrussBottom -
        LIGHT_DROP_BELOW_TRUSS_M -
        LIGHT_BOX_M / 2 +
        LIGHT_EXTRA_UP_Y_M -
        ROOF_RIG_LIGHT_FIXTURE_EXTRA_LOWER_M;

    const nFix = Math.max(3, Math.ceil(spanM / 1.25));
    for (let k = 0; k < nFix; k++) {
        const u = (k + 0.5) / nFix;
        const xLgt = x0 + u * spanM;
        const fixture = createRoofRigParFixtureFacingAudience();
        fixture.position.set(xLgt, yFixture, zLine);
        fixture.name = 'RoofRigLightingLamp';
        group.add(fixture);
    }
}

/**
 * Telebim od belki tylnej rig: ekran od dołu belki do {@code stageTopY + clearanceAboveDeckM} (świat Y).
 * Ekran skierowany w +Z (do widowni). Zwraca {@link dispose}.
 */
export function buildRoofRigTelebimFromBeam(
    group,
    {
        x0,
        spanM,
        yBeam,
        zRear,
        stageTopY,
        clearanceAboveDeckM = 0.1,
        videoUrl = '',
        telebimSharedVideo = null,
        telebimSharedImage = null
    }
) {
    const disposeFns = [];
    const yTrussBottom = yBeam - H40_SECTION_M / 2 - GAP_BELOW_TRUSS_M;
    const yScreenBottom = stageTopY + clearanceAboveDeckM;
    const screenH = Math.max(0.25, yTrussBottom - yScreenBottom);
    const yScreen = (yTrussBottom + yScreenBottom) * 0.5;
    const xMid = x0 + spanM / 2;

    const screenW = Math.min(spanM * 0.88, spanM >= 10 ? 9.5 : spanM * 0.92);
    const depth = CABINET_DEPTH_M;
    /** Środek szafy: przód (+Z lokalne) w stronę widowni; +10 cm w +Z względem poprzedniego ustawienia. */
    const zCab = zRear - depth / 2 - 0.02 + ROOF_RIG_TELEBIM_FORWARD_Z_M;

    const blackMat = new THREE.MeshBasicMaterial({
        color: 0x000000,
        side: THREE.FrontSide
    });
    const placeholderMat = new THREE.MeshStandardMaterial({
        color: 0x1c2a44,
        roughness: 0.75,
        metalness: 0.15,
        side: THREE.FrontSide
    });

    const cabinetGeom = new THREE.BoxGeometry(screenW, screenH, depth);

    const addCabinet = (frontFaceMat) => {
        const cabinetMats = [
            blackMat,
            blackMat,
            blackMat,
            blackMat,
            frontFaceMat,
            blackMat
        ];
        const cabinet = new THREE.Mesh(cabinetGeom, cabinetMats);
        cabinet.position.set(xMid, yScreen, zCab);
        cabinet.name = 'RoofRigTelebimCabinet';
        group.add(cabinet);
        return cabinet;
    };

    const { url, treatAsImage, treatAsVideo } = classifyTelebimMediaUrl(videoUrl);

    if (treatAsImage) {
        const cabinet = addCabinet(placeholderMat);
        if (telebimSharedImage) {
            let disposeClone = null;
            telebimSharedImage.whenReady(screenW, screenH, (mat, disposer) => {
                disposeClone = disposer;
                if (!cabinet.parent) {
                    disposer();
                    return;
                }
                const prev = cabinet.material[4];
                if (prev && typeof prev.dispose === 'function') prev.dispose();
                cabinet.material = [blackMat, blackMat, blackMat, blackMat, mat, blackMat];
            });
            disposeFns.push(() => {
                if (typeof disposeClone === 'function') disposeClone();
            });
        } else {
            const loader = new THREE.TextureLoader();
            if (/^https?:\/\//i.test(url)) {
                loader.setCrossOrigin('anonymous');
            }
            const imageLoadUrl = telebimFixDataUrlMimeIfSniffed(url);
            loader.load(
                imageLoadUrl,
                (texture) => {
                    if (!cabinet.parent) {
                        texture.dispose();
                        return;
                    }
                    texture.colorSpace = THREE.SRGBColorSpace;
                    texture.minFilter = THREE.LinearFilter;
                    texture.magFilter = THREE.LinearFilter;
                    applyTelebimTextureCover(texture, screenW, screenH);
                    const mat = new THREE.MeshBasicMaterial({
                        map: texture,
                        side: THREE.FrontSide
                    });
                    const prev = cabinet.material[4];
                    if (prev && typeof prev.dispose === 'function') prev.dispose();
                    cabinet.material = [blackMat, blackMat, blackMat, blackMat, mat, blackMat];
                },
                undefined,
                () => {
                    if (typeof console !== 'undefined' && console.warn) {
                        console.warn('Telebim rig: nie udało się wczytać obrazu');
                    }
                }
            );
        }
    } else if (treatAsVideo) {
        if (telebimSharedVideo) {
            const tex = telebimSharedVideo.createVideoTextureForScreen(
                screenW,
                screenH
            );
            const frontFaceMat = new THREE.MeshBasicMaterial({
                map: tex,
                side: THREE.FrontSide
            });
            addCabinet(frontFaceMat);
            disposeFns.push(() => {
                try {
                    tex.dispose();
                } catch (_) {
                    /* ignore */
                }
            });
        } else {
        const video = document.createElement('video');
        if (/^https?:\/\//i.test(url)) {
            video.crossOrigin = 'anonymous';
        }
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.preload = 'auto';

        const tex = new THREE.VideoTexture(video);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        const frontFaceMat = new THREE.MeshBasicMaterial({
            map: tex,
            side: THREE.FrontSide
        });
        addCabinet(frontFaceMat);

        const startPlayback = () => {
            applyTelebimTextureCover(tex, screenW, screenH);
            tex.needsUpdate = true;
            video.play().catch(() => {});
        };
        const tryStart = () => {
            if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) startPlayback();
        };
        video.addEventListener('loadedmetadata', tryStart, { once: true });
        video.addEventListener('loadeddata', tryStart, { once: true });
        video.addEventListener('canplay', tryStart, { once: true });

        disposeFns.push(() => {
            try {
                video.pause();
                video.removeAttribute('src');
                video.load();
            } catch (_) {}
            tex.dispose();
        });

        const fixedUrl = /^data:/i.test(url) ? telebimFixDataUrlMimeIfSniffed(url) : url;
        if (fixedUrl.startsWith('data:')) {
            fetch(fixedUrl)
                .then((r) => {
                    if (!r.ok) throw new Error('data url fetch');
                    return r.blob();
                })
                .then((blob) => {
                    let t = blob.type;
                    if (!t || t === 'application/octet-stream') {
                        t = sniffTelebimDataUrlMime(fixedUrl) || 'video/mp4';
                    }
                    if (!t.startsWith('video/')) {
                        t = sniffTelebimDataUrlMime(fixedUrl) || 'video/mp4';
                    }
                    const out =
                        blob.type === t ? blob : new Blob([blob], { type: t });
                    const objectUrl = URL.createObjectURL(out);
                    disposeFns.push(() => URL.revokeObjectURL(objectUrl));
                    video.src = objectUrl;
                    video.load();
                    tryStart();
                })
                .catch(() => {
                    video.src = fixedUrl;
                    video.load();
                    tryStart();
                });
        } else {
            video.src = fixedUrl;
            video.load();
            tryStart();
        }
        }
    } else {
        addCabinet(placeholderMat);
    }

    return {
        dispose() {
            disposeFns.forEach((fn) => {
                try {
                    fn();
                } catch (_) {}
            });
        }
    };
}
