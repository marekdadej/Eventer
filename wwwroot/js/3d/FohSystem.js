import * as THREE from 'three';
import { 
    LayherPartsBase,
    VerticalStandardsLW,
    BaseJacks,
    BaseCollarNormal,
    HorizontalLedgersLW,
    OLedgersLWAutoLock,
    ULedgers,
    ConsolesAndGirders,
    AntiSlipWoodPad
} from './layher/LayherPartsBase.js';
import { computeLayherLayout } from './layher/LayherBaysLayout.js';
import {
    buildColCoords,
    addGridsAndBracingLikeStage,
    addTowerBracingFohWalls,
    addTowerBracingLikeStage,
    addDiagonalBetweenCols,
    addEventLayherFloorLikeStage,
    addRoofLevelFullGridOLedgersAtColumns,
    FIRST_LEVEL_TRANSOM_DOWN_M
} from './layher/LayherSameAsStageFloorLayer.js?v=stage-front-pos-20260522';
import { ProlyteH40V } from './prolyte/ProlyteH40V.js';
import {
    createPaDelayStyleSpeakerColumnGroup,
    PA_ROOF_SPEAKER_TRUSS_ATTACH_DOWN_M
} from './prolyte/PaDelayStyleSpeakerColumn.js';
import { ProlyteParts } from './prolyte/ProlyteParts.js';
import {
    classifyTelebimMediaUrl,
    applyTelebimTextureCover
} from './prolyte/ProlyteRigExtras.js';
import { addThreeStickMannequinsRow } from './StickFigureMannequin.js';
import {
    getStageFloorStackConfig,
    STAGE_FLOOR_FIRST_GRID_ABOVE_BASE_START_M
} from './StageFloorSystem.js?v=stage-height-fix-20260605';
import {
    planLayherStandardsToColumnTop,
    getLayherTowerFloorLevelsY,
    filterTowerRingLevelsAwayFromGridY,
    LAYHER_WOOD_PAD_H_M
} from './layher/LayherVerticalStack.js?v=tower-oledger-dedupe-20260522';

function isTruthyConfigFlag(v) {
    if (v === true || v === 1 || v === '1') return true;
    const s = String(v ?? '')
        .trim()
        .toLowerCase();
    return s === 'true' || s === 'on' || s === 'yes';
}

/** Przesunięcie całego planu FOH w lewo (−X), m — pół modułu 1,04. */
const FOH_PLAN_OFFSET_X = -1.04;

/**
 * Minimalna **szerokość pasa** między tyłem sceny (+Z) a frontem FOH (strona FOH od sceny), m.
 * Rzeczywisty `dist` grupy: `max(żądany, ta wartość + połowa głębokości sceny + połowa głębokości FOH)`.
 */
const FOH_MIN_CLEARANCE_FROM_STAGE_M = 20;

/**
 * Korekta **X** grupy FOH w świecie, żeby oś symetrii konstrukcji pokrywała się z osią sceny (środek w X = 0).
 * Środek siatki FOH w lokalnych współrzędnych ma X = FOH_PLAN_OFFSET_X (−1,04 m).
 */
const FOH_GROUP_WORLD_X_CENTER_OFFSET_M = -FOH_PLAN_OFFSET_X;

/** Wieża delay (tył FOH, PA/oświetlenie): wysokość całkowita od posadzki, m. */
export const FOH_DELAY_TOWER_H_MIN_M = 8;
export const FOH_DELAY_TOWER_H_MAX_M = 14;
/** Powyżej tej wysokości (m) głębokość wieży musi być 4,14 (nie 2,07). */
const FOH_DELAY_TOWER_H_DEPTH_LOCK_M = 12;
const FOH_DELAY_TOWER_DEPTH_FULL_M = 4.14;
const FOH_DELAY_TOWER_DEPTH_HALF_M = 2.07;

/** Odstęp między **tylną linią FOH** a **przednią linią wieży delay** (+Z), m — pół modułu 1,04. */
const FOH_DELAY_TOWER_GAP_FROM_FOH_M = 1.04;

/**
 * Pierwszy poziom wieży delay: **trawersy poziome** (HorizontalLedgersLW) i **orygła O** w komórkach z przęsłem **≈ 2,07 m** —
 * wspólna wysokość od ziemi (Y = 0 w grupie FOH), m.
 */
const FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M = 0.36;

/**
 * Trawersy poziome co 2 m (`HorizontalLedgersLW`, pętla `yL`): przesunięcie w lewo (−X) i w górę (+Y), m.
 */
const FOH_DELAY_TOWER_RING_LEDGER_OFFSET_X_M = -1.04;
const FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M = 0.28;
/** Ostatni (najwyższy) poziom rurek HorizontalLedgersLW: dodatkowe obniżenie Y (m w dół). */
const FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M = 0.4;

/**
 * Trawersy w kierunku głębokości (przód–tył, `rotation.y = π/2`): dodatkowo w prawo (+X) i w tył od przodu sceny (+Z), m.
 */
const FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_X_M = 1.04;
const FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_Z_M = 1.04;
/** Łączniki FOH↔wieża (tył FOH do frontu wieży): długość i krok wysokości (m). */
const FOH_DELAY_TO_FOH_LINK_LEN_M = 1.04;
const FOH_DELAY_TO_FOH_LINK_STEP_M = 2;
const FOH_DELAY_TO_FOH_LINK_BACK_SHIFT_M = 0.52;
const FOH_DELAY_TO_FOH_LINK_FIRST_LEVEL_DOWN_M = 0.04;
const FOH_DELAY_TO_FOH_LINK_UPPER_LEVELS_DOWN_M = 0.11;
const FOH_DELAY_SIDE_EXT_LEDGER_UP_M = 0.34;
const FOH_DELAY_SIDE_EXT_WIDTH_LEDGER_LEFT_M = 1.04;
const FOH_DELAY_SIDE_EXT_DEPTH_LEDGER_BACK_M = 1.04;
const FOH_DELAY_SIDE_EXT_EXTRA_DOWN_M = 0.05;
const FOH_DELAY_SIDE_EXT_STARTER_LEDGER_UP_M = 0.02;
const FOH_DELAY_SIDE_EXT_BRACE_DOWN_M = 0;
const FOH_DELAY_SPEAKER_CONSOLE_LEN_M = 1.04;
const FOH_DELAY_SPEAKER_CONSOLE_H_M = 1.0;
const FOH_DELAY_SPEAKER_HOIST_DROP_M = 1.9;
/** Podniesienie liny wyciągarki i kolumny głośnikowej w górę (+Y), m. */
const FOH_DELAY_SPEAKER_COLUMN_LIFT_M = 1.0;
/** Kolumna line array: liczba skrzynek, wymiary — szerszy bok wzdłuż X (szerokość). */
const FOH_DELAY_SPEAKER_ARRAY_COUNT = 10;
/** Pudełka głośników na konsoli PA (lokalny układ konsoli): szer. X, głęb. Z, wys. Y. */
const FOH_DELAY_SPEAKER_BOX_W_M = 0.8;
const FOH_DELAY_SPEAKER_BOX_D_M = 0.4;
const FOH_DELAY_SPEAKER_BOX_H_M = 0.3;
/** Odstęp między skrzynkami w pionie (m). */
const FOH_DELAY_SPEAKER_BOX_GAP_M = 0.01;
const FOH_DELAY_SPEAKER_CONSOLE_DOWN_M = 0.12;
const FOH_DELAY_SPEAKER_CONSOLE_SIDE_OUT_M = 0.09;
const FOH_DELAY_SPEAKER_CONSOLE_PIPE_R_M = 0.02415;
const FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M = 1.0;
const FOH_DELAY_SPEAKER_CONSOLE_OLEDGER_SHIFT_X_M = 0.57;
const FOH_DELAY_SPEAKER_CONSOLE_LEFT_EXTRA_RIGHT_M = 0.04;
const FOH_DELAY_SPEAKER_CONSOLE_DIAG_BACK_Z_M = 0.06;
/** Pion przy stojaku: przesunięcie w głębokości (+Z = do przodu względem zBack), m. */
const FOH_DELAY_SPEAKER_VERT_PIPE_DEPTH_Z_M = 0.06;
const FOH_DELAY_SPEAKER_VERT_PIPE_OFFSET_X_M = 0;
/** Górny koniec rury przeciwprostokątnej: do przodu (+Z) i w lewo (−X), m. */
const FOH_DELAY_SPEAKER_DIAG_TUBE_FORWARD_Z_M = 0.06;
const FOH_DELAY_SPEAKER_DIAG_TUBE_LEFT_X_M = -0.42;
/** Dolny klin: korekta względem dołu piona (m). */
const FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M = 0.01;
const FOH_DELAY_SPEAKER_BOTTOM_WEDGE_RIGHT_X_M = 0.09;
/** Dolne mocowanie: dodatkowy obrót wokół lokalnej Z (90° „w prawo” = −π/2). */
const FOH_DELAY_SPEAKER_BOTTOM_WEDGE_ROT_Z_RAD = -Math.PI / 2;
/** O-ledger na tylnej linii (przy konsolach): jeden na przęsło szerokości (~2,07 m); 4,14 m → 2 szt., 6,21 m → 3. */
const FOH_DELAY_SPEAKER_REAR_OLEDGER_LEN_M = 2.07;
/** Dodatkowe przesunięcie w lewo (−X) od środka każdego przęsła. */
const FOH_DELAY_SPEAKER_REAR_OLEDGER_LEFT_X_M = -1.035;
/** Stężenie z narożnika (wys. dolnego klinu) do sąsiedniego stojaka tylnej linii: różnica Y na sąsiednim słupie (m). */
const FOH_DELAY_SPEAKER_REAR_BRACE_PEER_DROP_M = 2.0;

/** Telebim (wieża delay): lina od konsoli w dół (m). */
const FOH_DELAY_TELEBIM_DROP_M = 1.0;
/** Próg szerokości sceny (m): poniżej — kratownica 4 m, w przeciwnym razie 6 m. */
const FOH_DELAY_TELEBIM_TRUSS_STAGE_W_THRESHOLD_M = 16;
/** Szerokość wieży delay (suma przęseł X) ≈ ta wartość → belka telebimu {@link FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_621_TOWER_M}. */
const FOH_DELAY_TELEBIM_TOWER_W_MATCH_621_M = 6.21;
const FOH_DELAY_TELEBIM_TOWER_W_MATCH_EPS_M = 0.12;
/** Rozpiętość belki Prolyte przy wieży 6,21 m (m). */
const FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_621_TOWER_M = 6.4;
/** Szerokość wieży (suma przęseł X) ≈ 4,14 m → belka {@link FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_414_TOWER_M}. */
const FOH_DELAY_TELEBIM_TOWER_W_MATCH_414_M = 4.14;
/** Rozpiętość belki / rigu poziomego przy wieży 4,14 m (m). */
const FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_414_TOWER_M = 4.3;
/** Szerokość wieży ≈ 2,07 m → belka telebimu (m). */
const FOH_DELAY_TELEBIM_TOWER_W_MATCH_207_M = 2.07;
const FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_207_TOWER_M = 2.2;
/** U-trawersy PA na wieży: przesunięcie wzdłuż szerokości (m); znak zależy od strony wieży. */
const STAGE_FRONT_IN_TOWER_PA_U_SHIFT_WIDTH_M = 1.04;
/** U-trawersy PA na wieży: podniesienie (m). */
const STAGE_FRONT_IN_TOWER_PA_U_LIFT_M = 0.3;
/** Lewa wieża: dodatkowe przesunięcie samych U-trawersów w lewo (−X), m. */
const STAGE_FRONT_LEFT_TOWER_U_EXTRA_SHIFT_WIDTH_LEFT_M = 2.07;
/** H40 na U-trawersach: wysokość dolnej płaszczyzny kraty nad poziomem U (m). */
const STAGE_FRONT_IN_TOWER_PA_TRUSS_ON_U_M = 0.4;
/** H40 na U-trawersach: dodatkowe podniesienie (m). */
const STAGE_FRONT_IN_TOWER_PA_TRUSS_EXTRA_LIFT_M = 0.3;
/** H40: obniżenie i przesunięcie w prawo (+X), m. */
const STAGE_FRONT_IN_TOWER_PA_TRUSS_LOWER_M = 0.8;
const STAGE_FRONT_IN_TOWER_PA_TRUSS_SHIFT_RIGHT_M = 1.04;
const STAGE_FRONT_IN_TOWER_PA_TRUSS_LIFT_M = 0.25;
const STAGE_FRONT_IN_TOWER_PA_TRUSS_LOWER_FINE_M = 0.02;
const STAGE_FRONT_IN_TOWER_PA_TRUSS_FORWARD_Z_M = 2.07;
/** Stos głośników: do tyłu (−Z) i obniżenie (m). */
const STAGE_FRONT_IN_TOWER_PA_COLUMN_BACK_Z_M = 2.07;
const STAGE_FRONT_IN_TOWER_PA_COLUMN_LOWER_M = 0.11;
/** Przekrój poprzeczny belki Prolyte H40V (m) — jak w {@link ProlyteH40V}. */
const FOH_DELAY_TELEBIM_H40_SECTION_M = 0.39;
/** Przesunięcie konsol telebimu w głąb (+Z), m — „do tyłu” od linii stojaków. */
const FOH_DELAY_TELEBIM_BACK_SHIFT_Z_M = 0.1;
/** Dodatkowe przesunięcie konsol telebimu w stronę przodu (−Z, w stronę FOH / sceny), m. */
const FOH_DELAY_TELEBIM_CONSOLE_TOWARD_STAGE_Z_M = -0.01;
/** Skrajna lewa konsola: przesunięcie w X względem stojaka, m (+ = w prawo). */
const FOH_DELAY_TELEBIM_LEFT_END_SHIFT_X_M = 0.09;
/** Skrajna prawa konsola: przesunięcie w X względem stojaka, m (− = w lewo). */
const FOH_DELAY_TELEBIM_RIGHT_END_SHIFT_X_M = -0.09;
/**
 * Belka Prolyte **i ekran (telebim)**: przesunięcie w stronę przodu (−Z, w stronę FOH / sceny), m.
 * Haki zostają na końcach lin.
 */
const FOH_DELAY_TELEBIM_BEAM_FORWARD_Z_M = -0.31;
/** Od dołu belki Prolyte do środka kuli lampy (m) — „30 cm” + promień, żeby lina/obudowa była pod kreską. */
const FOH_DELAY_LIGHTING_DROP_BELOW_TRUSS_M = 0.3;
/** Dodatkowe podniesienie całego reflektora w +Y (m) — np. 40 cm. */
const FOH_DELAY_LIGHTING_EXTRA_UP_Y_M = 0.4;
/** Obudowa reflektora pod kreską: sześcian (m). */
const FOH_DELAY_LIGHTING_FIXTURE_BOX_M = 0.4;
/** Walec (soczewka) — długość wystająca z przodu pudła w −Z, m (10 cm). */
const FOH_DELAY_LIGHTING_CYL_LEN_M = 0.1;
/** Promień walca — średnica 35 cm. */
const FOH_DELAY_LIGHTING_CYL_R_M = 0.175;
/** Pierścień łączący: grubość rury torusa, m. */
const FOH_DELAY_LIGHTING_RING_TUBE_M = 0.018;
/** Korekta Z belki + ekranu w +Z („do tyłu”, w głąb wieży), m. */
const FOH_DELAY_TELEBIM_KRESKA_FINE_Z_M = 0.3;
/** Korekta Y belki + ekranu (− = w dół względem lin/haków), m. */
const FOH_DELAY_TELEBIM_KRESKA_OFFSET_Y_M = -0.15;
/** Przesunięcie belki + ekranu w stronę przodu (−Z, w stronę FOH / sceny), m. */
const FOH_DELAY_TELEBIM_KRESKA_TOWARD_STAGE_Z_M = -0.3;
/**
 * Dodatkowe przesunięcie kresek wzdłuż Z wieży: **+Z** = w głąb wieży (tył), **−Z** = do przodu (FOH / scena), m.
 */
const FOH_DELAY_TELEBIM_KRESKA_ALONG_Z_M = 0.3;
/**
 * Belka oświetlenia od **przodu** wieży (j=0): środek belki w Z = {@code tCoords[0][0].z} + ten inset w głąb wieży (+Z), m.
 * Telebim na tylnej linii (nj) ma osobną formułę — nie używać tu {@link FOH_DELAY_TELEBIM_KRESKA_ALONG_Z_M}.
 */
const FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_INSET_M = 0.6;
/**
 * Dodatkowe przesunięcie **belki i kreski** oświetlenia z przodu wieży w stronę **przodu** (−Z → FOH / scena), m — 5 cm + 1,04 m (pół modułu).
 */
const FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_SHIFT_TOWARD_FOH_M = 1.09;
/** Podniesienie ukośnych stężeń głęb. (telebim) w +Y względem kotwic konsoli, m. */
const FOH_DELAY_TELEBIM_DEPTH_BRACE_UP_Y_M = 0.04;
/**
 * Dolna krawędź ekranu telebimu nad posadzką (Y = 0 w grupie FOH), m;
 * górna krawędź od dołu belki (poniżej kreski).
 */
const FOH_DELAY_TELEBIM_SCREEN_BOTTOM_Y_M = 2.3;
/** Grubość obudowy telebimu (przód wideo → tył czarny), m — w stronę wieży (+Z). */
const FOH_DELAY_TELEBIM_CABINET_DEPTH_M = 0.05;
const FOH_DELAY_MAUZER_LEDGER_ABOVE_STARTER_M = 0.5;
const FOH_DELAY_MAUZER_TRAPS_PER_CELL = 4;
const FOH_DELAY_MAUZER_TRAP_LEN_X_M = 2.07;
const FOH_DELAY_MAUZER_TRAP_LEN_Z_M = 0.3;
const FOH_DELAY_MAUZER_ULEDGER_BACK_M = 1.04;
const FOH_DELAY_MAUZER_ULEDGER_DOWN_M = 0.12;
const FOH_DELAY_MAUZER_ULEDGER_SIDE_EXT_UP_M = 0.05;
const FOH_DELAY_MAUZER_TRAP_DOWN_M = 0.08;
const FOH_DELAY_MAUZER_REINFORCED_LEDGER_GAP_M = 0.05;
const FOH_DELAY_MAUZER_SIDE_EXT_UP_M = 0;
const FOH_DELAY_TRAP_SIDE_EXT_UP_M = 0.05;

/**
 * Stężenia **do pola** (komórki z głęb. przęsła Z ≈ 2,07 m): dodatkowe obniżenie Y (m w dół); nie dotyczy orygł O.
 */
const FOH_DELAY_TOWER_BRACE_DOWN_207_DEPTH_BAY_M = 0.45;

/**
 * Stężenia pionowe w komórkach wieży delay: wysokość jednego odcinka (m), od posadzki (Y = 0).
 * Np. 8 m → 4×(0–2, 2–4, 4–6, 6–8); 8,5 m → + odcinek 8–8,5 (0,5 m); 9 m → ostatni 8–9 (1 m);
 * 9,5 m → 8–9,5 (1,5 m); 10 m → 5×2 m; … do 14 m → 7×2 m.
 */
const FOH_DELAY_TOWER_BRACE_SEGMENT_H_M = 2;

/** Minimalna wysokość ostatniego odcinka stężenia (m) — poniżej pomijamy (tylko epsilon numeryczny). */
const FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M = 0.05;

/** Stężenia pionowe w komórkach: podniesienie całego zakresu Y w górę (m). */
const FOH_DELAY_TOWER_BRACE_CELL_UP_M = 0.37;

/** Ostatni odcinek do czopu: dodatkowe obniżenie górnego końca stężenia (m w dół). */
const FOH_DELAY_TOWER_BRACE_LAST_TOP_DOWN_M = 0.1;

/**
 * Wieża delay: skrócenie pionów od góry względem wysokości z konfiguracji (m); 0 = bez skrócenia.
 */
export const FOH_DELAY_TOWER_COLUMNS_SHORTEN_TOP_M = 0;

/** Przy wieży 14 m: narożne wieże wzmacniające — wysokość (m). */
const FOH_DELAY_SIDE_TOWER_HEIGHT_M = 2;
/** Stężenie pionowe na odcinku Y między tymi poziomami (m). */
const FOH_DELAY_SIDE_BRACE_Y_BOTTOM_M = 2;
const FOH_DELAY_SIDE_BRACE_Y_TOP_M = 4;
/** Wieże z przodu sceny: tylna dobudówka — wys. 4 m. */
const FOH_DELAY_REAR_EXT_TOWER_HEIGHT_M = 4;
const FOH_DELAY_REAR_EXT_COLUMNS_SHORTEN_TOP_M = 0.4;
/** Stężenia wieża → tylna dobudówka: góra na wieży 5,9 m, dół na dobudówce 3,9 m (od delayFirstStdY). */
const FOH_DELAY_REAR_EXT_LINK_BRACE_BOTTOM_M = 3.9;
const FOH_DELAY_REAR_EXT_LINK_BRACE_TOP_M = 5.9;

/**
 * Podniesienie Y **tylko** stężeń między narożnymi wieżami (nie siatka komórek — ta idzie od Y = 0).
 */
const FOH_DELAY_TOWER_BRACING_UP_M = 0.4;

/** Wysokość między kondygnacjami — jak typowy moduł pionowy Layher (zgodnie ze sceną / stężeniami). */
const FOH_FLOOR_STEP_M = 2.5;

/** Pierwsza kondygnacja po obudowie startowej (podobnie jak pierwszy poziom roboczy nad podstawą). */
const FOH_FIRST_FLOOR_Y = 0.37;

/** II i III piętro: obniżenie względem nominalu (+2,5 m / +5 m), m. */
const FOH_UPPER_FLOORS_DOWN_M = 0.13;

/** II i III piętro: podniesienie orgli barierkowych w górę (m). */
const FOH_UPPER_FLOORS_RAILING_UP_M = 0.1;

/** Górne piętro (przy dachu): dodatkowe obniżenie orgli barierkowych (m). */
const FOH_TOP_FLOOR_RAILING_DOWN_M = 0.1;

/** I piętro: obniżenie orgli barierkowych (m), potem korekta w górę — patrz niżej. */
const FOH_FIRST_FLOOR_RAILING_DOWN_M = 0.05;

/** I piętro: dodatkowe podniesienie orgli w górę (m). */
const FOH_FIRST_FLOOR_RAILING_UP_M = 0.02;

/** Dodatkowe podniesienie wszystkich belek barierki w górę (m). */
const FOH_RAILING_LIFT_M = 0.05;

/** Obniżenie barierki tylko na II piętrze w dół (m); index 1 w floorLevels. */
const FOH_SECOND_FLOOR_RAILING_LOWER_M = 0.05;

/** Przesunięcie orgli przednich/tylnych w X (m). Było +1,04; przesunięcie w lewo o 2,07 m → net −1,03. */
const FOH_RAILING_FRONT_BACK_OFFSET_X_M = 1.04 - 2.07;
const FOH_RAILING_SIDE_OFFSET_Z_M = 1.04;

/**
 * Skrócenie stojaków „od podłogi w dół” — obniżenie wszystkich poziomów podłóg i słupów (m).
 * Piętra, barierki, stężenia i baza dachu jadą razem w dół.
 */
const FOH_FLOORS_AND_COLUMNS_DOWN_M = 0.3;

/** Podniesienie wszystkich poziomów podłóg (+ barierki, siatka, stężenia, dach) w górę (m). */
const FOH_FLOORS_LIFT_M = 0.2;

/** Dodatkowe podniesienie wyłącznie II i III piętra względem I (m) — siatka, stężenia, barierki na tych poziomach. */
const FOH_SECOND_THIRD_FLOOR_EXTRA_LIFT_M = 0.05;

/** FOH 2 piętra: II piętro niżej o tyle (m) względem parter + FOH_FLOOR_STEP_M. */
const FOH_TWO_STORY_UPPER_FLOOR_DOWN_M = 0.05;

/** FOH 2 poziomy: dodatkowe obniżenie czopa głównych stojaków względem górnej podłogi (m); dach z czopem. */
const FOH_TWO_STORY_COLUMN_LOWER_FROM_DECK_M = 0.03;

/**
 * FOH 2 poziomy: obniżenie siatki + podestów (oraz barierki) II piętra w dół (m).
 * Korekta względem podwójnej rozety pod deską — podłoga wizualnie niżej, stojak bez zmiany czopa.
 */
const FOH_TWO_STORY_UPPER_DECK_GRID_LOWER_M = 0.02;

/** FOH 2 poziomy: podniesienie bazy stojaków dachowych + kedru (granica stężeń względem dachu) w górę (m). */
const FOH_TWO_STORY_ROOF_POSTS_LIFT_M = 0.02;

/** FOH 1 poziom: tylko barierka wyżej w górę (m); podłoga / stojaki bez zmian. */
const FOH_GROUND_SINGLE_RAILING_EXTRA_UP_M = 0.12;

/**
 * Dodatkowe podniesienie tylko podłóg Layher: trawersy, orygle O, podesty (bez barierki).
 * Stężenia pionowe między piętrami liczone od podniesionej siatki.
 */
const FOH_GRID_AND_DECK_LIFT_M = 0.09;

/**
 * Obudowa startowa + pierwszy stojak — jak {@link StageFloorSystem._calculateVerticalStack}
 * (szerokość podkładu, stopa, wysokość obejmy do czopa pierwszego standardu).
 */
export const FOH_COLUMN_WOOD_PAD_H_M = LAYHER_WOOD_PAD_H_M;
export const FOH_COLUMN_JACK_EXTENSION_M = 0.15;
export const FOH_COLUMN_BASE_COLLAR_EFFECTIVE_H_M = 0.2;

/** Dół pierwszego standardu nad posadzką (delay FOH — domyślna stopa 15 cm). */
export const FOH_DELAY_TOWER_FIRST_STD_Y_M =
    FOH_COLUMN_WOOD_PAD_H_M +
    FOH_COLUMN_JACK_EXTENSION_M +
    FOH_COLUMN_BASE_COLLAR_EFFECTIVE_H_M;

/** Obniżenie głównych stojaków w dół względem poziomu podłogi górnej (siatka bez zmian), m. */
const FOH_COLUMN_LOWER_M = 0.1;

/**
 * Dodatkowe obniżenie rozstawu rozet / czopa względem podłogi FOH (m).
 * Skraca słup od góry — rozety przy deskach wizualnie niżej; dach jedzie z czopem.
 */
const FOH_COLUMN_ROSETTE_LOWER_FROM_DECK_M = 0.05;

/**
 * Nadbudowa głównych stojaków ponad górną podłogę (m) — ta sama przy FOH 1 / 2 / 3 piętra
 * (górna platforma zawsze na tym samym poziomie co „III piętro” wariantu 3-piętrowego).
 */
const FOH_THREE_STORY_COLUMN_HEAD_EXTENSION_M = 0.26;

/** FOH 3 piętra: dodatkowe wydłużenie czopa głównych stojaków w górę względem górnej podłogi (m); dach z czopem. */
const FOH_THREE_STORY_COLUMN_EXTEND_FROM_DECK_M = 0.05;

/** Siatka dachu: do 4×4 stojaków (16) na liniach słupów od podłogi (colCoords). */
const FOH_ROOF_GRID_MAX = 4;

/**
 * Rzędy od przodu FOH (j=0, mniejsze Z) do tyłu (j=3).
 * I rząd: 3 m; II i III: 2 m (podpora kedru); tył: 2 m.
 */
const FOH_ROOF_POST_HEIGHTS_FRONT_TO_BACK_M = Object.freeze([3.0, 2.0, 2.0, 2.0]);

/** Wysokość kedru (poziome i skosy) — ta sama krzywizna co stojaki, żeby nie było „latającego” kedru. */
const FOH_ROOF_KEDER_HEIGHTS_FRONT_TO_BACK_M = Object.freeze([3.0, 2.0, 2.0, 2.0]);

/** Obniżenie stojaków dachowych w dół względem czopa słupa (m). */
const FOH_ROOF_POST_DROP_M = 0.3;

/** Podniesienie nadbudowy dachowej (stojaki + keder; plandeka wg roofFrontY/roofBackY) w górę (m). */
const FOH_ROOF_LIFT_M = 0.5;

/** Obniżenie stojaków dachowych i całego kedru w dół (m). Główne słupy FOH bez zmian. */
const FOH_ROOF_POSTS_LOWER_M = 0.4;

/** Dodatkowe podniesienie belek kedrowych (siatka kederu) w górę względem stojaków dachowych (m). */
const FOH_KEDER_BEAMS_LIFT_M = 0.15;

/**
 * Plandeka między rurkami kedrowymi: wystaj w głąb Z poza linię przodu i tyłu (m).
 * Przód FOH = mniejsze Z → −Z; tył → +Z.
 */
const FOH_KEDER_ROOF_TARP_FRONT_BACK_OVERHANG_M = 0.03;

/** Tylna płaszczyzna plandeki: dodatkowe odsunięcie w stronę tyłu (+Z), m. */
const FOH_KEDER_ROOF_TARP_BACK_FACE_TO_REAR_M = 0.06;

/** Przednia płaszczyzna plandeki: przesunięcie w stronę przodu (−Z), m. */
const FOH_KEDER_ROOF_TARP_FRONT_FACE_TO_FRONT_M = 0.06;

/** Boczne plandeki: odsunięcie na zewnątrz w X (lewa −, prawa +), m. */
const FOH_KEDER_ROOF_TARP_SIDE_OUTWARD_X_M = 0.06;

/** Plandeka przednia: przesunięcie w **+X** (w prawo) względem linii orgli, m. */
const FOH_FRONT_RAILING_TARP_SHIFT_RIGHT_X_M = 1.04;

/**
 * Plandeka przednia: przesunięcie płaszczyzny w Z względem linii przodu siatki (`startZ`), m (− = w stronę przodu).
 */
const FOH_FRONT_RAILING_TARP_OFFSET_Z_M = -0.07;

/**
 * Wysokości belek barierki FOH nad bazą {@link _buildRailings} (m): pierwsza / druga.
 * Plandeka przednia: od podłogi do drugiej belki (indeks 1).
 */
const FOH_RAILING_LEDGER_HEIGHTS_M = Object.freeze([0.5, 1.0]);

/** Wysokość pionowa stężeń obwodowych nad górną podłogą (do dachu), m — nie wyżej niż czop stojaków dachowych. */
const FOH_TOP_WALL_BRACE_HEIGHT_M = 2.0;

/** Górne piętro (pod dachem): poziome orygle O — 2 m nad górną płaszczyzną podestów Event (+0,06 m jak {@link addEventLayherFloorLikeStage}). */
const FOH_ROOF_LEVEL_OLEDGER_HEIGHT_FROM_DECK_TOP_M = 2.0;
const FOH_EVENT_DECK_TOP_ABOVE_GRID_M = 0.06;
/** Manekiny FOH: wysokość „człowiek” (m). */
/** Korekta w dół względem powyższego nominału (m). */
const FOH_ROOF_LEVEL_OLEDGER_LOWER_M = 0.1;

/**
 * Rozpiętość belki telebimu: dopasowanie do szerokości wieży (2,07 / 4,14 / 6,21),
 * inaczej próg szerokości sceny (FOH delay).
 * @param {number} towerSpanX — suma przęseł X wieży
 * @param {number} stageWidthM — szer. sceny (FOH) lub nominalna szer. wieży (przód sceny)
 */
function resolveDelayTelebimTrussSpanM(towerSpanX, stageWidthM) {
    const candidates = [towerSpanX];
    const alt = Number(stageWidthM);
    if (Number.isFinite(alt)) candidates.push(alt);
    for (const nominal of candidates) {
        if (
            Math.abs(nominal - FOH_DELAY_TELEBIM_TOWER_W_MATCH_621_M) <
            FOH_DELAY_TELEBIM_TOWER_W_MATCH_EPS_M
        ) {
            return FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_621_TOWER_M;
        }
        if (
            Math.abs(nominal - FOH_DELAY_TELEBIM_TOWER_W_MATCH_414_M) <
            FOH_DELAY_TELEBIM_TOWER_W_MATCH_EPS_M
        ) {
            return FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_414_TOWER_M;
        }
        if (
            Math.abs(nominal - FOH_DELAY_TELEBIM_TOWER_W_MATCH_207_M) <
            FOH_DELAY_TELEBIM_TOWER_W_MATCH_EPS_M
        ) {
            return FOH_DELAY_TELEBIM_BEAM_SPAN_FOR_207_TOWER_M;
        }
    }
    if (Number(stageWidthM) >= FOH_DELAY_TELEBIM_TRUSS_STAGE_W_THRESHOLD_M) {
        return 6;
    }
    return 4;
}

/** Szerokość ekranu telebimu z rozpiętości belki (m). */
function delayTelebimScreenWidthM(trussSpanM) {
    const span = Number(trussSpanM);
    if (!Number.isFinite(span) || span <= 0) return 4;
    const w = span * 0.88;
    if (span >= 6.2) return Math.min(w, 5.7);
    if (span >= 4.2) return Math.min(w, 3.85);
    if (span >= 2.0) return Math.min(w, 1.95);
    return w;
}

/**
 * Dekoduje początek base64 z data URL (z bezpiecznym dopełnieniem paddingu).
 * @returns {string|null}
 */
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

/**
 * Dla data URL z mylącym MIME — rozpoznanie po nagłówku pliku.
 * @returns {'image'|'video'|null}
 */
function sniffTelebimDataUrlKind(url) {
    const mime = sniffTelebimDataUrlMime(url);
    if (!mime) return null;
    return mime.startsWith('image/') ? 'image' : 'video';
}

/**
 * Konkretny MIME po sygnaturze (dla poprawnego data:… w TextureLoader / zapisu).
 * @returns {string|null} np. image/jpeg, video/mp4
 */
function sniffTelebimDataUrlMime(url) {
    const bin = telebimDecodeDataUrlBase64Prefix(url);
    if (!bin || bin.length < 12) return null;
    const b = (i) => bin.charCodeAt(i);
    if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
    if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) {
        return 'image/png';
    }
    if (bin.slice(0, 6) === 'GIF89a' || bin.slice(0, 6) === 'GIF87a') {
        return 'image/gif';
    }
    if (bin.slice(0, 4) === 'RIFF' && bin.slice(8, 12) === 'WEBP') {
        return 'image/webp';
    }
    if (b(0) === 0x42 && b(1) === 0x4d) return 'image/bmp';
    const head = bin.slice(0, 256).toLowerCase();
    if (/^\s*<\?xml/.test(head) || /^\s*<svg[\s>]/.test(head)) {
        return 'image/svg+xml';
    }

    for (let i = 0; i <= 64 && i + 8 <= bin.length; i++) {
        if (bin.slice(i, i + 4) === 'ftyp') {
            const brand = bin.slice(i + 4, i + 8);
            if (brand === 'qt  ' || brand === 'QT  ') return 'video/quicktime';
            return 'video/mp4';
        }
    }
    if (b(0) === 0x1a && b(1) === 0x45 && b(2) === 0xdf && b(3) === 0xa3) {
        return 'video/webm';
    }
    if (bin.slice(0, 4) === 'OggS') return 'video/ogg';
    return null;
}

/** Poprawia prefiks data URL, gdy deklarowany typ nie zgadza się z zawartością. */
function telebimFixDataUrlMimeIfSniffed(url) {
    const u = (url || '').trim();
    if (!u.startsWith('data:') || !/;base64,/i.test(u)) return u;
    const sniffed = sniffTelebimDataUrlMime(u);
    if (!sniffed) return u;
    const m = /^data:([^;,]*)(;base64,.+)/i.exec(u);
    if (!m) return u;
    const declared = (m[1] || '').toLowerCase().trim();
    if (declared === sniffed) return u;
    /** Ten sam rodzaj obrazu — zostaw deklarację przeglądarki (np. image/webp). */
    if (sniffed.startsWith('image/') && declared.startsWith('image/')) return u;
    /** Wideo: weryfikacja kontenera (np. video/mp4 vs faktyczny QuickTime / ftyp qt). */
    if (sniffed.startsWith('video/') && declared.startsWith('video/')) {
        return `data:${sniffed}${m[2]}`;
    }
    return `data:${sniffed}${m[2]}`;
}

function telebimMediaErrorLabel(code) {
    if (code == null) return '';
    const ME = typeof MediaError !== 'undefined' ? MediaError : null;
    if (ME) {
        if (code === ME.MEDIA_ERR_ABORTED) return ' (przerwane)';
        if (code === ME.MEDIA_ERR_NETWORK) return ' (sieć / CORS)';
        if (code === ME.MEDIA_ERR_DECODE) return ' (dekodowanie)';
        if (code === ME.MEDIA_ERR_SRC_NOT_SUPPORTED) {
            return ' (format lub źródło nieobsługiwane)';
        }
    }
    if (code === 1) return ' (przerwane)';
    if (code === 2) return ' (sieć / CORS)';
    if (code === 3) return ' (dekodowanie)';
    if (code === 4) return ' (format lub źródło nieobsługiwane)';
    return ` (kod ${code})`;
}

/**
 * Czy URL to obraz na telebim (data URL, https z rozszerzeniem).
 */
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

/**
 * Czy URL może być źródłem elementu video na telebim.
 * Data URL z FileReader bywa {@code application/octet-stream} lub bez MIME — wcześniej odrzucaliśmy je przez `data:video/` wyłącznie.
 */
function telebimVideoUrlLooksPlayable(url) {
    const u = (url || '').trim();
    if (!u) return false;
    if (/^data:image\//i.test(u)) return false;
    if (/^data:/i.test(u) && sniffTelebimDataUrlKind(u) === 'image') {
        return false;
    }
    if (u.startsWith('blob:')) return true;
    if (u.startsWith('http://') || u.startsWith('https://')) return true;
    if (!u.startsWith('data:')) return false;
    const m = /^data:([^;,]*)/i.exec(u);
    const mime = (m && m[1] != null ? String(m[1]) : '').toLowerCase().trim();
    if (!mime || mime === 'application/octet-stream') return true;
    if (mime.startsWith('video/')) return true;
    if (
        /mp4|webm|ogg|mpeg|quicktime|msvideo|matroska|ms-wmv|mp2t|3gpp|x-flv|x-m4v/.test(
            mime
        )
    ) {
        return true;
    }
    // Duży base64 i nie-obraz: prawdopodobnie wideo z dziwnym MIME (np. pusty typ w FileReader).
    if (
        /;base64,/i.test(u) &&
        u.length > 256 &&
        !/^data:image\//i.test(u)
    ) {
        return true;
    }
    return false;
}

export class FohSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.lpBase = new LayherPartsBase();
        this.consolesFactory = new ConsolesAndGirders();

        /** @type {HTMLVideoElement[]} */
        this._telebimVideoElements = [];
        /** @type {string[]} */
        this._telebimVideoBlobUrls = [];
        /** Inkrementowane w {@link clear} — anuluje późne przypisanie src z fetch(data:). */
        this._telebimMediaGeneration = 0;

        this.initMaterials();
    }

    initMaterials() {
        this.matSteel = new THREE.MeshStandardMaterial({
            color: 0x999999,
            roughness: 0.6,
            metalness: 0.5
        });
        this.matWedgeHead = new THREE.MeshStandardMaterial({
            color: 0x666666,
            roughness: 0.7,
            metalness: 0.4
        });

        this.matRoofCanvas = new THREE.MeshStandardMaterial({
            color: 0x222222, 
            roughness: 0.8,
            metalness: 0.1,
            side: THREE.DoubleSide
        });

        this.matKeder = new THREE.MeshStandardMaterial({
            color: 0xb8b8b8,
            roughness: 0.45,
            metalness: 0.55
        });
        this.matMauzerShell = new THREE.MeshStandardMaterial({
            color: 0xf2f2f2,
            roughness: 0.75,
            metalness: 0.05
        });
        this.matMauzerCage = new THREE.MeshStandardMaterial({
            color: 0x6a6a6a,
            roughness: 0.55,
            metalness: 0.35
        });
        this.matTrapMetal = new THREE.MeshStandardMaterial({
            color: 0x7a7a7a,
            roughness: 0.5,
            metalness: 0.6
        });
        this.matSpeaker = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.82,
            metalness: 0.1
        });

        /** Plandeka między rurkami kedrowymi FOH. */
        this.matFohKederRoofTarp = new THREE.MeshStandardMaterial({
            color: 0x050505,
            roughness: 0.92,
            metalness: 0.02,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        });
    }

    clear() {
        this._telebimMediaGeneration++;
        for (const u of this._telebimVideoBlobUrls) {
            try {
                URL.revokeObjectURL(u);
            } catch (_) {
                /* ignore */
            }
        }
        this._telebimVideoBlobUrls = [];

        for (const v of this._telebimVideoElements) {
            try {
                v.pause();
                v.removeAttribute('src');
                v.load();
            } catch (_) {
                /* ignore */
            }
        }
        this._telebimVideoElements = [];

        this.group.traverse(child => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                    else child.material.dispose();
                }
            }
        });
        this.group.clear();
    }

    build(config) {
        this.clear();

        const w = parseFloat(config.width) || 4.14;
        const d = parseFloat(config.depth) || 4.14;
        const distRequested = parseFloat(config.dist);
        const stageDepthForClearance = parseFloat(config.stageDepth);
        const catwalkForwardExtent = Math.max(
            0,
            parseFloat(config.catwalkForwardExtent) || 0
        );

        let levelType = config.level;
        if (levelType === undefined || levelType === null || levelType === '') {
            levelType = 'ground';
        } else if (typeof levelType === 'number') {
            levelType =
                levelType >= 3 ? 'threeStory' : levelType >= 2 ? 'twoStory' : 'ground';
        } else {
            const s = String(levelType).trim().toLowerCase();
            if (s === 'threestory' || s === 'three-story' || s === '3') levelType = 'threeStory';
            else if (s === 'twostory' || s === 'two-story' || s === '2') levelType = 'twoStory';
            else if (s === 'ground' || s === '1' || s === 'parter') levelType = 'ground';
            else levelType = levelType.toString().trim();
        }

        const { baysX, baysZ, startX: sx0, startZ, actualW: realW, actualD: realD } =
            computeLayherLayout(w, d);

        const startX = sx0 + FOH_PLAN_OFFSET_X;
        const centerX = startX + realW / 2;
        const colCoords = buildColCoords(baysX, baysZ, startX, startZ);

        const stageD =
            Number.isFinite(stageDepthForClearance) && stageDepthForClearance > 0
                ? stageDepthForClearance
                : 0;
        const minDistZ =
            FOH_MIN_CLEARANCE_FROM_STAGE_M +
            (realD + stageD) / 2 +
            catwalkForwardExtent;
        const distBase =
            Number.isFinite(distRequested) && distRequested > 0 ? distRequested : 20;
        const distZ = Math.max(distBase + catwalkForwardExtent, minDistZ);

        this.group.position.set(FOH_GROUP_WORLD_X_CENTER_OFFSET_M, 0, distZ);

        const yFloorOff = -FOH_FLOORS_AND_COLUMNS_DOWN_M + FOH_FLOORS_LIFT_M;

        /** III piętro w 3-piętrowym (wspólna wysokość górnej platformy przy 2 i 3 piętrach). */
        const fohTopFloorY =
            FOH_FIRST_FLOOR_Y +
            2 * FOH_FLOOR_STEP_M -
            FOH_UPPER_FLOORS_DOWN_M +
            yFloorOff +
            FOH_SECOND_THIRD_FLOOR_EXTRA_LIFT_M;
        /** I piętro jak w 3-piętrowym (parter roboczy). */
        const fohGroundFloorY = FOH_FIRST_FLOOR_Y + yFloorOff;
        const fohStepBetweenFloors2and3 = FOH_FLOOR_STEP_M;
        const fohStepBetweenFloors1and2 =
            FOH_FLOOR_STEP_M - FOH_UPPER_FLOORS_DOWN_M + FOH_SECOND_THIRD_FLOOR_EXTRA_LIFT_M;

        let floorLevels;
        if (levelType === 'threeStory') {
            floorLevels = [
                fohGroundFloorY,
                fohGroundFloorY + fohStepBetweenFloors1and2,
                fohTopFloorY
            ];
        } else if (levelType === 'twoStory') {
            /** Parter jak I w 3-piętrowym; II piętro = parter + 2,5 m − FOH_TWO_STORY_UPPER_FLOOR_DOWN_M. */
            floorLevels = [
                fohGroundFloorY,
                fohGroundFloorY + FOH_FLOOR_STEP_M - FOH_TWO_STORY_UPPER_FLOOR_DOWN_M
            ];
        } else {
            /** 1 piętro: jak 3-piętrowy, ale platforma na ziemi (I piętro), nie na wysokości III. */
            floorLevels = [fohGroundFloorY];
        }

        const topFloorH = floorLevels[floorLevels.length - 1];
        /**
         * Nominal czopa: 1 piętro = parter; 2 piętra = parter + FOH_FLOOR_STEP_M;
         * 3 piętra = III bez FOH_SECOND_THIRD_FLOOR_EXTRA_LIFT_M.
         */
        const topFloorHForColumns =
            levelType === 'ground'
                ? fohGroundFloorY
                : levelType === 'twoStory'
                  ? fohGroundFloorY + FOH_FLOOR_STEP_M - FOH_TWO_STORY_UPPER_FLOOR_DOWN_M
                  : FOH_FIRST_FLOOR_Y + 2 * FOH_FLOOR_STEP_M - FOH_UPPER_FLOORS_DOWN_M + yFloorOff;

        /** Poziom siatki górnej (z podniesieniem II/III). */
        const topDeckY = topFloorH + FOH_GRID_AND_DECK_LIFT_M;
        const topDeckYForColumns = topFloorHForColumns + FOH_GRID_AND_DECK_LIFT_M;
        const fohTwoStoryColumnExtraLower =
            levelType === 'twoStory' ? FOH_TWO_STORY_COLUMN_LOWER_FROM_DECK_M : 0;
        const fohThreeStoryColumnExtend =
            levelType === 'threeStory' ? FOH_THREE_STORY_COLUMN_EXTEND_FROM_DECK_M : 0;
        const fohColumnTopY =
            topDeckYForColumns -
            FOH_COLUMN_LOWER_M -
            FOH_COLUMN_ROSETTE_LOWER_FROM_DECK_M -
            fohTwoStoryColumnExtraLower +
            FOH_THREE_STORY_COLUMN_HEAD_EXTENSION_M +
            fohThreeStoryColumnExtend;
        const roofPostBaseY =
            fohColumnTopY - FOH_ROOF_POST_DROP_M + FOH_ROOF_LIFT_M - FOH_ROOF_POSTS_LOWER_M;
        const roofAssemblyBaseY =
            roofPostBaseY +
            (levelType === 'twoStory' ? FOH_TWO_STORY_ROOF_POSTS_LIFT_M : 0);
        const roofFrontY =
            roofAssemblyBaseY +
            FOH_ROOF_KEDER_HEIGHTS_FRONT_TO_BACK_M[0] +
            FOH_KEDER_BEAMS_LIFT_M;
        const roofBackY =
            roofAssemblyBaseY +
            FOH_ROOF_KEDER_HEIGHTS_FRONT_TO_BACK_M[FOH_ROOF_KEDER_HEIGHTS_FRONT_TO_BACK_M.length - 1] +
            FOH_KEDER_BEAMS_LIFT_M;

        /** Górna granica stężeń (czop najwyższego stojaka dachowego) — nie przekraczamy jej przy limicie 2 m. */
        const fohRoofBraceTopY =
            roofAssemblyBaseY + Math.max(...FOH_ROOF_POST_HEIGHTS_FRONT_TO_BACK_M);

        for (let i = 0; i <= baysX.length; i++) {
            for (let j = 0; j <= baysZ.length; j++) {
                const { x, z } = colCoords[i][j];
                this._buildColumnStack(x, z, fohColumnTopY);
            }
        }

        floorLevels.forEach((y, index) => {
            /** Pierwsze piętro w górę (parter): transom I piętra; przy 1-piętrowym też parter. */
            const isBaseLevel = index === 0 && (levelType === 'ground' || floorLevels.length > 1);
            const isTwoStoryUpperDeck =
                levelType === 'twoStory' && floorLevels.length === 2 && index === 1;
            const yGrid =
                y +
                FOH_GRID_AND_DECK_LIFT_M -
                (isTwoStoryUpperDeck ? FOH_TWO_STORY_UPPER_DECK_GRID_LOWER_M : 0);

            const gridOpts = { skipHorizontalBracing: true };
            if (isBaseLevel) gridOpts.transomYOffsetM = -FIRST_LEVEL_TRANSOM_DOWN_M;
            addGridsAndBracingLikeStage(
                this.group,
                baysX,
                baysZ,
                colCoords,
                yGrid,
                isBaseLevel,
                this.matSteel,
                this.matWedgeHead,
                gridOpts
            );
            addEventLayherFloorLikeStage(this.group, baysX, baysZ, colCoords, yGrid);

            if (index < floorLevels.length - 1) {
                const nextY = floorLevels[index + 1];
                const nextIsTwoStoryUpper =
                    levelType === 'twoStory' &&
                    floorLevels.length === 2 &&
                    index + 1 === 1;
                const nextYGrid =
                    nextY +
                    FOH_GRID_AND_DECK_LIFT_M -
                    (nextIsTwoStoryUpper ? FOH_TWO_STORY_UPPER_DECK_GRID_LOWER_M : 0);
                addTowerBracingFohWalls(
                    this.group,
                    baysX,
                    baysZ,
                    colCoords,
                    yGrid,
                    nextYGrid,
                    this.matSteel,
                    this.matWedgeHead
                );
            }

            const isTopFloor = index === floorLevels.length - 1;
            /** Ostatnia kondygnacja: obwód, max FOH_TOP_WALL_BRACE_HEIGHT_M w górę, bez wyjścia ponad stojaki dachowe. */
            if (isTopFloor) {
                const yTopRoofBrace = Math.min(
                    yGrid + FOH_TOP_WALL_BRACE_HEIGHT_M,
                    fohRoofBraceTopY
                );
                if (yTopRoofBrace > yGrid + 0.15) {
                    addTowerBracingFohWalls(
                        this.group,
                        baysX,
                        baysZ,
                        colCoords,
                        yGrid,
                        yTopRoofBrace,
                        this.matSteel,
                        this.matWedgeHead
                    );
                }

                const yRoofLevelOledgers =
                    yGrid +
                    FOH_EVENT_DECK_TOP_ABOVE_GRID_M +
                    FOH_ROOF_LEVEL_OLEDGER_HEIGHT_FROM_DECK_TOP_M -
                    FOH_ROOF_LEVEL_OLEDGER_LOWER_M;
                if (yRoofLevelOledgers < fohRoofBraceTopY - 0.05) {
                    addRoofLevelFullGridOLedgersAtColumns(
                        this.group,
                        baysX,
                        baysZ,
                        colCoords,
                        yRoofLevelOledgers
                    );
                }
            }

            let railingDy =
                index === 0
                    ? -FOH_FIRST_FLOOR_RAILING_DOWN_M + FOH_FIRST_FLOOR_RAILING_UP_M
                    : FOH_UPPER_FLOORS_RAILING_UP_M;
            if (isTopFloor) railingDy -= FOH_TOP_FLOOR_RAILING_DOWN_M;
            railingDy += FOH_RAILING_LIFT_M;
            if (levelType === 'threeStory' && index === 1) {
                railingDy -= FOH_SECOND_FLOOR_RAILING_LOWER_M;
            }
            let yForRailings =
                isTwoStoryUpperDeck ? y - FOH_TWO_STORY_UPPER_DECK_GRID_LOWER_M : y;
            if (levelType === 'ground' && floorLevels.length === 1) {
                yForRailings += FOH_GROUND_SINGLE_RAILING_EXTRA_UP_M;
            }
            this._buildRailings(baysX, baysZ, colCoords, startZ, yForRailings, railingDy);

            const yDeckTopThisFloor =
                yGrid + FOH_EVENT_DECK_TOP_ABOVE_GRID_M;
            const ySecondRailingY =
                yForRailings +
                railingDy +
                FOH_RAILING_LEDGER_HEIGHTS_M[FOH_RAILING_LEDGER_HEIGHTS_M.length - 1];
            this._addFohFrontRailingTarps(
                baysX,
                colCoords,
                startZ,
                yDeckTopThisFloor,
                ySecondRailingY
            );
        });

        const isTwoStoryUpperDeckTop =
            levelType === 'twoStory' && floorLevels.length === 2;
        const topFloorYGrid =
            topFloorH +
            FOH_GRID_AND_DECK_LIFT_M -
            (isTwoStoryUpperDeckTop ? FOH_TWO_STORY_UPPER_DECK_GRID_LOWER_M : 0);
        const yFohTarpOledger =
            topFloorYGrid +
            FOH_EVENT_DECK_TOP_ABOVE_GRID_M +
            FOH_ROOF_LEVEL_OLEDGER_HEIGHT_FROM_DECK_TOP_M -
            FOH_ROOF_LEVEL_OLEDGER_LOWER_M;

        /** Parter: siatka + deski jak w pętli pięter (index 0) — dół bocznych plandek i **tyłu** kurtyny. */
        const groundFloorYGrid = floorLevels[0] + FOH_GRID_AND_DECK_LIFT_M;
        const yFohTarpParterDeckTop =
            groundFloorYGrid + FOH_EVENT_DECK_TOP_ABOVE_GRID_M;

        this._buildFohKederRoof(
            colCoords,
            baysX,
            baysZ,
            roofAssemblyBaseY,
            yFohTarpOledger,
            yFohTarpParterDeckTop
        );

        const hasTower =
            config.hasTower === true ||
            config.hasTower === 'true' ||
            String(config.hasTower).toLowerCase() === 'on';
        if (hasTower) {
            let twH = parseFloat(config.towerHeight);
            if (!Number.isFinite(twH)) twH = 10;
            twH = Math.min(FOH_DELAY_TOWER_H_MAX_M, Math.max(FOH_DELAY_TOWER_H_MIN_M, twH));
            let twD = parseFloat(config.towerDepth);
            if (!Number.isFinite(twD)) twD = FOH_DELAY_TOWER_DEPTH_FULL_M;
            if (twH > FOH_DELAY_TOWER_H_DEPTH_LOCK_M + 1e-6) {
                twD = FOH_DELAY_TOWER_DEPTH_FULL_M;
            } else {
                twD =
                    Math.abs(twD - FOH_DELAY_TOWER_DEPTH_HALF_M) < 0.25
                        ? FOH_DELAY_TOWER_DEPTH_HALF_M
                        : FOH_DELAY_TOWER_DEPTH_FULL_M;
            }
            const showTelebim = isTruthyConfigFlag(config.showTelebim);
            const showTowerLighting =
                config.showTowerLighting === true ||
                config.showTowerLighting === 'true' ||
                String(config.showTowerLighting).toLowerCase() === 'on';
            const telebimVideoUrl = (config.telebimVideoUrl ?? config.TelebimVideoUrl ?? '')
                .toString()
                .trim();
            const stageWForTelebim = parseFloat(config.stageWidth);
            const telebimSharedVideo = config.telebimSharedVideo ?? null;
            const telebimSharedImage = config.telebimSharedImage ?? null;
            this._buildFohDelayTower(
                baysX,
                startX,
                colCoords,
                baysZ,
                twH,
                twD,
                levelType,
                config.showTowerMauzers === true || config.showTowerMauzers === 'true',
                (() => {
                    const s = config.showTowerSpeakers;
                    if (s === true || s === 'true' || s === 1 || s === '1') {
                        return true;
                    }
                    const n = parseFloat(s);
                    return Number.isFinite(n) && n > 0;
                })(),
                realW,
                this.matSteel,
                this.matWedgeHead,
                showTelebim,
                telebimVideoUrl,
                Number.isFinite(stageWForTelebim) ? stageWForTelebim : realW,
                showTowerLighting,
                telebimSharedVideo,
                telebimSharedImage
            );
        }

        const showFohMannequins =
            config.showFohMannequins === true ||
            config.showFohMannequins === 'true' ||
            String(config.showFohMannequins).toLowerCase() === 'on';
        if (showFohMannequins) {
            addThreeStickMannequinsRow(
                this.group,
                colCoords,
                baysX,
                baysZ,
                yFohTarpParterDeckTop,
                0.78,
                'FohStickMannequins'
            );
        }

    }

    /**
     * Stojaki jak na scenie Layher: podkład → stopa → obejma → standardy **withoutSpigot**
     * jeden na drugim (bez sztucznego +0,15 m); górny czop = columnTopWorldY.
     */
    _buildColumnStack(x, z, columnTopWorldY, stackConfig = null) {
        const node = new THREE.Group();
        node.position.set(x, 0, z);

        node.add(new AntiSlipWoodPad().group);

        const jackEx = stackConfig?.jackEx ?? FOH_COLUMN_JACK_EXTENSION_M;
        const jack = new BaseJacks('60a', jackEx);
        jack.group.position.y = 0.045;
        node.add(jack.group);

        const baseStartY =
            stackConfig?.baseStartY ?? FOH_COLUMN_WOOD_PAD_H_M + jackEx;
        const collar = new BaseCollarNormal();
        collar.group.position.y = baseStartY;
        node.add(collar.group);

        const firstStdY =
            stackConfig?.firstStdY ??
            baseStartY + FOH_COLUMN_BASE_COLLAR_EFFECTIVE_H_M;
        let localY = firstStdY;

        const baseStandards = stackConfig?.standards?.length
            ? [...stackConfig.standards]
            : [];
        const allStandards = planLayherStandardsToColumnTop(
            firstStdY,
            columnTopWorldY,
            baseStandards
        );

        for (const len of allStandards) {
            const std = new VerticalStandardsLW(len, 'withoutSpigot');
            std.group.position.y = localY;
            node.add(std.group);
            localY += len;
        }

        this.group.add(node);
    }

    /**
     * Wieża delay (PA / oświetlenie) **za** FOH: odstęp **1,04 m** w +Z od tylnej linii słupów FOH (FOH_DELAY_TOWER_GAP_FROM_FOH_M).
     * Ta sama szerokość co FOH, głębokość 2,07 lub 4,14 m (przy H > 12 m zawsze 4,14 m). Wysokość 8–14 m; przy 14 m — narożne wieże 2 m + stężenia 2–4 m.
     *
     * @param {number} towerHeightWorld — wysokość **od elementu początkowego** (dolna krawędź pierwszego standardu nad obejmą), **nie** od ziemi (Y = 0).
     */
    _buildFohDelayTower(
        baysX,
        startX,
        colCoords,
        baysZ,
        towerHeightWorld,
        towerDepthM,
        levelType,
        showTowerMauzers,
        showTowerSpeakers,
        realW,
        matSteel,
        matWedgeHead,
        showTelebim = false,
        telebimVideoUrl = '',
        stageWidthForTelebimM = realW,
        showTowerLighting = false,
        telebimSharedVideo = null,
        telebimSharedImage = null,
        towerLayoutOpts = null
    ) {
        let tCoords;
        let tBaysZ;
        let nj;
        if (towerLayoutOpts?.tCoords && towerLayoutOpts?.tBaysZ) {
            tCoords = towerLayoutOpts.tCoords;
            tBaysZ = towerLayoutOpts.tBaysZ;
            nj = tBaysZ.length;
        } else {
            const zBack = colCoords[0][baysZ.length].z;
            const zTowerStart = zBack + FOH_DELAY_TOWER_GAP_FROM_FOH_M;
            const layout = computeLayherLayout(realW, towerDepthM);
            tBaysZ = layout.baysZ;
            tCoords = buildColCoords(baysX, tBaysZ, startX, zTowerStart);
            nj = tBaysZ.length;
        }

        const stageFloorY = parseFloat(towerLayoutOpts?.stageFloorY);
        const isStageFrontTower =
            towerLayoutOpts?.stageFrontTowerSide &&
            Number.isFinite(stageFloorY);
        const useStageFloorStackForTower = isStageFrontTower;
        const stageStack = useStageFloorStackForTower
            ? getStageFloorStackConfig(stageFloorY)
            : null;

        /** Wieża z przodu: ten sam stos startowy co podłoga sceny Layher. */
        let delayFirstStdY =
            stageStack?.firstStdY ?? FOH_DELAY_TOWER_FIRST_STD_Y_M;
        const stageFrontLift = parseFloat(towerLayoutOpts?.stageFrontBaseLiftY);
        if (isStageFrontTower && Number.isFinite(stageFrontLift)) {
            delayFirstStdY += stageFrontLift;
            delayFirstStdY = Math.max(
                FOH_COLUMN_WOOD_PAD_H_M,
                delayFirstStdY
            );
        }
        const stageFrontBraceLowerY =
            towerLayoutOpts?.stageFrontTowerSide
                ? Math.max(
                      0,
                      parseFloat(towerLayoutOpts?.stageFrontBraceLowerY) || 0
                  )
                : 0;
        const lowerStageFrontBraceY = (y) =>
            stageFrontBraceLowerY > 0
                ? Math.max(delayFirstStdY, y - stageFrontBraceLowerY)
                : y;
        /** Czop pionów: od ziemi = element początkowy + wysokość z konfiguracji − skrócenie od góry. */
        const towerColumnsTopY =
            delayFirstStdY +
            towerHeightWorld -
            FOH_DELAY_TOWER_COLUMNS_SHORTEN_TOP_M;

        for (let j = 0; j <= nj; j++) {
            for (let i = 0; i <= baysX.length; i++) {
                const { x, z } = tCoords[i][j];
                this._buildColumnStack(x, z, towerColumnsTopY, stageStack);
            }
        }
        if (showTowerSpeakers) {
            const xRearLeft = tCoords[0][nj].x;
            const xRearRight = tCoords[baysX.length][nj].x;
            const zRear = tCoords[0][nj].z;
            this._buildDelayRearCornerSpeaker(
                xRearLeft,
                zRear,
                towerColumnsTopY,
                true
            );
            this._buildDelayRearCornerSpeaker(
                xRearRight,
                zRear,
                towerColumnsTopY,
                false
            );
            /** Po jednym O-ledgerze 2,07 m na każde przęsło szerokości (tylna linia), na wysokości dolnego klinu. */
            const yBottomWedge =
                towerColumnsTopY -
                FOH_DELAY_SPEAKER_CONSOLE_DOWN_M -
                FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M +
                FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M;
            for (let i = 0; i < baysX.length; i++) {
                const xBayMid =
                    tCoords[i][nj].x +
                    baysX[i] / 2 +
                    FOH_DELAY_SPEAKER_REAR_OLEDGER_LEFT_X_M;
                const oRearBay = new OLedgersLWAutoLock(
                    FOH_DELAY_SPEAKER_REAR_OLEDGER_LEN_M
                );
                oRearBay.group.position.set(xBayMid, yBottomWedge, zRear);
                this.group.add(oRearBay.group);
            }
            /** Ukośne: z wysokości dolnego klinu na narożnym stojaku do sąsiedniego na tylnej linii, na sąsiednim −2 m. */
            if (baysX.length >= 1) {
                const yPeer =
                    yBottomWedge - FOH_DELAY_SPEAKER_REAR_BRACE_PEER_DROP_M;
                const ni = baysX.length;
                const p0 = new THREE.Vector3(
                    tCoords[0][nj].x,
                    0,
                    tCoords[0][nj].z
                );
                const p1 = new THREE.Vector3(
                    tCoords[1][nj].x,
                    0,
                    tCoords[1][nj].z
                );
                addDiagonalBetweenCols(
                    this.group,
                    matSteel,
                    matWedgeHead,
                    p1,
                    p0,
                    yPeer,
                    yBottomWedge,
                    false
                );
                if (ni >= 2) {
                    const pNm1 = new THREE.Vector3(
                        tCoords[ni - 1][nj].x,
                        0,
                        tCoords[ni - 1][nj].z
                    );
                    const pN = new THREE.Vector3(
                        tCoords[ni][nj].x,
                        0,
                        tCoords[ni][nj].z
                    );
                    addDiagonalBetweenCols(
                        this.group,
                        matSteel,
                        matWedgeHead,
                        pNm1,
                        pN,
                        yPeer,
                        yBottomWedge,
                        false
                    );
                } else {
                    addDiagonalBetweenCols(
                        this.group,
                        matSteel,
                        matWedgeHead,
                        p0,
                        p1,
                        yPeer,
                        yBottomWedge,
                        false
                    );
                }
            }
        }
        if (showTowerMauzers) {
            this._buildDelayTowerMauzerLoads(
                baysX,
                tBaysZ,
                tCoords,
                delayFirstStdY + FOH_DELAY_MAUZER_LEDGER_ABOVE_STARTER_M
            );
        }

        /** Łączniki między tylną ścianą FOH (j = njFoh) i przednią ścianą wieży (j = 0). */
        if (!towerLayoutOpts?.skipFohLinks && colCoords && baysZ?.length) {
            const fohLinkLevelsCount =
                levelType === 'threeStory' ? 4 : levelType === 'twoStory' ? 3 : 2;
            const zFohBack = colCoords[0][baysZ.length].z;
            const zTowerFront = tCoords[0][0].z;
            const zLinkMid = zFohBack + (zTowerFront - zFohBack) / 2;
            for (let k = 0; k < fohLinkLevelsCount; k++) {
                const yLinkBase = delayFirstStdY + k * FOH_DELAY_TO_FOH_LINK_STEP_M;
                const yLink =
                    yLinkBase -
                    (k === 0
                        ? FOH_DELAY_TO_FOH_LINK_FIRST_LEVEL_DOWN_M
                        : FOH_DELAY_TO_FOH_LINK_UPPER_LEVELS_DOWN_M);
                if (yLink > towerColumnsTopY - 0.05) break;
                for (let i = 0; i <= baysX.length; i++) {
                    const xLink = tCoords[i][0].x;
                    const link = new HorizontalLedgersLW(FOH_DELAY_TO_FOH_LINK_LEN_M);
                    link.group.rotation.y = Math.PI / 2;
                    link.group.position.set(
                        xLink,
                        yLink,
                        zLinkMid + FOH_DELAY_TO_FOH_LINK_BACK_SHIFT_M
                    );
                    this.group.add(link.group);
                }
            }
        }

        /** I poziom siatki: wieża z przodu — jak scena; delay FOH — stała od posadzki. */
        const yTowerFirstGridNominal = stageStack
            ? stageStack.baseStartY + STAGE_FLOOR_FIRST_GRID_ABOVE_BASE_START_M
            : FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M +
              FIRST_LEVEL_TRANSOM_DOWN_M;
        const yTowerFirstGridMin = stageStack
            ? stageStack.baseStartY + 0.15
            : FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M + 0.15;
        if (towerColumnsTopY > yTowerFirstGridMin) {
            addGridsAndBracingLikeStage(
                this.group,
                baysX,
                tBaysZ,
                tCoords,
                yTowerFirstGridNominal,
                true,
                matSteel,
                matWedgeHead,
                {
                    transomYOffsetM: -FIRST_LEVEL_TRANSOM_DOWN_M
                }
            );
        }

        const towerBaseStandards = stageStack?.standards?.length
            ? [...stageStack.standards]
            : [];
        const towerCollarH =
            stageStack &&
            Number.isFinite(stageStack.firstStdY) &&
            Number.isFinite(stageStack.baseStartY)
                ? stageStack.firstStdY - stageStack.baseStartY
                : FOH_COLUMN_BASE_COLLAR_EFFECTIVE_H_M;
        const towerStarterRefY = delayFirstStdY - towerCollarH;
        let towerFloorLevelsY = getLayherTowerFloorLevelsY(
            delayFirstStdY,
            towerColumnsTopY,
            false,
            towerBaseStandards,
            towerStarterRefY
        );
        if (useStageFloorStackForTower) {
            const towerGridLedgerYs = [];
            if (towerColumnsTopY > yTowerFirstGridMin) {
                towerGridLedgerYs.push(
                    yTowerFirstGridNominal - FIRST_LEVEL_TRANSOM_DOWN_M
                );
            }
            if (towerColumnsTopY > yTowerFirstGridMin + 0.05) {
                towerGridLedgerYs.push(
                    towerColumnsTopY - FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M
                );
            }
            towerFloorLevelsY = filterTowerRingLevelsAwayFromGridY(
                towerFloorLevelsY,
                towerGridLedgerYs,
                FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M
            );
        }

        const addTowerRingLedgersAtY = (yL, extraY = 0) => {
            for (let j = 0; j <= nj; j++) {
                for (let i = 0; i < baysX.length; i++) {
                    const xMid = tCoords[i][j].x + baysX[i] / 2;
                    const zz = tCoords[i][j].z;
                    const leg = new HorizontalLedgersLW(baysX[i]);
                    leg.group.position.set(
                        xMid + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_X_M,
                        yL + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M + extraY,
                        zz
                    );
                    this.group.add(leg.group);
                }
            }
            for (let j = 0; j < nj; j++) {
                for (let i = 0; i <= baysX.length; i++) {
                    const x0 = tCoords[i][j].x;
                    const zMid = tCoords[i][j].z + tBaysZ[j] / 2;
                    const leg = new HorizontalLedgersLW(tBaysZ[j]);
                    leg.group.rotation.y = Math.PI / 2;
                    leg.group.position.set(
                        x0 +
                            FOH_DELAY_TOWER_RING_LEDGER_OFFSET_X_M +
                            FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_X_M,
                        yL + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M + extraY,
                        zMid + FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_Z_M
                    );
                    this.group.add(leg.group);
                }
            }
        };

        let lastRingY = Number.NaN;
        for (const yL of towerFloorLevelsY) {
            addTowerRingLedgersAtY(yL);
            lastRingY = yL;
        }

        if (useStageFloorStackForTower && towerColumnsTopY > yTowerFirstGridMin + 0.05) {
            addGridsAndBracingLikeStage(
                this.group,
                baysX,
                tBaysZ,
                tCoords,
                towerColumnsTopY,
                false,
                matSteel,
                matWedgeHead,
                {
                    transomYOffsetM: -FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M
                }
            );
            lastRingY = towerColumnsTopY;
        } else if (towerColumnsTopY >= 2 - 1e-6) {
            const topCapRingWorldY =
                towerColumnsTopY -
                FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M +
                FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M;
            const lastRingWorldY = Number.isFinite(lastRingY)
                ? lastRingY + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M
                : Number.NaN;
            if (
                Number.isNaN(lastRingWorldY) ||
                Math.abs(lastRingWorldY - topCapRingWorldY) > 0.14
            ) {
                addTowerRingLedgersAtY(
                    towerColumnsTopY,
                    -FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M
                );
            }
        }

        const braceUpSide = FOH_DELAY_TOWER_BRACING_UP_M;
        const braceUpCell = FOH_DELAY_TOWER_BRACE_CELL_UP_M;
        const towerBraceRotateCells = [
            `0,0`,
            `${baysX.length - 1},${tBaysZ.length - 1}`
        ];
        let ybBrace = delayFirstStdY;
        while (ybBrace < towerColumnsTopY - 1e-6) {
            const ytBrace = Math.min(
                ybBrace + FOH_DELAY_TOWER_BRACE_SEGMENT_H_M,
                towerColumnsTopY
            );
            if (ytBrace - ybBrace < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M) {
                break;
            }
            /** Ostatni odcinek dochodzi do czopu pionów (nie pomijamy go przy krótkim „pionie” po clampie). */
            const reachesTowerTop =
                Math.abs(ytBrace - towerColumnsTopY) < 1e-4;
            const yBot = ybBrace + braceUpCell;
            let yTop = reachesTowerTop
                ? towerColumnsTopY - FOH_DELAY_TOWER_BRACE_LAST_TOP_DOWN_M
                : ytBrace + braceUpCell;
            if (!reachesTowerTop && yTop > towerColumnsTopY) {
                yTop = towerColumnsTopY;
            }
            if (yBot >= towerColumnsTopY - 1e-6) {
                break;
            }
            if (
                yTop - yBot < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M &&
                !reachesTowerTop
            ) {
                ybBrace = ytBrace;
                continue;
            }
            const yBotBrace = lowerStageFrontBraceY(yBot);
            let yTopBrace = lowerStageFrontBraceY(yTop);
            if (yTopBrace - yBotBrace < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M) {
                yTopBrace = yBotBrace + FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M;
            }
            addTowerBracingLikeStage(
                this.group,
                baysX,
                tBaysZ,
                tCoords,
                yBotBrace,
                yTopBrace,
                matSteel,
                matWedgeHead,
                {
                    braceExtraYOffsetFor207DepthBayM:
                        -FOH_DELAY_TOWER_BRACE_DOWN_207_DEPTH_BAY_M,
                    reverseDirection: true,
                    reverseDirectionCells: towerBraceRotateCells,
                    ...(reachesTowerTop
                        ? { brace207DepthOffsetBottomOnly: true }
                        : {})
                }
            );
            ybBrace = ytBrace;
        }

        if (towerLayoutOpts?.stageFrontRearExtensions) {
            this._buildStageFrontTowerRearExtensions(
                baysX,
                tBaysZ,
                tCoords,
                delayFirstStdY,
                towerColumnsTopY,
                showTowerMauzers,
                matSteel,
                matWedgeHead,
                stageFrontBraceLowerY,
                stageStack
            );
        }

        if (towerHeightWorld >= FOH_DELAY_TOWER_H_MAX_M - 0.01) {
            const sideBayLeftW = baysX[0] ?? 2.07;
            const sideBayRightW = baysX[baysX.length - 1] ?? sideBayLeftW;
            const xLeftInner = tCoords[0][0].x;
            const xRightInner = tCoords[baysX.length][0].x;
            const xLeftOuter = xLeftInner - sideBayLeftW;
            const xRightOuter = xRightInner + sideBayRightW;
            const ySideTop =
                FOH_DELAY_SIDE_TOWER_HEIGHT_M +
                FOH_DELAY_SIDE_EXT_LEDGER_UP_M -
                FOH_DELAY_SIDE_EXT_EXTRA_DOWN_M;
            const ySideStarter = delayFirstStdY - FOH_DELAY_SIDE_EXT_EXTRA_DOWN_M;

            /** Dodatkowe klatki boczne (po 1 przęśle szerokości) do 2 m wysokości stojaków. */
            for (let j = 0; j <= nj; j++) {
                const zJ = tCoords[0][j].z;
                this._buildColumnStack(xLeftOuter, zJ, FOH_DELAY_SIDE_TOWER_HEIGHT_M + 0.4);
                this._buildColumnStack(xRightOuter, zJ, FOH_DELAY_SIDE_TOWER_HEIGHT_M + 0.4);
            }
            if (showTowerMauzers) {
                const leftExtCoords = [[], []];
                const rightExtCoords = [[], []];
                for (let j = 0; j <= nj; j++) {
                    const zJ = tCoords[0][j].z;
                    leftExtCoords[0][j] = { x: xLeftOuter, z: zJ };
                    leftExtCoords[1][j] = { x: xLeftInner, z: zJ };
                    rightExtCoords[0][j] = { x: xRightInner, z: zJ };
                    rightExtCoords[1][j] = { x: xRightOuter, z: zJ };
                }
                this._buildDelayTowerMauzerLoads(
                    [sideBayLeftW],
                    tBaysZ,
                    leftExtCoords,
                    ySideStarter + FOH_DELAY_MAUZER_LEDGER_ABOVE_STARTER_M,
                    FOH_DELAY_MAUZER_SIDE_EXT_UP_M,
                    FOH_DELAY_TRAP_SIDE_EXT_UP_M,
                    FOH_DELAY_MAUZER_ULEDGER_SIDE_EXT_UP_M
                );
                this._buildDelayTowerMauzerLoads(
                    [sideBayRightW],
                    tBaysZ,
                    rightExtCoords,
                    ySideStarter + FOH_DELAY_MAUZER_LEDGER_ABOVE_STARTER_M,
                    FOH_DELAY_MAUZER_SIDE_EXT_UP_M,
                    FOH_DELAY_TRAP_SIDE_EXT_UP_M,
                    FOH_DELAY_MAUZER_ULEDGER_SIDE_EXT_UP_M
                );
            }
            const addSideExtLedgersAtY = (yLed) => {
                for (let j = 0; j <= nj; j++) {
                    const zJ = tCoords[0][j].z;
                    const legL = new HorizontalLedgersLW(sideBayLeftW);
                    legL.group.position.set(
                        xLeftOuter + sideBayLeftW / 2 - FOH_DELAY_SIDE_EXT_WIDTH_LEDGER_LEFT_M,
                        yLed,
                        zJ
                    );
                    this.group.add(legL.group);

                    const legR = new HorizontalLedgersLW(sideBayRightW);
                    legR.group.position.set(
                        xRightInner + sideBayRightW / 2 - FOH_DELAY_SIDE_EXT_WIDTH_LEDGER_LEFT_M,
                        yLed,
                        zJ
                    );
                    this.group.add(legR.group);
                }
                for (let j = 0; j < nj; j++) {
                    const zMid = tCoords[0][j].z + tBaysZ[j] / 2;
                    const legLDepth = new HorizontalLedgersLW(tBaysZ[j]);
                    legLDepth.group.rotation.y = Math.PI / 2;
                    legLDepth.group.position.set(
                        xLeftOuter,
                        yLed,
                        zMid + FOH_DELAY_SIDE_EXT_DEPTH_LEDGER_BACK_M
                    );
                    this.group.add(legLDepth.group);

                    const legRDepth = new HorizontalLedgersLW(tBaysZ[j]);
                    legRDepth.group.rotation.y = Math.PI / 2;
                    legRDepth.group.position.set(
                        xRightOuter,
                        yLed,
                        zMid + FOH_DELAY_SIDE_EXT_DEPTH_LEDGER_BACK_M
                    );
                    this.group.add(legRDepth.group);
                }
            };
            addSideExtLedgersAtY(ySideStarter + FOH_DELAY_SIDE_EXT_STARTER_LEDGER_UP_M);
            addSideExtLedgersAtY(ySideTop);

            /** Stężenia pionowe w dobudówkach: szerokość od wieży do dobudówki + głębokość na zewnętrznej linii (układ V z boku). */
            const ySideBraceBottom = ySideStarter;
            const ySideBraceTop = ySideStarter + FOH_DELAY_SIDE_TOWER_HEIGHT_M;
            const addSideWidthBraces = (yBottom, yTop) => {
                for (let j = 0; j <= nj; j++) {
                    const zJ = tCoords[0][j].z;
                    const pLeftOuter = new THREE.Vector3(xLeftOuter, 0, zJ);
                    const pLeftInner = new THREE.Vector3(xLeftInner, 0, zJ);
                    const pRightInner = new THREE.Vector3(xRightInner, 0, zJ);
                    const pRightOuter = new THREE.Vector3(xRightOuter, 0, zJ);
                    addDiagonalBetweenCols(
                        this.group,
                        matSteel,
                        matWedgeHead,
                        pLeftInner,
                        pLeftOuter,
                        yBottom,
                        yTop,
                        true
                    );
                    addDiagonalBetweenCols(
                        this.group,
                        matSteel,
                        matWedgeHead,
                        pRightInner,
                        pRightOuter,
                        yBottom,
                        yTop,
                        true
                    );
                }
            };
            // 1) Na szerokości: poziom bazowy + nadbudówka 2 m wyżej.
            addSideWidthBraces(ySideBraceBottom, ySideBraceTop);
            addSideWidthBraces(ySideBraceBottom + 2, ySideBraceTop + 2);
            // 2) Na głębokości: tylko po zewnętrznej (dobudowanej) linii; z boku układ "V", lewa strona odwrotnie od prawej.
            for (let j = 0; j < nj; j++) {
                const zA = tCoords[0][j].z;
                const zB = tCoords[0][j + 1].z;
                const pLeftA = new THREE.Vector3(xLeftOuter, 0, zA);
                const pLeftB = new THREE.Vector3(xLeftOuter, 0, zB);
                const pRightA = new THREE.Vector3(xRightOuter, 0, zA);
                const pRightB = new THREE.Vector3(xRightOuter, 0, zB);
                addDiagonalBetweenCols(
                    this.group,
                    matSteel,
                    matWedgeHead,
                    pLeftA,
                    pLeftB,
                    ySideBraceBottom,
                    ySideBraceTop,
                    j % 2 === 0
                );
                addDiagonalBetweenCols(
                    this.group,
                    matSteel,
                    matWedgeHead,
                    pRightA,
                    pRightB,
                    ySideBraceBottom,
                    ySideBraceTop,
                    j % 2 === 0
                );
            }

            const jFar = nj;
            const zFar = tCoords[0][jFar].z;
            const xL = tCoords[0][jFar].x;
            const xR = tCoords[baysX.length][jFar].x;
        }

        if (showTelebim || showTowerLighting) {
            this._buildDelayTowerDepthOLedgersGrid(
                baysX,
                tBaysZ,
                tCoords,
                nj,
                towerColumnsTopY
            );
        }
        if (
            towerLayoutOpts?.stageFrontInTowerPa &&
            (towerLayoutOpts.stageFrontPaBayCount ?? 0) > 0
        ) {
            this._buildStageFrontInTowerTopPa(
                baysX,
                tCoords,
                nj,
                towerColumnsTopY,
                towerLayoutOpts.stageFrontPaBayCount ?? 1,
                towerLayoutOpts.stageFrontTowerSide ?? 'right'
            );
        }
        if (showTelebim) {
            this._buildDelayTelebimRearDepthDiagonals(
                baysX,
                tCoords,
                nj,
                towerColumnsTopY,
                matSteel,
                matWedgeHead
            );
            const telebimLayoutOpts = {};
            if (towerLayoutOpts?.telebimWidthColumnStart != null) {
                telebimLayoutOpts.widthColumnStart =
                    towerLayoutOpts.telebimWidthColumnStart;
                telebimLayoutOpts.widthColumnEnd =
                    towerLayoutOpts.telebimWidthColumnEnd;
            }
            this._buildDelayTowerTelebim(
                baysX,
                tCoords,
                nj,
                towerColumnsTopY,
                stageWidthForTelebimM,
                telebimVideoUrl,
                matSteel,
                telebimSharedVideo,
                telebimSharedImage,
                towerLayoutOpts?.telebimScreenBottomY,
                telebimLayoutOpts
            );
        }
        if (showTowerLighting) {
            this._buildDelayLightingFrontDepthDiagonals(
                baysX,
                tCoords,
                nj,
                towerColumnsTopY,
                matSteel,
                matWedgeHead
            );
            this._buildDelayTowerFrontLighting(
                baysX,
                tCoords,
                towerColumnsTopY,
                stageWidthForTelebimM,
                matSteel
            );
        }

    }

    /**
     * Wieże z przodu sceny: dobudówka z tyłu (j = 0, −Z) — pełna kratownica jak przód wieży + balasty.
     */
    _buildStageFrontTowerRearExtensions(
        baysX,
        tBaysZ,
        tCoords,
        delayFirstStdY,
        towerColumnsTopY,
        showTowerMauzers,
        matSteel,
        matWedgeHead,
        stageFrontBraceLowerY = 0,
        stageStack = null
    ) {
        const lowerBraceY = (y) =>
            stageFrontBraceLowerY > 0
                ? Math.max(delayFirstStdY, y - stageFrontBraceLowerY)
                : y;
        const ni = baysX.length;
        if (ni < 1 || !tBaysZ.length) return;

        const rearBayD = tBaysZ[0] ?? 2.07;
        const zBackOuter = tCoords[0][0].z - rearBayD;
        const extBaysZ = [rearBayD];
        const extCoords = buildColCoords(baysX, extBaysZ, tCoords[0][0].x, zBackOuter);
        const extNj = extBaysZ.length;

        const extColumnTopY =
            Math.min(
                towerColumnsTopY,
                delayFirstStdY + FOH_DELAY_REAR_EXT_TOWER_HEIGHT_M + 0.4
            ) - FOH_DELAY_REAR_EXT_COLUMNS_SHORTEN_TOP_M;

        for (let j = 0; j <= extNj; j++) {
            for (let i = 0; i <= ni; i++) {
                const { x, z } = extCoords[i][j];
                this._buildColumnStack(x, z, extColumnTopY, stageStack);
            }
        }

        if (showTowerMauzers) {
            this._buildDelayTowerMauzerLoads(
                baysX,
                extBaysZ,
                extCoords,
                delayFirstStdY + FOH_DELAY_MAUZER_LEDGER_ABOVE_STARTER_M
            );
        }

        const yTowerFirstGridNominal = stageStack
            ? stageStack.baseStartY + STAGE_FLOOR_FIRST_GRID_ABOVE_BASE_START_M
            : FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M +
              FIRST_LEVEL_TRANSOM_DOWN_M;
        const yTowerFirstGridMin = stageStack
            ? stageStack.baseStartY + 0.15
            : FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M + 0.15;
        if (extColumnTopY > yTowerFirstGridMin) {
            addGridsAndBracingLikeStage(
                this.group,
                baysX,
                extBaysZ,
                extCoords,
                yTowerFirstGridNominal,
                true,
                matSteel,
                matWedgeHead,
                {
                    transomYOffsetM: -FIRST_LEVEL_TRANSOM_DOWN_M,
                    rotate90Y: true
                }
            );
        }

        const addExtRingLedgersAtY = (yL, extraY = 0) => {
            for (let j = 0; j <= extNj; j++) {
                for (let i = 0; i < ni; i++) {
                    const xMid = extCoords[i][j].x + baysX[i] / 2;
                    const zz = extCoords[i][j].z;
                    const leg = new HorizontalLedgersLW(baysX[i]);
                    leg.group.position.set(
                        xMid + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_X_M,
                        yL + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M + extraY,
                        zz
                    );
                    this.group.add(leg.group);
                }
            }
            for (let j = 0; j < extNj; j++) {
                for (let i = 0; i <= ni; i++) {
                    const x0 = extCoords[i][j].x;
                    const zMid = extCoords[i][j].z + extBaysZ[j] / 2;
                    const leg = new HorizontalLedgersLW(extBaysZ[j]);
                    leg.group.rotation.y = Math.PI / 2;
                    leg.group.position.set(
                        x0 +
                            FOH_DELAY_TOWER_RING_LEDGER_OFFSET_X_M +
                            FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_X_M,
                        yL + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M + extraY,
                        zMid + FOH_DELAY_TOWER_RING_LEDGER_DEPTH_DIR_EXTRA_Z_M
                    );
                    this.group.add(leg.group);
                }
            }
        };

        const extBaseStandards = stageStack?.standards?.length
            ? [...stageStack.standards]
            : [];
        const extCollarH =
            stageStack &&
            Number.isFinite(stageStack.firstStdY) &&
            Number.isFinite(stageStack.baseStartY)
                ? stageStack.firstStdY - stageStack.baseStartY
                : FOH_COLUMN_BASE_COLLAR_EFFECTIVE_H_M;
        const extStarterRefY = delayFirstStdY - extCollarH;
        const extFirstGridLedgerY = stageStack
            ? yTowerFirstGridNominal - FIRST_LEVEL_TRANSOM_DOWN_M
            : FOH_DELAY_TOWER_FIRST_HORIZ_ABOVE_GROUND_M;
        let extRingLevelsY = getLayherTowerFloorLevelsY(
            delayFirstStdY,
            extColumnTopY,
            false,
            extBaseStandards,
            extStarterRefY
        );
        extRingLevelsY = filterTowerRingLevelsAwayFromGridY(
            extRingLevelsY,
            [extFirstGridLedgerY],
            FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M
        );
        let lastExtRingY = Number.NaN;
        for (const yL of extRingLevelsY) {
            addExtRingLedgersAtY(yL);
            lastExtRingY = yL;
        }
        if (extColumnTopY >= 2 - 1e-6) {
            const extTopCapRingWorldY =
                extColumnTopY -
                FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M +
                FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M;
            const lastExtRingWorldY = Number.isFinite(lastExtRingY)
                ? lastExtRingY + FOH_DELAY_TOWER_RING_LEDGER_OFFSET_Y_M
                : Number.NaN;
            if (
                Number.isNaN(lastExtRingWorldY) ||
                Math.abs(lastExtRingWorldY - extTopCapRingWorldY) > 0.14
            ) {
                addExtRingLedgersAtY(
                    extColumnTopY,
                    -FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M
                );
            }
        }

        const braceUpCell = FOH_DELAY_TOWER_BRACE_CELL_UP_M;
        const extBraceRotateCells = [`0,0`, `${ni - 1},0`];
        let ybExt = delayFirstStdY;
        while (ybExt < extColumnTopY - 1e-6) {
            const ytExt = Math.min(
                ybExt + FOH_DELAY_TOWER_BRACE_SEGMENT_H_M,
                extColumnTopY
            );
            if (ytExt - ybExt < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M) {
                break;
            }
            const reachesTop = Math.abs(ytExt - extColumnTopY) < 1e-4;
            const yBot = ybExt + braceUpCell;
            let yTop = reachesTop
                ? extColumnTopY - FOH_DELAY_TOWER_BRACE_LAST_TOP_DOWN_M
                : ytExt + braceUpCell;
            if (!reachesTop && yTop > extColumnTopY) {
                yTop = extColumnTopY;
            }
            if (yBot >= extColumnTopY - 1e-6) {
                break;
            }
            if (
                yTop - yBot < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M &&
                !reachesTop
            ) {
                ybExt = ytExt;
                continue;
            }
            const yBotExt = lowerBraceY(yBot);
            let yTopExt = lowerBraceY(yTop);
            if (yTopExt - yBotExt < FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M) {
                yTopExt = yBotExt + FOH_DELAY_TOWER_BRACE_MIN_SEGMENT_H_M;
            }
            addTowerBracingLikeStage(
                this.group,
                baysX,
                extBaysZ,
                extCoords,
                yBotExt,
                yTopExt,
                matSteel,
                matWedgeHead,
                {
                    braceExtraYOffsetFor207DepthBayM:
                        -FOH_DELAY_TOWER_BRACE_DOWN_207_DEPTH_BAY_M,
                    reverseDirection: true,
                    reverseDirectionCells: extBraceRotateCells,
                    rotate90Y: true,
                    ...(reachesTop
                        ? { brace207DepthOffsetBottomOnly: true }
                        : {})
                }
            );
            ybExt = ytExt;
        }

        const yLinkBottom = lowerBraceY(
            delayFirstStdY + FOH_DELAY_REAR_EXT_LINK_BRACE_BOTTOM_M
        );
        const yLinkTop = lowerBraceY(
            delayFirstStdY + FOH_DELAY_REAR_EXT_LINK_BRACE_TOP_M
        );
        for (let i = 0; i <= ni; i++) {
            const pTower = new THREE.Vector3(
                tCoords[i][0].x,
                0,
                tCoords[i][0].z
            );
            const pExt = new THREE.Vector3(
                extCoords[i][0].x,
                0,
                extCoords[i][0].z
            );
            addDiagonalBetweenCols(
                this.group,
                matSteel,
                matWedgeHead,
                pTower,
                pExt,
                yLinkBottom,
                yLinkTop,
                true
            );
        }
    }

    /**
     * Siatka orygł O wzdłuż głębokości wieży (telebim / oświetlenie — wspólna).
     */
    _buildDelayTowerDepthOLedgersGrid(
        baysX,
        baysZ,
        tCoords,
        nj,
        towerColumnsTopY
    ) {
        if (nj < 1 || baysZ.length < 1) return;
        const ni = baysX.length;
        const yBottomWedge =
            towerColumnsTopY -
            FOH_DELAY_SPEAKER_CONSOLE_DOWN_M -
            FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M +
            FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M;

        for (let i = 0; i <= ni; i++) {
            for (let j = 0; j < baysZ.length; j++) {
                const len = baysZ[j];
                const o = new OLedgersLWAutoLock(len);
                o.group.position.set(
                    tCoords[i][j].x,
                    yBottomWedge,
                    tCoords[i][j].z
                );
                o.group.rotation.y = -Math.PI / 2;
                this.group.add(o.group);
            }
        }
    }

    /**
     * Telebim: ukośne z tylnej linii (j = nj) do przedostatniej (j = nj − 1).
     */
    _buildDelayTelebimRearDepthDiagonals(
        baysX,
        tCoords,
        nj,
        towerColumnsTopY,
        matSteel,
        matWedgeHead
    ) {
        if (nj < 1) return;
        const ni = baysX.length;
        const yBottomWedge =
            towerColumnsTopY -
            FOH_DELAY_SPEAKER_CONSOLE_DOWN_M -
            FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M +
            FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M;
        const yTopConnector =
            towerColumnsTopY - FOH_DELAY_SPEAKER_CONSOLE_DOWN_M;
        const dropM = FOH_DELAY_SPEAKER_REAR_BRACE_PEER_DROP_M;
        const braceUpY = FOH_DELAY_TELEBIM_DEPTH_BRACE_UP_Y_M;
        const jFwd = nj - 1;

        for (let i = 0; i <= ni; i++) {
            const pFwd = new THREE.Vector3(
                tCoords[i][jFwd].x,
                0,
                tCoords[i][jFwd].z
            );
            const pRear = new THREE.Vector3(
                tCoords[i][nj].x,
                0,
                tCoords[i][nj].z
            );
            addDiagonalBetweenCols(
                this.group,
                matSteel,
                matWedgeHead,
                pRear,
                pFwd,
                yBottomWedge - dropM + braceUpY,
                yBottomWedge + braceUpY,
                true
            );
            addDiagonalBetweenCols(
                this.group,
                matSteel,
                matWedgeHead,
                pRear,
                pFwd,
                yTopConnector - dropM + braceUpY,
                yTopConnector + braceUpY,
                true
            );
        }
    }

    /**
     * Oświetlenie z przodu: ukośne z drugiej linii (j = 1) do przedniej (j = 0).
     */
    _buildDelayLightingFrontDepthDiagonals(
        baysX,
        tCoords,
        nj,
        towerColumnsTopY,
        matSteel,
        matWedgeHead
    ) {
        if (nj < 1) return;
        const ni = baysX.length;
        const yBottomWedge =
            towerColumnsTopY -
            FOH_DELAY_SPEAKER_CONSOLE_DOWN_M -
            FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M +
            FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M;
        const yTopConnector =
            towerColumnsTopY - FOH_DELAY_SPEAKER_CONSOLE_DOWN_M;
        const dropM = FOH_DELAY_SPEAKER_REAR_BRACE_PEER_DROP_M;
        const braceUpY = FOH_DELAY_TELEBIM_DEPTH_BRACE_UP_Y_M;
        const jFront = 0;
        const jIn = 1;

        for (let i = 0; i <= ni; i++) {
            const pFront = new THREE.Vector3(
                tCoords[i][jFront].x,
                0,
                tCoords[i][jFront].z
            );
            const pIn = new THREE.Vector3(
                tCoords[i][jIn].x,
                0,
                tCoords[i][jIn].z
            );
            addDiagonalBetweenCols(
                this.group,
                matSteel,
                matWedgeHead,
                pIn,
                pFront,
                yBottomWedge - dropM + braceUpY,
                yBottomWedge + braceUpY,
                false
            );
            addDiagonalBetweenCols(
                this.group,
                matSteel,
                matWedgeHead,
                pIn,
                pFront,
                yTopConnector - dropM + braceUpY,
                yTopConnector + braceUpY,
                false
            );
        }
    }

    /**
     * Telebim: na **każdym** stojaku tylnej linii wieży konsola w głąb (+Z), lina w dół,
     * każda konsola z dodatkowym obrotem π wokół Y; pod hakami belka **Prolyte H40V** (oś X), ekran z opcjonalnym wideo.
     * Odległość belki w Z i ustawienie konsol — takie same dla każdej szerokości/głębokości wieży;
     * rozpiętość belki: ~6,21 m → 6,4 m, ~4,14 m → 4,3 m; ekran od dołu belki do {@link FOH_DELAY_TELEBIM_SCREEN_BOTTOM_Y_M} m nad ziemią.
     */
    /**
     * PA w wieży: dwa U-trawersy (przód + tył) po szerokości pierwszej klatki, krata Prolyte, zawieszenie głośników.
     */
    _buildStageFrontInTowerTopPa(
        baysX,
        tCoords,
        nj,
        towerColumnsTopY,
        paBayCount = 1,
        towerSide = 'right'
    ) {
        const ni = baysX.length;
        const nPa = Math.max(1, Math.min(ni, parseInt(paBayCount, 10) || 1));
        if (!ni || nPa < 1) return;
        const paAtScene =
            String(towerSide).toLowerCase() === 'left' ? 'left' : 'right';
        const iPaStart = paAtScene === 'left' ? Math.max(0, ni - nPa) : 0;
        const iPaEnd = paAtScene === 'left' ? ni : nPa;
        let paWidthM = 0;
        for (let i = iPaStart; i < iPaEnd; i++) paWidthM += baysX[i];
        const yLed =
            towerColumnsTopY - FOH_DELAY_TOWER_RING_LEDGER_LAST_DOWN_M;
        const x0 = tCoords[iPaStart][nj].x;
        const x1 = tCoords[iPaEnd][nj].x;
        const zBack = tCoords[0][0].z;
        const zFront = tCoords[0][nj].z;
        const xMid = (x0 + x1) * 0.5;
        const zMid = (zBack + zFront) * 0.5;
        const uShiftX =
            paAtScene === 'left'
                ? STAGE_FRONT_IN_TOWER_PA_U_SHIFT_WIDTH_M
                : -STAGE_FRONT_IN_TOWER_PA_U_SHIFT_WIDTH_M;
        const rigX = xMid + uShiftX;
        const uExtraShiftX =
            paAtScene === 'left'
                ? -STAGE_FRONT_LEFT_TOWER_U_EXTRA_SHIFT_WIDTH_LEFT_M
                : 0;
        const uX = rigX + uExtraShiftX;
        const uY = yLed + STAGE_FRONT_IN_TOWER_PA_U_LIFT_M;

        const uFront = new ULedgers(paWidthM, 'event');
        uFront.group.position.set(uX, uY, zFront);
        uFront.group.name = 'StageFrontInTowerPaUFront';
        this.group.add(uFront.group);

        const uBack = new ULedgers(paWidthM, 'event');
        uBack.group.position.set(uX, uY, zBack);
        uBack.group.name = 'StageFrontInTowerPaUBack';
        this.group.add(uBack.group);

        const paDepthM = Math.abs(zFront - zBack);
        const zTrussMin = Math.min(zBack, zFront);
        const trussShiftX =
            paAtScene === 'left'
                ? -STAGE_FRONT_IN_TOWER_PA_TRUSS_SHIFT_RIGHT_M
                : STAGE_FRONT_IN_TOWER_PA_TRUSS_SHIFT_RIGHT_M;
        const trussX = rigX + trussShiftX;
        const trussCenterY =
            uY +
            STAGE_FRONT_IN_TOWER_PA_TRUSS_ON_U_M +
            FOH_DELAY_TELEBIM_H40_SECTION_M / 2 +
            STAGE_FRONT_IN_TOWER_PA_TRUSS_EXTRA_LIFT_M -
            STAGE_FRONT_IN_TOWER_PA_TRUSS_LOWER_M +
            STAGE_FRONT_IN_TOWER_PA_TRUSS_LIFT_M -
            STAGE_FRONT_IN_TOWER_PA_TRUSS_LOWER_FINE_M;
        const trussZ = zTrussMin + STAGE_FRONT_IN_TOWER_PA_TRUSS_FORWARD_Z_M;
        const truss = new ProlyteParts().createMainTruss(paDepthM);
        truss.rotation.y = Math.PI / 2;
        truss.position.set(trussX, trussCenterY, trussZ);
        truss.name = 'StageFrontInTowerPaProlyteTruss';
        truss.traverse((o) => {
            if (o.isMesh) {
                o.castShadow = false;
                o.receiveShadow = false;
            }
        });
        this.group.add(truss);

        const col = createPaDelayStyleSpeakerColumnGroup({
            isLeft: paAtScene === 'left',
            matSpeaker: this.matSpeaker,
            matSteel: this.matSteel,
            speakersOnly: true
        });
        col.position.set(
            trussX,
            trussCenterY -
                PA_ROOF_SPEAKER_TRUSS_ATTACH_DOWN_M -
                STAGE_FRONT_IN_TOWER_PA_COLUMN_LOWER_M,
            zMid +
                STAGE_FRONT_IN_TOWER_PA_TRUSS_FORWARD_Z_M -
                STAGE_FRONT_IN_TOWER_PA_COLUMN_BACK_Z_M
        );
        col.rotation.y = Math.PI;
        col.name = 'StageFrontInTowerPaStack';
        this.group.add(col);
    }

    _buildDelayTowerTelebim(
        baysX,
        tCoords,
        nj,
        towerColumnsTopY,
        stageWidthM,
        videoUrl,
        matSteel,
        telebimSharedVideo = null,
        telebimSharedImage = null,
        screenBottomY = FOH_DELAY_TELEBIM_SCREEN_BOTTOM_Y_M,
        telebimLayoutOpts = {}
    ) {
        const zRear =
            tCoords[0][nj].z + FOH_DELAY_TELEBIM_BACK_SHIFT_Z_M;
        const ni = baysX.length;
        const parseColIdx = (raw, fallback) => {
            if (raw == null || raw === '') return fallback;
            const n = parseInt(raw, 10);
            return Number.isFinite(n) ? n : fallback;
        };
        const iStart = Math.max(
            0,
            Math.min(ni, parseColIdx(telebimLayoutOpts.widthColumnStart, 0))
        );
        const iEnd = Math.max(
            iStart,
            Math.min(ni, parseColIdx(telebimLayoutOpts.widthColumnEnd, ni))
        );
        const hooks = [];
        for (let i = iStart; i <= iEnd; i++) {
            let xCol = tCoords[i][nj].x;
            if (i === iStart) xCol += FOH_DELAY_TELEBIM_LEFT_END_SHIFT_X_M;
            else if (i === iEnd) xCol += FOH_DELAY_TELEBIM_RIGHT_END_SHIFT_X_M;
            const mode =
                i === iStart
                    ? 'rearLeft'
                    : i === iEnd
                      ? 'rearRight'
                      : 'rearMid';
            hooks.push(
                this._buildDelayRearTelebimBracket(
                    xCol,
                    zRear,
                    towerColumnsTopY,
                    mode,
                    matSteel,
                    true,
                    true
                )
            );
        }
        if (!hooks.length) return;

        this.group.updateMatrixWorld(true);
        const pL = new THREE.Vector3();
        const pR = new THREE.Vector3();
        hooks[0].getWorldPosition(pL);
        hooks[hooks.length - 1].getWorldPosition(pR);
        // Konwersja do lokalnego układu grupy FOH — inaczej zDist FOH dodaje się drugi raz
        // i telebim "ucieka" daleko od wieży.
        this.group.worldToLocal(pL);
        this.group.worldToLocal(pR);

        let towerSpanX = 0;
        for (let i = iStart; i < iEnd; i++) towerSpanX += baysX[i];

        const trussSpanM = resolveDelayTelebimTrussSpanM(
            towerSpanX,
            stageWidthM
        );
        const xL = tCoords[iStart][nj].x;
        const xR = tCoords[iEnd][nj].x;
        const xMid = (xL + xR) * 0.5;
        const yBar = (pL.y + pR.y) * 0.5;
        const yBeam = yBar + FOH_DELAY_TELEBIM_KRESKA_OFFSET_Y_M;
        const zBar = (pL.z + pR.z) * 0.5;
        const zBeam =
            zBar +
            FOH_DELAY_TELEBIM_BEAM_FORWARD_Z_M +
            FOH_DELAY_TELEBIM_KRESKA_FINE_Z_M +
            FOH_DELAY_TELEBIM_KRESKA_TOWARD_STAGE_Z_M +
            FOH_DELAY_TELEBIM_KRESKA_ALONG_Z_M;
        const x0 = xMid - trussSpanM / 2;

        /** Belka Prolyte H40V: oś belki wzdłuż +X, początek w x0, środek przekroju w (yBeam, zBeam). */
        const prolyteBeam = new ProlyteH40V().create(trussSpanM);
        prolyteBeam.position.set(x0, yBeam, zBeam);
        prolyteBeam.name = 'TelebimProlyteH40';
        this.group.add(prolyteBeam);

        const gapBelowTruss = 0.08;
        const yTrussBottom =
            yBeam - FOH_DELAY_TELEBIM_H40_SECTION_M / 2 - gapBelowTruss;

        const screenW = delayTelebimScreenWidthM(trussSpanM);

        const yScreenBottom = Number.isFinite(screenBottomY)
            ? screenBottomY
            : FOH_DELAY_TELEBIM_SCREEN_BOTTOM_Y_M;
        const screenH = Math.max(0.2, yTrussBottom - yScreenBottom);
        const yScreen = (yTrussBottom + yScreenBottom) * 0.5;

        const depth = FOH_DELAY_TELEBIM_CABINET_DEPTH_M;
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
        /**
         * BoxGeometry: +X, −X, +Y, −Y, +Z, −Z.
         * Ekran (obraz i wideo) na +Z (indeks 4) — ta sama strona co przy obrazie, od strony wieży.
         */
        const addTelebimCabinetFacingTower = (frontFaceMat) => {
            const cabinetMats = [
                blackMat,
                blackMat,
                blackMat,
                blackMat,
                frontFaceMat,
                blackMat
            ];
            const cabinet = new THREE.Mesh(cabinetGeom, cabinetMats);
            cabinet.position.set(xMid, yScreen, zBeam + depth / 2);
            cabinet.name = 'TelebimCabinet';
            this.group.add(cabinet);
            return cabinet;
        };

        /** Obraz i wideo na +Z (wieża); −Z = czarny tył. Wspólne źródło z rigiem Prolyte przez telebimShared*. */
        const { url, treatAsImage, treatAsVideo } =
            classifyTelebimMediaUrl(videoUrl);

        if (treatAsImage) {
            const cabinet = addTelebimCabinetFacingTower(placeholderMat);
            if (telebimSharedImage) {
                let disposeClone = null;
                telebimSharedImage.whenReady(screenW, screenH, (mat, disposer) => {
                    disposeClone = disposer;
                    if (!cabinet.parent) {
                        disposer();
                        return;
                    }
                    const prev = cabinet.material[4];
                    if (prev && typeof prev.dispose === 'function') {
                        prev.dispose();
                    }
                    cabinet.material = [
                        blackMat,
                        blackMat,
                        blackMat,
                        blackMat,
                        mat,
                        blackMat
                    ];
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
                        if (prev && typeof prev.dispose === 'function') {
                            prev.dispose();
                        }
                        cabinet.material = [
                            blackMat,
                            blackMat,
                            blackMat,
                            blackMat,
                            mat,
                            blackMat
                        ];
                    },
                    undefined,
                    () => {
                        if (typeof console !== 'undefined' && console.warn) {
                            console.warn('Telebim: nie udało się wczytać obrazu');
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
                addTelebimCabinetFacingTower(frontFaceMat);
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

            const startPlayback = () => {
                applyTelebimTextureCover(tex, screenW, screenH);
                tex.needsUpdate = true;
                video.play().catch(() => {});
            };
            const tryStart = () => {
                if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
                    startPlayback();
                }
            };
            video.addEventListener('loadedmetadata', tryStart, { once: true });
            video.addEventListener('loadeddata', tryStart, { once: true });
            video.addEventListener('canplay', tryStart, { once: true });
            video.addEventListener('error', () => {
                if (typeof console !== 'undefined' && console.warn) {
                    const err = video.error;
                    const hint = telebimMediaErrorLabel(err?.code);
                    const c = err?.code;
                    const unsupported =
                        c === 4 ||
                        (typeof MediaError !== 'undefined' &&
                            c === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED);
                    const tip = unsupported
                        ? ' Chromium/Safari: najpewniej MP4 z H.264 + AAC albo WebM. MOV z iPhone, MKV lub HEVC często nie działają w tym podglądzie.'
                        : '';
                    console.warn(
                        'Telebim: błąd odtwarzania wideo' + hint + tip,
                        err || '(brak szczegółów)'
                    );
                }
            });

            this._telebimVideoElements.push(video);

            const gen = this._telebimMediaGeneration;
            const fixedUrl = /^data:/i.test(url)
                ? telebimFixDataUrlMimeIfSniffed(url)
                : url;

            if (fixedUrl.startsWith('data:')) {
                fetch(fixedUrl)
                    .then((r) => {
                        if (!r.ok) throw new Error('data url fetch');
                        return r.blob();
                    })
                    .then((blob) => {
                        if (gen !== this._telebimMediaGeneration) return;
                        let t = blob.type;
                        if (!t || t === 'application/octet-stream') {
                            t =
                                sniffTelebimDataUrlMime(fixedUrl) ||
                                'video/mp4';
                        }
                        if (!t.startsWith('video/')) {
                            t =
                                sniffTelebimDataUrlMime(fixedUrl) ||
                                'video/mp4';
                        }
                        const out =
                            blob.type === t ? blob : new Blob([blob], { type: t });
                        const objectUrl = URL.createObjectURL(out);
                        if (gen !== this._telebimMediaGeneration) {
                            URL.revokeObjectURL(objectUrl);
                            return;
                        }
                        this._telebimVideoBlobUrls.push(objectUrl);
                        video.src = objectUrl;
                        video.load();
                        tryStart();
                    })
                    .catch(() => {
                        if (gen !== this._telebimMediaGeneration) return;
                        video.src = fixedUrl;
                        video.load();
                        tryStart();
                    });
            } else {
                video.src = fixedUrl;
                video.load();
                tryStart();
            }
            addTelebimCabinetFacingTower(frontFaceMat);
            }
        } else {
            addTelebimCabinetFacingTower(placeholderMat);
        }
    }

    /**
     * Reflektor PAR-style: czarna obudowa {@link FOH_DELAY_LIGHTING_FIXTURE_BOX_M}³ m,
     * pierścień na styku, walec {@link FOH_DELAY_LIGHTING_CYL_LEN_M} m w −Z (przód).
     * @returns {THREE.Group}
     */
    _createTowerFrontLightingFixtureGroup() {
        const boxS = FOH_DELAY_LIGHTING_FIXTURE_BOX_M;
        const cylLen = FOH_DELAY_LIGHTING_CYL_LEN_M;
        const cylR = FOH_DELAY_LIGHTING_CYL_R_M;
        const ringTube = FOH_DELAY_LIGHTING_RING_TUBE_M;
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
        g.name = 'TowerFrontLightingFixture';

        const box = new THREE.Mesh(
            new THREE.BoxGeometry(boxS, boxS, boxS),
            matHousing
        );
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

        return g;
    }

    /**
     * Oświetlenie z **przodu** wieży: konsola na j=0; belka H40 i lampy jak przy telebimie,
     * oś Z belki = linia stojaków przednich + {@link FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_INSET_M} m w głąb wieży
     * − {@link FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_SHIFT_TOWARD_FOH_M} m w stronę przodu (FOH).
     */
    _buildDelayTowerFrontLighting(
        baysX,
        tCoords,
        towerColumnsTopY,
        stageWidthM,
        matSteel
    ) {
        const zFront =
            tCoords[0][0].z - FOH_DELAY_TELEBIM_BACK_SHIFT_Z_M;
        const ni = baysX.length;
        const hooks = [];
        for (let i = 0; i <= ni; i++) {
            let xCol = tCoords[i][0].x;
            if (i === 0) xCol += FOH_DELAY_TELEBIM_LEFT_END_SHIFT_X_M;
            else if (i === ni) xCol += FOH_DELAY_TELEBIM_RIGHT_END_SHIFT_X_M;
            const mode =
                i === 0 ? 'rearLeft' : i === ni ? 'rearRight' : 'rearMid';
            hooks.push(
                this._buildDelayRearTelebimBracket(
                    xCol,
                    zFront,
                    towerColumnsTopY,
                    mode,
                    matSteel,
                    false,
                    false
                )
            );
        }

        this.group.updateMatrixWorld(true);
        const pL = new THREE.Vector3();
        const pR = new THREE.Vector3();
        hooks[0].getWorldPosition(pL);
        hooks[hooks.length - 1].getWorldPosition(pR);

        let towerSpanX = 0;
        for (const bx of baysX) towerSpanX += bx;

        const trussSpanM = resolveDelayTelebimTrussSpanM(
            towerSpanX,
            stageWidthM
        );
        const xL = tCoords[0][0].x;
        const xR = tCoords[ni][0].x;
        const xMid = (xL + xR) * 0.5;
        const yBar = (pL.y + pR.y) * 0.5;
        const yBeam = yBar + FOH_DELAY_TELEBIM_KRESKA_OFFSET_Y_M;
        const zFrontGrid = tCoords[0][0].z;
        const zBeam =
            zFrontGrid +
            FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_INSET_M -
            FOH_DELAY_TOWER_FRONT_LIGHT_BEAM_SHIFT_TOWARD_FOH_M;
        const x0 = xMid - trussSpanM / 2;

        const prolyteBeam = new ProlyteH40V().create(trussSpanM);
        prolyteBeam.position.set(x0, yBeam, zBeam);
        prolyteBeam.name = 'TowerLightingProlyteH40';
        this.group.add(prolyteBeam);

        const gapBelowTruss = 0.08;
        const yTrussBottom =
            yBeam - FOH_DELAY_TELEBIM_H40_SECTION_M / 2 - gapBelowTruss;
        const yFixture =
            yTrussBottom -
            FOH_DELAY_LIGHTING_DROP_BELOW_TRUSS_M -
            FOH_DELAY_LIGHTING_FIXTURE_BOX_M / 2 +
            FOH_DELAY_LIGHTING_EXTRA_UP_Y_M;

        const nFix = Math.max(3, Math.ceil(trussSpanM / 1.25));
        for (let k = 0; k < nFix; k++) {
            const u = (k + 0.5) / nFix;
            const xLgt = x0 + u * trussSpanM;
            const fixture = this._createTowerFrontLightingFixtureGroup();
            fixture.position.set(xLgt, yFixture, zBeam);
            fixture.name = 'TowerFrontLightingLamp';
            this.group.add(fixture);
        }
    }

    /**
     * Konsola pod kreskę (telebim / oświetlenie): jak PA delay, O-ledger w głąb wieży.
     * @param {'rearLeft'|'rearRight'|'rearMid'} columnMode — narożnik / środek linii stojaków.
     * @param {boolean} rotateY180 — dodatkowy obrót π wokół osi Y (grupa wrap).
     * @param {boolean} isRearLineBracket — {@code true}: tylna linia wieży (telebim); {@code false}: przednia (oświetlenie).
     */
    _buildDelayRearTelebimBracket(
        x,
        zRear,
        yTop,
        columnMode,
        matSteel,
        rotateY180 = false,
        isRearLineBracket = true
    ) {
        let dirXWorld = 0;
        let mirrorWrapX = false;
        if (columnMode === 'rearLeft') {
            dirXWorld = -1;
        } else if (columnMode === 'rearRight') {
            dirXWorld = 1;
            mirrorWrapX = true;
        }
        const dirX = -1;
        const sideShiftX =
            FOH_DELAY_SPEAKER_CONSOLE_OLEDGER_SHIFT_X_M +
            FOH_DELAY_SPEAKER_CONSOLE_LEFT_EXTRA_RIGHT_M;

        const wrap = new THREE.Group();
        const zConsole =
            zRear +
            (isRearLineBracket
                ? 1
                : -1) * FOH_DELAY_TELEBIM_CONSOLE_TOWARD_STAGE_Z_M;
        wrap.position.set(
            x + dirXWorld * FOH_DELAY_SPEAKER_CONSOLE_SIDE_OUT_M,
            yTop - FOH_DELAY_SPEAKER_CONSOLE_DOWN_M,
            zConsole
        );
        /**
         * Lustro i obrót na jednym węźle (scale + rotation) w Three.js daje inną macierz niż
         * obrót wszystkich konsol o π — skrajna prawa „nie wracała” z resztą. Kolejność: T · S · R.
         */
        const scaleFlip = new THREE.Group();
        if (mirrorWrapX) scaleFlip.scale.x = -1;
        wrap.add(scaleFlip);
        const rot = new THREE.Group();
        rot.rotation.y = -Math.PI / 2;
        if (rotateY180) rot.rotation.y += Math.PI;
        scaleFlip.add(rot);

        const inner = new THREE.Group();
        rot.add(inner);

        const addTube = (a, b, r = FOH_DELAY_SPEAKER_CONSOLE_PIPE_R_M) => {
            const vec = new THREE.Vector3().subVectors(b, a);
            const len = vec.length();
            if (len < 0.05) return;
            const m = new THREE.Mesh(
                new THREE.CylinderGeometry(r, r, len, 10),
                matSteel
            );
            m.position.copy(
                new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5)
            );
            m.quaternion.setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                vec.clone().normalize()
            );
            inner.add(m);
        };

        const topO = new OLedgersLWAutoLock(FOH_DELAY_SPEAKER_CONSOLE_LEN_M);
        topO.group.rotation.y = Math.PI;
        topO.group.position.set(
            dirX * (FOH_DELAY_SPEAKER_CONSOLE_LEN_M / 2) + sideShiftX,
            0,
            0
        );
        inner.add(topO.group);

        const zBack = -FOH_DELAY_SPEAKER_CONSOLE_DIAG_BACK_Z_M;
        const zVert = zBack + FOH_DELAY_SPEAKER_VERT_PIPE_DEPTH_Z_M;
        const vx = FOH_DELAY_SPEAKER_VERT_PIPE_OFFSET_X_M;
        const pVertTop = new THREE.Vector3(vx, 0, zVert);
        const pVertBot = new THREE.Vector3(
            vx,
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M,
            zVert
        );
        addTube(pVertTop, pVertBot);

        const pBottomWedge = new THREE.Vector3(
            pVertBot.x + FOH_DELAY_SPEAKER_BOTTOM_WEDGE_RIGHT_X_M,
            pVertBot.y + FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M,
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
        bottomHeadMount.rotateZ(FOH_DELAY_SPEAKER_BOTTOM_WEDGE_ROT_Z_RAD);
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
        this.lpBase._addOledgerWedgeHeadAtX(
            bottomHeadMount,
            FOH_DELAY_SPEAKER_CONSOLE_LEN_M,
            standO
        );

        const pDiagTop = new THREE.Vector3(
            dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M +
                sideShiftX +
                FOH_DELAY_SPEAKER_DIAG_TUBE_LEFT_X_M,
            0,
            zBack + FOH_DELAY_SPEAKER_DIAG_TUBE_FORWARD_Z_M
        );
        addTube(pVertBot, pDiagTop);

        const liftY = FOH_DELAY_SPEAKER_COLUMN_LIFT_M;
        const dropM = FOH_DELAY_TELEBIM_DROP_M;
        const hoist = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, dropM, 8),
            matSteel
        );
        hoist.position.set(
            dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M + sideShiftX,
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M - dropM / 2 + liftY,
            0
        );
        inner.add(hoist);

        const xSpk = dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M + sideShiftX;
        const yHookLocal =
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M - dropM + liftY;
        const hook = new THREE.Object3D();
        hook.position.set(xSpk, yHookLocal, 0);
        inner.add(hook);

        this.group.add(wrap);
        return hook;
    }

    _buildDelayTowerMauzerLoads(
        baysX,
        baysZ,
        colCoords,
        yLedger,
        mauzerExtraY = 0,
        trapExtraY = 0,
        uLedgerExtraY = 0
    ) {
        const yDeck = yLedger + FOH_EVENT_DECK_TOP_ABOVE_GRID_M;
        for (let j = 0; j < baysZ.length; j++) {
            for (let i = 0; i <= baysX.length; i++) {
                const x0 = colCoords[i][j].x;
                const zMid = colCoords[i][j].z + baysZ[j] / 2;
                const uLeg = new ULedgers(baysZ[j], 'event');
                uLeg.group.rotation.y = Math.PI / 2;
                uLeg.group.position.set(
                    x0,
                    yLedger - FOH_DELAY_MAUZER_ULEDGER_DOWN_M + uLedgerExtraY,
                    zMid + FOH_DELAY_MAUZER_ULEDGER_BACK_M
                );
                this.group.add(uLeg.group);
            }
        }
        for (let j = 0; j < baysZ.length; j++) {
            for (let i = 0; i < baysX.length; i++) {
                const xMid = colCoords[i][j].x + baysX[i] / 2;
                const zMid = colCoords[i][j].z + baysZ[j] / 2;
                const trapsTotalZ =
                    FOH_DELAY_MAUZER_TRAPS_PER_CELL *
                    FOH_DELAY_MAUZER_TRAP_LEN_Z_M;
                const zTrapStart =
                    zMid - trapsTotalZ / 2 + FOH_DELAY_MAUZER_TRAP_LEN_Z_M / 2;
                for (let k = 0; k < FOH_DELAY_MAUZER_TRAPS_PER_CELL; k++) {
                    this._addTrapAt(
                        xMid,
                        yDeck + trapExtraY - FOH_DELAY_MAUZER_TRAP_DOWN_M,
                        zTrapStart + k * FOH_DELAY_MAUZER_TRAP_LEN_Z_M,
                        FOH_DELAY_MAUZER_TRAP_LEN_X_M,
                        FOH_DELAY_MAUZER_TRAP_LEN_Z_M
                    );
                }
                this._addMauzerAt(xMid, yDeck + mauzerExtraY, zMid);
            }
        }
    }

    _addTrapAt(x, yDeck, z, w, d) {
        const g = new THREE.Group();
        const plate = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.035, d),
            this.matTrapMetal
        );
        plate.position.y = yDeck + 0.035 / 2;
        g.add(plate);
        const rim = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.05, w - 0.04), 0.02, Math.max(0.08, d - 0.04)),
            this.matSteel
        );
        rim.position.y = yDeck + 0.035 + 0.01;
        g.add(rim);
        g.position.set(x, 0, z);
        this.group.add(g);
    }

    _addMauzerAt(x, yDeck, z) {
        const g = new THREE.Group();
        const tankH = 1.0;
        const tank = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, tankH, 0.95),
            this.matMauzerShell
        );
        tank.position.y = yDeck + tankH / 2 + 0.02;
        g.add(tank);
        const cage = new THREE.Mesh(
            new THREE.BoxGeometry(1.03, tankH + 0.08, 1.03),
            this.matMauzerCage
        );
        cage.position.y = tank.position.y;
        g.add(cage);
        g.position.set(x, 0, z);
        this.group.add(g);
    }

    _buildDelayRearCornerSpeaker(x, zRear, yTop, isLeft) {
        /** Pozycja grupy przy słupie (lewy / prawy róg). */
        const dirXWorld = isLeft ? -1 : 1;
        /**
         * Geometria jak u **lewej** konsoli (parametry „idealne”); prawa = to samo + lustro w płaszczyźnie YZ
         * (`scale.x = -1` na grupie wewnętrznej).
         */
        const dirX = -1;
        const sideShiftX =
            FOH_DELAY_SPEAKER_CONSOLE_OLEDGER_SHIFT_X_M +
            FOH_DELAY_SPEAKER_CONSOLE_LEFT_EXTRA_RIGHT_M;
        const g = new THREE.Group();
        g.position.set(
            x + dirXWorld * FOH_DELAY_SPEAKER_CONSOLE_SIDE_OUT_M,
            yTop - FOH_DELAY_SPEAKER_CONSOLE_DOWN_M,
            zRear
        );
        const inner = new THREE.Group();
        inner.scale.x = isLeft ? 1 : -1;
        g.add(inner);

        const addTube = (a, b, r = FOH_DELAY_SPEAKER_CONSOLE_PIPE_R_M) => {
            const vec = new THREE.Vector3().subVectors(b, a);
            const len = vec.length();
            if (len < 0.05) return;
            const m = new THREE.Mesh(
                new THREE.CylinderGeometry(r, r, len, 10),
                this.matSteel
            );
            m.position.copy(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5));
            m.quaternion.setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                vec.clone().normalize()
            );
            inner.add(m);
        };

        // Trójkąt wg nowej definicji:
        // - góra: O-ledger 1.04 m
        // - pion: 1.10 m w dół przy stojaku, "za" klinem (w -Z)
        // - dół: klin w tę samą stronę
        // - z tyłu: rura jako przeciwprostokątna
        const topO = new OLedgersLWAutoLock(FOH_DELAY_SPEAKER_CONSOLE_LEN_M);
        topO.group.rotation.y = Math.PI;
        // Pozycjonowanie: żeby jeden koniec był przy stojaku (x=0), a drugi na zewnątrz.
        topO.group.position.set(
            dirX * (FOH_DELAY_SPEAKER_CONSOLE_LEN_M / 2) +
                sideShiftX,
            0,
            0
        );
        inner.add(topO.group);

        const zBack = -FOH_DELAY_SPEAKER_CONSOLE_DIAG_BACK_Z_M;
        const zVert = zBack + FOH_DELAY_SPEAKER_VERT_PIPE_DEPTH_Z_M;
        const vx = FOH_DELAY_SPEAKER_VERT_PIPE_OFFSET_X_M;
        const pVertTop = new THREE.Vector3(vx, 0, zVert);
        const pVertBot = new THREE.Vector3(
            vx,
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M,
            zVert
        );
        addTube(pVertTop, pVertBot);

        const pBottomWedge = new THREE.Vector3(
            pVertBot.x + FOH_DELAY_SPEAKER_BOTTOM_WEDGE_RIGHT_X_M,
            pVertBot.y + FOH_DELAY_SPEAKER_BOTTOM_WEDGE_UP_M,
            pVertBot.z
        );
        /** Dolne mocowanie jak na O-ledgerze 1.04: ta sama głowica + klin co {@link LayherPartsBase._addOledgerWedgeHeadAtX}. */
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
        bottomHeadMount.rotateZ(FOH_DELAY_SPEAKER_BOTTOM_WEDGE_ROT_Z_RAD);
        /** Otwór miał iść w +Y — obracamy całość tak, by szedł w stronę środka wieży (−dirX w osi X). */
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
        this.lpBase._addOledgerWedgeHeadAtX(
            bottomHeadMount,
            FOH_DELAY_SPEAKER_CONSOLE_LEN_M,
            standO
        );

        // Przeciwprostokątna z tyłu: od dołu piona do punktu przy zewnętrznym końcu (z korektą).
        const pDiagTop = new THREE.Vector3(
            dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M +
                sideShiftX +
                FOH_DELAY_SPEAKER_DIAG_TUBE_LEFT_X_M,
            0,
            zBack + FOH_DELAY_SPEAKER_DIAG_TUBE_FORWARD_Z_M
        );
        addTube(pVertBot, pDiagTop);

        const liftY = FOH_DELAY_SPEAKER_COLUMN_LIFT_M;
        const hoist = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, FOH_DELAY_SPEAKER_HOIST_DROP_M, 8),
            this.matSteel
        );
        hoist.position.set(
            dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M +
                sideShiftX,
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M -
                FOH_DELAY_SPEAKER_HOIST_DROP_M / 2 +
                liftY,
            0
        );
        inner.add(hoist);

        const xSpk =
            dirX * FOH_DELAY_SPEAKER_CONSOLE_LEN_M + sideShiftX;
        const yAttach =
            -FOH_DELAY_SPEAKER_CONSOLE_VERTICAL_M -
            FOH_DELAY_SPEAKER_HOIST_DROP_M +
            liftY;
        const boxH = FOH_DELAY_SPEAKER_BOX_H_M;
        const boxW = FOH_DELAY_SPEAKER_BOX_W_M;
        const boxD = FOH_DELAY_SPEAKER_BOX_D_M;
        const gapY = FOH_DELAY_SPEAKER_BOX_GAP_M;
        const nSpk = FOH_DELAY_SPEAKER_ARRAY_COUNT;
        const stepY = boxH + gapY;
        const totalStackH = nSpk * boxH + (nSpk - 1) * gapY;
        const speakerCol = new THREE.Group();
        speakerCol.position.set(xSpk, yAttach - totalStackH / 2, 0);
        speakerCol.rotation.y = Math.PI;
        for (let i = 0; i < nSpk; i++) {
            const cab = new THREE.Mesh(
                new THREE.BoxGeometry(boxW, boxH, boxD),
                this.matSpeaker
            );
            cab.position.set(
                0,
                -totalStackH / 2 + boxH / 2 + i * stepY,
                0
            );
            speakerCol.add(cab);
        }
        inner.add(speakerCol);

        this.group.add(g);
    }

    /** Barierki uproszczone — środki przęseł jak na siatce sceny (HorizontalLedgersLW). */
    _buildRailings(baysX, baysZ, colCoords, startZ, y, railingYOffsetM = 0) {
        let zBack = startZ;
        for (const bz of baysZ) zBack += bz;

        const ox = FOH_RAILING_FRONT_BACK_OFFSET_X_M;
        const oz = FOH_RAILING_SIDE_OFFSET_Z_M;
        const yy = (h) => y + railingYOffsetM + h;

        for (let i = 0; i < baysX.length; i++) {
            const xMid = colCoords[i][0].x + baysX[i] / 2 + ox;
            FOH_RAILING_LEDGER_HEIGHTS_M.forEach((h) => {
                const r = new HorizontalLedgersLW(baysX[i]);
                r.group.position.set(xMid, yy(h), startZ);
                this.group.add(r.group);
            });
            FOH_RAILING_LEDGER_HEIGHTS_M.forEach((h) => {
                const r = new HorizontalLedgersLW(baysX[i]);
                r.group.position.set(xMid, yy(h), zBack);
                this.group.add(r.group);
            });
        }

        for (let j = 0; j < baysZ.length; j++) {
            const zMid = colCoords[0][j].z + baysZ[j] / 2 + oz;
            const xLeft = colCoords[0][j].x;
            const xRight = colCoords[baysX.length][j].x;
            FOH_RAILING_LEDGER_HEIGHTS_M.forEach((h) => {
                const r = new HorizontalLedgersLW(baysZ[j]);
                r.group.rotation.y = Math.PI / 2;
                r.group.position.set(xLeft, yy(h), zMid);
                this.group.add(r.group);
            });
            FOH_RAILING_LEDGER_HEIGHTS_M.forEach((h) => {
                const r = new HorizontalLedgersLW(baysZ[j]);
                r.group.rotation.y = Math.PI / 2;
                r.group.position.set(xRight, yy(h), zMid);
                this.group.add(r.group);
            });
        }
    }

    /**
     * Plandeki na **przedniej** krawędzi FOH: od górnej powierzchni desek do wysokości **drugiej** belki barierki,
     * jedna na przęsło X (wyrównane z przesunięciem {@link FOH_RAILING_FRONT_BACK_OFFSET_X_M} jak orgle).
     * @param {number} yDeckTop — górna płaszczyzna podestu (świat Y).
     * @param {number} ySecondRailingTop — Y górnej krawędzi zakresu = poziom drugiej belki (nominał 1,0 m nad bazą barierki).
     */
    _addFohFrontRailingTarps(baysX, colCoords, startZ, yDeckTop, ySecondRailingTop) {
        if (ySecondRailingTop <= yDeckTop + 1e-4) return;

        const ox = FOH_RAILING_FRONT_BACK_OFFSET_X_M;
        const xShift = ox + FOH_FRONT_RAILING_TARP_SHIFT_RIGHT_X_M;
        const zPlane = startZ + FOH_FRONT_RAILING_TARP_OFFSET_Z_M;
        const y0 = yDeckTop;
        const y1 = ySecondRailingTop;

        for (let i = 0; i < baysX.length; i++) {
            const xL = colCoords[i][0].x + xShift;
            const xR = colCoords[i + 1][0].x + xShift;
            // Płaszczyzna widoczna od strony przodu (−Z): normal w −Z
            const positions = new Float32Array([
                xL,
                y0,
                zPlane,
                xR,
                y0,
                zPlane,
                xR,
                y1,
                zPlane,
                xL,
                y0,
                zPlane,
                xR,
                y1,
                zPlane,
                xL,
                y1,
                zPlane
            ]);
            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geom.computeVertexNormals();

            const mesh = new THREE.Mesh(geom, this.matFohKederRoofTarp);
            mesh.castShadow = false;
            mesh.receiveShadow = true;
            this.group.add(mesh);
        }
    }

    /**
     * 16 stojaków (max 4×4): nadbudowa od roofPostBaseY (− FOH_ROOF_POSTS_LOWER_M względem czopa).
     * Stojaki wg FOH_ROOF_POST_HEIGHTS_*.
     * Belki kedrowe: jedna na linię X, tylko od I do ostatniego rzędu (przód–tył) — oparcie wizualnie na skrajnych rzędach, bez podziału na środkowe.
     * @param {number} yCurtainFrontBottomY — dół **przodu** kurtyny (między słupami) = orygła O (~2 m nad deską górnego piętra).
     * @param {number} yTarpParterDeckTopY — dół **tyłu** kurtyny oraz **bocznych** (lewa/prawa): górna powierzchnia desek **parteru**.
     */
    _buildFohKederRoof(
        colCoords,
        baysX,
        baysZ,
        roofPostBaseY,
        yCurtainFrontBottomY,
        yTarpParterDeckTopY
    ) {
        const postH = FOH_ROOF_POST_HEIGHTS_FRONT_TO_BACK_M;
        const kederH = FOH_ROOF_KEDER_HEIGHTS_FRONT_TO_BACK_M;
        const nx = Math.min(FOH_ROOF_GRID_MAX, baysX.length + 1);
        const nz = Math.min(FOH_ROOF_GRID_MAX, postH.length, kederH.length, baysZ.length + 1);

        for (let i = 0; i < nx; i++) {
            for (let j = 0; j < nz; j++) {
                const { x, z } = colCoords[i][j];
                const h = postH[j];
                this._stackFohRoofPost(x, z, roofPostBaseY, h);
            }
        }

        const kederY = (hj) => roofPostBaseY + hj + FOH_KEDER_BEAMS_LIFT_M;

        // Keder wzdłuż Z: jedna rurka na słup I → ostatni rząd (bez odcinków na II / III rzędzie).
        if (nz >= 2) {
            const jFront = 0;
            const jBack = nz - 1;
            const yFront = kederY(kederH[jFront]);
            const yBack = kederY(kederH[jBack]);
            const zFront = colCoords[0][jFront].z;
            const zBack = colCoords[0][jBack].z;
            const oh = FOH_KEDER_ROOF_TARP_FRONT_BACK_OVERHANG_M;
            const zFrontTarp = zFront - oh;
            const zBackTarp = zBack + oh;

            for (let i = 0; i < nx - 1; i++) {
                this._addFohKederRoofTarpCurtain(
                    colCoords[i][jFront].x,
                    colCoords[i + 1][jFront].x,
                    zFront,
                    zBack,
                    zFrontTarp,
                    zBackTarp,
                    yFront,
                    yBack,
                    yCurtainFrontBottomY,
                    yTarpParterDeckTopY
                );
            }

            for (let i = 0; i < nx; i++) {
                const x = colCoords[i][jFront].x;
                const z0 = colCoords[i][jFront].z;
                const z1 = colCoords[i][jBack].z;
                const y0 = kederY(kederH[jFront]);
                const y1 = kederY(kederH[jBack]);
                this._addKederTubeBetween(x, z0, y0, x, z1, y1);
            }

            const xKederLeft = colCoords[0][jFront].x;
            const xTarpLeft = xKederLeft - FOH_KEDER_ROOF_TARP_SIDE_OUTWARD_X_M;
            this._addFohKederRoofSideTarp(
                xKederLeft,
                xTarpLeft,
                zFront,
                zBack,
                zFrontTarp,
                zBackTarp,
                yFront,
                yBack,
                yTarpParterDeckTopY
            );
            const xKederRight = colCoords[nx - 1][jFront].x;
            const xTarpRight = xKederRight + FOH_KEDER_ROOF_TARP_SIDE_OUTWARD_X_M;
            this._addFohKederRoofSideTarp(
                xKederRight,
                xTarpRight,
                zFront,
                zBack,
                zFrontTarp,
                zBackTarp,
                yFront,
                yBack,
                yTarpParterDeckTopY
            );
        }
    }

    /**
     * Plandeka boczna: pion przy **xTarp** (odsunięty); u góry **pas do kedra** przy **xKeder** (bez cofania odsunięcia).
     * Dół: **yFloorY** — zwykle górna powierzchnia desek **parteru** (element startowy), nie górnego piętra.
     * xKeder = linia słupa/rurek, xTarp = na zewnątrz o {@link FOH_KEDER_ROOF_TARP_SIDE_OUTWARD_X_M}.
     */
    _addFohKederRoofSideTarp(
        xKeder,
        xTarp,
        zFront,
        zBack,
        zFrontTarp,
        zBackTarp,
        yKederFront,
        yKederBack,
        yFloorY
    ) {
        const zFrontTopPanel = zFront - FOH_KEDER_ROOF_TARP_FRONT_FACE_TO_FRONT_M;
        const zFrontBotPanel = zFrontTarp - FOH_KEDER_ROOF_TARP_FRONT_FACE_TO_FRONT_M;
        const zBackTopPanel = zBack + FOH_KEDER_ROOF_TARP_BACK_FACE_TO_REAR_M;
        const zBackBotPanel = zBackTarp + FOH_KEDER_ROOF_TARP_BACK_FACE_TO_REAR_M;

        const positions = new Float32Array([
            xTarp,
            yKederFront,
            zFrontTopPanel,
            xTarp,
            yKederBack,
            zBackTopPanel,
            xTarp,
            yFloorY,
            zBackBotPanel,
            xTarp,
            yKederFront,
            zFrontTopPanel,
            xTarp,
            yFloorY,
            zBackBotPanel,
            xTarp,
            yFloorY,
            zFrontBotPanel
        ]);
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.computeVertexNormals();

        const mesh = new THREE.Mesh(geom, this.matFohKederRoofTarp);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        this.group.add(mesh);

        /** Łącznik góra: dokładnie linia kederu (Z/Y słupa) → górna krawędź plandeki przy xTarp. */
        const bridge = new Float32Array([
            xKeder,
            yKederFront,
            zFront,
            xTarp,
            yKederFront,
            zFrontTopPanel,
            xTarp,
            yKederBack,
            zBackTopPanel,
            xKeder,
            yKederFront,
            zFront,
            xTarp,
            yKederBack,
            zBackTopPanel,
            xKeder,
            yKederBack,
            zBack
        ]);
        const geomB = new THREE.BufferGeometry();
        geomB.setAttribute('position', new THREE.BufferAttribute(bridge, 3));
        geomB.computeVertexNormals();
        const meshB = new THREE.Mesh(geomB, this.matFohKederRoofTarp);
        meshB.castShadow = false;
        meshB.receiveShadow = true;
        this.group.add(meshB);
    }

    /**
     * Plandeka między dwiema liniami kederu: przód, tył, góra (keder) — bez dna, bez lewo/prawo.
     * **yBottomFront** — dół od strony przodu (orygła O). **yBottomBack** — dół od strony tyłu (podłoga parteru).
     */
    _addFohKederRoofTarpCurtain(
        x0,
        x1,
        zFrontTop,
        zBackTop,
        zFrontBot,
        zBackBot,
        yKederFront,
        yKederBack,
        yBottomFront,
        yBottomBack
    ) {
        const zFrontTopPanel = zFrontTop - FOH_KEDER_ROOF_TARP_FRONT_FACE_TO_FRONT_M;
        const zFrontBotPanel = zFrontBot - FOH_KEDER_ROOF_TARP_FRONT_FACE_TO_FRONT_M;
        const zBackTopPanel = zBackTop + FOH_KEDER_ROOF_TARP_BACK_FACE_TO_REAR_M;
        const zBackBotPanel = zBackBot + FOH_KEDER_ROOF_TARP_BACK_FACE_TO_REAR_M;
        // 0–1 przód góra, 2–3 przód dół, 4–5 tył góra, 6–7 tył dół
        const v = [
            x0,
            yKederFront,
            zFrontTopPanel,
            x1,
            yKederFront,
            zFrontTopPanel,
            x0,
            yBottomFront,
            zFrontBotPanel,
            x1,
            yBottomFront,
            zFrontBotPanel,
            x0,
            yKederBack,
            zBackTopPanel,
            x1,
            yKederBack,
            zBackTopPanel,
            x0,
            yBottomBack,
            zBackBotPanel,
            x1,
            yBottomBack,
            zBackBotPanel
        ];
        const pushQuad = (indices, a, b, c, d) => {
            indices.push(a, b, c, a, c, d);
        };
        const idx = [];
        pushQuad(idx, 0, 1, 3, 2);
        pushQuad(idx, 4, 6, 7, 5);
        pushQuad(idx, 0, 4, 5, 1);

        const positions = new Float32Array(idx.length * 3);
        for (let k = 0; k < idx.length; k++) {
            const vi = idx[k] * 3;
            positions[k * 3] = v[vi];
            positions[k * 3 + 1] = v[vi + 1];
            positions[k * 3 + 2] = v[vi + 2];
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.computeVertexNormals();

        const mesh = new THREE.Mesh(geom, this.matFohKederRoofTarp);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        this.group.add(mesh);
    }

    /** Nadbudowa stojaka od roofPostBaseY w górę — moduły Layher dachowe. */
    _stackFohRoofPost(x, z, baseY, heightM) {
        const node = new THREE.Group();
        node.position.set(x, baseY, z);

        let currentH = 0;
        let remaining = heightM;

        // > 0.5 odcinało ostatnie 0,5 m (np. 3 m → tylko segment 2,5 m).
        while (remaining > 1e-6) {
            let segLen = 2.5;
            if (remaining < 2.5 && remaining >= 2.0) segLen = 2.0;
            else if (remaining < 2.0 && remaining >= 1.5) segLen = 1.5;
            else if (remaining < 1.5 && remaining >= 1.0) segLen = 1.0;
            else if (remaining < 1.0) segLen = remaining;

            const std = new VerticalStandardsLW(segLen, 'withSpigot', { layherRoofPost: true });
            std.group.position.y = currentH + 0.15;
            node.add(std.group);

            currentH += segLen;
            remaining -= segLen;
        }

        this.group.add(node);
    }

    /** Profil kedrowy (rurka) między dwoma punktami w płaszczyźnie X=const. */
    _addKederTubeBetween(x, z0, y0, x1, z1, y1) {
        const p1 = new THREE.Vector3(x, y0, z0);
        const p2 = new THREE.Vector3(x1, y1, z1);
        const len = p1.distanceTo(p2);
        if (len < 0.05) return;

        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const g = new THREE.Group();
        g.position.copy(mid);
        g.lookAt(p2);

        const r = 0.02;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), this.matKeder);
        tube.rotation.x = Math.PI / 2;
        tube.castShadow = false;
        tube.receiveShadow = false;
        g.add(tube);
        this.group.add(g);
    }

    _buildRoof(w, d, floorY, frontH, backH, startX, startZ, centerX) {
        const beamFront = this.consolesFactory.createULatticeGirderAlu(w);
        beamFront.position.set(centerX, frontH, startZ);
        this.group.add(beamFront);

        const beamBack = this.consolesFactory.createULatticeGirderAlu(w);
        beamBack.position.set(centerX, backH, startZ + d);
        this.group.add(beamBack);

        const spacing = 0.5; 
        const count = Math.ceil(w / spacing);
        const step = w / count; 
        
        const lengthZ = Math.sqrt(d * d + (frontH - backH) ** 2);
        const angle = Math.atan2(frontH - backH, d);

        for (let k = 0; k <= count; k++) {
            const x = startX + k * step;
            
            const tube = new THREE.Mesh(
                new THREE.CylinderGeometry(0.024, 0.024, lengthZ + 0.4, 8), 
                this.lpBase.matAlu
            );
            
            const midH = (frontH + backH) / 2 + 0.25; 
            const midZ = startZ + d / 2;
            
            tube.position.set(x, midH, midZ);
            tube.rotation.x = angle; 
            this.group.add(tube);
        }

        const roofGeo = new THREE.PlaneGeometry(w + 0.6, lengthZ + 0.6);
        const canvas = new THREE.Mesh(roofGeo, this.matRoofCanvas);
        
        const midH = (frontH + backH) / 2 + 0.28; 
        canvas.position.set(centerX, midH, startZ + d / 2);
        canvas.rotation.x = -Math.PI / 2 + angle;
        this.group.add(canvas);
    }

    /**
     * Wieża PA + telebim przy scenie (przód ±X), bez łączników do FOH.
     * @param {object} opts — startX, startZ (narożnik tyłu wieży), towerWidthM, towerDepthM, towerHeightWorld
     */
    buildStageFrontTower(opts = {}) {
        const stageFrontInTowerPa = opts.stageFrontInTowerPa === true;
        const towerWidthM = parseFloat(opts.towerWidthM) || 4.14;
        const towerDepthM = parseFloat(opts.towerDepthM) || 4.14;
        const startX = parseFloat(opts.startX);
        const startZ = parseFloat(opts.startZ);
        if (!Number.isFinite(startX) || !Number.isFinite(startZ)) return;

        let twH = parseFloat(opts.towerHeightWorld);
        if (!Number.isFinite(twH)) twH = 10;
        twH = Math.min(
            FOH_DELAY_TOWER_H_MAX_M,
            Math.max(FOH_DELAY_TOWER_H_MIN_M, twH)
        );

        const layout = computeLayherLayout(towerWidthM, towerDepthM);
        const baysX = layout.baysX;
        const tBaysZ = layout.baysZ;
        const actualW = layout.actualW;
        const paBayCount = Math.max(
            0,
            Math.min(
                3,
                parseInt(opts.stageFrontPaBayCount ?? opts.StageFrontTowerPaBays, 10) ||
                    1
            )
        );
        const tCoords = buildColCoords(baysX, tBaysZ, startX, startZ);

        const showTelebim = isTruthyConfigFlag(opts.showTelebim);
        const showSpeakers =
            !stageFrontInTowerPa && opts.showSpeakers !== false;
        const showTowerMauzers =
            opts.showTowerMauzers === true ||
            opts.showTowerMauzers === 'true' ||
            String(opts.showTowerMauzers || '').toLowerCase() === 'on';
        const telebimVideoUrl = (opts.telebimVideoUrl ?? opts.TelebimVideoUrl ?? '')
            .toString()
            .trim();
        let stageWidthForTelebimM = actualW;
        let paCols = 0;
        if (stageFrontInTowerPa) {
            if (showTelebim) {
                paCols = Math.max(
                    1,
                    Math.min(paBayCount, Math.max(1, baysX.length - 1))
                );
            } else {
                paCols = baysX.length;
            }
        }
        if (stageFrontInTowerPa && paCols > 0) {
            let telebimSpan = 0;
            for (let i = paCols; i < baysX.length; i++) {
                telebimSpan += baysX[i];
            }
            stageWidthForTelebimM = telebimSpan > 0 ? telebimSpan : actualW;
        } else {
            const stageW = parseFloat(opts.stageWidthForTelebimM);
            if (Number.isFinite(stageW)) stageWidthForTelebimM = stageW;
        }
        const telebimFloorY = parseFloat(
            opts.telebimScreenBottomY ?? opts.stageFloorY
        );
        const towerSide =
            String(opts.stageFrontTowerSide ?? 'right').toLowerCase() === 'left'
                ? 'left'
                : 'right';
        const towerLayoutOpts = {
            tCoords,
            tBaysZ,
            skipFohLinks: true,
            stageFrontRearExtensions: !!opts.stageFrontRearExtensions,
            stageFrontInTowerPa,
            stageFrontPaBayCount: paCols,
            stageFrontTowerSide: towerSide,
            stageFrontBaseLiftY: parseFloat(opts.stageFrontBaseLiftY) || 0,
            stageFrontBraceLowerY: parseFloat(opts.stageFrontBraceLowerY) || 0,
            layherBaseRoof: opts.layherBaseRoof === true,
            stageFloorY: parseFloat(opts.stageFloorY ?? opts.stageHeight)
        };
        if (
            showTelebim &&
            stageFrontInTowerPa &&
            paCols > 0 &&
            paCols < baysX.length
        ) {
            if (towerSide === 'left') {
                towerLayoutOpts.telebimWidthColumnStart = 0;
                towerLayoutOpts.telebimWidthColumnEnd = baysX.length - paCols;
            } else {
                towerLayoutOpts.telebimWidthColumnStart = paCols;
                towerLayoutOpts.telebimWidthColumnEnd = baysX.length;
            }
        }
        if (Number.isFinite(telebimFloorY)) {
            towerLayoutOpts.telebimScreenBottomY = telebimFloorY;
        }

        this._buildFohDelayTower(
            baysX,
            startX,
            null,
            tBaysZ,
            twH,
            towerDepthM,
            'ground',
            showTowerMauzers,
            showSpeakers,
            actualW,
            this.matSteel,
            this.matWedgeHead,
            showTelebim,
            telebimVideoUrl,
            stageWidthForTelebimM,
            false,
            opts.telebimSharedVideo ?? null,
            opts.telebimSharedImage ?? null,
            towerLayoutOpts
        );
    }

}
