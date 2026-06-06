import { EasingFn, CSSEasingFunction } from '../parsers/animation_types';

function cubicBezier(x1: number, y1: number, x2: number, y2: number): EasingFn {
    return function bezierEasing(t: number): number {
        if (t <= 0) return 0;
        if (t >= 1) return 1;

        let start = 0;
        let end = 1;
        let mid: number;

        for (let i = 0; i < 14; i++) {
            mid = (start + end) / 2;
            const x = bezierX(mid, x1, x2);
            if (Math.abs(x - t) < 1e-7) break;
            if (x < t) start = mid;
            else end = mid;
        }

        return bezierY(mid!, y1, y2);
    };
}

function bezierX(t: number, x1: number, x2: number): number {
    return 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
}

function bezierY(t: number, y1: number, y2: number): number {
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
}

function stepsFn(count: number, direction: 'start' | 'end'): EasingFn {
    return function(t: number): number {
        const step = direction === 'start'
            ? Math.ceil(t * count)
            : Math.floor(t * count);
        return Math.min(1, Math.max(0, step / count));
    };
}

const PREDEFINED_EASINGS: Record<string, EasingFn> = {
    'linear': (t) => t,
    'ease': cubicBezier(0.25, 0.1, 0.25, 1.0),
    'ease-in': cubicBezier(0.42, 0, 1.0, 1.0),
    'ease-out': cubicBezier(0, 0, 0.58, 1.0),
    'ease-in-out': cubicBezier(0.42, 0, 0.58, 1.0),
    'step-start': stepsFn(1, 'start'),
    'step-end': stepsFn(1, 'end'),
};

export function parseEasing(css: CSSEasingFunction): EasingFn {
    if (!css) return PREDEFINED_EASINGS['linear'];

    const trimmed = css.trim().toLowerCase();

    if (PREDEFINED_EASINGS[trimmed]) {
        return PREDEFINED_EASINGS[trimmed];
    }

    const stepsMatch = trimmed.match(/^steps\(\s*(\d+)\s*(?:,\s*(start|end))?\s*\)$/);
    if (stepsMatch) {
        const count = parseInt(stepsMatch[1], 10);
        const dir = (stepsMatch[2] || 'end') as 'start' | 'end';
        return stepsFn(count, dir);
    }

    const bezierMatch = trimmed.match(
        /^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/
    );
    if (bezierMatch) {
        const [, x1, y1, x2, y2] = bezierMatch.map(Number);
        return cubicBezier(x1, y1, x2, y2);
    }

    return PREDEFINED_EASINGS['linear'];
}

export function linearEasing(t: number): number {
    return t;
}
