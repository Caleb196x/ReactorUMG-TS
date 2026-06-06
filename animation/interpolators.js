"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getInterpolator = getInterpolator;
exports.isColorProperty = isColorProperty;
exports.numericInterpolate = numericInterpolate;
exports.colorInterpolate = colorInterpolate;
exports.transformInterpolate = transformInterpolate;
exports.marginInterpolate = marginInterpolate;
const utils_1 = require("../misc/utils");
const css_color_parser_1 = require("../parsers/css_color_parser");
const common_props_parser_1 = require("../parsers/common_props_parser");
function lerp(a, b, t) {
    return a + (b - a) * t;
}
function numericInterpolate(from, to, t) {
    return lerp((0, utils_1.safeParseFloat)(from), (0, utils_1.safeParseFloat)(to), t);
}
function colorInterpolate(from, to, t) {
    const fc = (0, css_color_parser_1.parseColor)(from);
    const tc = (0, css_color_parser_1.parseColor)(to);
    return {
        r: lerp(fc.r, tc.r, t),
        g: lerp(fc.g, tc.g, t),
        b: lerp(fc.b, tc.b, t),
        a: lerp(fc.a, tc.a, t),
    };
}
function transformInterpolate(from, to, t) {
    const fromTransform = normalizeTransform(from);
    const toTransform = normalizeTransform(to);
    if (!fromTransform || !toTransform)
        return toTransform || fromTransform || to || from;
    return {
        translation: {
            X: lerp(fromTransform.translation.X, toTransform.translation.X, t),
            Y: lerp(fromTransform.translation.Y, toTransform.translation.Y, t),
        },
        scale: {
            X: lerp(fromTransform.scale.X, toTransform.scale.X, t),
            Y: lerp(fromTransform.scale.Y, toTransform.scale.Y, t),
        },
        shear: {
            X: lerp(fromTransform.shear.X, toTransform.shear.X, t),
            Y: lerp(fromTransform.shear.Y, toTransform.shear.Y, t),
        },
        angle: lerp(fromTransform.angle, toTransform.angle, t),
    };
}
function normalizeTransform(value) {
    if (!value)
        return null;
    if (typeof value === 'string') {
        const parsed = (0, common_props_parser_1.parseTransform)(value);
        return normalizeTransform(parsed);
    }
    return {
        translation: {
            X: (0, utils_1.safeParseFloat)(value.translation?.X ?? value.Translation?.X ?? 0),
            Y: (0, utils_1.safeParseFloat)(value.translation?.Y ?? value.Translation?.Y ?? 0),
        },
        scale: {
            X: (0, utils_1.safeParseFloat)(value.scale?.X ?? value.Scale?.X ?? 1),
            Y: (0, utils_1.safeParseFloat)(value.scale?.Y ?? value.Scale?.Y ?? 1),
        },
        shear: {
            X: (0, utils_1.safeParseFloat)(value.shear?.X ?? value.Shear?.X ?? 0),
            Y: (0, utils_1.safeParseFloat)(value.shear?.Y ?? value.Shear?.Y ?? 0),
        },
        angle: (0, utils_1.safeParseFloat)(value.angle ?? value.Angle ?? 0),
    };
}
function marginInterpolate(from, to, t) {
    return {
        Left: lerp((0, utils_1.safeParseFloat)(from?.Left ?? 0), (0, utils_1.safeParseFloat)(to?.Left ?? 0), t),
        Top: lerp((0, utils_1.safeParseFloat)(from?.Top ?? 0), (0, utils_1.safeParseFloat)(to?.Top ?? 0), t),
        Right: lerp((0, utils_1.safeParseFloat)(from?.Right ?? 0), (0, utils_1.safeParseFloat)(to?.Right ?? 0), t),
        Bottom: lerp((0, utils_1.safeParseFloat)(from?.Bottom ?? 0), (0, utils_1.safeParseFloat)(to?.Bottom ?? 0), t),
    };
}
const COLOR_PROPERTIES = new Set([
    'color', 'backgroundColor', 'outlineColor',
]);
const TRANSFORM_PROPERTIES = new Set([
    'transform', 'RenderTransform',
]);
const MARGIN_PROPERTIES = new Set([
    'padding', 'margin',
]);
function getInterpolator(propertyName) {
    if (COLOR_PROPERTIES.has(propertyName)) {
        return colorInterpolate;
    }
    if (TRANSFORM_PROPERTIES.has(propertyName)) {
        return transformInterpolate;
    }
    if (MARGIN_PROPERTIES.has(propertyName)) {
        return marginInterpolate;
    }
    return numericInterpolate;
}
function isColorProperty(propertyName) {
    return COLOR_PROPERTIES.has(propertyName);
}
//# sourceMappingURL=interpolators.js.map