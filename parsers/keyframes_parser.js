"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseKeyframes = parseKeyframes;
exports.stripKeyframesBlocks = stripKeyframesBlocks;
function parseKeyframes(cssText) {
    if (!cssText || typeof cssText !== 'string')
        return [];
    const rules = [];
    const keyframesRegex = /@keyframes\s+([\w-]+)\s*\{/g;
    let match;
    while ((match = keyframesRegex.exec(cssText)) !== null) {
        const name = match[1];
        const startIdx = match.index + match[0].length;
        const block = extractBalancedBlock(cssText, startIdx);
        if (block === null)
            continue;
        const steps = parseKeyframeSteps(block);
        if (steps.length > 0) {
            rules.push({ name, keyframes: steps });
        }
    }
    return rules;
}
function extractBalancedBlock(text, startIdx) {
    let depth = 1;
    let i = startIdx;
    while (i < text.length && depth > 0) {
        if (text[i] === '{')
            depth++;
        else if (text[i] === '}')
            depth--;
        i++;
    }
    if (depth !== 0)
        return null;
    return text.slice(startIdx, i - 1);
}
function parseKeyframeSteps(block) {
    const steps = [];
    const stepRegex = /((?:from|to|\d+%)(?:\s*,\s*(?:from|to|\d+%))*)\s*\{([^{}]*)\}/g;
    let stepMatch;
    while ((stepMatch = stepRegex.exec(block)) !== null) {
        const selectorPart = stepMatch[1].trim();
        const declarationBlock = stepMatch[2].trim();
        if (!declarationBlock)
            continue;
        const styles = parseDeclarations(declarationBlock);
        if (Object.keys(styles).length === 0)
            continue;
        const selectors = selectorPart.split(',').map(s => s.trim()).filter(Boolean);
        for (const sel of selectors) {
            const offset = selectorToOffset(sel);
            if (offset !== null) {
                steps.push({ offset, styles: { ...styles } });
            }
        }
    }
    steps.sort((a, b) => a.offset - b.offset);
    return steps;
}
function selectorToOffset(selector) {
    const trimmed = selector.trim().toLowerCase();
    if (trimmed === 'from')
        return 0;
    if (trimmed === 'to')
        return 1;
    const percentMatch = trimmed.match(/^(\d+(?:\.\d+)?)%$/);
    if (percentMatch) {
        return parseFloat(percentMatch[1]) / 100;
    }
    return null;
}
function parseDeclarations(block) {
    const result = {};
    const declarations = block.split(';').filter(d => d.trim() !== '');
    for (const declaration of declarations) {
        const colonIndex = declaration.indexOf(':');
        if (colonIndex === -1)
            continue;
        const property = declaration.slice(0, colonIndex).trim();
        const value = declaration.slice(colonIndex + 1).trim();
        if (property && value) {
            const camelKey = property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
            result[camelKey] = value;
        }
    }
    return result;
}
function stripKeyframesBlocks(cssText) {
    if (!cssText)
        return '';
    let result = '';
    let i = 0;
    while (i < cssText.length) {
        const keyframeStart = cssText.indexOf('@keyframes', i);
        if (keyframeStart === -1) {
            result += cssText.slice(i);
            break;
        }
        result += cssText.slice(i, keyframeStart);
        const braceStart = cssText.indexOf('{', keyframeStart);
        if (braceStart === -1)
            break;
        let depth = 1;
        let j = braceStart + 1;
        while (j < cssText.length && depth > 0) {
            if (cssText[j] === '{')
                depth++;
            else if (cssText[j] === '}')
                depth--;
            j++;
        }
        i = j;
    }
    return result;
}
//# sourceMappingURL=keyframes_parser.js.map