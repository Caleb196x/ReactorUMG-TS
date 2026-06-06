import { TransitionSpec, CSSEasingFunction } from './animation_types';
import { safeParseFloat } from '../misc/utils';

const ANIMATABLE_PROPERTIES = new Set([
    'opacity', 'transform', 'translate', 'rotate',
    'color', 'backgroundColor',
    'width', 'height',
    'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'fontSize', 'letterSpacing', 'borderRadius',
]);

export function parseTransitionShorthand(value: string): TransitionSpec[] {
    if (!value || typeof value !== 'string') return [];

    const trimmed = value.trim();
    if (trimmed === 'none' || trimmed === '') return [];

    const specs: TransitionSpec[] = [];
    const groups = splitTransitionGroups(trimmed);

    for (const group of groups) {
        const spec = parseSingleTransition(group.trim());
        if (spec) {
            specs.push(spec);
        }
    }

    return specs;
}

function splitTransitionGroups(value: string): string[] {
    const groups: string[] = [];
    let depth = 0;
    let current = '';

    for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === '(') { depth++; current += ch; continue; }
        if (ch === ')') { depth = Math.max(0, depth - 1); current += ch; continue; }
        if (ch === ',' && depth === 0) {
            if (current.trim()) groups.push(current.trim());
            current = '';
            continue;
        }
        current += ch;
    }

    if (current.trim()) groups.push(current.trim());
    return groups;
}

function parseSingleTransition(value: string): TransitionSpec | null {
    const tokens = value.split(/\s+/).filter(t => t.length > 0);
    if (tokens.length === 0) return null;

    let properties: string[] = [];
    let duration = 0;
    let easing: CSSEasingFunction = 'ease';
    let delay = 0;
    let foundDuration = false;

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

        if (isTimingFunction(token)) {
            easing = token;
            continue;
        }

        if (isPropertyToken(token)) {
            if (token === 'all') {
                properties = Array.from(ANIMATABLE_PROPERTIES);
            } else {
                const camelKey = token.replace(/-([a-z])/g, (_, l) => l.toUpperCase());
                if (ANIMATABLE_PROPERTIES.has(camelKey) || ANIMATABLE_PROPERTIES.has(token)) {
                    properties.push(ANIMATABLE_PROPERTIES.has(camelKey) ? camelKey : token);
                }
            }
            continue;
        }
    }

    if (properties.length === 0) {
        properties = Array.from(ANIMATABLE_PROPERTIES);
    }

    if (duration === 0) duration = 0;

    return { properties, duration, easing, delay };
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

function isPropertyToken(token: string): boolean {
    const lower = token.toLowerCase();
    if (lower === 'all') return true;
    if (lower.includes('-') || /^[a-z]/.test(lower)) {
        const camelKey = lower.replace(/-([a-z])/g, (_, l) => l.toUpperCase());
        return ANIMATABLE_PROPERTIES.has(camelKey) || ANIMATABLE_PROPERTIES.has(lower);
    }
    return false;
}

export function parseTransitionProps(props: any): TransitionSpec[] {
    if (!props || !props.style) return [];

    const style = props.style;
    const shorthand = style.transition;
    if (shorthand) {
        return parseTransitionShorthand(shorthand);
    }

    const hasAny = style.transitionProperty || style.transitionDuration;
    if (!hasAny) return [];

    const propertyStr = style.transitionProperty || 'all';
    const durationStr = style.transitionDuration || '0s';
    const easingStr = style.transitionTimingFunction || 'ease';
    const delayStr = style.transitionDelay || '0s';

    const properties = propertyStr === 'all'
        ? Array.from(ANIMATABLE_PROPERTIES)
        : propertyStr.split(',').map((p: string) => {
            const trimmed = p.trim();
            return trimmed.replace(/-([a-z])/g, (_: string, l: string) => l.toUpperCase());
        });

    const durations = durationStr.split(',').map((d: string) => parseTimeValue(d.trim()) ?? 0);
    const easings = easingStr.split(',').map((e: string) => e.trim() as CSSEasingFunction);
    const delays = delayStr.split(',').map((d: string) => parseTimeValue(d.trim()) ?? 0);

    return properties.map((prop: string, i: number) => ({
        properties: [prop],
        duration: durations[i] ?? durations[0] ?? 0,
        easing: easings[i] ?? easings[0] ?? 'ease',
        delay: delays[i] ?? delays[0] ?? 0,
    }));
}
