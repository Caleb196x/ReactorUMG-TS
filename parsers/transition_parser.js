"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseTransitionShorthand = parseTransitionShorthand;
exports.parseTransitionProps = parseTransitionProps;
const ANIMATABLE_PROPERTIES = new Set([
    'opacity', 'transform', 'translate', 'rotate',
    'color', 'backgroundColor',
    'width', 'height',
    'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'fontSize', 'letterSpacing', 'borderRadius',
]);
function parseTransitionShorthand(value) {
    if (!value || typeof value !== 'string')
        return [];
    const trimmed = value.trim();
    if (trimmed === 'none' || trimmed === '')
        return [];
    const specs = [];
    const groups = splitTransitionGroups(trimmed);
    for (const group of groups) {
        const spec = parseSingleTransition(group.trim());
        if (spec) {
            specs.push(spec);
        }
    }
    return specs;
}
function splitTransitionGroups(value) {
    const groups = [];
    let depth = 0;
    let current = '';
    for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === '(') {
            depth++;
            current += ch;
            continue;
        }
        if (ch === ')') {
            depth = Math.max(0, depth - 1);
            current += ch;
            continue;
        }
        if (ch === ',' && depth === 0) {
            if (current.trim())
                groups.push(current.trim());
            current = '';
            continue;
        }
        current += ch;
    }
    if (current.trim())
        groups.push(current.trim());
    return groups;
}
function parseSingleTransition(value) {
    const tokens = value.split(/\s+/).filter(t => t.length > 0);
    if (tokens.length === 0)
        return null;
    let properties = [];
    let duration = 0;
    let easing = 'ease';
    let delay = 0;
    let foundDuration = false;
    for (const token of tokens) {
        const timeValue = parseTimeValue(token);
        if (timeValue !== null) {
            if (!foundDuration) {
                duration = timeValue;
                foundDuration = true;
            }
            else {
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
            }
            else {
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
    if (duration === 0)
        duration = 0;
    return { properties, duration, easing, delay };
}
function parseTimeValue(token) {
    if (token.endsWith('ms')) {
        const num = parseFloat(token.slice(0, -2));
        if (!isNaN(num))
            return num / 1000;
    }
    if (token.endsWith('s') && !token.endsWith('ms')) {
        const num = parseFloat(token.slice(0, -1));
        if (!isNaN(num))
            return num;
    }
    return null;
}
function isTimingFunction(token) {
    const lower = token.toLowerCase();
    if (['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end'].includes(lower)) {
        return true;
    }
    if (lower.startsWith('cubic-bezier(') || lower.startsWith('steps(')) {
        return true;
    }
    return false;
}
function isPropertyToken(token) {
    const lower = token.toLowerCase();
    if (lower === 'all')
        return true;
    if (lower.includes('-') || /^[a-z]/.test(lower)) {
        const camelKey = lower.replace(/-([a-z])/g, (_, l) => l.toUpperCase());
        return ANIMATABLE_PROPERTIES.has(camelKey) || ANIMATABLE_PROPERTIES.has(lower);
    }
    return false;
}
function parseTransitionProps(props) {
    if (!props || !props.style)
        return [];
    const style = props.style;
    const shorthand = style.transition;
    if (shorthand) {
        return parseTransitionShorthand(shorthand);
    }
    const hasAny = style.transitionProperty || style.transitionDuration;
    if (!hasAny)
        return [];
    const propertyStr = style.transitionProperty || 'all';
    const durationStr = style.transitionDuration || '0s';
    const easingStr = style.transitionTimingFunction || 'ease';
    const delayStr = style.transitionDelay || '0s';
    const properties = propertyStr === 'all'
        ? Array.from(ANIMATABLE_PROPERTIES)
        : propertyStr.split(',').map((p) => {
            const trimmed = p.trim();
            return trimmed.replace(/-([a-z])/g, (_, l) => l.toUpperCase());
        });
    const durations = durationStr.split(',').map((d) => parseTimeValue(d.trim()) ?? 0);
    const easings = easingStr.split(',').map((e) => e.trim());
    const delays = delayStr.split(',').map((d) => parseTimeValue(d.trim()) ?? 0);
    return properties.map((prop, i) => ({
        properties: [prop],
        duration: durations[i] ?? durations[0] ?? 0,
        easing: easings[i] ?? easings[0] ?? 'ease',
        delay: delays[i] ?? delays[0] ?? 0,
    }));
}
//# sourceMappingURL=transition_parser.js.map