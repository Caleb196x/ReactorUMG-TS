"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tick = tick;
exports.createTransition = createTransition;
exports.createAnimation = createAnimation;
exports.cancelTweensForWidget = cancelTweensForWidget;
exports.pauseTween = pauseTween;
exports.resumeTween = resumeTween;
exports.cancelTween = cancelTween;
exports.getActiveTweenCount = getActiveTweenCount;
exports.shutdown = shutdown;
const easing_1 = require("./easing");
const interpolators_1 = require("./interpolators");
const utils_1 = require("../misc/utils");
const common_props_parser_1 = require("../parsers/common_props_parser");
const css_color_parser_1 = require("../parsers/css_color_parser");
const ANIMATABLE_PROPERTIES = new Set([
    'opacity', 'transform', 'translate', 'rotate',
    'color', 'backgroundColor',
    'width', 'height',
    'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'fontSize', 'letterSpacing', 'borderRadius',
]);
let nextTweenId = 1;
const activeTweens = new Map();
const widgetTweens = new WeakMap();
let tickIntervalId = null;
let isRunning = false;
function now() {
    return Date.now() / 1000;
}
function ensureRunning() {
    if (isRunning)
        return;
    isRunning = true;
    tickIntervalId = setInterval(() => tick(), 16);
}
function stopIfEmpty() {
    if (activeTweens.size > 0)
        return;
    if (tickIntervalId !== null) {
        clearInterval(tickIntervalId);
        tickIntervalId = null;
    }
    isRunning = false;
}
function tick() {
    const currentTime = now();
    const toRemove = [];
    for (const [id, tween] of activeTweens) {
        if (tween.paused)
            continue;
        if (tween.isAnimation && tween.keyframeSteps) {
            const finished = processKeyframeAnimation(tween, currentTime);
            if (finished)
                toRemove.push(id);
        }
        else {
            const finished = processTransitionTween(tween, currentTime);
            if (finished)
                toRemove.push(id);
        }
    }
    for (const id of toRemove) {
        finishTween(id);
    }
}
function processTransitionTween(tween, currentTime) {
    const elapsed = currentTime - tween.startTime;
    let allDone = true;
    for (const pt of tween.propertyTweens) {
        const localElapsed = elapsed - pt.delay;
        if (localElapsed < 0) {
            allDone = false;
            continue;
        }
        const progress = Math.min(1, localElapsed / pt.duration);
        const easedProgress = pt.easing(progress);
        const interpolator = (0, interpolators_1.getInterpolator)(pt.property);
        const currentValue = interpolator(pt.startValue, pt.endValue, easedProgress);
        applyValue(tween, pt.property, currentValue);
        if (progress < 1)
            allDone = false;
    }
    return allDone;
}
function processKeyframeAnimation(tween, currentTime) {
    const steps = tween.keyframeSteps;
    if (steps.length < 2)
        return true;
    const totalDuration = tween.propertyTweens.length > 0 ? tween.propertyTweens[0].duration : 0;
    const delay = tween.propertyTweens.length > 0 ? tween.propertyTweens[0].delay : 0;
    const elapsed = currentTime - tween.startTime - delay;
    if (elapsed < 0)
        return false;
    if (totalDuration <= 0) {
        applyAnimationFinalFrame(tween, steps);
        return true;
    }
    const isInfinite = tween.iterationCount === 0;
    const completedIterations = Math.floor(elapsed / totalDuration);
    const shouldFinish = !isInfinite && completedIterations >= tween.iterationCount;
    if (shouldFinish) {
        applyAnimationFinalFrame(tween, steps);
        return true;
    }
    const currentIteration = completedIterations;
    const localProgress = (elapsed % totalDuration) / totalDuration;
    let effectiveProgress;
    switch (tween.direction) {
        case 'reverse':
            effectiveProgress = 1 - localProgress;
            break;
        case 'alternate':
            effectiveProgress = currentIteration % 2 === 0 ? localProgress : 1 - localProgress;
            break;
        case 'alternate-reverse':
            effectiveProgress = currentIteration % 2 === 1 ? localProgress : 1 - localProgress;
            break;
        default:
            effectiveProgress = localProgress;
    }
    const easedProgress = tween.propertyTweens[0]?.easing(effectiveProgress) ?? effectiveProgress;
    let fromStep = steps[0];
    let toStep = steps[steps.length - 1];
    for (let i = 0; i < steps.length - 1; i++) {
        if (easedProgress >= steps[i].offset && easedProgress <= steps[i + 1].offset) {
            fromStep = steps[i];
            toStep = steps[i + 1];
            break;
        }
    }
    const segmentLength = toStep.offset - fromStep.offset;
    const segmentProgress = segmentLength > 0 ? (easedProgress - fromStep.offset) / segmentLength : 1;
    for (const key of Object.keys(fromStep.styles)) {
        const interpolator = (0, interpolators_1.getInterpolator)(key);
        const fromVal = fromStep.styles[key];
        const toVal = toStep.styles[key] ?? fromVal;
        const currentVal = interpolator(fromVal, toVal, segmentProgress);
        applyStyleValue(tween, key, currentVal);
    }
    return false;
}
function applyAnimationFinalFrame(tween, steps) {
    if (tween.fillMode !== 'forwards' && tween.fillMode !== 'both')
        return;
    const finalStep = getAnimationFinalStep(tween, steps);
    for (const key of Object.keys(finalStep.styles)) {
        applyStyleValue(tween, key, finalStep.styles[key]);
    }
}
function getAnimationFinalStep(tween, steps) {
    const lastIteration = Math.max(0, tween.iterationCount - 1);
    const endsAtStart = tween.direction === 'reverse'
        || (tween.direction === 'alternate' && lastIteration % 2 === 1)
        || (tween.direction === 'alternate-reverse' && lastIteration % 2 === 0);
    return endsAtStart ? steps[0] : steps[steps.length - 1];
}
function applyStyleValue(tween, cssProperty, value) {
    const widget = tween.widget;
    if (!widget)
        return;
    switch (cssProperty) {
        case 'opacity':
            widget.RenderOpacity = typeof value === 'number' ? value : (0, utils_1.safeParseFloat)(value);
            break;
        case 'transform':
            if (typeof value === 'string') {
                const transform = (0, common_props_parser_1.parseTransform)(value);
                if (transform) {
                    widget.RenderTransform = transform;
                }
            }
            else {
                applyValue(tween, 'transform', value);
            }
            break;
        case 'color':
        case 'backgroundColor':
            if (typeof value === 'object' && value.r !== undefined) {
                const lc = (0, css_color_parser_1.parseToLinearColor)(`rgba(${Math.round(value.r)},${Math.round(value.g)},${Math.round(value.b)},${value.a})`);
                if (cssProperty === 'color' && widget.SetColorAndOpacity) {
                    widget.SetColorAndOpacity({ R: lc.r, G: lc.g, B: lc.b, A: lc.a });
                }
            }
            break;
        case 'width':
        case 'height':
            break;
        default:
            break;
    }
}
function applyValue(tween, property, value) {
    const widget = tween.widget;
    if (!widget)
        return;
    switch (property) {
        case 'opacity':
            widget.RenderOpacity = typeof value === 'number' ? value : (0, utils_1.safeParseFloat)(value);
            break;
        case 'transform':
        case 'RenderTransform':
            if (value && typeof value === 'object' && value.translation) {
                try {
                    const UE = require('ue');
                    widget.RenderTransform = new UE.WidgetTransform(new UE.Vector2D(value.translation.X, value.translation.Y), new UE.Vector2D(value.scale.X, value.scale.Y), new UE.Vector2D(value.shear.X, value.shear.Y), value.angle);
                }
                catch (_) { }
            }
            break;
        case 'color':
            if (typeof value === 'object' && value.r !== undefined) {
                const lc = (0, css_color_parser_1.parseToLinearColor)(`rgba(${Math.round(value.r)},${Math.round(value.g)},${Math.round(value.b)},${value.a})`);
                if (widget.SetColorAndOpacity) {
                    widget.SetColorAndOpacity({ R: lc.r, G: lc.g, B: lc.b, A: lc.a });
                }
            }
            break;
        case 'padding':
        case 'margin':
            if (typeof value === 'object' && value.Left !== undefined) {
                try {
                    const UE = require('ue');
                    const margin = new UE.Margin(value.Left, value.Top, value.Right, value.Bottom);
                    if (property === 'padding' && widget.SetPadding) {
                        widget.SetPadding(margin);
                    }
                }
                catch (_) { }
            }
            break;
        default:
            break;
    }
}
function finishTween(id) {
    const tween = activeTweens.get(id);
    if (!tween)
        return;
    if (tween.onComplete) {
        tween.onComplete();
    }
    const widgetRef = tween.widget;
    if (widgetRef) {
        const ids = widgetTweens.get(widgetRef);
        if (ids) {
            const idx = ids.indexOf(id);
            if (idx !== -1)
                ids.splice(idx, 1);
            if (ids.length === 0)
                widgetTweens.delete(widgetRef);
        }
    }
    activeTweens.delete(id);
    stopIfEmpty();
}
function addTween(tween) {
    activeTweens.set(tween.id, tween);
    if (tween.widget) {
        const existing = widgetTweens.get(tween.widget);
        if (existing) {
            existing.push(tween.id);
        }
        else {
            widgetTweens.set(tween.widget, [tween.id]);
        }
    }
    ensureRunning();
}
function getNextId() {
    return nextTweenId++;
}
function createTransition(widget, converter, typeName, transitionSpecs, oldStyle, newStyle) {
    if (!widget || !transitionSpecs || transitionSpecs.length === 0)
        return null;
    const currentTime = now();
    const propertyTweens = [];
    for (const spec of transitionSpecs) {
        for (const prop of spec.properties) {
            if (!ANIMATABLE_PROPERTIES.has(prop))
                continue;
            const oldVal = oldStyle[prop];
            const newVal = newStyle[prop];
            if (oldVal === undefined || newVal === undefined || oldVal === newVal)
                continue;
            propertyTweens.push({
                property: prop,
                startValue: oldVal,
                endValue: newVal,
                duration: Math.max(0, spec.duration),
                delay: Math.max(0, spec.delay),
                easing: (0, easing_1.parseEasing)(spec.easing),
            });
        }
    }
    if (propertyTweens.length === 0)
        return null;
    cancelTweensForWidget(widget);
    const tween = {
        id: getNextId(),
        widget,
        converter,
        typeName,
        startTime: currentTime,
        propertyTweens,
        iterationCount: 1,
        iteration: 0,
        direction: 'normal',
        fillMode: 'none',
        paused: false,
        isAnimation: false,
    };
    addTween(tween);
    return tween.id;
}
function createAnimation(widget, converter, typeName, spec, keyframeSteps) {
    if (!widget || !keyframeSteps || keyframeSteps.length < 2)
        return null;
    cancelTweensForWidget(widget);
    const currentTime = now();
    const easing = (0, easing_1.parseEasing)(spec.easing);
    const tween = {
        id: getNextId(),
        widget,
        converter,
        typeName,
        startTime: currentTime,
        propertyTweens: [{
                property: '_animation',
                startValue: 0,
                endValue: 1,
                duration: Math.max(0, spec.duration),
                delay: Math.max(0, spec.delay),
                easing,
            }],
        iterationCount: spec.iterationCount,
        iteration: 0,
        direction: spec.direction,
        fillMode: spec.fillMode,
        paused: spec.playState === 'paused',
        isAnimation: true,
        keyframeSteps,
    };
    addTween(tween);
    return tween.id;
}
function cancelTweensForWidget(widget) {
    if (!widget)
        return;
    const ids = widgetTweens.get(widget);
    if (!ids)
        return;
    for (const id of [...ids]) {
        activeTweens.delete(id);
    }
    widgetTweens.delete(widget);
    stopIfEmpty();
}
function pauseTween(id) {
    const tween = activeTweens.get(id);
    if (tween)
        tween.paused = true;
}
function resumeTween(id) {
    const tween = activeTweens.get(id);
    if (tween)
        tween.paused = false;
}
function cancelTween(id) {
    activeTweens.delete(id);
    stopIfEmpty();
}
function getActiveTweenCount() {
    return activeTweens.size;
}
function shutdown() {
    if (tickIntervalId !== null) {
        clearInterval(tickIntervalId);
        tickIntervalId = null;
    }
    isRunning = false;
    activeTweens.clear();
}
//# sourceMappingURL=tween_engine.js.map