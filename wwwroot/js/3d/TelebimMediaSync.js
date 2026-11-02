/**
 * Wspólne źródło wideo/obrazu dla wielu telebimów (dach Prolyte + wieża FOH):
 * jeden element {@link HTMLVideoElement} / jedna tekstura bazowa obrazu,
 * osobne {@link THREE.VideoTexture} lub klony z tym samym obrazem + kadrowanie cover per ekran.
 */
import * as THREE from 'three';
import {
    classifyTelebimMediaUrl,
    applyTelebimTextureCover,
    telebimFixDataUrlMimeIfSniffed,
    sniffTelebimDataUrlMime
} from './prolyte/ProlyteRigExtras.js';

/**
 * @param {string} urlRaw
 * @returns {null | { createVideoTextureForScreen: (w: number, h: number) => THREE.VideoTexture, dispose: () => void }}
 */
export function createSharedTelebimVideoSession(urlRaw) {
    const { url, treatAsVideo } = classifyTelebimMediaUrl(urlRaw);
    if (!treatAsVideo || !url) return null;

    let alive = true;
    /** @type {HTMLVideoElement | null} */
    let video = null;
    const blobRevokers = [];

    const ensureVideo = () => {
        if (video) return video;
        video = document.createElement('video');
        if (/^https?:\/\//i.test(url)) {
            video.crossOrigin = 'anonymous';
        }
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.preload = 'auto';
        return video;
    };

    const tryPlay = (tex) => {
        if (!alive || !tex) return;
        tex.needsUpdate = true;
        const v = ensureVideo();
        v.play().catch(() => {});
    };

    const wireTexture = (tex, screenW, screenH) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        const onDim = () => {
            if (!alive) return;
            applyTelebimTextureCover(tex, screenW, screenH);
            tex.needsUpdate = true;
            tryPlay(tex);
        };
        const v = ensureVideo();
        if (v.readyState >= HTMLMediaElement.HAVE_METADATA) {
            onDim();
        } else {
            v.addEventListener('loadedmetadata', onDim, { once: true });
        }
        v.addEventListener('loadeddata', onDim, { once: true });
        v.addEventListener('canplay', () => tryPlay(tex), { once: true });
    };

    const startLoad = () => {
        const v = ensureVideo();
        const fixedUrl = /^data:/i.test(url) ? telebimFixDataUrlMimeIfSniffed(url) : url;
        if (fixedUrl.startsWith('data:')) {
            fetch(fixedUrl)
                .then((r) => {
                    if (!alive || !r.ok) throw new Error('data url fetch');
                    return r.blob();
                })
                .then((blob) => {
                    if (!alive) return;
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
                    blobRevokers.push(() => {
                        try {
                            URL.revokeObjectURL(objectUrl);
                        } catch (_) {
                            /* ignore */
                        }
                    });
                    v.src = objectUrl;
                    v.load();
                })
                .catch(() => {
                    if (!alive) return;
                    v.src = fixedUrl;
                    v.load();
                });
        } else {
            v.src = fixedUrl;
            v.load();
        }
    };

    let loadStarted = false;

    return {
        createVideoTextureForScreen(screenW, screenH) {
            if (!loadStarted) {
                loadStarted = true;
                startLoad();
            }
            const v = ensureVideo();
            const tex = new THREE.VideoTexture(v);
            wireTexture(tex, screenW, screenH);
            return tex;
        },
        dispose() {
            alive = false;
            for (const r of blobRevokers) {
                try {
                    r();
                } catch (_) {
                    /* ignore */
                }
            }
            blobRevokers.length = 0;
            if (video) {
                try {
                    video.pause();
                    video.removeAttribute('src');
                    video.load();
                } catch (_) {
                    /* ignore */
                }
                video = null;
            }
        }
    };
}

/**
 * Jedna tekstura bazowa obrazu; klony z osobnym kadrowaniem cover per ekran.
 * @param {string} urlRaw
 */
export function createSharedTelebimImageSession(urlRaw) {
    const { url, treatAsImage } = classifyTelebimMediaUrl(urlRaw);
    if (!treatAsImage || !url) return null;

    let alive = true;
    /** @type {THREE.Texture | null} */
    let baseTexture = null;
    /** @type {(() => void)[]} */
    const waiters = [];

    const loader = new THREE.TextureLoader();
    if (/^https?:\/\//i.test(url)) {
        loader.setCrossOrigin('anonymous');
    }
    const imageLoadUrl = telebimFixDataUrlMimeIfSniffed(url);
    loader.load(
        imageLoadUrl,
        (tex) => {
            if (!alive) {
                tex.dispose();
                return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            baseTexture = tex;
            const q = waiters.splice(0);
            for (const w of q) {
                try {
                    w();
                } catch (_) {
                    /* ignore */
                }
            }
        },
        undefined,
        () => {
            const q = waiters.splice(0);
            for (const w of q) {
                try {
                    w();
                } catch (_) {
                    /* ignore */
                }
            }
        }
    );

    return {
        /**
         * @param {number} screenW
         * @param {number} screenH
         * @param {(mat: THREE.MeshBasicMaterial, disposeClone: () => void) => void} onReady
         */
        whenReady(screenW, screenH, onReady) {
            const build = () => {
                if (!alive || !baseTexture) return;
                const t = baseTexture.clone();
                applyTelebimTextureCover(t, screenW, screenH);
                const mat = new THREE.MeshBasicMaterial({
                    map: t,
                    side: THREE.FrontSide
                });
                onReady(mat, () => {
                    try {
                        t.dispose();
                    } catch (_) {
                        /* ignore */
                    }
                });
            };
            if (baseTexture) build();
            else waiters.push(build);
        },
        dispose() {
            alive = false;
            waiters.length = 0;
            if (baseTexture) {
                try {
                    baseTexture.dispose();
                } catch (_) {
                    /* ignore */
                }
                baseTexture = null;
            }
        }
    };
}
