"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StyleTagConverter = void 0;
const converter_1 = require("../converter");
const cssstyle_parser_1 = require("../parsers/cssstyle_parser");
const inline_style_registry_1 = require("../parsers/inline_style_registry");
const keyframes_parser_1 = require("../parsers/keyframes_parser");
const animation_registry_1 = require("../animation/animation_registry");
let styleSourceCounter = 0;
class StyleTagConverter extends converter_1.ElementConverter {
    sourceId;
    cssText;
    constructor(typeName, props, outer) {
        super(typeName, props, outer);
        this.sourceId = `style-${++styleSourceCounter}`;
        this.cssText = this.extractCssText(props);
    }
    creatWidget() {
        this.registerCurrentStyles();
        return null;
    }
    createNativeWidget() {
        return null;
    }
    canUpdateWithoutNative() {
        return true;
    }
    updateWidget(_widget, _oldProps, newProps) {
        const nextCss = this.extractCssText(newProps);
        if (nextCss !== this.cssText) {
            this.cssText = nextCss;
            this.registerCurrentStyles();
        }
        this.props = newProps;
    }
    update(_widget, _oldProps, _changedProps) {
        // no-op; handled in updateWidget
    }
    appendChild(_parent, _child, _childTypeName, _childProps) {
        // Style tags do not participate in the widget tree
    }
    removeChild(_parent, _child) {
        // Style tags do not participate in the widget tree
    }
    dispose() {
        (0, inline_style_registry_1.clearInlineStylesForSource)(this.sourceId);
        (0, animation_registry_1.clearKeyframesForSource)(this.sourceId);
    }
    registerCurrentStyles() {
        const keyframeRules = (0, keyframes_parser_1.parseKeyframes)(this.cssText);
        (0, animation_registry_1.registerKeyframes)(this.sourceId, keyframeRules);
        const cssWithoutKeyframes = (0, keyframes_parser_1.stripKeyframesBlocks)(this.cssText);
        const rules = (0, inline_style_registry_1.parseInlineCss)(cssWithoutKeyframes, cssstyle_parser_1.convertCssToStyles2);
        (0, inline_style_registry_1.registerInlineStyles)(this.sourceId, rules);
    }
    extractCssText(props) {
        if (!props) {
            return '';
        }
        if (typeof props.children === 'string') {
            return props.children;
        }
        if (Array.isArray(props.children)) {
            return props.children.filter((child) => typeof child === 'string').join('\n');
        }
        if (props.dangerouslySetInnerHTML && typeof props.dangerouslySetInnerHTML.__html === 'string') {
            return props.dangerouslySetInnerHTML.__html;
        }
        return '';
    }
}
exports.StyleTagConverter = StyleTagConverter;
//# sourceMappingURL=style.js.map