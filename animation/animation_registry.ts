import { KeyframeRule } from '../parsers/animation_types';

const registry = new Map<string, KeyframeRule>();
const sourceIndex = new Map<string, string[]>();

export function registerKeyframes(sourceId: string, rules: KeyframeRule[]): void {
    clearKeyframesForSource(sourceId);

    if (!rules || rules.length === 0) return;

    const names: string[] = [];
    for (const rule of rules) {
        if (!rule.name || !rule.keyframes || rule.keyframes.length === 0) continue;
        registry.set(rule.name, rule);
        names.push(rule.name);
    }

    if (names.length > 0) {
        sourceIndex.set(sourceId, names);
    }
}

export function getKeyframeRule(name: string): KeyframeRule | undefined {
    return registry.get(name);
}

export function clearKeyframesForSource(sourceId: string): void {
    const names = sourceIndex.get(sourceId);
    if (!names) return;

    for (const name of names) {
        registry.delete(name);
    }
    sourceIndex.delete(sourceId);
}

export function clearAllKeyframes(): void {
    registry.clear();
    sourceIndex.clear();
}
