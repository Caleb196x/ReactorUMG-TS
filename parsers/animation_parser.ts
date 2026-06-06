import { AnimationSpec, CSSEasingFunction } from './animation_types';

export function parseAnimationShorthand(value: string): AnimationSpec | null {
    if (!value || typeof value !== 'string') return null;

    const trimmed = value.trim();
    if (trimmed === 'none' || trimmed === '') return null;

    let name = '';
    let duration = 0;
    let easing: CSSEasingFunction = 'ease';
    let delay = 0;
    let iterationCount = 1;
    let direction: AnimationSpec['direction'] = 'normal';
    let fillMode: AnimationSpec['fillMode'] = 'none';
    let playState: AnimationSpec['playState'] = 'running';
    let foundDuration = false;

    const tokens = splitAnimationTokens(trimmed);

    for (const token of tokens) {
        const timeValue = parseTimeValue(token);
        if (timeValue !== null) {
            if (!foundDuration) {
                duration = timeValue;
                foundDuration = true;
            } else {
                delay = timeValue;
            }
            continue;
        }

        if (parseIterationCount(token) !== null) {
            iterationCount = parseIterationCount(token)!;
            continue;
        }

        if (isDirection(token)) {
            direction = token as AnimationSpec['direction'];
            continue;
        }

        if (isFillMode(token)) {
            fillMode = token as AnimationSpec['fillMode'];
            continue;
        }

        if (isPlayState(token)) {
            playState = token as AnimationSpec['playState'];
            continue;
        }

        if (isTimingFunction(token)) {
            easing = token;
            continue;
        }

        if (!name) {
            name = token;
        }
    }

    if (!name) return null;

    return {
        name,
        duration,
        easing,
        delay,
        iterationCount,
        direction,
        fillMode,
        playState,
    };
}

function splitAnimationTokens(value: string): string[] {
    const tokens: string[] = [];
    let current = '';
    let depth = 0;

    for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === '(') { depth++; current += ch; continue; }
        if (ch === ')') { depth = Math.max(0, depth - 1); current += ch; continue; }
        if (ch === ' ' && depth === 0) {
            if (current.trim()) tokens.push(current.trim());
            current = '';
            continue;
        }
        current += ch;
    }

    if (current.trim()) tokens.push(current.trim());
    return tokens;
}

function parseTimeValue(token: string): number | null {
    if (token.endsWith('ms')) {
        const num = parseFloat(token.slice(0, -2));
        if (!isNaN(num)) return num / 1000;
    }
    if (token.endsWith('s') && !token.endsWith('ms')) {
        const num = parseFloat(token.slice(0, -1));
        if (!isNaN(num)) return num;
    }
    return null;
}

function parseIterationCount(token: string): number | null {
    if (token === 'infinite') return 0;
    if (token === 'infinite') return 0;
    const num = parseInt(token, 10);
    if (!isNaN(num) && num > 0 && /^[1-9]\d*$/.test(token)) return num;
    return null;
}

function isDirection(token: string): boolean {
    return ['normal', 'reverse', 'alternate', 'alternate-reverse'].includes(token);
}

function isFillMode(token: string): boolean {
    return ['none', 'forwards', 'backwards', 'both'].includes(token);
}

function isPlayState(token: string): boolean {
    return ['running', 'paused'].includes(token);
}

function isTimingFunction(token: string): boolean {
    const lower = token.toLowerCase();
    if (['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end'].includes(lower)) {
        return true;
    }
    if (lower.startsWith('cubic-bezier(') || lower.startsWith('steps(')) {
        return true;
    }
    return false;
}

export function parseAnimationProps(style: any): AnimationSpec | null {
    if (!style) return null;

    const shorthand = style.animation;
    if (shorthand) {
        return parseAnimationShorthand(shorthand);
    }

    const name = style.animationName;
    if (!name) return null;

    const durationStr = style.animationDuration || '0s';
    const easingStr = style.animationTimingFunction || 'ease';
    const delayStr = style.animationDelay || '0s';
    const countStr = style.animationIterationCount || '1';
    const direction = style.animationDirection || 'normal';
    const fillMode = style.animationFillMode || 'none';
    const playState = style.animationPlayState || 'running';

    const duration = parseTimeValue(durationStr) ?? 0;
    const delay = parseTimeValue(delayStr) ?? 0;
    const iterationCount = countStr === 'infinite' ? 0 : (parseInt(countStr, 10) || 1);

    return {
        name,
        duration,
        easing: easingStr as CSSEasingFunction,
        delay,
        iterationCount,
        direction: direction as AnimationSpec['direction'],
        fillMode: fillMode as AnimationSpec['fillMode'],
        playState: playState as AnimationSpec['playState'],
    };
}
