"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerKeyframes = registerKeyframes;
exports.getKeyframeRule = getKeyframeRule;
exports.clearKeyframesForSource = clearKeyframesForSource;
exports.clearAllKeyframes = clearAllKeyframes;
const registry = new Map();
const sourceIndex = new Map();
function registerKeyframes(sourceId, rules) {
    clearKeyframesForSource(sourceId);
    if (!rules || rules.length === 0)
        return;
    const names = [];
    for (const rule of rules) {
        if (!rule.name || !rule.keyframes || rule.keyframes.length === 0)
            continue;
        registry.set(rule.name, rule);
        names.push(rule.name);
    }
    if (names.length > 0) {
        sourceIndex.set(sourceId, names);
    }
}
function getKeyframeRule(name) {
    return registry.get(name);
}
function clearKeyframesForSource(sourceId) {
    const names = sourceIndex.get(sourceId);
    if (!names)
        return;
    for (const name of names) {
        registry.delete(name);
    }
    sourceIndex.delete(sourceId);
}
function clearAllKeyframes() {
    registry.clear();
    sourceIndex.clear();
}
//# sourceMappingURL=animation_registry.js.map