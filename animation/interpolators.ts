import { safeParseFloat } from '../misc/utils';
import { parseColor } from '../parsers/css_color_parser';
import { parseTransform } from '../parsers/common_props_parser';

type InterpolateFn = (from: any, to: any, t: number) => any;

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function numericInterpolate(from: any, to: any, t: number): number {
    return lerp(safeParseFloat(from), safeParseFloat(to), t);
}

function colorInterpolate(from: string, to: string, t: number): { r: number; g: number; b: number; a: number } {
    const fc = parseColor(from);
    const tc = parseColor(to);
    return {
        r: lerp(fc.r, tc.r, t),
        g: lerp(fc.g, tc.g, t),
        b: lerp(fc.b, tc.b, t),
        a: lerp(fc.a, tc.a, t),
    };
}

function transformInterpolate(from: any, to: any, t: number): any {
    const fromTransform = normalizeTransform(from);
    const toTransform = normalizeTransform(to);
    if (!fromTransform || !toTransform) return toTransform || fromTransform || to || from;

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

function normalizeTransform(value: any): any {
    if (!value) return null;

    if (typeof value === 'string') {
        const parsed = parseTransform(value as any);
        return normalizeTransform(parsed);
    }

    return {
        translation: {
            X: safeParseFloat(value.translation?.X ?? value.Translation?.X ?? 0),
            Y: safeParseFloat(value.translation?.Y ?? value.Translation?.Y ?? 0),
        },
        scale: {
            X: safeParseFloat(value.scale?.X ?? value.Scale?.X ?? 1),
            Y: safeParseFloat(value.scale?.Y ?? value.Scale?.Y ?? 1),
        },
        shear: {
            X: safeParseFloat(value.shear?.X ?? value.Shear?.X ?? 0),
            Y: safeParseFloat(value.shear?.Y ?? value.Shear?.Y ?? 0),
        },
        angle: safeParseFloat(value.angle ?? value.Angle ?? 0),
    };
}

function marginInterpolate(from: any, to: any, t: number): any {
    return {
        Left: lerp(safeParseFloat(from?.Left ?? 0), safeParseFloat(to?.Left ?? 0), t),
        Top: lerp(safeParseFloat(from?.Top ?? 0), safeParseFloat(to?.Top ?? 0), t),
        Right: lerp(safeParseFloat(from?.Right ?? 0), safeParseFloat(to?.Right ?? 0), t),
        Bottom: lerp(safeParseFloat(from?.Bottom ?? 0), safeParseFloat(to?.Bottom ?? 0), t),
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

export function getInterpolator(propertyName: string): InterpolateFn {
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

export function isColorProperty(propertyName: string): boolean {
    return COLOR_PROPERTIES.has(propertyName);
}

export { numericInterpolate, colorInterpolate, transformInterpolate, marginInterpolate };
