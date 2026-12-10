import * as csstree from 'css-tree';

export const NOOK_CSS_SCOPE_CLASS = 'nook-user-scope';
const MAX_CSS_LENGTH = 65536;

const ALLOWED_ATRULES = new Set([
  'media',
  'supports',
  'keyframes',
  '-webkit-keyframes',
  'container'
]);

const KEYFRAMES_ATRULES = new Set(['keyframes', '-webkit-keyframes']);

const BLOCKED_PROPERTIES = new Set([
  'behavior',
  '-moz-binding',
  '-webkit-binding',
  '-o-link',
  '-o-link-source'
]);

const BLOCKED_FUNCTIONS = new Set([
  'expression',
  '-moz-element'
]);

export function decodeCssEscapes(value: string): string {
  return String(value || '').replace(
    /\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])/g,
    (_, hex, ch) => {
      if (ch) return ch;
      const cp = parseInt(hex, 16);
      if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff) return '';
      return String.fromCodePoint(cp);
    }
  );
}

export function isSafeCssUrl(rawUrl: string): boolean {
  const decoded = decodeCssEscapes(String(rawUrl || '')).trim();
  if (!decoded) return false;
  const compact = decoded.replace(/[\u0000-\u0020]+/g, '');
  if (!compact) return false;
  const lower = compact.toLowerCase();

  // Safe local uploads/branding paths only (no protocol-relative //, no traversal ..)
  if (decoded.startsWith('/uploads/') || decoded.startsWith('/branding/')) {
    return !decoded.includes('..') && !decoded.startsWith('//') && !decoded.includes('\\');
  }

  // Safe raster data URIs (explicitly disallow SVG or HTML data URIs)
  if (lower.startsWith('data:')) {
    return /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(compact);
  }

  try {
    const parsed = new URL(decoded);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isAstNodeSafe(node: csstree.CssNode, warnings: Set<string>, depth = 0): boolean {
  if (depth > 12) {
    warnings.add('Removed deeply nested CSS value.');
    return false;
  }

  if (node.type === 'Raw') {
    warnings.add('Removed unparseable CSS declaration value.');
    return false;
  }

  if (node.type === 'Url') {
    if (!isSafeCssUrl(node.value)) {
      warnings.add('Blocked unsafe url(...) reference in CSS.');
      return false;
    }
    return true;
  }

  if (node.type === 'Function') {
    const fnName = decodeCssEscapes(node.name).toLowerCase();
    if (BLOCKED_FUNCTIONS.has(fnName)) {
      warnings.add(`Blocked unsafe CSS function '${fnName}()'.`);
      return false;
    }

    if (fnName === 'image-set' || fnName === '-webkit-image-set' || fnName === 'src') {
      let allImageSetOk = true;
      node.children.forEach((child: csstree.CssNode) => {
        if (child.type === 'String' && !isSafeCssUrl(child.value)) {
          allImageSetOk = false;
          warnings.add('Blocked unsafe URL inside CSS image function.');
        }
      });
      if (!allImageSetOk) return false;
    }

    let childrenSafe = true;
    node.children.forEach((child: csstree.CssNode) => {
      if (!childrenSafe) return;
      if (fnName === 'var' && child.type === 'Raw') {
        const cleaned = child.value.replace(/^\s*,/, '').trim();
        if (!cleaned) {
          childrenSafe = false;
          warnings.add('Removed unparseable CSS declaration value.');
          return;
        }
        try {
          const parsedFallback = csstree.parse(cleaned, {
            context: 'value',
            parseCustomProperty: true
          });
          if (parsedFallback.type !== 'Value' || !isAstNodeSafe(parsedFallback, warnings, depth + 1)) {
            childrenSafe = false;
          }
        } catch {
          childrenSafe = false;
          warnings.add('Removed unparseable CSS declaration value.');
        }
        return;
      }
      if (!isAstNodeSafe(child, warnings, depth + 1)) {
        childrenSafe = false;
      }
    });
    return childrenSafe;
  }

  const maybeParent = node as { children?: csstree.List<csstree.CssNode> | null };
  if (maybeParent.children) {
    let allSafe = true;
    maybeParent.children.forEach((child: csstree.CssNode) => {
      if (!allSafe) return;
      if (!isAstNodeSafe(child, warnings, depth + 1)) {
        allSafe = false;
      }
    });
    return allSafe;
  }

  return true;
}

function isValueSafe(valueNode: csstree.CssNode, warnings: Set<string>): boolean {
  return isAstNodeSafe(valueNode, warnings, 0);
}

function sanitizeDeclaration(decl: csstree.Declaration, warnings: Set<string>): boolean {
  const rawProp = decl.property.trim();
  const isCustomProp = rawProp.startsWith('--');
  const prop = decodeCssEscapes(rawProp).trim().toLowerCase();
  if (!prop || BLOCKED_PROPERTIES.has(prop)) {
    warnings.add(`Blocked unsafe CSS property '${prop || 'unknown'}'.`);
    return false;
  }

  if (decl.value.type === 'Raw') {
    if (!isCustomProp) {
      warnings.add(`Removed invalid CSS value on '${prop}'.`);
      return false;
    }
    const rawText = decl.value.value.trim();
    if (!rawText) {
      warnings.add(`Removed invalid CSS value on '${prop}'.`);
      return false;
    }
    try {
      const parsed = csstree.parse(rawText, {
        context: 'value',
        parseCustomProperty: true
      });
      if (parsed.type !== 'Value' || !isValueSafe(parsed, warnings)) {
        return false;
      }
      decl.value = parsed;
      return true;
    } catch {
      warnings.add(`Removed invalid CSS value on '${prop}'.`);
      return false;
    }
  }

  if (decl.value.type !== 'Value') {
    warnings.add(`Removed invalid CSS value on '${prop}'.`);
    return false;
  }

  if (prop === 'position') {
    let blockedPosition = false;
    csstree.walk(decl.value, {
      enter(node: csstree.CssNode) {
        if (blockedPosition) return;
        if (node.type === 'Identifier' && decodeCssEscapes(node.name).toLowerCase() === 'fixed') {
          blockedPosition = true;
          warnings.add("Blocked 'position: fixed' to prevent overlays outside your Nook.");
        } else if (node.type === 'Function') {
          const fn = decodeCssEscapes(node.name).toLowerCase();
          if (fn === 'var' || fn === 'env') {
            blockedPosition = true;
            warnings.add("Blocked dynamic 'position' function values to keep overlays scoped inside your Nook.");
          }
        }
      }
    });
    if (blockedPosition) {
      return false;
    }
  }

  return isValueSafe(decl.value, warnings);
}

function isAlreadyScopedSelector(selector: csstree.Selector): boolean {
  const nodes = selector.children.toArray();
  if (nodes.length === 0) return false;
  const first = nodes[0];
  if (first.type !== 'ClassSelector' || first.name !== NOOK_CSS_SCOPE_CLASS) {
    return false;
  }
  const firstComb = nodes.find((n): n is csstree.Combinator => n.type === 'Combinator');
  if (firstComb && (firstComb.name === '+' || firstComb.name === '~')) {
    return false;
  }
  return true;
}

function isRootLevelSelectorNode(node: csstree.CssNode): boolean {
  if (node.type === 'TypeSelector') {
    const lower = decodeCssEscapes(node.name).toLowerCase();
    return lower === 'html' || lower === 'body';
  }
  if (node.type === 'PseudoClassSelector') {
    return decodeCssEscapes(node.name).toLowerCase() === 'root';
  }
  return false;
}

function scopeSelector(selector: csstree.Selector): boolean {
  if (selector.children.isEmpty) return false;

  const firstNode = selector.children.first;
  if (!firstNode) return false;

  // Reject already-scoped selectors that attempt sibling breakout (.nook-user-scope + * or ~ *)
  if (firstNode.type === 'ClassSelector' && firstNode.name === NOOK_CSS_SCOPE_CLASS) {
    return isAlreadyScopedSelector(selector);
  }

  const scopeNode: csstree.ClassSelector = {
    type: 'ClassSelector',
    name: NOOK_CSS_SCOPE_CLASS
  };

  if (isRootLevelSelectorNode(firstNode)) {
    const nodes = selector.children.toArray();
    const firstComb = nodes.find((n): n is csstree.Combinator => n.type === 'Combinator');
    // Check if the selector tries sibling breakout at the root boundary (unless it's before combining into non-root descendants, wait: even html + body escapes to root siblings!)
    if (firstComb && (firstComb.name === '+' || firstComb.name === '~')) {
      return false;
    }

    // Consume leading html / body / :root chain (e.g., `html body`, `html > body`) into one `.nook-user-scope`
    selector.children.shift();
    while (!selector.children.isEmpty) {
      const remaining = selector.children.toArray();
      const next = remaining[0];
      const second = remaining[1];
      if (
        next &&
        next.type === 'Combinator' &&
        (next.name === ' ' || next.name === '>') &&
        second &&
        isRootLevelSelectorNode(second)
      ) {
        selector.children.shift(); // combinator
        selector.children.shift(); // subsequent html/body/:root
        continue;
      }
      break;
    }

    // Re-check first combinator after collapsing root tags (e.g. `html body ~ div`)
    const remainingNodes = selector.children.toArray();
    const nextComb = remainingNodes.find((n): n is csstree.Combinator => n.type === 'Combinator');
    if (nextComb && (nextComb.name === '+' || nextComb.name === '~')) {
      return false;
    }

    selector.children.prependData(scopeNode);
    return true;
  }

  // Prepend `.nook-user-scope ` combinator before selector
  const combinator: csstree.Combinator = {
    type: 'Combinator',
    name: ' '
  };
  selector.children.prependData(combinator);
  selector.children.prependData(scopeNode);
  return true;
}

function sanitizeBlockDeclarations(block: csstree.Block, warnings: Set<string>): boolean {
  const toRemove: csstree.ListItem<csstree.CssNode>[] = [];

  block.children.forEach((node, item) => {
    if (node.type === 'Declaration') {
      if (!sanitizeDeclaration(node, warnings)) {
        toRemove.push(item);
      }
    } else if (node.type === 'Rule') {
      if (!sanitizeRule(node, false, warnings)) {
        toRemove.push(item);
      }
    } else if (node.type === 'Atrule') {
      if (!sanitizeAtrule(node, warnings)) {
        toRemove.push(item);
      }
    } else {
      toRemove.push(item);
    }
  });

  for (const item of toRemove) {
    block.children.remove(item);
  }

  return !block.children.isEmpty;
}

function sanitizeRule(rule: csstree.Rule, insideKeyframes: boolean, warnings: Set<string>): boolean {
  if (rule.prelude.type !== 'SelectorList') {
    warnings.add('Removed rule with invalid or unsafe selector syntax.');
    return false;
  }

  if (!insideKeyframes) {
    const badSelectors: csstree.ListItem<csstree.CssNode>[] = [];
    rule.prelude.children.forEach((selNode, item) => {
      if (selNode.type !== 'Selector' || !scopeSelector(selNode)) {
        badSelectors.push(item);
      }
    });
    for (const item of badSelectors) {
      rule.prelude.children.remove(item);
    }
    if (rule.prelude.children.isEmpty) {
      return false;
    }
  }

  return sanitizeBlockDeclarations(rule.block, warnings);
}

function isAtrulePreludeSafe(prelude: csstree.AtrulePrelude | csstree.Raw | null, warnings: Set<string>): boolean {
  if (!prelude) return true;
  if (prelude.type === 'Raw') {
    warnings.add('Removed at-rule with unparseable prelude.');
    return false;
  }
  let safe = true;
  csstree.walk(prelude, {
    enter(node: csstree.CssNode) {
      if (!safe) return;
      if (node.type === 'Raw' || node.type === 'Url') {
        safe = false;
        warnings.add('Blocked unsafe URL or syntax inside CSS at-rule prelude.');
      } else if (node.type === 'Function') {
        const fnName = decodeCssEscapes(node.name).toLowerCase();
        if (BLOCKED_FUNCTIONS.has(fnName)) {
          safe = false;
          warnings.add(`Blocked unsafe CSS function '${fnName}()' in at-rule.`);
        }
      }
    }
  });
  return safe;
}

function sanitizeAtrule(atrule: csstree.Atrule, warnings: Set<string>): boolean {
  const name = decodeCssEscapes(atrule.name).trim().toLowerCase();
  if (!ALLOWED_ATRULES.has(name)) {
    warnings.add(`Blocked disallowed CSS at-rule '@${name}'.`);
    return false;
  }

  if (!isAtrulePreludeSafe(atrule.prelude, warnings)) {
    return false;
  }

  if (!atrule.block) {
    return false;
  }

  const insideKeyframes = KEYFRAMES_ATRULES.has(name);
  const toRemove: csstree.ListItem<csstree.CssNode>[] = [];

  atrule.block.children.forEach((child, item) => {
    if (child.type === 'Rule') {
      if (!sanitizeRule(child, insideKeyframes, warnings)) {
        toRemove.push(item);
      }
    } else if (!insideKeyframes && child.type === 'Atrule') {
      if (!sanitizeAtrule(child, warnings)) {
        toRemove.push(item);
      }
    } else if (!insideKeyframes && child.type === 'Declaration') {
      if (!sanitizeDeclaration(child, warnings)) {
        toRemove.push(item);
      }
    } else {
      toRemove.push(item);
    }
  });

  for (const item of toRemove) {
    atrule.block.children.remove(item);
  }

  return !atrule.block.children.isEmpty;
}

/**
 * AST-parses, filters, and scopes user custom CSS under `.nook-user-scope` using css-tree.
 * Neutralizes @import / escape bypasses, unsafe url(...) schemes, legacy script expressions,
 * and `position: fixed` overlays while preserving expressive custom Nook styling.
 */
export function sandboxCustomCss(rawCss: string): { css: string; warnings: string[] } {
  if (!rawCss || typeof rawCss !== 'string') {
    return { css: '', warnings: [] };
  }

  const warnings = new Set<string>();
  let source = rawCss;
  if (source.length > MAX_CSS_LENGTH) {
    source = source.slice(0, MAX_CSS_LENGTH);
    warnings.add(`Custom CSS was truncated to ${MAX_CSS_LENGTH} characters.`);
  }

  // Strip raw HTML tag breakouts before AST parsing, repeating until none remain. The pattern also
  // matches an unterminated tag at the end of the input, so every pass makes progress (the previous
  // loop spun forever on CSS containing "<script" without a closing ">"), and it has no ambiguous
  // quantifiers, so it runs in linear time.
  for (;;) {
    const stripped = source.replace(/<\s*(?:\/\s*)?(?:style|script)[^>]*(?:>|$)/gi, '');
    if (stripped === source) break;
    source = stripped;
    warnings.add('Stripped embedded HTML tags from CSS.');
  }

  let ast: csstree.CssNode;
  try {
    ast = csstree.parse(source, {
      parseAtrulePrelude: true,
      parseRulePrelude: true,
      parseValue: true,
      parseCustomProperty: true,
      onParseError: () => {
        warnings.add('Some invalid CSS syntax could not be parsed and was skipped.');
      }
    });
  } catch {
    return { css: '', warnings: ['Custom CSS could not be parsed.'] };
  }

  if (ast.type !== 'StyleSheet') {
    return { css: '', warnings: ['Invalid CSS stylesheet structure.'] };
  }

  const toRemove: csstree.ListItem<csstree.CssNode>[] = [];
  ast.children.forEach((node, item) => {
    if (node.type === 'Atrule') {
      if (!sanitizeAtrule(node, warnings)) {
        toRemove.push(item);
      }
    } else if (node.type === 'Rule') {
      if (!sanitizeRule(node, false, warnings)) {
        toRemove.push(item);
      }
    } else {
      toRemove.push(item);
    }
  });

  for (const item of toRemove) {
    ast.children.remove(item);
  }

  let generated = csstree.generate(ast);
  while (/<\s*\/\s*style/i.test(generated)) {
    generated = generated.replace(/<\s*\/\s*style/gi, '');
  }
  generated = generated.replace(/</g, '\\3c ');

  return {
    css: generated,
    warnings: Array.from(warnings)
  };
}

/**
 * AST-sanitizes inline `style="..."` declaration lists for Custom HTML Nook cards.
 */
export function sanitizeInlineStyleDeclarations(rawStyle: string): string {
  if (!rawStyle || typeof rawStyle !== 'string') return '';
  const warnings = new Set<string>();

  let ast: csstree.CssNode;
  try {
    ast = csstree.parse(rawStyle, {
      context: 'declarationList',
      parseValue: true,
      parseCustomProperty: true
    });
  } catch {
    return '';
  }

  if (ast.type !== 'DeclarationList') return '';

  const toRemove: csstree.ListItem<csstree.CssNode>[] = [];
  ast.children.forEach((node, item) => {
    if (node.type !== 'Declaration' || !sanitizeDeclaration(node, warnings)) {
      toRemove.push(item);
    }
  });

  for (const item of toRemove) {
    ast.children.remove(item);
  }

  return csstree.generate(ast).replace(/</g, '\\3c ');
}
