"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseEasing = parseEasing;
exports.linearEasing = linearEasing;
function cubicBezier(x1, y1, x2, y2) {
    return function bezierEasing(t) {
        if (t <= 0)
            return 0;
        if (t >= 1)
            return 1;
        let start = 0;
        let end = 1;
        let mid;
        for (let i = 0; i < 14; i++) {
            mid = (start + end) / 2;
            const x = bezierX(mid, x1, x2);
            if (Math.abs(x - t) < 1e-7)
                break;
            if (x < t)
                start = mid;
            else
                end = mid;
        }
        return bezierY(mid, y1, y2);
    };
}
function bezierX(t, x1, x2) {
    return 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
}
function bezierY(t, y1, y2) {
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
}
function stepsFn(count, direction) {
    return function (t) {
        const step = direction === 'start'
            ? Math.ceil(t * count)
            : Math.floor(t * count);
        return Math.min(1, Math.max(0, step / count));
    };
}
const PREDEFINED_EASINGS = {
    'linear': (t) => t,
    'ease': cubicBezier(0.25, 0.1, 0.25, 1.0),
    'ease-in': cubicBezier(0.42, 0, 1.0, 1.0),
    'ease-out': cubicBezier(0, 0, 0.58, 1.0),
    'ease-in-out': cubicBezier(0.42, 0, 0.58, 1.0),
    'step-start': stepsFn(1, 'start'),
    'step-end': stepsFn(1, 'end'),
};
function parseEasing(css) {
    if (!css)
        return PREDEFINED_EASINGS['linear'];
    const trimmed = css.trim().toLowerCase();
    if (PREDEFINED_EASINGS[trimmed]) {
        return PREDEFINED_EASINGS[trimmed];
    }
    const stepsMatch = trimmed.match(/^steps\(\s*(\d+)\s*(?:,\s*(start|end))?\s*\)$/);
    if (stepsMatch) {
        const count = parseInt(stepsMatch[1], 10);
        const dir = (stepsMatch[2] || 'end');
        return stepsFn(count, dir);
    }
    const bezierMatch = trimmed.match(/^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
    if (bezierMatch) {
        const [, x1, y1, x2, y2] = bezierMatch.map(Number);
        return cubicBezier(x1, y1, x2, y2);
    }
    return PREDEFINED_EASINGS['linear'];
}
function linearEasing(t) {
    return t;
}
//# sourceMappingURL=easing.js.map