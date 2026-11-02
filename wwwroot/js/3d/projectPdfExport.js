/**
 * Eksport PDF: wizualizacje WebGL + parametry techniczne.
 * captureView z main.js (App3D).
 */
import { jsPDF } from 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/+esm';

const PAGE_MARGIN = 14;
const PAGE_BOTTOM = 12;

/** Jednolity podpis bloku FOH w PDF */
const FOH_LABEL = 'FOH (reżyserka przednia)';

function $(id) {
    return document.getElementById(id);
}

/** Checkbox w konfiguratorze: id camelCase / PascalCase lub name= (Tag Helper). */
function readCfgCheckbox(formId, ...candidates) {
    for (const c of candidates) {
        if (typeof c !== 'string' || c.startsWith('name:')) continue;
        const el = $(c);
        if (el && 'checked' in el) return !!el.checked;
    }
    const form = $(formId);
    if (form) {
        for (const c of candidates) {
            if (typeof c === 'string' && c.startsWith('name:')) {
                const n = c.slice(5);
                const el = form.querySelector(`input[type="checkbox"][name="${n}"]`);
                if (el && 'checked' in el) return !!el.checked;
            }
        }
    }
    return false;
}

function fmtM(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    return `${Number(n).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
}

/** Wyspa na końcu wybiegu (kwadrat) zależna od szerokości wybiegu. */
function catwalkIslandSizeM(widthM) {
    const w = parseFloat(widthM);
    return Math.abs(w - 3.11) < 0.02 ? 6.21 : 4.14;
}

function readShowCatwalkIsland(cfg) {
    const v = cfg.showCatwalkIsland ?? cfg.ShowCatwalkIsland;
    return v === true || v === 'true' || v === 'on' || v === 1 || v === '1';
}

function safeFileName(name) {
    const s = (name || 'Projekt').trim() || 'Projekt';
    return s.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 72);
}

function readConfigurator() {
    const wingBays = parseInt($('wingWidthBays')?.value || '0', 10) || 0;
    const wingM = wingBays * 2.07;
    const cfg = {
        name: $('Name')?.value?.trim() || 'Projekt',
        mainType: $('mainType')?.value || '',
        floorType: ($('floorType')?.value || '').toLowerCase(),
        stageWidth: parseFloat($('stageWidth')?.value || '0'),
        stageDepth: parseFloat($('stageDepth')?.value || '0'),
        stageHeight: parseFloat($('stageHeight')?.value || '0'),
        includeRoof: !!$('includeRoof')?.checked,
        roofType: ($('roofType')?.value || '').toLowerCase(),
        prolyteVariant: ($('prolyteVariant')?.value || '').toLowerCase(),
        alustageVariant: ($('alustageVariant')?.value || 'standard').toLowerCase(),
        alustageSuspensionMode: ($('alustageSuspensionMode')?.value || 'partial').toLowerCase(),
        alustageEnvelopeWidth: parseFloat($('alustageEnvelopeWidth')?.value || '12.7'),
        alustageScrim: !!$('alustageScrim')?.checked,
        roofClearance: parseFloat($('roofClearance')?.value || '0'),
        prolyteScrim: !!$('prolyteScrim')?.checked,
        prolyteRigTelebimBeam: !!$('prolyteRigTelebimBeam')?.checked,
        prolyteRigLightBeam1: !!$('prolyteRigLightBeam1')?.checked,
        prolyteRigLightBeam2: !!$('prolyteRigLightBeam2')?.checked,
        prolyteRigLightBeamFront: !!$('prolyteRigLightBeamFront')?.checked,
        addBallast: !!$('addBallast')?.checked,
        layherScrim: !!$('layherScrim')?.checked,
        paSpeakerWingMode: ($('paSpeakerWingMode')?.value || 'none').toLowerCase(),
        wingWidthM: wingM,
        includeFoh: !!$('includeFoh')?.checked,
        showFohMannequins: readCfgCheckbox(
            'configForm',
            'showFohMannequins',
            'ShowFohMannequins',
            'name:ShowFohMannequins'
        ),
        showStageMannequins: readCfgCheckbox(
            'configForm',
            'showStageMannequins',
            'ShowStageMannequins',
            'name:ShowStageMannequins'
        ),
        fohType: $('fohType')?.value || '',
        fohWidth: parseFloat($('fohWidth')?.value || '0'),
        fohDepth: parseFloat($('fohDepth')?.value || '0'),
        fohDist: parseFloat($('fohDist')?.value || '0'),
        fohTower: !!$('fohTower')?.checked,
        towerHeight: parseFloat($('towerHeight')?.value || '0'),
        towerDepth: parseFloat($('towerDepth')?.value || '0'),
        catwalkType: ($('catwalkType')?.value || 'none').toLowerCase(),
        catwalkDepth: parseFloat($('catwalkDepth')?.value || '0'),
        catwalkWidth: parseFloat($('catwalkWidth')?.value || '2.07'),
        catwalkGap: parseFloat($('catwalkGap')?.value || '2.07'),
        catwalkAngleDeg: parseFloat($('catwalkAngleDeg')?.value || '0'),
        showCatwalkIsland: readCfgCheckbox('configForm', 'showCatwalkIsland', 'ShowCatwalkIsland', 'name:ShowCatwalkIsland'),
        showStageFrontPaTowers: readCfgCheckbox(
            'configForm',
            'showStageFrontPaTowers',
            'ShowStageFrontPaTowers',
            'name:ShowStageFrontPaTowers'
        ),
        stageFrontPaTowerWidth: parseFloat(
            $('stageFrontPaTowerWidth')?.value || '4.14'
        ),
        showStageFrontTowerPa: readCfgCheckbox(
            'configForm',
            'showStageFrontTowerPa',
            'ShowStageFrontTowerPa',
            'name:ShowStageFrontTowerPa'
        ),
        showStageFrontTowerTelebim: readCfgCheckbox(
            'configForm',
            'showStageFrontTowerTelebim',
            'ShowStageFrontTowerTelebim',
            'name:ShowStageFrontTowerTelebim'
        ),
        showStageFrontTowerBallast: readCfgCheckbox(
            'configForm',
            'showStageFrontTowerBallast',
            'ShowStageFrontTowerBallast',
            'name:ShowStageFrontTowerBallast'
        ),
        riserCount: parseInt($('riserCount')?.value || '0', 10) || 0,
        riserSide: $('riserSide')?.value || '',
        riserWidth: (() => {
            const p = $('riserSizePair');
            if (p?.value) {
                const [a] = p.value.split('|');
                const x = parseFloat(a);
                if (Number.isFinite(x)) return x;
            }
            return parseFloat($('riserWidth')?.value || '0');
        })(),
        riserDepth: (() => {
            const p = $('riserSizePair');
            if (p?.value) {
                const parts = p.value.split('|');
                const x = parseFloat(parts[1]);
                if (Number.isFinite(x)) return x;
            }
            return parseFloat($('riserDepth')?.value || '0');
        })(),
        riserWallGrid: !!$('riserWallGrid')?.checked,
    };
    if (cfg.includeRoof && cfg.roofType === 'layher') {
        cfg.catwalkType = 'none';
        cfg.fohTower = false;
        cfg.riserCount = 0;
        cfg.riserWallGrid = false;
        cfg.includeFoh = false;
    }
    if (cfg.riserCount > 0) {
        cfg.floorType = 'layher';
    }
    return cfg;
}

function dataUrlToBase64(dataUrl) {
    const i = dataUrl.indexOf(',');
    return i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
}

function floorSystemLabel(ft) {
    if (ft === 'peri') return 'Peri (płyta sklejkowa)';
    return 'Layher Event (podesty modułowe)';
}

function mainTypeLabel(v) {
    if (v === 'stageWithRoof') return 'Scena z dachem';
    if (v === 'stageNoRoof') return 'Scena bez dachu';
    if (v === 'gate') return 'Brama';
    if (v === 'sobelFestival') return 'Scena festiwalowa Sobel (Alustage 14×10)';
    return v || '—';
}

function prolyteVariantLabel(v) {
    const map = {
        standard: 'Standard — słupy MPT',
        layher_base: 'Na bazach Layher',
        suspended: 'Podwieszany na wieżach',
        frame: 'Sama obwiednia (grid)',
    };
    return map[v] || v || '—';
}

function roofProductLabel(roofType) {
    if (roofType === 'layher') return 'Layher Keder XL (plandeka)';
    if (roofType === 'prolyte') return 'Prolyte MPT (kratownica aluminiowa)';
    if (roofType === 'alustage') return 'Alustage (krata 53×53 cm, czarna)';
    return roofType || '—';
}

function alustageVariantLabel(v) {
    const map = {
        standard: 'Standardowy (słupy 40×40 cm)',
        frame: 'Ground support',
        layher_base: 'Na bazach Layher',
        suspended_scaffold: 'Podwieszany na rusztowaniu',
    };
    return map[v] || v || '—';
}

function paSpeakerWingLabel(mode) {
    const map = {
        none: null,
        sides: 'Wingi nagłośnienia — po bokach (+1 m)',
        front: 'Wingi nagłośnienia — do widowni (+1 m)',
        both: 'Wingi nagłośnienia — boki i przód',
    };
    return map[mode] || null;
}

function catwalkLabel(t) {
    const map = { single: 'Prosty', double: 'Dwa obok siebie', none: null };
    return map[t] || t;
}

function riserLayoutSummary(cfg) {
    const n = parseInt(String(cfg.riserCount ?? 0), 10) || 0;
    if (n <= 0) return '';
    const s = String(cfg.riserSide || 'left').toLowerCase();
    if (s === 'both' || n >= 2) return 'Rejzery po dwóch stronach';
    if (s === 'right' || s === 'prawa') return 'Prawy rejzer';
    return 'Lewy rejzer';
}

function fohTypeLabel(v) {
    if (v === 'ground') return 'Parterowy (1 poziom)';
    if (v === 'twoStory') return 'Piętrowy (2 poziomy)';
    if (v === 'threeStory') return 'Trzypiętrowy (3 poziomy)';
    return v || '—';
}

/**
 * Żółta plakietka wymiarowa (jak na rys. tech.).
 */
function drawDimBadge(pdf, x, y, text) {
    pdf.setFontSize(8.5);
    pdf.setFont('helvetica', 'bold');
    const pad = 2.2;
    const tw = pdf.getTextWidth(text) + pad * 2;
    const h = 5.8;
    pdf.setFillColor(255, 236, 85);
    pdf.setDrawColor(195, 35, 35);
    pdf.setLineWidth(0.25);
    pdf.rect(x, y - h + 1.2, tw, h, 'FD');
    pdf.setTextColor(22, 22, 24);
    pdf.text(text, x + pad, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(0, 0, 0);
}

function sectionHeader(pdf, pageW, y, title) {
    const m = PAGE_MARGIN;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(32, 34, 40);
    pdf.text(title.toUpperCase(), m, y);
    pdf.setDrawColor(210, 212, 218);
    pdf.setLineWidth(0.35);
    pdf.line(m, y + 1.8, pageW - m, y + 1.8);
    return y + 9;
}

function kvLine(pdf, pageW, y, label, value, labelW = 58) {
    const m = PAGE_MARGIN;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(88, 90, 98);
    pdf.text(label, m, y);
    pdf.setTextColor(18, 20, 26);
    const vx = m + labelW;
    const lines = pdf.splitTextToSize(String(value), pageW - vx - m);
    pdf.text(lines, vx, y);
    return y + Math.max(6, (lines.length || 1) * 5.2);
}

function collectExtrasLines(cfg) {
    const lines = [];
    if (cfg.catwalkType && cfg.catwalkType !== 'none') {
        const w = fmtM(cfg.catwalkWidth || 2.07);
        const len = fmtM(cfg.catwalkDepth);
        let line = `Wybieg: ${catwalkLabel(cfg.catwalkType)}, ${w} × ${len}`;
        if (cfg.catwalkType === 'double') {
            line += `, odstęp ${fmtM(cfg.catwalkGap || 2.07)}`;
            const ang = parseFloat(cfg.catwalkAngleDeg) || 0;
            if (ang > 0) line += `, kąt V ${ang}°`;
        }
        if (readShowCatwalkIsland(cfg)) {
            const island = catwalkIslandSizeM(cfg.catwalkWidth);
            line += `; wyspa na końcu ${fmtM(island)} × ${fmtM(island)}`;
        }
        lines.push(line);
    }
    if (cfg.riserCount > 0) {
        const gridNote = cfg.riserWallGrid
            ? '; siatki na zewnętrznych ścianach (bez styku ze sceną)'
            : '';
        const layout = riserLayoutSummary(cfg);
        lines.push(
            `${layout} (podesty Layher, jak scena): ${fmtM(cfg.riserWidth)} × ${fmtM(cfg.riserDepth)} m (wzdłuż krawędzi × od sceny)${gridNote}`
        );
    }
    const pa = paSpeakerWingLabel(cfg.paSpeakerWingMode);
    if (pa) lines.push(pa);
    if (cfg.wingWidthM > 0) {
        lines.push(`Wingi PA (szerokość modułowa): ${fmtM(cfg.wingWidthM)} na bok`);
    }
    const roofOn = cfg.mainType === 'stageWithRoof' && cfg.includeRoof;
    if (roofOn && cfg.roofType === 'prolyte' && cfg.prolyteScrim) {
        lines.push(
            cfg.prolyteVariant === 'frame'
                ? 'Prolyte (Ground support): kotary — przód i boki'
                : 'Prolyte: siatki boczne / tylne (scrim)'
        );
    }
    if (
        roofOn &&
        cfg.roofType === 'prolyte' &&
        (cfg.prolyteVariant === 'standard' ||
            cfg.prolyteVariant === 'frame' ||
            cfg.prolyteVariant === 'layher_base') &&
        cfg.showStageFrontPaTowers
    ) {
        const twW = parseFloat(cfg.stageFrontPaTowerWidth) || 4.14;
        const roofLabel =
            cfg.prolyteVariant === 'frame'
                ? 'Ground support'
                : cfg.prolyteVariant === 'layher_base'
                  ? 'na bazach Layher'
                  : 'standard';
        lines.push(
            `Wieże z przodu sceny (${roofLabel}): ${fmtM(twW)} × 2,07 m, +1,18 m nad dachem` +
                (cfg.showStageFrontTowerTelebim ? ', telebim' : '') +
                (cfg.showStageFrontTowerBallast ? ', balasty' : '') +
                (cfg.showStageFrontTowerPa ? ', PA w wieży (przy scenie)' : '')
        );
    }
    if (roofOn && cfg.roofType === 'prolyte') {
        if (cfg.prolyteRigTelebimBeam) lines.push('Prolyte: belka 11 m pod telebim — zwis z góry kraty, 60 cm pod osią obwiedni');
        if (cfg.prolyteRigLightBeamFront) {
            lines.push('Prolyte: belka 12,2 m przy przedniej obwiedni (60 cm od krawędzi) — zwis z góry kraty, 60 cm pod osią');
        }
        if (cfg.prolyteRigLightBeam1) lines.push('Prolyte: belka 12,2 m pod światło 1 m od tyłu — zwis z góry kraty, 60 cm pod osią');
        if (cfg.prolyteRigLightBeam2) lines.push('Prolyte: belka 12,2 m pod światło 2 m od tyłu — zwis z góry kraty, 60 cm pod osią');
    }
    if (roofOn && cfg.roofType === 'prolyte' && cfg.addBallast) {
        lines.push('Prolyte: balasty (Mausery)');
    }
    if (roofOn && cfg.roofType === 'layher' && cfg.layherScrim) {
        lines.push('Layher: pełne siatki (tył / boki)');
    }
    if (roofOn && cfg.roofType === 'alustage' && cfg.alustageScrim) {
        lines.push('Alustage: siatki / kotary');
    }
    return lines;
}

function drawTitlePage(pdf, cfg, pageW) {
    const m = PAGE_MARGIN;
    pdf.setFillColor(248, 248, 250);
    pdf.rect(0, 0, pageW, 42, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(28, 30, 36);
    pdf.text('Dokumentacja techniczna — Eventer 3D', pageW / 2, 22, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(70, 72, 80);
    pdf.text(cfg.name, pageW / 2, 33, { align: 'center' });
    pdf.setDrawColor(255, 184, 0);
    pdf.setLineWidth(0.9);
    pdf.line(m, 44, pageW - m, 44);

    const d = new Date();
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 102, 110);
    pdf.text(
        `Data wygenerowania: ${d.toLocaleDateString('pl-PL')}  ·  ${d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`,
        pageW / 2,
        56,
        { align: 'center' }
    );
    const sub = pdf.splitTextToSize(
        'Rzuty ortogonalne oraz widok ISO generowane automatycznie z aktywnej konfiguracji modelu 3D.',
        pageW - 2 * m
    );
    let subY = 62;
    sub.forEach((ln) => {
        pdf.text(ln, pageW / 2, subY, { align: 'center' });
        subY += 4.6;
    });
    return d;
}

/**
 * Strona parametrów sceny — czytelny układ sekcji.
 */
function drawStageSpecPage(pdf, cfg, pageW) {
    let y = PAGE_MARGIN + 8;

    pdf.setFillColor(244, 245, 248);
    pdf.rect(0, 0, pageW, 30, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(26, 28, 34);
    pdf.text('SCENA — PARAMETRY TECHNICZNE', pageW / 2, 19, { align: 'center' });
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.5);
    pdf.setTextColor(110, 112, 120);
    pdf.text('wartości wg konfiguratora · jednostka: metr (m)', pageW / 2, 26, { align: 'center' });
    pdf.setFont('helvetica', 'normal');

    y = 38;

    y = sectionHeader(pdf, pageW, y, 'Wymiary podstawowe');
    drawDimBadge(pdf, PAGE_MARGIN, y, `Szerokość: ${fmtM(cfg.stageWidth)}`);
    y += 9;
    drawDimBadge(pdf, PAGE_MARGIN, y, `Głębokość: ${fmtM(cfg.stageDepth)}`);
    y += 9;
    drawDimBadge(pdf, PAGE_MARGIN, y, `Wysokość podłogi: ${fmtM(cfg.stageHeight)}`);
    y += 12;

    y = sectionHeader(pdf, pageW, y, 'Typ projektu i system podłogi');
    y = kvLine(pdf, pageW, y, 'Typ:', mainTypeLabel(cfg.mainType));
    y = kvLine(pdf, pageW, y, 'System podłogi:', floorSystemLabel(cfg.floorType));
    y = kvLine(
        pdf,
        pageW,
        y,
        'Manekiny na podłodze sceny:',
        cfg.showStageMannequins ? 'tak — 3 szt., 1,80 m, żółte patyczaki' : 'nie'
    );
    y += 4;

    y = sectionHeader(pdf, pageW, y, 'Zadaszenie');
    if (cfg.mainType === 'stageNoRoof') {
        y = kvLine(pdf, pageW, y, 'Status:', 'Brak dachu — typ projektu „scena bez dachu”.');
    } else if (!cfg.includeRoof) {
        y = kvLine(pdf, pageW, y, 'Status:', 'Zadaszenie wyłączone w konfiguracji (checkbox „Włącz dach”).');
    } else {
        y = kvLine(pdf, pageW, y, 'Wybrany dach:', roofProductLabel(cfg.roofType));
        if (cfg.roofType === 'prolyte') {
            y = kvLine(pdf, pageW, y, 'Typ / wariant Prolyte:', prolyteVariantLabel(cfg.prolyteVariant));
            y = kvLine(pdf, pageW, y, 'Prześwit roboczy (clearance):', fmtM(cfg.roofClearance));
        } else if (cfg.roofType === 'alustage') {
            y = kvLine(pdf, pageW, y, 'Wariant Alustage:', alustageVariantLabel(cfg.alustageVariant));
            y = kvLine(
                pdf,
                pageW,
                y,
                'Szerokość obwiedni:',
                fmtM(cfg.alustageEnvelopeWidth)
            );
            y = kvLine(pdf, pageW, y, 'Głębokość obwiedni:', fmtM(10.4));
            if (cfg.alustageVariant === 'suspended_scaffold') {
                y = kvLine(
                    pdf,
                    pageW,
                    y,
                    'Podwieszenie:',
                    cfg.alustageSuspensionMode === 'full'
                        ? 'Pełne'
                        : 'Niepełne'
                );
            }
            y = kvLine(pdf, pageW, y, 'Prześwit roboczy (clearance):', fmtM(cfg.roofClearance));
        }
    }
    y += 4;

    y = sectionHeader(pdf, pageW, y, 'Dodatki');
    const extras = collectExtrasLines(cfg);
    if (extras.length === 0) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(55, 57, 65);
        pdf.text('Dodatki: brak', PAGE_MARGIN, y);
        y += 10;
    } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.5);
        pdf.setTextColor(28, 30, 36);
        extras.forEach((line, i) => {
            pdf.text(`• ${line}`, PAGE_MARGIN + 2, y + i * 6);
        });
        y += extras.length * 6 + 6;
    }

    y += 6;
    pdf.setDrawColor(200, 45, 45);
    pdf.setLineWidth(0.3);
    pdf.line(PAGE_MARGIN, y, pageW - PAGE_MARGIN, y);
    pdf.setFontSize(7.8);
    pdf.setTextColor(130, 132, 140);
    pdf.text('Parametry należy zweryfikować przed realizacją na budowie. Eventer — dokument roboczy.', PAGE_MARGIN, y + 4.5);
}

function drawFohSpecPage(pdf, cfg, pageW) {
    let y = PAGE_MARGIN + 8;
    pdf.setFillColor(244, 245, 248);
    pdf.rect(0, 0, pageW, 30, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(26, 28, 34);
    pdf.text(`${FOH_LABEL} — parametry techniczne`, pageW / 2, 19, { align: 'center' });
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.5);
    pdf.setTextColor(110, 112, 120);
    pdf.text('Front of House (przed widownią) · wartości z konfiguratora', pageW / 2, 26, { align: 'center' });
    pdf.setFont('helvetica', 'normal');

    y = 38;
    y = sectionHeader(pdf, pageW, y, 'Wymiary i położenie');
    drawDimBadge(pdf, PAGE_MARGIN, y, `Szerokość FOH: ${fmtM(cfg.fohWidth)}`);
    y += 9;
    drawDimBadge(pdf, PAGE_MARGIN, y, `Głębokość FOH: ${fmtM(cfg.fohDepth)}`);
    y += 9;
    const fohDistRef =
        cfg.catwalkType && cfg.catwalkType !== 'none'
            ? 'Oś od końca wybiegu (odległość)'
            : 'Oś od sceny (odległość)';
    drawDimBadge(pdf, PAGE_MARGIN, y, `${fohDistRef}: ${fmtM(cfg.fohDist)}`);
    y += 12;

    y = sectionHeader(pdf, pageW, y, 'Konstrukcja');
    y = kvLine(pdf, pageW, y, 'Typ:', fohTypeLabel(cfg.fohType));
    y = kvLine(
        pdf,
        pageW,
        y,
        'Manekiny (parter FOH):',
        cfg.showFohMannequins ? 'tak — 3 szt., 1,80 m, żółte patyczaki' : 'nie'
    );
    y = kvLine(pdf, pageW, y, 'Wieża delay (tył):', cfg.fohTower ? 'tak' : 'nie');
    if (cfg.fohTower) {
        y = kvLine(pdf, pageW, y, 'Wysokość wieży:', fmtM(cfg.towerHeight));
        y = kvLine(pdf, pageW, y, 'Głębokość wieży:', fmtM(cfg.towerDepth));
    }

    y += 8;
    pdf.setDrawColor(200, 45, 45);
    pdf.setLineWidth(0.3);
    pdf.line(PAGE_MARGIN, y, pageW - PAGE_MARGIN, y);
}

function loadImageSize(dataUrl) {
    return new Promise((resolve) => {
        if (!dataUrl) {
            resolve({ w: 16, h: 9 });
            return;
        }
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1600, h: img.naturalHeight || 900 });
        img.onerror = () => resolve({ w: 16, h: 9 });
        img.src = dataUrl;
    });
}

/**
 * Jedna strona: konstrukcja + rodzaj rzutu wyśrodkowane; obraz wyśrodkowany w obszarze roboczym.
 */
async function addCenteredBlueprintPage(pdf, { blockTitle, viewCaption, dataUrl }) {
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const m = PAGE_MARGIN;

    const headerH = 30;
    pdf.setFillColor(250, 250, 252);
    pdf.rect(0, 0, pageW, headerH, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.5);
    pdf.setTextColor(28, 30, 36);
    pdf.text(blockTitle, pageW / 2, 14, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(85, 88, 96);
    pdf.text(viewCaption, pageW / 2, 23, { align: 'center' });

    pdf.setDrawColor(190, 40, 40);
    pdf.setLineWidth(0.35);
    const capW = Math.min(pdf.getTextWidth(viewCaption) + 20, pageW - 2 * m);
    pdf.line((pageW - capW) / 2, 26, (pageW + capW) / 2, 26);

    const contentTop = headerH + 6;
    const contentBottom = pageH - PAGE_BOTTOM;
    const contentH = contentBottom - contentTop;
    const contentW = pageW - 2 * m;

    if (!dataUrl) {
        pdf.setFontSize(10);
        pdf.setTextColor(140, 142, 150);
        pdf.text('Brak geometrii dla tego ujęcia (sprawdź konfigurację).', pageW / 2, contentTop + contentH / 2, {
            align: 'center',
        });
        return;
    }

    const { w: iw, h: ih } = await loadImageSize(dataUrl);
    let wMm = contentW;
    let hMm = (ih / iw) * wMm;
    if (hMm > contentH) {
        const s = contentH / hMm;
        hMm = contentH;
        wMm *= s;
    }
    const x = (pageW - wMm) / 2;
    const y = contentTop + (contentH - hMm) / 2;

    try {
        pdf.addImage(dataUrlToBase64(dataUrl), 'JPEG', x, y, wMm, hMm);
    } catch (e) {
        console.warn('addImage failed', e);
        pdf.setFontSize(10);
        pdf.setTextColor(160, 60, 60);
        pdf.text('Błąd osadzania obrazu.', pageW / 2, contentTop + contentH / 2, { align: 'center' });
    }
}

/**
 * @param {(kind: string, opts?: object) => Promise<string|null>} captureView
 */
export async function generateProjectPdf(captureView) {
    if (typeof captureView !== 'function') {
        throw new Error('generateProjectPdf: brak captureView');
    }

    const cfg = readConfigurator();
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();

    const d = drawTitlePage(pdf, cfg, pageW);

    const shortPause = () => new Promise((r) => setTimeout(r, 80));

    pdf.addPage();
    drawStageSpecPage(pdf, cfg, pageW);

    const stageViews = [
        ['iso', 'Widok izometryczny (ISO)'],
        ['front', 'Rzut — widok z przodu (elewacja frontowa)'],
        ['side', 'Rzut — widok z boku (elewacja boczna)'],
        ['top', 'Rzut — plan (widok z góry)'],
    ];

    for (const [kind, caption] of stageViews) {
        const shot = await captureView(kind, { frame: 'stage', jpegQuality: 0.9 });
        await shortPause();
        pdf.addPage();
        await addCenteredBlueprintPage(pdf, {
            blockTitle: 'SCENA',
            viewCaption: caption,
            dataUrl: shot,
        });
    }

    if (cfg.includeFoh) {
        const fullIso = await captureView('iso', { frame: 'all', jpegQuality: 0.88 });
        await shortPause();
        pdf.addPage();
        await addCenteredBlueprintPage(pdf, {
            blockTitle: 'UKŁAD CAŁOŚCI',
            viewCaption: 'Widok izometryczny — scena wraz z FOH (reżyserka przednia)',
            dataUrl: fullIso,
        });

        pdf.addPage();
        drawFohSpecPage(pdf, cfg, pageW);

        const fohViews = [
            ['iso', 'Widok izometryczny (ISO)'],
            ['front', 'Rzut — widok z przodu'],
            ['side', 'Rzut — widok z boku'],
            ['top', 'Rzut — plan (góra)'],
        ];
        for (const [kind, caption] of fohViews) {
            const shot = await captureView(kind, { frame: 'foh', jpegQuality: 0.9 });
            await shortPause();
            pdf.addPage();
            await addCenteredBlueprintPage(pdf, {
                blockTitle: FOH_LABEL,
                viewCaption: caption,
                dataUrl: shot,
            });
        }
    }

    const fname = `Eventer_${safeFileName(cfg.name)}_${d.toISOString().slice(0, 10)}.pdf`;
    pdf.save(fname);
}
