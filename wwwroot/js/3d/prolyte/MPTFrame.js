import { MPTStandard } from './MPTStandard.js?v=prolyte-side-scrim-align-rear-20260418c';

/**
 * Prolyte „Ground support” (wariant frame): jak standard (12×10, wieże, wingi PA),
 * ale tylko obwiednia dachu — bez kalenicy, krokwi i plandeki na połaciach;
 * bez linii koperty; opcjonalnie kotary (checkbox — przód + boki, materiał jak wcześniejsze „plachty”).
 */
export class MPTFrame extends MPTStandard {
    build(config) {
        super.build({
            ...config,
            prolyteGroundSupport: true,
            showCanopy: false
        });
    }
}
