export type CSSEasingFunction =
    | 'linear'
    | 'ease'
    | 'ease-in'
    | 'ease-out'
    | 'ease-in-out'
    | 'step-start'
    | 'step-end'
    | string;

export interface TransitionSpec {
    properties: string[];
    duration: number;
    easing: CSSEasingFunction;
    delay: number;
}

export interface AnimationSpec {
    name: string;
    duration: number;
    easing: CSSEasingFunction;
    delay: number;
    iterationCount: number;
    direction: 'normal' | 'reverse' | 'alternate' | 'alternate-reverse';
    fillMode: 'none' | 'forwards' | 'backwards' | 'both';
    playState: 'running' | 'paused';
}

export interface KeyframeStep {
    offset: number;
    styles: Record<string, any>;
}

export interface KeyframeRule {
    name: string;
    keyframes: KeyframeStep[];
}

export interface PropertyTween {
    property: string;
    startValue: any;
    endValue: any;
    duration: number;
    delay: number;
    easing: (t: number) => number;
}

export interface TweenInstance {
    id: number;
    widget: any;
    converter: any;
    typeName: string;
    startTime: number;
    propertyTweens: PropertyTween[];
    iterationCount: number;
    iteration: number;
    direction: 'normal' | 'reverse' | 'alternate' | 'alternate-reverse';
    fillMode: 'none' | 'forwards' | 'backwards' | 'both';
    paused: boolean;
    onComplete?: () => void;
    isAnimation: boolean;
    keyframeSteps?: KeyframeStep[];
}

export type EasingFn = (t: number) => number;
