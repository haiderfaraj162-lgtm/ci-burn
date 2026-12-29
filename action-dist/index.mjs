// src/types.ts
var ALL_RULE_IDS = [
  "CB001",
  "CB002",
  "CB003",
  "CB004",
  "CB005",
  "CB006",
  "CB007",
  "CB008",
  "CB009",
  "CB010",
  "CB011",
  "CB012",
  "CB013",
  "CB014",
  "CB015"
];

// src/parser.ts
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case MAP:
      case SEQ:
        return true;
    }
  return false;
}
function isNode(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case ALIAS:
      case MAP:
      case SCALAR:
      case SEQ:
        return true;
    }
  return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

// node_modules/yaml/browser/dist/visit.js
var BREAK = /* @__PURE__ */ Symbol("break visit");
var SKIP = /* @__PURE__ */ Symbol("skip children");
var REMOVE = /* @__PURE__ */ Symbol("remove node");
function visit(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    visit_(null, node, visitor_, Object.freeze([]));
}
visit.BREAK = BREAK;
visit.SKIP = SKIP;
visit.REMOVE = REMOVE;
function visit_(key, node, visitor, path9) {
  const ctrl = callVisitor(key, node, visitor, path9);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path9, ctrl);
    return visit_(key, ctrl, visitor, path9);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path9 = Object.freeze(path9.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = visit_(i, node.items[i], visitor, path9);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path9 = Object.freeze(path9.concat(node));
      const ck = visit_("key", node.key, visitor, path9);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = visit_("value", node.value, visitor, path9);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
async function visitAsync(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    await visitAsync_(null, node, visitor_, Object.freeze([]));
}
visitAsync.BREAK = BREAK;
visitAsync.SKIP = SKIP;
visitAsync.REMOVE = REMOVE;
async function visitAsync_(key, node, visitor, path9) {
  const ctrl = await callVisitor(key, node, visitor, path9);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path9, ctrl);
    return visitAsync_(key, ctrl, visitor, path9);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path9 = Object.freeze(path9.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = await visitAsync_(i, node.items[i], visitor, path9);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path9 = Object.freeze(path9.concat(node));
      const ck = await visitAsync_("key", node.key, visitor, path9);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = await visitAsync_("value", node.value, visitor, path9);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
function initVisitor(visitor) {
  if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
    return Object.assign({
      Alias: visitor.Node,
      Map: visitor.Node,
      Scalar: visitor.Node,
      Seq: visitor.Node
    }, visitor.Value && {
      Map: visitor.Value,
      Scalar: visitor.Value,
      Seq: visitor.Value
    }, visitor.Collection && {
      Map: visitor.Collection,
      Seq: visitor.Collection
    }, visitor);
  }
  return visitor;
}
function callVisitor(key, node, visitor, path9) {
  if (typeof visitor === "function")
    return visitor(key, node, path9);
  if (isMap(node))
    return visitor.Map?.(key, node, path9);
  if (isSeq(node))
    return visitor.Seq?.(key, node, path9);
  if (isPair(node))
    return visitor.Pair?.(key, node, path9);
  if (isScalar(node))
    return visitor.Scalar?.(key, node, path9);
  if (isAlias(node))
    return visitor.Alias?.(key, node, path9);
  return void 0;
}
function replaceNode(key, path9, node) {
  const parent = path9[path9.length - 1];
  if (isCollection(parent)) {
    parent.items[key] = node;
  } else if (isPair(parent)) {
    if (key === "key")
      parent.key = node;
    else
      parent.value = node;
  } else if (isDocument(parent)) {
    parent.contents = node;
  } else {
    const pt = isAlias(parent) ? "alias" : "scalar";
    throw new Error(`Cannot replace node with ${pt} parent`);
  }
}

// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
  "!": "%21",
  ",": "%2C",
  "[": "%5B",
  "]": "%5D",
  "{": "%7B",
  "}": "%7D"
};
var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class _Directives {
  constructor(yaml, tags) {
    this.docStart = null;
    this.docEnd = false;
    this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
    this.tags = Object.assign({}, _Directives.defaultTags, tags);
  }
  clone() {
    const copy = new _Directives(this.yaml, this.tags);
    copy.docStart = this.docStart;
    return copy;
  }
  /**
   * During parsing, get a Directives instance for the current document and
   * update the stream state according to the current version's spec.
   */
  atDocument() {
    const res = new _Directives(this.yaml, this.tags);
    switch (this.yaml.version) {
      case "1.1":
        this.atNextDocument = true;
        break;
      case "1.2":
        this.atNextDocument = false;
        this.yaml = {
          explicit: _Directives.defaultYaml.explicit,
          version: "1.2"
        };
        this.tags = Object.assign({}, _Directives.defaultTags);
        break;
    }
    return res;
  }
  /**
   * @param onError - May be called even if the action was successful
   * @returns `true` on success
   */
  add(line, onError) {
    if (this.atNextDocument) {
      this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
      this.tags = Object.assign({}, _Directives.defaultTags);
      this.atNextDocument = false;
    }
    const parts = line.trim().split(/[ \t]+/);
    const name = parts.shift();
    switch (name) {
      case "%TAG": {
        if (parts.length !== 2) {
          onError(0, "%TAG directive should contain exactly two parts");
          if (parts.length < 2)
            return false;
        }
        const [handle, prefix] = parts;
        this.tags[handle] = prefix;
        return true;
      }
      case "%YAML": {
        this.yaml.explicit = true;
        if (parts.length !== 1) {
          onError(0, "%YAML directive should contain exactly one part");
          return false;
        }
        const [version] = parts;
        if (version === "1.1" || version === "1.2") {
          this.yaml.version = version;
          return true;
        } else {
          const isValid = /^\d+\.\d+$/.test(version);
          onError(6, `Unsupported YAML version ${version}`, isValid);
          return false;
        }
      }
      default:
        onError(0, `Unknown directive ${name}`, true);
        return false;
    }
  }
  /**
   * Resolves a tag, matching handles to those defined in %TAG directives.
   *
   * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
   *   `'!local'` tag, or `null` if unresolvable.
   */
  tagName(source, onError) {
    if (source === "!")
      return "!";
    if (source[0] !== "!") {
      onError(`Not a valid tag: ${source}`);
      return null;
    }
    if (source[1] === "<") {
      const verbatim = source.slice(2, -1);
      if (verbatim === "!" || verbatim === "!!") {
        onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
        return null;
      }
      if (source[source.length - 1] !== ">")
        onError("Verbatim tags must end with a >");
      return verbatim;
    }
    const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
    if (!suffix)
      onError(`The ${source} tag has no suffix`);
    const prefix = this.tags[handle];
    if (prefix) {
      try {
        return prefix + decodeURIComponent(suffix);
      } catch (error) {
        onError(String(error));
        return null;
      }
    }
    if (handle === "!")
      return source;
    onError(`Could not resolve tag: ${source}`);
    return null;
  }
  /**
   * Given a fully resolved tag, returns its printable string form,
   * taking into account current tag prefixes and defaults.
   */
  tagString(tag) {
    for (const [handle, prefix] of Object.entries(this.tags)) {
      if (tag.startsWith(prefix))
        return handle + escapeTagName(tag.substring(prefix.length));
    }
    return tag[0] === "!" ? tag : `!<${tag}>`;
  }
  toString(doc) {
    const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
    const tagEntries = Object.entries(this.tags);
    let tagNames;
    if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
      const tags = {};
      visit(doc.contents, (_key, node) => {
        if (isNode(node) && node.tag)
          tags[node.tag] = true;
      });
      tagNames = Object.keys(tags);
    } else
      tagNames = [];
    for (const [handle, prefix] of tagEntries) {
      if (handle === "!!" && prefix === "tag:yaml.org,2002:")
        continue;
      if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
        lines.push(`%TAG ${handle} ${prefix}`);
    }
    return lines.join("\n");
  }
};
Directives.defaultYaml = { explicit: false, version: "1.2" };
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

// node_modules/yaml/browser/dist/doc/anchors.js
function anchorIsValid(anchor) {
  if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
    const sa = JSON.stringify(anchor);
    const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
    throw new Error(msg);
  }
  return true;
}
function anchorNames(root) {
  const anchors = /* @__PURE__ */ new Set();
  visit(root, {
    Value(_key, node) {
      if (node.anchor)
        anchors.add(node.anchor);
    }
  });
  return anchors;
}
function findNewAnchor(prefix, exclude) {
  for (let i = 1; true; ++i) {
    const name = `${prefix}${i}`;
    if (!exclude.has(name))
      return name;
  }
}
function createNodeAnchors(doc, prefix) {
  const aliasObjects = [];
  const sourceObjects = /* @__PURE__ */ new Map();
  let prevAnchors = null;
  return {
    onAnchor: (source) => {
      aliasObjects.push(source);
      prevAnchors ?? (prevAnchors = anchorNames(doc));
      const anchor = findNewAnchor(prefix, prevAnchors);
      prevAnchors.add(anchor);
      return anchor;
    },
    /**
     * With circular references, the source node is only resolved after all
     * of its child nodes are. This is why anchors are set only after all of
     * the nodes have been created.
     */
    setAnchors: () => {
      for (const source of aliasObjects) {
        const ref = sourceObjects.get(source);
        if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
          ref.node.anchor = ref.anchor;
        } else {
          const error = new Error("Failed to resolve repeated object (this should not happen)");
          error.source = source;
          throw error;
        }
      }
    },
    sourceObjects
  };
}

// node_modules/yaml/browser/dist/doc/applyReviver.js
function applyReviver(reviver, obj, key, val) {
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (let i = 0, len = val.length; i < len; ++i) {
        const v0 = val[i];
        const v1 = applyReviver(reviver, val, String(i), v0);
        if (v1 === void 0)
          delete val[i];
        else if (v1 !== v0)
          val[i] = v1;
      }
    } else if (val instanceof Map) {
      for (const k of Array.from(val.keys())) {
        const v0 = val.get(k);
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          val.delete(k);
        else if (v1 !== v0)
          val.set(k, v1);
      }
    } else if (val instanceof Set) {
      for (const v0 of Array.from(val)) {
        const v1 = applyReviver(reviver, val, v0, v0);
        if (v1 === void 0)
          val.delete(v0);
        else if (v1 !== v0) {
          val.delete(v0);
          val.add(v1);
        }
      }
    } else {
      for (const [k, v0] of Object.entries(val)) {
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          delete val[k];
        else if (v1 !== v0)
          val[k] = v1;
      }
    }
  }
  return reviver.call(obj, key, val);
}

// node_modules/yaml/browser/dist/nodes/toJS.js
function toJS(value, arg, ctx) {
  if (Array.isArray(value))
    return value.map((v, i) => toJS(v, String(i), ctx));
  if (value && typeof value.toJSON === "function") {
    if (!ctx || !hasAnchor(value))
      return value.toJSON(arg, ctx);
    const data = { aliasCount: 0, count: 1, res: void 0 };
    ctx.anchors.set(value, data);
    ctx.onCreate = (res2) => {
      data.res = res2;
      delete ctx.onCreate;
    };
    const res = value.toJSON(arg, ctx);
    if (ctx.onCreate)
      ctx.onCreate(res);
    return res;
  }
  if (typeof value === "bigint" && !ctx?.keep)
    return Number(value);
  return value;
}

// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
  constructor(type) {
    Object.defineProperty(this, NODE_TYPE, { value: type });
  }
  /** Create a copy of this node.  */
  clone() {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** A plain JavaScript representation of this node. */
  toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    if (!isDocument(doc))
      throw new TypeError("A document argument is required");
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc,
      keep: true,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this, "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
};

// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
  constructor(source) {
    super(ALIAS);
    this.source = source;
    Object.defineProperty(this, "tag", {
      set() {
        throw new Error("Alias nodes cannot have tags");
      }
    });
  }
  /**
   * Resolve the value of this alias within `doc`, finding the last
   * instance of the `source` anchor before this node.
   */
  resolve(doc, ctx) {
    if (ctx?.maxAliasCount === 0)
      throw new ReferenceError("Alias resolution is disabled");
    let nodes;
    if (ctx?.aliasResolveCache) {
      nodes = ctx.aliasResolveCache;
    } else {
      nodes = [];
      visit(doc, {
        Node: (_key, node) => {
          if (isAlias(node) || hasAnchor(node))
            nodes.push(node);
        }
      });
      if (ctx)
        ctx.aliasResolveCache = nodes;
    }
    let found = void 0;
    for (const node of nodes) {
      if (node === this)
        break;
      if (node.anchor === this.source)
        found = node;
    }
    if (found && ctx) {
      const { anchors, doc: doc2, maxAliasCount } = ctx;
      let data = anchors.get(found);
      if (!data) {
        toJS(found, null, ctx);
        data = anchors.get(found);
      }
      if (data?.res === void 0) {
        const msg = "This should not happen: Alias anchor was not resolved?";
        throw new ReferenceError(msg);
      }
      if (maxAliasCount >= 0) {
        data.count += 1;
        if (data.aliasCount === 0)
          data.aliasCount = getAliasCount(doc2, found, anchors);
        if (data.count * data.aliasCount > maxAliasCount) {
          const msg = "Excessive alias count indicates a resource exhaustion attack";
          throw new ReferenceError(msg);
        }
      }
    }
    return found;
  }
  toJSON(_arg, ctx) {
    if (!ctx)
      return { source: this.source };
    const source = this.resolve(ctx.doc, ctx);
    if (!source) {
      const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
      throw new ReferenceError(msg);
    }
    return ctx.anchors.get(source).res;
  }
  toString(ctx, _onComment, _onChompKeep) {
    const src = `*${this.source}`;
    if (ctx) {
      anchorIsValid(this.source);
      if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new Error(msg);
      }
      if (ctx.implicitKey)
        return `${src} `;
    }
    return src;
  }
};
function getAliasCount(doc, node, anchors) {
  if (isAlias(node)) {
    const source = node.resolve(doc);
    const anchor = anchors && source && anchors.get(source);
    return anchor ? anchor.count * anchor.aliasCount : 0;
  } else if (isCollection(node)) {
    let count = 0;
    for (const item of node.items) {
      const c = getAliasCount(doc, item, anchors);
      if (c > count)
        count = c;
    }
    return count;
  } else if (isPair(node)) {
    const kc = getAliasCount(doc, node.key, anchors);
    const vc = getAliasCount(doc, node.value, anchors);
    return Math.max(kc, vc);
  }
  return 1;
}

// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
  constructor(value) {
    super(SCALAR);
    this.value = value;
  }
  toJSON(arg, ctx) {
    return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
  }
  toString() {
    return String(this.value);
  }
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
  if (tagName) {
    const match = tags.filter((t) => t.tag === tagName);
    const tagObj = match.find((t) => !t.format) ?? match[0];
    if (!tagObj)
      throw new Error(`Tag ${tagName} not found`);
    return tagObj;
  }
  return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
  if (isDocument(value))
    value = value.contents;
  if (isNode(value))
    return value;
  if (isPair(value)) {
    const map2 = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
    map2.items.push(value);
    return map2;
  }
  if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
    value = value.valueOf();
  }
  const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
  let ref = void 0;
  if (aliasDuplicateObjects && value && typeof value === "object") {
    ref = sourceObjects.get(value);
    if (ref) {
      ref.anchor ?? (ref.anchor = onAnchor(value));
      return new Alias(ref.anchor);
    } else {
      ref = { anchor: null, node: null };
      sourceObjects.set(value, ref);
    }
  }
  if (tagName?.startsWith("!!"))
    tagName = defaultTagPrefix + tagName.slice(2);
  let tagObj = findTagObject(value, tagName, schema4.tags);
  if (!tagObj) {
    if (value && typeof value.toJSON === "function") {
      value = value.toJSON();
    }
    if (!value || typeof value !== "object") {
      const node2 = new Scalar(value);
      if (ref)
        ref.node = node2;
      return node2;
    }
    tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
  }
  if (onTagObj) {
    onTagObj(tagObj);
    delete ctx.onTagObj;
  }
  const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
  if (tagName)
    node.tag = tagName;
  else if (!tagObj.default)
    node.tag = tagObj.tag;
  if (ref)
    ref.node = node;
  return node;
}

// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema4, path9, value) {
  let v = value;
  for (let i = path9.length - 1; i >= 0; --i) {
    const k = path9[i];
    if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
      const a = [];
      a[k] = v;
      v = a;
    } else {
      v = /* @__PURE__ */ new Map([[k, v]]);
    }
  }
  return createNode(v, void 0, {
    aliasDuplicateObjects: false,
    keepUndefined: false,
    onAnchor: () => {
      throw new Error("This should not happen, please report a bug.");
    },
    schema: schema4,
    sourceObjects: /* @__PURE__ */ new Map()
  });
}
var isEmptyPath = (path9) => path9 == null || typeof path9 === "object" && !!path9[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
  constructor(type, schema4) {
    super(type);
    Object.defineProperty(this, "schema", {
      value: schema4,
      configurable: true,
      enumerable: false,
      writable: true
    });
  }
  /**
   * Create a copy of this collection.
   *
   * @param schema - If defined, overwrites the original's schema
   */
  clone(schema4) {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (schema4)
      copy.schema = schema4;
    copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema4) : it);
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /**
   * Adds a value to the collection. For `!!map` and `!!omap` the value must
   * be a Pair instance or a `{ key, value }` object, which may not have a key
   * that already exists in the map.
   */
  addIn(path9, value) {
    if (isEmptyPath(path9))
      this.add(value);
    else {
      const [key, ...rest] = path9;
      const node = this.get(key, true);
      if (isCollection(node))
        node.addIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
  /**
   * Removes a value from the collection.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path9) {
    const [key, ...rest] = path9;
    if (rest.length === 0)
      return this.delete(key);
    const node = this.get(key, true);
    if (isCollection(node))
      return node.deleteIn(rest);
    else
      throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path9, keepScalar) {
    const [key, ...rest] = path9;
    const node = this.get(key, true);
    if (rest.length === 0)
      return !keepScalar && isScalar(node) ? node.value : node;
    else
      return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
  }
  hasAllNullValues(allowScalar) {
    return this.items.every((node) => {
      if (!isPair(node))
        return false;
      const n = node.value;
      return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
    });
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   */
  hasIn(path9) {
    const [key, ...rest] = path9;
    if (rest.length === 0)
      return this.has(key);
    const node = this.get(key, true);
    return isCollection(node) ? node.hasIn(rest) : false;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path9, value) {
    const [key, ...rest] = path9;
    if (rest.length === 0) {
      this.set(key, value);
    } else {
      const node = this.get(key, true);
      if (isCollection(node))
        node.setIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyComment.js
var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
  if (/^\n+$/.test(comment))
    return comment.substring(1);
  return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;

// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
  if (!lineWidth || lineWidth < 0)
    return text;
  if (lineWidth < minContentWidth)
    minContentWidth = 0;
  const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
  if (text.length <= endStep)
    return text;
  const folds = [];
  const escapedFolds = {};
  let end = lineWidth - indent.length;
  if (typeof indentAtStart === "number") {
    if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
      folds.push(0);
    else
      end = lineWidth - indentAtStart;
  }
  let split = void 0;
  let prev = void 0;
  let overflow = false;
  let i = -1;
  let escStart = -1;
  let escEnd = -1;
  if (mode === FOLD_BLOCK) {
    i = consumeMoreIndentedLines(text, i, indent.length);
    if (i !== -1)
      end = i + endStep;
  }
  for (let ch; ch = text[i += 1]; ) {
    if (mode === FOLD_QUOTED && ch === "\\") {
      escStart = i;
      switch (text[i + 1]) {
        case "x":
          i += 3;
          break;
        case "u":
          i += 5;
          break;
        case "U":
          i += 9;
          break;
        default:
          i += 1;
      }
      escEnd = i;
    }
    if (ch === "\n") {
      if (mode === FOLD_BLOCK)
        i = consumeMoreIndentedLines(text, i, indent.length);
      end = i + indent.length + endStep;
      split = void 0;
    } else {
      if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
        const next = text[i + 1];
        if (next && next !== " " && next !== "\n" && next !== "	")
          split = i;
      }
      if (i >= end) {
        if (split) {
          folds.push(split);
          end = split + endStep;
          split = void 0;
        } else if (mode === FOLD_QUOTED) {
          while (prev === " " || prev === "	") {
            prev = ch;
            ch = text[i += 1];
            overflow = true;
          }
          const j = i > escEnd + 1 ? i - 2 : escStart - 1;
          if (escapedFolds[j])
            return text;
          folds.push(j);
          escapedFolds[j] = true;
          end = j + endStep;
          split = void 0;
        } else {
          overflow = true;
        }
      }
    }
    prev = ch;
  }
  if (overflow && onOverflow)
    onOverflow();
  if (folds.length === 0)
    return text;
  if (onFold)
    onFold();
  let res = text.slice(0, folds[0]);
  for (let i2 = 0; i2 < folds.length; ++i2) {
    const fold = folds[i2];
    const end2 = folds[i2 + 1] || text.length;
    if (fold === 0)
      res = `
${indent}${text.slice(0, end2)}`;
    else {
      if (mode === FOLD_QUOTED && escapedFolds[fold])
        res += `${text[fold]}\\`;
      res += `
${indent}${text.slice(fold + 1, end2)}`;
    }
  }
  return res;
}
function consumeMoreIndentedLines(text, i, indent) {
  let end = i;
  let start = i + 1;
  let ch = text[start];
  while (ch === " " || ch === "	") {
    if (i < start + indent) {
      ch = text[++i];
    } else {
      do {
        ch = text[++i];
      } while (ch && ch !== "\n");
      end = i;
      start = i + 1;
      ch = text[start];
    }
  }
  return end;
}

// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock2) => ({
  indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
  lineWidth: ctx.options.lineWidth,
  minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
  if (!lineWidth || lineWidth < 0)
    return false;
  const limit = lineWidth - indentLength;
  const strLen = str.length;
  if (strLen <= limit)
    return false;
  for (let i = 0, start = 0; i < strLen; ++i) {
    if (str[i] === "\n") {
      if (i - start > limit)
        return true;
      start = i + 1;
      if (strLen - start <= limit)
        return false;
    }
  }
  return true;
}
function doubleQuotedString(value, ctx) {
  const json = JSON.stringify(value);
  if (ctx.options.doubleQuotedAsJSON)
    return json;
  const { implicitKey } = ctx;
  const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  let str = "";
  let start = 0;
  for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
    if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
      str += json.slice(start, i) + "\\ ";
      i += 1;
      start = i;
      ch = "\\";
    }
    if (ch === "\\")
      switch (json[i + 1]) {
        case "u":
          {
            str += json.slice(start, i);
            const code = json.substr(i + 2, 4);
            switch (code) {
              case "0000":
                str += "\\0";
                break;
              case "0007":
                str += "\\a";
                break;
              case "000b":
                str += "\\v";
                break;
              case "001b":
                str += "\\e";
                break;
              case "0085":
                str += "\\N";
                break;
              case "00a0":
                str += "\\_";
                break;
              case "2028":
                str += "\\L";
                break;
              case "2029":
                str += "\\P";
                break;
              default:
                if (code.substr(0, 2) === "00")
                  str += "\\x" + code.substr(2);
                else
                  str += json.substr(i, 6);
            }
            i += 5;
            start = i + 1;
          }
          break;
        case "n":
          if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
            i += 1;
          } else {
            str += json.slice(start, i) + "\n\n";
            while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
              str += "\n";
              i += 2;
            }
            str += indent;
            if (json[i + 2] === " ")
              str += "\\";
            i += 1;
            start = i + 1;
          }
          break;
        default:
          i += 1;
      }
  }
  str = start ? str + json.slice(start) : json;
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
  if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
    return doubleQuotedString(value, ctx);
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
  return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
  const { singleQuote } = ctx.options;
  let qs;
  if (singleQuote === false)
    qs = doubleQuotedString;
  else {
    const hasDouble = value.includes('"');
    const hasSingle = value.includes("'");
    if (hasDouble && !hasSingle)
      qs = singleQuotedString;
    else if (hasSingle && !hasDouble)
      qs = doubleQuotedString;
    else
      qs = singleQuote ? singleQuotedString : doubleQuotedString;
  }
  return qs(value, ctx);
}
var blockEndNewlines;
try {
  blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
  blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
  const { blockQuote, commentString, lineWidth } = ctx.options;
  if (!blockQuote || /\n[\t ]+$/.test(value)) {
    return quotedString(value, ctx);
  }
  const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
  const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
  if (!value)
    return literal ? "|\n" : ">\n";
  let chomp;
  let endStart;
  for (endStart = value.length; endStart > 0; --endStart) {
    const ch = value[endStart - 1];
    if (ch !== "\n" && ch !== "	" && ch !== " ")
      break;
  }
  let end = value.substring(endStart);
  const endNlPos = end.indexOf("\n");
  if (endNlPos === -1) {
    chomp = "-";
  } else if (value === end || endNlPos !== end.length - 1) {
    chomp = "+";
    if (onChompKeep)
      onChompKeep();
  } else {
    chomp = "";
  }
  if (end) {
    value = value.slice(0, -end.length);
    if (end[end.length - 1] === "\n")
      end = end.slice(0, -1);
    end = end.replace(blockEndNewlines, `$&${indent}`);
  }
  let startWithSpace = false;
  let startEnd;
  let startNlPos = -1;
  for (startEnd = 0; startEnd < value.length; ++startEnd) {
    const ch = value[startEnd];
    if (ch === " ")
      startWithSpace = true;
    else if (ch === "\n")
      startNlPos = startEnd;
    else
      break;
  }
  let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
  if (start) {
    value = value.substring(start.length);
    start = start.replace(/\n+/g, `$&${indent}`);
  }
  const indentSize = indent ? "2" : "1";
  let header = (startWithSpace ? indentSize : "") + chomp;
  if (comment) {
    header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
    if (onComment)
      onComment();
  }
  if (!literal) {
    const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
    let literalFallback = false;
    const foldOptions = getFoldOptions(ctx, true);
    if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
      foldOptions.onOverflow = () => {
        literalFallback = true;
      };
    }
    const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
    if (!literalFallback)
      return `>${header}
${indent}${body}`;
  }
  value = value.replace(/\n+/g, `$&${indent}`);
  return `|${header}
${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
  const { type, value } = item;
  const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
  if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
    return quotedString(value, ctx);
  }
  if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
    return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
  }
  if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
    return blockString(item, ctx, onComment, onChompKeep);
  }
  if (containsDocumentMarker(value)) {
    if (indent === "") {
      ctx.forceBlockIndent = true;
      return blockString(item, ctx, onComment, onChompKeep);
    } else if (implicitKey && indent === indentStep) {
      return quotedString(value, ctx);
    }
  }
  const str = value.replace(/\n+/g, `$&
${indent}`);
  if (actualString) {
    const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
    const { compat, tags } = ctx.doc.schema;
    if (tags.some(test) || compat?.some(test))
      return quotedString(value, ctx);
  }
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
  const { implicitKey, inFlow } = ctx;
  const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
  let { type } = item;
  if (type !== Scalar.QUOTE_DOUBLE) {
    if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
      type = Scalar.QUOTE_DOUBLE;
  }
  const _stringify = (_type) => {
    switch (_type) {
      case Scalar.BLOCK_FOLDED:
      case Scalar.BLOCK_LITERAL:
        return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
      case Scalar.QUOTE_DOUBLE:
        return doubleQuotedString(ss.value, ctx);
      case Scalar.QUOTE_SINGLE:
        return singleQuotedString(ss.value, ctx);
      case Scalar.PLAIN:
        return plainString(ss, ctx, onComment, onChompKeep);
      default:
        return null;
    }
  };
  let res = _stringify(type);
  if (res === null) {
    const { defaultKeyType, defaultStringType } = ctx.options;
    const t = implicitKey && defaultKeyType || defaultStringType;
    res = _stringify(t);
    if (res === null)
      throw new Error(`Unsupported default string type ${t}`);
  }
  return res;
}

// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
  const opt = Object.assign({
    blockQuote: true,
    commentString: stringifyComment,
    defaultKeyType: null,
    defaultStringType: "PLAIN",
    directives: null,
    doubleQuotedAsJSON: false,
    doubleQuotedMinMultiLineLength: 40,
    falseStr: "false",
    flowCollectionPadding: true,
    indentSeq: true,
    lineWidth: 80,
    minContentWidth: 20,
    nullStr: "null",
    simpleKeys: false,
    singleQuote: null,
    trailingComma: false,
    trueStr: "true",
    verifyAliasOrder: true
  }, doc.schema.toStringOptions, options);
  let inFlow;
  switch (opt.collectionStyle) {
    case "block":
      inFlow = false;
      break;
    case "flow":
      inFlow = true;
      break;
    default:
      inFlow = null;
  }
  return {
    anchors: /* @__PURE__ */ new Set(),
    doc,
    flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
    indent: "",
    indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
    inFlow,
    options: opt
  };
}
function getTagObject(tags, item) {
  if (item.tag) {
    const match = tags.filter((t) => t.tag === item.tag);
    if (match.length > 0)
      return match.find((t) => t.format === item.format) ?? match[0];
  }
  let tagObj = void 0;
  let obj;
  if (isScalar(item)) {
    obj = item.value;
    let match = tags.filter((t) => t.identify?.(obj));
    if (match.length > 1) {
      const testMatch = match.filter((t) => t.test);
      if (testMatch.length > 0)
        match = testMatch;
    }
    tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
  } else {
    obj = item;
    tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
  }
  if (!tagObj) {
    const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
    throw new Error(`Tag not resolved for ${name} value`);
  }
  return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
  if (!doc.directives)
    return "";
  const props = [];
  const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
  if (anchor && anchorIsValid(anchor)) {
    anchors.add(anchor);
    props.push(`&${anchor}`);
  }
  const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
  if (tag)
    props.push(doc.directives.tagString(tag));
  return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
  if (isPair(item))
    return item.toString(ctx, onComment, onChompKeep);
  if (isAlias(item)) {
    if (ctx.doc.directives)
      return item.toString(ctx);
    if (ctx.resolvedAliases?.has(item)) {
      throw new TypeError(`Cannot stringify circular structure without alias nodes`);
    } else {
      if (ctx.resolvedAliases)
        ctx.resolvedAliases.add(item);
      else
        ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
      item = item.resolve(ctx.doc);
    }
  }
  let tagObj = void 0;
  const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
  tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
  const props = stringifyProps(node, tagObj, ctx);
  if (props.length > 0)
    ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
  const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
  if (!props)
    return str;
  return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
}

// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
  const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
  let keyComment = isNode(key) && key.comment || null;
  if (simpleKeys) {
    if (keyComment) {
      throw new Error("With simple keys, key nodes cannot have comments");
    }
    if (isCollection(key) || !isNode(key) && typeof key === "object") {
      const msg = "With simple keys, collection cannot be used as a key value";
      throw new Error(msg);
    }
  }
  let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
  ctx = Object.assign({}, ctx, {
    allNullValues: false,
    implicitKey: !explicitKey && (simpleKeys || !allNullValues),
    indent: indent + indentStep
  });
  let keyCommentDone = false;
  let chompKeep = false;
  let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
  if (!explicitKey && !ctx.inFlow && str.length > 1024) {
    if (simpleKeys)
      throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
    explicitKey = true;
  }
  if (ctx.inFlow) {
    if (allNullValues || value == null) {
      if (keyCommentDone && onComment)
        onComment();
      return str === "" ? "?" : explicitKey ? `? ${str}` : str;
    }
  } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
    str = `? ${str}`;
    if (keyComment && !keyCommentDone) {
      str += lineComment(str, ctx.indent, commentString(keyComment));
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  if (keyCommentDone)
    keyComment = null;
  if (explicitKey) {
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
    str = `? ${str}
${indent}:`;
  } else {
    str = `${str}:`;
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
  }
  let vsb, vcb, valueComment;
  if (isNode(value)) {
    vsb = !!value.spaceBefore;
    vcb = value.commentBefore;
    valueComment = value.comment;
  } else {
    vsb = false;
    vcb = null;
    valueComment = null;
    if (value && typeof value === "object")
      value = doc.createNode(value);
  }
  ctx.implicitKey = false;
  if (!explicitKey && !keyComment && isScalar(value))
    ctx.indentAtStart = str.length + 1;
  chompKeep = false;
  if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
    ctx.indent = ctx.indent.substring(2);
  }
  let valueCommentDone = false;
  const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
  let ws = " ";
  if (keyComment || vsb || vcb) {
    ws = vsb ? "\n" : "";
    if (vcb) {
      const cs = commentString(vcb);
      ws += `
${indentComment(cs, ctx.indent)}`;
    }
    if (valueStr === "" && !ctx.inFlow) {
      if (ws === "\n" && valueComment)
        ws = "\n\n";
    } else {
      ws += `
${ctx.indent}`;
    }
  } else if (!explicitKey && isCollection(value)) {
    const vs0 = valueStr[0];
    const nl0 = valueStr.indexOf("\n");
    const hasNewline = nl0 !== -1;
    const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
    if (hasNewline || !flow) {
      let hasPropsLine = false;
      if (hasNewline && (vs0 === "&" || vs0 === "!")) {
        let sp0 = valueStr.indexOf(" ");
        if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
          sp0 = valueStr.indexOf(" ", sp0 + 1);
        }
        if (sp0 === -1 || nl0 < sp0)
          hasPropsLine = true;
      }
      if (!hasPropsLine)
        ws = `
${ctx.indent}`;
    }
  } else if (valueStr === "" || valueStr[0] === "\n") {
    ws = "";
  }
  str += ws + valueStr;
  if (ctx.inFlow) {
    if (valueCommentDone && onComment)
      onComment();
  } else if (valueComment && !valueCommentDone) {
    str += lineComment(str, ctx.indent, commentString(valueComment));
  } else if (chompKeep && onChompKeep) {
    onChompKeep();
  }
  return str;
}

// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
  if (logLevel === "debug" || logLevel === "warn") {
    console.warn(warning);
  }
}

// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
  identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
  default: "key",
  tag: "tag:yaml.org,2002:merge",
  test: /^<<$/,
  resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
    addToJSMap: addMergeToJSMap
  }),
  stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (isSeq(source))
    for (const it of source.items)
      mergeValue(ctx, map2, it);
  else if (Array.isArray(source))
    for (const it of source)
      mergeValue(ctx, map2, it);
  else
    mergeValue(ctx, map2, source);
}
function mergeValue(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (!isMap(source))
    throw new Error("Merge sources must be maps or map aliases");
  const srcMap = source.toJSON(null, ctx, Map);
  for (const [key, value2] of srcMap) {
    if (map2 instanceof Map) {
      if (!map2.has(key))
        map2.set(key, value2);
    } else if (map2 instanceof Set) {
      map2.add(key);
    } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
      Object.defineProperty(map2, key, {
        value: value2,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
  }
  return map2;
}
function resolveAliasValue(ctx, value) {
  return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}

// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map2, { key, value }) {
  if (isNode(key) && key.addToJSMap)
    key.addToJSMap(ctx, map2, value);
  else if (isMergeKey(ctx, key))
    addMergeToJSMap(ctx, map2, value);
  else {
    const jsKey = toJS(key, "", ctx);
    if (map2 instanceof Map) {
      map2.set(jsKey, toJS(value, jsKey, ctx));
    } else if (map2 instanceof Set) {
      map2.add(jsKey);
    } else {
      const stringKey = stringifyKey(key, jsKey, ctx);
      const jsValue = toJS(value, stringKey, ctx);
      if (stringKey in map2)
        Object.defineProperty(map2, stringKey, {
          value: jsValue,
          writable: true,
          enumerable: true,
          configurable: true
        });
      else
        map2[stringKey] = jsValue;
    }
  }
  return map2;
}
function stringifyKey(key, jsKey, ctx) {
  if (jsKey === null)
    return "";
  if (typeof jsKey !== "object")
    return String(jsKey);
  if (isNode(key) && ctx?.doc) {
    const strCtx = createStringifyContext(ctx.doc, {});
    strCtx.anchors = /* @__PURE__ */ new Set();
    for (const node of ctx.anchors.keys())
      strCtx.anchors.add(node.anchor);
    strCtx.inFlow = true;
    strCtx.inStringifyKey = true;
    const strKey = key.toString(strCtx);
    if (!ctx.mapKeyWarned) {
      let jsonStr = JSON.stringify(strKey);
      if (jsonStr.length > 40)
        jsonStr = jsonStr.substring(0, 36) + '..."';
      warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
      ctx.mapKeyWarned = true;
    }
    return strKey;
  }
  return JSON.stringify(jsKey);
}

// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
  const k = createNode(key, void 0, ctx);
  const v = createNode(value, void 0, ctx);
  return new Pair(k, v);
}
var Pair = class _Pair {
  constructor(key, value = null) {
    Object.defineProperty(this, NODE_TYPE, { value: PAIR });
    this.key = key;
    this.value = value;
  }
  clone(schema4) {
    let { key, value } = this;
    if (isNode(key))
      key = key.clone(schema4);
    if (isNode(value))
      value = value.clone(schema4);
    return new _Pair(key, value);
  }
  toJSON(_, ctx) {
    const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    return addPairToJSMap(ctx, pair, this);
  }
  toString(ctx, onComment, onChompKeep) {
    return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
  const flow = ctx.inFlow ?? collection.flow;
  const stringify4 = flow ? stringifyFlowCollection : stringifyBlockCollection;
  return stringify4(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
  const { indent, options: { commentString } } = ctx;
  const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
  let chompKeep = false;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment2 = null;
    if (isNode(item)) {
      if (!chompKeep && item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
      if (item.comment)
        comment2 = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (!chompKeep && ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
      }
    }
    chompKeep = false;
    let str2 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
    if (comment2)
      str2 += lineComment(str2, itemIndent, commentString(comment2));
    if (chompKeep && comment2)
      chompKeep = false;
    lines.push(blockItemPrefix + str2);
  }
  let str;
  if (lines.length === 0) {
    str = flowChars.start + flowChars.end;
  } else {
    str = lines[0];
    for (let i = 1; i < lines.length; ++i) {
      const line = lines[i];
      str += line ? `
${indent}${line}` : "\n";
    }
  }
  if (comment) {
    str += "\n" + indentComment(commentString(comment), indent);
    if (onComment)
      onComment();
  } else if (chompKeep && onChompKeep)
    onChompKeep();
  return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
  const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
  itemIndent += indentStep;
  const itemCtx = Object.assign({}, ctx, {
    indent: itemIndent,
    inFlow: true,
    type: null
  });
  let reqNewline = false;
  let linesAtValue = 0;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment = null;
    if (isNode(item)) {
      if (item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, false);
      if (item.comment)
        comment = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, false);
        if (ik.comment)
          reqNewline = true;
      }
      const iv = isNode(item.value) ? item.value : null;
      if (iv) {
        if (iv.comment)
          comment = iv.comment;
        if (iv.commentBefore)
          reqNewline = true;
      } else if (item.value == null && ik?.comment) {
        comment = ik.comment;
      }
    }
    if (comment)
      reqNewline = true;
    let str = stringify(item, itemCtx, () => comment = null);
    reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
    if (i < items.length - 1) {
      str += ",";
    } else if (ctx.options.trailingComma) {
      if (ctx.options.lineWidth > 0) {
        reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
      }
      if (reqNewline) {
        str += ",";
      }
    }
    if (comment)
      str += lineComment(str, itemIndent, commentString(comment));
    lines.push(str);
    linesAtValue = lines.length;
  }
  const { start, end } = flowChars;
  if (lines.length === 0) {
    return start + end;
  } else {
    if (!reqNewline) {
      const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
      reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
    }
    if (reqNewline) {
      let str = start;
      for (const line of lines)
        str += line ? `
${indentStep}${indent}${line}` : "\n";
      return `${str}
${indent}${end}`;
    } else {
      return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
    }
  }
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
  if (comment && chompKeep)
    comment = comment.replace(/^\n+/, "");
  if (comment) {
    const ic = indentComment(commentString(comment), indent);
    lines.push(ic.trimStart());
  }
}

// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
  const k = isScalar(key) ? key.value : key;
  for (const it of items) {
    if (isPair(it)) {
      if (it.key === key || it.key === k)
        return it;
      if (isScalar(it.key) && it.key.value === k)
        return it;
    }
  }
  return void 0;
}
var YAMLMap = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:map";
  }
  constructor(schema4) {
    super(MAP, schema4);
    this.items = [];
  }
  /**
   * A generic collection parsing method that can be extended
   * to other node classes that inherit from YAMLMap
   */
  static from(schema4, obj, ctx) {
    const { keepUndefined, replacer } = ctx;
    const map2 = new this(schema4);
    const add = (key, value) => {
      if (typeof replacer === "function")
        value = replacer.call(obj, key, value);
      else if (Array.isArray(replacer) && !replacer.includes(key))
        return;
      if (value !== void 0 || keepUndefined)
        map2.items.push(createPair(key, value, ctx));
    };
    if (obj instanceof Map) {
      for (const [key, value] of obj)
        add(key, value);
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        add(key, obj[key]);
    }
    if (typeof schema4.sortMapEntries === "function") {
      map2.items.sort(schema4.sortMapEntries);
    }
    return map2;
  }
  /**
   * Adds a value to the collection.
   *
   * @param overwrite - If not set `true`, using a key that is already in the
   *   collection will throw. Otherwise, overwrites the previous value.
   */
  add(pair, overwrite) {
    let _pair;
    if (isPair(pair))
      _pair = pair;
    else if (!pair || typeof pair !== "object" || !("key" in pair)) {
      _pair = new Pair(pair, pair?.value);
    } else
      _pair = new Pair(pair.key, pair.value);
    const prev = findPair(this.items, _pair.key);
    const sortEntries = this.schema?.sortMapEntries;
    if (prev) {
      if (!overwrite)
        throw new Error(`Key ${_pair.key} already set`);
      if (isScalar(prev.value) && isScalarValue(_pair.value))
        prev.value.value = _pair.value;
      else
        prev.value = _pair.value;
    } else if (sortEntries) {
      const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
      if (i === -1)
        this.items.push(_pair);
      else
        this.items.splice(i, 0, _pair);
    } else {
      this.items.push(_pair);
    }
  }
  delete(key) {
    const it = findPair(this.items, key);
    if (!it)
      return false;
    const del = this.items.splice(this.items.indexOf(it), 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const it = findPair(this.items, key);
    const node = it?.value;
    return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
  }
  has(key) {
    return !!findPair(this.items, key);
  }
  set(key, value) {
    this.add(new Pair(key, value), true);
  }
  /**
   * @param ctx - Conversion context, originally set in Document#toJS()
   * @param {Class} Type - If set, forces the returned collection type
   * @returns Instance of Type, Map, or Object
   */
  toJSON(_, ctx, Type) {
    const map2 = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const item of this.items)
      addPairToJSMap(ctx, map2, item);
    return map2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    for (const item of this.items) {
      if (!isPair(item))
        throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
    }
    if (!ctx.allNullValues && this.hasAllNullValues(false))
      ctx = Object.assign({}, ctx, { allNullValues: true });
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "",
      flowChars: { start: "{", end: "}" },
      itemIndent: ctx.indent || "",
      onChompKeep,
      onComment
    });
  }
};

// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
  collection: "map",
  default: true,
  nodeClass: YAMLMap,
  tag: "tag:yaml.org,2002:map",
  resolve(map2, onError) {
    if (!isMap(map2))
      onError("Expected a mapping for this tag");
    return map2;
  },
  createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:seq";
  }
  constructor(schema4) {
    super(SEQ, schema4);
    this.items = [];
  }
  add(value) {
    this.items.push(value);
  }
  /**
   * Removes a value from the collection.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   *
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return false;
    const del = this.items.splice(idx, 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return void 0;
    const it = this.items[idx];
    return !keepScalar && isScalar(it) ? it.value : it;
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   */
  has(key) {
    const idx = asItemIndex(key);
    return typeof idx === "number" && idx < this.items.length;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   *
   * If `key` does not contain a representation of an integer, this will throw.
   * It may be wrapped in a `Scalar`.
   */
  set(key, value) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      throw new Error(`Expected a valid index, not ${key}.`);
    const prev = this.items[idx];
    if (isScalar(prev) && isScalarValue(value))
      prev.value = value;
    else
      this.items[idx] = value;
  }
  toJSON(_, ctx) {
    const seq2 = [];
    if (ctx?.onCreate)
      ctx.onCreate(seq2);
    let i = 0;
    for (const item of this.items)
      seq2.push(toJS(item, String(i++), ctx));
    return seq2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "- ",
      flowChars: { start: "[", end: "]" },
      itemIndent: (ctx.indent || "") + "  ",
      onChompKeep,
      onComment
    });
  }
  static from(schema4, obj, ctx) {
    const { replacer } = ctx;
    const seq2 = new this(schema4);
    if (obj && Symbol.iterator in Object(obj)) {
      let i = 0;
      for (let it of obj) {
        if (typeof replacer === "function") {
          const key = obj instanceof Set ? it : String(i++);
          it = replacer.call(obj, key, it);
        }
        seq2.items.push(createNode(it, void 0, ctx));
      }
    }
    return seq2;
  }
};
function asItemIndex(key) {
  let idx = isScalar(key) ? key.value : key;
  if (idx && typeof idx === "string")
    idx = Number(idx);
  return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}

// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
  collection: "seq",
  default: true,
  nodeClass: YAMLSeq,
  tag: "tag:yaml.org,2002:seq",
  resolve(seq2, onError) {
    if (!isSeq(seq2))
      onError("Expected a sequence for this tag");
    return seq2;
  },
  createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
  identify: (value) => typeof value === "string",
  default: true,
  tag: "tag:yaml.org,2002:str",
  resolve: (str) => str,
  stringify(item, ctx, onComment, onChompKeep) {
    ctx = Object.assign({ actualString: true }, ctx);
    return stringifyString(item, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
  identify: (value) => value == null,
  createNode: () => new Scalar(null),
  default: true,
  tag: "tag:yaml.org,2002:null",
  test: /^(?:~|[Nn]ull|NULL)?$/,
  resolve: () => new Scalar(null),
  stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};

// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
  identify: (value) => typeof value === "boolean",
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
  resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
  stringify({ source, value }, ctx) {
    if (source && boolTag.test.test(source)) {
      const sv = source[0] === "t" || source[0] === "T";
      if (value === sv)
        return source;
    }
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
  if (typeof value === "bigint")
    return String(value);
  const num = typeof value === "number" ? value : Number(value);
  if (!isFinite(num))
    return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
  let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
  if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
    let i = n.indexOf(".");
    if (i < 0) {
      i = n.length;
      n += ".";
    }
    let d = minFractionDigits - (n.length - i - 1);
    while (d-- > 0)
      n += "0";
  }
  return n;
}

// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str));
    const dot = str.indexOf(".");
    if (dot !== -1 && str[str.length - 1] === "0")
      node.minFractionDigits = str.length - dot - 1;
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify(node, radix, prefix) {
  const { value } = node;
  if (intIdentify(value) && value >= 0)
    return prefix + value.toString(radix);
  return stringifyNumber(node);
}
var intOct = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^0o[0-7]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
  stringify: (node) => intStringify(node, 8, "0o")
};
var int = {
  identify: intIdentify,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^0x[0-9a-fA-F]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
  stringify: (node) => intStringify(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/core/schema.js
var schema = [
  map,
  seq,
  string,
  nullTag,
  boolTag,
  intOct,
  int,
  intHex,
  floatNaN,
  floatExp,
  float
];

// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify2(value) {
  return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
  {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify: stringifyJSON
  },
  {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^null$/,
    resolve: () => null,
    stringify: stringifyJSON
  },
  {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^true$|^false$/,
    resolve: (str) => str === "true",
    stringify: stringifyJSON
  },
  {
    identify: intIdentify2,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^-?(?:0|[1-9][0-9]*)$/,
    resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
    stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
  },
  {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
    resolve: (str) => parseFloat(str),
    stringify: stringifyJSON
  }
];
var jsonError = {
  default: true,
  tag: "",
  test: /^/,
  resolve(str, onError) {
    onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
    return str;
  }
};
var schema2 = [map, seq].concat(jsonScalars, jsonError);

// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
  identify: (value) => value instanceof Uint8Array,
  // Buffer inherits from Uint8Array
  default: false,
  tag: "tag:yaml.org,2002:binary",
  /**
   * Returns a Buffer in node and an Uint8Array in browsers
   *
   * To use the resulting buffer as an image, you'll want to do something like:
   *
   *   const blob = new Blob([buffer], { type: 'image/jpeg' })
   *   document.querySelector('#photo').src = URL.createObjectURL(blob)
   */
  resolve(src, onError) {
    if (typeof atob === "function") {
      const str = atob(src.replace(/[\n\r]/g, ""));
      const buffer = new Uint8Array(str.length);
      for (let i = 0; i < str.length; ++i)
        buffer[i] = str.charCodeAt(i);
      return buffer;
    } else {
      onError("This environment does not support reading binary tags; either Buffer or atob is required");
      return src;
    }
  },
  stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
    if (!value)
      return "";
    const buf = value;
    let str;
    if (typeof btoa === "function") {
      let s = "";
      for (let i = 0; i < buf.length; ++i)
        s += String.fromCharCode(buf[i]);
      str = btoa(s);
    } else {
      throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
    }
    type ?? (type = Scalar.BLOCK_LITERAL);
    if (type !== Scalar.QUOTE_DOUBLE) {
      const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
      const n = Math.ceil(str.length / lineWidth);
      const lines = new Array(n);
      for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
        lines[i] = str.substr(o, lineWidth);
      }
      str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
    }
    return stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq2, onError) {
  if (isSeq(seq2)) {
    for (let i = 0; i < seq2.items.length; ++i) {
      let item = seq2.items[i];
      if (isPair(item))
        continue;
      else if (isMap(item)) {
        if (item.items.length > 1)
          onError("Each pair must have its own sequence indicator");
        const pair = item.items[0] || new Pair(new Scalar(null));
        if (item.commentBefore)
          pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
        if (item.comment) {
          const cn = pair.value ?? pair.key;
          cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
        }
        item = pair;
      }
      seq2.items[i] = isPair(item) ? item : new Pair(item);
    }
  } else
    onError("Expected a sequence for this tag");
  return seq2;
}
function createPairs(schema4, iterable, ctx) {
  const { replacer } = ctx;
  const pairs2 = new YAMLSeq(schema4);
  pairs2.tag = "tag:yaml.org,2002:pairs";
  let i = 0;
  if (iterable && Symbol.iterator in Object(iterable))
    for (let it of iterable) {
      if (typeof replacer === "function")
        it = replacer.call(iterable, String(i++), it);
      let key, value;
      if (Array.isArray(it)) {
        if (it.length === 2) {
          key = it[0];
          value = it[1];
        } else
          throw new TypeError(`Expected [key, value] tuple: ${it}`);
      } else if (it && it instanceof Object) {
        const keys = Object.keys(it);
        if (keys.length === 1) {
          key = keys[0];
          value = it[key];
        } else {
          throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
        }
      } else {
        key = it;
      }
      pairs2.items.push(createPair(key, value, ctx));
    }
  return pairs2;
}
var pairs = {
  collection: "seq",
  default: false,
  tag: "tag:yaml.org,2002:pairs",
  resolve: resolvePairs,
  createNode: createPairs
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class _YAMLOMap extends YAMLSeq {
  constructor() {
    super();
    this.add = YAMLMap.prototype.add.bind(this);
    this.delete = YAMLMap.prototype.delete.bind(this);
    this.get = YAMLMap.prototype.get.bind(this);
    this.has = YAMLMap.prototype.has.bind(this);
    this.set = YAMLMap.prototype.set.bind(this);
    this.tag = _YAMLOMap.tag;
  }
  /**
   * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
   * but TypeScript won't allow widening the signature of a child method.
   */
  toJSON(_, ctx) {
    if (!ctx)
      return super.toJSON(_);
    const map2 = /* @__PURE__ */ new Map();
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const pair of this.items) {
      let key, value;
      if (isPair(pair)) {
        key = toJS(pair.key, "", ctx);
        value = toJS(pair.value, key, ctx);
      } else {
        key = toJS(pair, "", ctx);
      }
      if (map2.has(key))
        throw new Error("Ordered maps must not include duplicate keys");
      map2.set(key, value);
    }
    return map2;
  }
  static from(schema4, iterable, ctx) {
    const pairs2 = createPairs(schema4, iterable, ctx);
    const omap2 = new this();
    omap2.items = pairs2.items;
    return omap2;
  }
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
  collection: "seq",
  identify: (value) => value instanceof Map,
  nodeClass: YAMLOMap,
  default: false,
  tag: "tag:yaml.org,2002:omap",
  resolve(seq2, onError) {
    const pairs2 = resolvePairs(seq2, onError);
    const seenKeys = [];
    for (const { key } of pairs2.items) {
      if (isScalar(key)) {
        if (seenKeys.includes(key.value)) {
          onError(`Ordered maps must not include duplicate keys: ${key.value}`);
        } else {
          seenKeys.push(key.value);
        }
      }
    }
    return Object.assign(new YAMLOMap(), pairs2);
  },
  createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
  const boolObj = value ? trueTag : falseTag;
  if (source && boolObj.test.test(source))
    return source;
  return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
  identify: (value) => value === true,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
  resolve: () => new Scalar(true),
  stringify: boolStringify
};
var falseTag = {
  identify: (value) => value === false,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
  resolve: () => new Scalar(false),
  stringify: boolStringify
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str.replace(/_/g, "")),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str.replace(/_/g, "")));
    const dot = str.indexOf(".");
    if (dot !== -1) {
      const f = str.substring(dot + 1).replace(/_/g, "");
      if (f[f.length - 1] === "0")
        node.minFractionDigits = f.length;
    }
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve2(str, offset, radix, { intAsBigInt }) {
  const sign = str[0];
  if (sign === "-" || sign === "+")
    offset += 1;
  str = str.substring(offset).replace(/_/g, "");
  if (intAsBigInt) {
    switch (radix) {
      case 2:
        str = `0b${str}`;
        break;
      case 8:
        str = `0o${str}`;
        break;
      case 16:
        str = `0x${str}`;
        break;
    }
    const n2 = BigInt(str);
    return sign === "-" ? BigInt(-1) * n2 : n2;
  }
  const n = parseInt(str, radix);
  return sign === "-" ? -1 * n : n;
}
function intStringify2(node, radix, prefix) {
  const { value } = node;
  if (intIdentify3(value)) {
    const str = value.toString(radix);
    return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
  }
  return stringifyNumber(node);
}
var intBin = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "BIN",
  test: /^[-+]?0b[0-1_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 2, opt),
  stringify: (node) => intStringify2(node, 2, "0b")
};
var intOct2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^[-+]?0[0-7_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 1, 8, opt),
  stringify: (node) => intStringify2(node, 8, "0")
};
var int2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9][0-9_]*$/,
  resolve: (str, _onError, opt) => intResolve2(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^[-+]?0x[0-9a-fA-F_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 16, opt),
  stringify: (node) => intStringify2(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class _YAMLSet extends YAMLMap {
  constructor(schema4) {
    super(schema4);
    this.tag = _YAMLSet.tag;
  }
  add(key) {
    let pair;
    if (isPair(key))
      pair = key;
    else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
      pair = new Pair(key.key, null);
    else
      pair = new Pair(key, null);
    const prev = findPair(this.items, pair.key);
    if (!prev)
      this.items.push(pair);
  }
  /**
   * If `keepPair` is `true`, returns the Pair matching `key`.
   * Otherwise, returns the value of that Pair's key.
   */
  get(key, keepPair) {
    const pair = findPair(this.items, key);
    return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
  }
  set(key, value) {
    if (typeof value !== "boolean")
      throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
    const prev = findPair(this.items, key);
    if (prev && !value) {
      this.items.splice(this.items.indexOf(prev), 1);
    } else if (!prev && value) {
      this.items.push(new Pair(key));
    }
  }
  toJSON(_, ctx) {
    return super.toJSON(_, ctx, Set);
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    if (this.hasAllNullValues(true))
      return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
    else
      throw new Error("Set items must all have null values");
  }
  static from(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const set2 = new this(schema4);
    if (iterable && Symbol.iterator in Object(iterable))
      for (let value of iterable) {
        if (typeof replacer === "function")
          value = replacer.call(iterable, value, value);
        set2.items.push(createPair(value, null, ctx));
      }
    return set2;
  }
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
  collection: "map",
  identify: (value) => value instanceof Set,
  nodeClass: YAMLSet,
  default: false,
  tag: "tag:yaml.org,2002:set",
  createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
  resolve(map2, onError) {
    if (isMap(map2)) {
      if (map2.hasAllNullValues(true))
        return Object.assign(new YAMLSet(), map2);
      else
        onError("Set items must all have null values");
    } else
      onError("Expected a mapping for this tag");
    return map2;
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function parseSexagesimal(str, asBigInt) {
  const sign = str[0];
  const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
  const num = (n) => asBigInt ? BigInt(n) : Number(n);
  const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
  return sign === "-" ? num(-1) * res : res;
}
function stringifySexagesimal(node) {
  let { value } = node;
  let num = (n) => n;
  if (typeof value === "bigint")
    num = (n) => BigInt(n);
  else if (isNaN(value) || !isFinite(value))
    return stringifyNumber(node);
  let sign = "";
  if (value < 0) {
    sign = "-";
    value *= num(-1);
  }
  const _60 = num(60);
  const parts = [value % _60];
  if (value < 60) {
    parts.unshift(0);
  } else {
    value = (value - parts[0]) / _60;
    parts.unshift(value % _60);
    if (value >= 60) {
      value = (value - parts[0]) / _60;
      parts.unshift(value);
    }
  }
  return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
  identify: (value) => typeof value === "bigint" || Number.isInteger(value),
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
  resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
  stringify: stringifySexagesimal
};
var floatTime = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
  resolve: (str) => parseSexagesimal(str, false),
  stringify: stringifySexagesimal
};
var timestamp = {
  identify: (value) => value instanceof Date,
  default: true,
  tag: "tag:yaml.org,2002:timestamp",
  // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
  // may be omitted altogether, resulting in a date format. In such a case, the time part is
  // assumed to be 00:00:00Z (start of day, UTC).
  test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
  resolve(str) {
    const match = str.match(timestamp.test);
    if (!match)
      throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
    let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
    const tz = match[8];
    if (tz && tz !== "Z") {
      let d = parseSexagesimal(tz, false);
      if (Math.abs(d) < 30)
        d *= 60;
      date -= 6e4 * d;
    }
    return new Date(date);
  },
  stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema3 = [
  map,
  seq,
  string,
  nullTag,
  trueTag,
  falseTag,
  intBin,
  intOct2,
  int2,
  intHex2,
  floatNaN2,
  floatExp2,
  float2,
  binary,
  merge,
  omap,
  pairs,
  set,
  intTime,
  floatTime,
  timestamp
];

// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
  ["core", schema],
  ["failsafe", [map, seq, string]],
  ["json", schema2],
  ["yaml11", schema3],
  ["yaml-1.1", schema3]
]);
var tagsByName = {
  binary,
  bool: boolTag,
  float,
  floatExp,
  floatNaN,
  floatTime,
  int,
  intHex,
  intOct,
  intTime,
  map,
  merge,
  null: nullTag,
  omap,
  pairs,
  seq,
  set,
  timestamp
};
var coreKnownTags = {
  "tag:yaml.org,2002:binary": binary,
  "tag:yaml.org,2002:merge": merge,
  "tag:yaml.org,2002:omap": omap,
  "tag:yaml.org,2002:pairs": pairs,
  "tag:yaml.org,2002:set": set,
  "tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
  const schemaTags = schemas.get(schemaName);
  if (schemaTags && !customTags) {
    return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
  }
  let tags = schemaTags;
  if (!tags) {
    if (Array.isArray(customTags))
      tags = [];
    else {
      const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
    }
  }
  if (Array.isArray(customTags)) {
    for (const tag of customTags)
      tags = tags.concat(tag);
  } else if (typeof customTags === "function") {
    tags = customTags(tags.slice());
  }
  if (addMergeTag)
    tags = tags.concat(merge);
  return tags.reduce((tags2, tag) => {
    const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
    if (!tagObj) {
      const tagName = JSON.stringify(tag);
      const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
    }
    if (!tags2.includes(tagObj))
      tags2.push(tagObj);
    return tags2;
  }, []);
}

// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class _Schema {
  constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
    this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
    this.name = typeof schema4 === "string" && schema4 || "core";
    this.knownTags = resolveKnownTags ? coreKnownTags : {};
    this.tags = getTags(customTags, this.name, merge2);
    this.toStringOptions = toStringDefaults ?? null;
    Object.defineProperty(this, MAP, { value: map });
    Object.defineProperty(this, SCALAR, { value: string });
    Object.defineProperty(this, SEQ, { value: seq });
    this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
  }
  clone() {
    const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
    copy.tags = this.tags.slice();
    return copy;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
  const lines = [];
  let hasDirectives = options.directives === true;
  if (options.directives !== false && doc.directives) {
    const dir = doc.directives.toString(doc);
    if (dir) {
      lines.push(dir);
      hasDirectives = true;
    } else if (doc.directives.docStart)
      hasDirectives = true;
  }
  if (hasDirectives)
    lines.push("---");
  const ctx = createStringifyContext(doc, options);
  const { commentString } = ctx.options;
  if (doc.commentBefore) {
    if (lines.length !== 1)
      lines.unshift("");
    const cs = commentString(doc.commentBefore);
    lines.unshift(indentComment(cs, ""));
  }
  let chompKeep = false;
  let contentComment = null;
  if (doc.contents) {
    if (isNode(doc.contents)) {
      if (doc.contents.spaceBefore && hasDirectives)
        lines.push("");
      if (doc.contents.commentBefore) {
        const cs = commentString(doc.contents.commentBefore);
        lines.push(indentComment(cs, ""));
      }
      ctx.forceBlockIndent = !!doc.comment;
      contentComment = doc.contents.comment;
    }
    const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
    let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
    if (contentComment)
      body += lineComment(body, "", commentString(contentComment));
    if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
      lines[lines.length - 1] = `--- ${body}`;
    } else
      lines.push(body);
  } else {
    lines.push(stringify(doc.contents, ctx));
  }
  if (doc.directives?.docEnd) {
    if (doc.comment) {
      const cs = commentString(doc.comment);
      if (cs.includes("\n")) {
        lines.push("...");
        lines.push(indentComment(cs, ""));
      } else {
        lines.push(`... ${cs}`);
      }
    } else {
      lines.push("...");
    }
  } else {
    let dc = doc.comment;
    if (dc && chompKeep)
      dc = dc.replace(/^\n+/, "");
    if (dc) {
      if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
        lines.push("");
      lines.push(indentComment(commentString(dc), ""));
    }
  }
  return lines.join("\n") + "\n";
}

// node_modules/yaml/browser/dist/doc/Document.js
var Document = class _Document {
  constructor(value, replacer, options) {
    this.commentBefore = null;
    this.comment = null;
    this.errors = [];
    this.warnings = [];
    Object.defineProperty(this, NODE_TYPE, { value: DOC });
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const opt = Object.assign({
      intAsBigInt: false,
      keepSourceTokens: false,
      logLevel: "warn",
      prettyErrors: true,
      strict: true,
      stringKeys: false,
      uniqueKeys: true,
      version: "1.2"
    }, options);
    this.options = opt;
    let { version } = opt;
    if (options?._directives) {
      this.directives = options._directives.atDocument();
      if (this.directives.yaml.explicit)
        version = this.directives.yaml.version;
    } else
      this.directives = new Directives({ version });
    this.setSchema(version, options);
    this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
  }
  /**
   * Create a deep copy of this Document and its contents.
   *
   * Custom Node values that inherit from `Object` still refer to their original instances.
   */
  clone() {
    const copy = Object.create(_Document.prototype, {
      [NODE_TYPE]: { value: DOC }
    });
    copy.commentBefore = this.commentBefore;
    copy.comment = this.comment;
    copy.errors = this.errors.slice();
    copy.warnings = this.warnings.slice();
    copy.options = Object.assign({}, this.options);
    if (this.directives)
      copy.directives = this.directives.clone();
    copy.schema = this.schema.clone();
    copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** Adds a value to the document. */
  add(value) {
    if (assertCollection(this.contents))
      this.contents.add(value);
  }
  /** Adds a value to the document. */
  addIn(path9, value) {
    if (assertCollection(this.contents))
      this.contents.addIn(path9, value);
  }
  /**
   * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
   *
   * If `node` already has an anchor, `name` is ignored.
   * Otherwise, the `node.anchor` value will be set to `name`,
   * or if an anchor with that name is already present in the document,
   * `name` will be used as a prefix for a new unique anchor.
   * If `name` is undefined, the generated anchor will use 'a' as a prefix.
   */
  createAlias(node, name) {
    if (!node.anchor) {
      const prev = anchorNames(this);
      node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
    }
    return new Alias(node.anchor);
  }
  createNode(value, replacer, options) {
    let _replacer = void 0;
    if (typeof replacer === "function") {
      value = replacer.call({ "": value }, "", value);
      _replacer = replacer;
    } else if (Array.isArray(replacer)) {
      const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
      const asStr = replacer.filter(keyToStr).map(String);
      if (asStr.length > 0)
        replacer = replacer.concat(asStr);
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
    const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
      this,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      anchorPrefix || "a"
    );
    const ctx = {
      aliasDuplicateObjects: aliasDuplicateObjects ?? true,
      keepUndefined: keepUndefined ?? false,
      onAnchor,
      onTagObj,
      replacer: _replacer,
      schema: this.schema,
      sourceObjects
    };
    const node = createNode(value, tag, ctx);
    if (flow && isCollection(node))
      node.flow = true;
    setAnchors();
    return node;
  }
  /**
   * Convert a key and a value into a `Pair` using the current schema,
   * recursively wrapping all values as `Scalar` or `Collection` nodes.
   */
  createPair(key, value, options = {}) {
    const k = this.createNode(key, null, options);
    const v = this.createNode(value, null, options);
    return new Pair(k, v);
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    return assertCollection(this.contents) ? this.contents.delete(key) : false;
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path9) {
    if (isEmptyPath(path9)) {
      if (this.contents == null)
        return false;
      this.contents = null;
      return true;
    }
    return assertCollection(this.contents) ? this.contents.deleteIn(path9) : false;
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  get(key, keepScalar) {
    return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
  }
  /**
   * Returns item at `path`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path9, keepScalar) {
    if (isEmptyPath(path9))
      return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
    return isCollection(this.contents) ? this.contents.getIn(path9, keepScalar) : void 0;
  }
  /**
   * Checks if the document includes a value with the key `key`.
   */
  has(key) {
    return isCollection(this.contents) ? this.contents.has(key) : false;
  }
  /**
   * Checks if the document includes a value at `path`.
   */
  hasIn(path9) {
    if (isEmptyPath(path9))
      return this.contents !== void 0;
    return isCollection(this.contents) ? this.contents.hasIn(path9) : false;
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  set(key, value) {
    if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, [key], value);
    } else if (assertCollection(this.contents)) {
      this.contents.set(key, value);
    }
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path9, value) {
    if (isEmptyPath(path9)) {
      this.contents = value;
    } else if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, Array.from(path9), value);
    } else if (assertCollection(this.contents)) {
      this.contents.setIn(path9, value);
    }
  }
  /**
   * Change the YAML version and schema used by the document.
   * A `null` version disables support for directives, explicit tags, anchors, and aliases.
   * It also requires the `schema` option to be given as a `Schema` instance value.
   *
   * Overrides all previously set schema options.
   */
  setSchema(version, options = {}) {
    if (typeof version === "number")
      version = String(version);
    let opt;
    switch (version) {
      case "1.1":
        if (this.directives)
          this.directives.yaml.version = "1.1";
        else
          this.directives = new Directives({ version: "1.1" });
        opt = { resolveKnownTags: false, schema: "yaml-1.1" };
        break;
      case "1.2":
      case "next":
        if (this.directives)
          this.directives.yaml.version = version;
        else
          this.directives = new Directives({ version });
        opt = { resolveKnownTags: true, schema: "core" };
        break;
      case null:
        if (this.directives)
          delete this.directives;
        opt = null;
        break;
      default: {
        const sv = JSON.stringify(version);
        throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
      }
    }
    if (options.schema instanceof Object)
      this.schema = options.schema;
    else if (opt)
      this.schema = new Schema(Object.assign(opt, options));
    else
      throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
  }
  // json & jsonArg are only used from toJSON()
  toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc: this,
      keep: !json,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this.contents, jsonArg ?? "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
  /**
   * A JSON representation of the document `contents`.
   *
   * @param jsonArg Used by `JSON.stringify` to indicate the array index or
   *   property name.
   */
  toJSON(jsonArg, onAnchor) {
    return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
  }
  /** A YAML representation of the document. */
  toString(options = {}) {
    if (this.errors.length > 0)
      throw new Error("Document with errors cannot be stringified");
    if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
      const s = JSON.stringify(options.indent);
      throw new Error(`"indent" option must be a positive integer, not ${s}`);
    }
    return stringifyDocument(this, options);
  }
};
function assertCollection(contents) {
  if (isCollection(contents))
    return true;
  throw new Error("Expected a YAML collection as document contents");
}

// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
  constructor(name, pos, code, message) {
    super();
    this.name = name;
    this.code = code;
    this.message = message;
    this.pos = pos;
  }
};
var YAMLParseError = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLParseError", pos, code, message);
  }
};
var YAMLWarning = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLWarning", pos, code, message);
  }
};
var prettifyError = (src, lc) => (error) => {
  if (error.pos[0] === -1)
    return;
  error.linePos = error.pos.map((pos) => lc.linePos(pos));
  const { line, col } = error.linePos[0];
  error.message += ` at line ${line}, column ${col}`;
  let ci = col - 1;
  let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
  if (ci >= 60 && lineStr.length > 80) {
    const trimStart = Math.min(ci - 39, lineStr.length - 79);
    lineStr = "…" + lineStr.substring(trimStart);
    ci -= trimStart - 1;
  }
  if (lineStr.length > 80)
    lineStr = lineStr.substring(0, 79) + "…";
  if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
    let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
    if (prev.length > 80)
      prev = prev.substring(0, 79) + "…\n";
    lineStr = prev + lineStr;
  }
  if (/[^ ]/.test(lineStr)) {
    let count = 1;
    const end = error.linePos[1];
    if (end?.line === line && end.col > col) {
      count = Math.max(1, Math.min(end.col - col, 80 - ci));
    }
    const pointer = " ".repeat(ci) + "^".repeat(count);
    error.message += `:

${lineStr}
${pointer}
`;
  }
};

// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
  let spaceBefore = false;
  let atNewline = startOnNewline;
  let hasSpace = startOnNewline;
  let comment = "";
  let commentSep = "";
  let hasNewline = false;
  let reqSpace = false;
  let tab = null;
  let anchor = null;
  let tag = null;
  let newlineAfterProp = null;
  let comma = null;
  let found = null;
  let start = null;
  for (const token of tokens) {
    if (reqSpace) {
      if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
        onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      reqSpace = false;
    }
    if (tab) {
      if (atNewline && token.type !== "comment" && token.type !== "newline") {
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      }
      tab = null;
    }
    switch (token.type) {
      case "space":
        if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
          tab = token;
        }
        hasSpace = true;
        break;
      case "comment": {
        if (!hasSpace)
          onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
        const cb = token.source.substring(1) || " ";
        if (!comment)
          comment = cb;
        else
          comment += commentSep + cb;
        commentSep = "";
        atNewline = false;
        break;
      }
      case "newline":
        if (atNewline) {
          if (comment)
            comment += token.source;
          else if (!found || indicator !== "seq-item-ind")
            spaceBefore = true;
        } else
          commentSep += token.source;
        atNewline = true;
        hasNewline = true;
        if (anchor || tag)
          newlineAfterProp = token;
        hasSpace = true;
        break;
      case "anchor":
        if (anchor)
          onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
        if (token.source.endsWith(":"))
          onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
        anchor = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      case "tag": {
        if (tag)
          onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
        tag = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      }
      case indicator:
        if (anchor || tag)
          onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
        if (found)
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
        found = token;
        atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
        hasSpace = false;
        break;
      case "comma":
        if (flow) {
          if (comma)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
          comma = token;
          atNewline = false;
          hasSpace = false;
          break;
        }
      // else fallthrough
      default:
        onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
        atNewline = false;
        hasSpace = false;
    }
  }
  const last = tokens[tokens.length - 1];
  const end = last ? last.offset + last.source.length : offset;
  if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
    onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
  }
  if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
    onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
  return {
    comma,
    found,
    spaceBefore,
    comment,
    hasNewline,
    anchor,
    tag,
    newlineAfterProp,
    end,
    start: start ?? end
  };
}

// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
  if (!key)
    return null;
  switch (key.type) {
    case "alias":
    case "scalar":
    case "double-quoted-scalar":
    case "single-quoted-scalar":
      if (key.source.includes("\n"))
        return true;
      if (key.end) {
        for (const st of key.end)
          if (st.type === "newline")
            return true;
      }
      return false;
    case "flow-collection":
      for (const it of key.items) {
        for (const st of it.start)
          if (st.type === "newline")
            return true;
        if (it.sep) {
          for (const st of it.sep)
            if (st.type === "newline")
              return true;
        }
        if (containsNewline(it.key) || containsNewline(it.value))
          return true;
      }
      return false;
    default:
      return true;
  }
}

// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
  if (fc?.type === "flow-collection") {
    const end = fc.end[0];
    if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) {
      const msg = "Flow end indicator should be more indented than parent";
      onError(end, "BAD_INDENT", msg, true);
    }
  }
}

// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
  const { uniqueKeys } = ctx.options;
  if (uniqueKeys === false)
    return false;
  const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
  return items.some((pair) => isEqual(pair.key, search));
}

// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLMap;
  const map2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  let offset = bm.offset;
  let commentEnd = null;
  for (const collItem of bm.items) {
    const { start, key, sep, value } = collItem;
    const keyProps = resolveProps(start, {
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: bm.indent,
      startOnNewline: true
    });
    const implicitKey = !keyProps.found;
    if (implicitKey) {
      if (key) {
        if (key.type === "block-seq")
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
        else if ("indent" in key && key.indent !== bm.indent)
          onError(offset, "BAD_INDENT", startColMsg);
      }
      if (!keyProps.anchor && !keyProps.tag && !sep) {
        commentEnd = keyProps.end;
        if (keyProps.comment) {
          if (map2.comment)
            map2.comment += "\n" + keyProps.comment;
          else
            map2.comment = keyProps.comment;
        }
        continue;
      }
      if (keyProps.newlineAfterProp || containsNewline(key)) {
        onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
      }
    } else if (keyProps.found?.indent !== bm.indent) {
      onError(offset, "BAD_INDENT", startColMsg);
    }
    ctx.atKey = true;
    const keyStart = keyProps.end;
    const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start, null, keyProps, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bm.indent, key, onError);
    ctx.atKey = false;
    if (mapIncludes(ctx, map2.items, keyNode))
      onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
    const valueProps = resolveProps(sep ?? [], {
      indicator: "map-value-ind",
      next: value,
      offset: keyNode.range[2],
      onError,
      parentIndent: bm.indent,
      startOnNewline: !key || key.type === "block-scalar"
    });
    offset = valueProps.end;
    if (valueProps.found) {
      if (implicitKey) {
        if (value?.type === "block-map" && !valueProps.hasNewline)
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
        if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
          onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, value, onError);
      offset = valueNode.range[2];
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    } else {
      if (implicitKey)
        onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
      if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    }
  }
  if (commentEnd && commentEnd < offset)
    onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
  map2.range = [bm.offset, offset, commentEnd ?? offset];
  return map2;
}

// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLSeq;
  const seq2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = bs.offset;
  let commentEnd = null;
  for (const { start, value } of bs.items) {
    const props = resolveProps(start, {
      indicator: "seq-item-ind",
      next: value,
      offset,
      onError,
      parentIndent: bs.indent,
      startOnNewline: true
    });
    if (!props.found) {
      if (props.anchor || props.tag || value) {
        if (value?.type === "block-seq")
          onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
        else
          onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
      } else {
        commentEnd = props.end;
        if (props.comment)
          seq2.comment = props.comment;
        continue;
      }
    }
    const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start, null, props, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bs.indent, value, onError);
    offset = node.range[2];
    seq2.items.push(node);
  }
  seq2.range = [bs.offset, offset, commentEnd ?? offset];
  return seq2;
}

// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
  let comment = "";
  if (end) {
    let hasSpace = false;
    let sep = "";
    for (const token of end) {
      const { source, type } = token;
      switch (type) {
        case "space":
          hasSpace = true;
          break;
        case "comment": {
          if (reqSpace && !hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += sep + cb;
          sep = "";
          break;
        }
        case "newline":
          if (comment)
            sep += source;
          hasSpace = true;
          break;
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
      }
      offset += source.length;
    }
  }
  return { comment, offset };
}

// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
  const isMap2 = fc.start.source === "{";
  const fcName = isMap2 ? "flow map" : "flow sequence";
  const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap : YAMLSeq);
  const coll = new NodeClass(ctx.schema);
  coll.flow = true;
  const atRoot = ctx.atRoot;
  if (atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = fc.offset + fc.start.source.length;
  for (let i = 0; i < fc.items.length; ++i) {
    const collItem = fc.items[i];
    const { start, key, sep, value } = collItem;
    const props = resolveProps(start, {
      flow: fcName,
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: fc.indent,
      startOnNewline: false
    });
    if (!props.found) {
      if (!props.anchor && !props.tag && !sep && !value) {
        if (i === 0 && props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        else if (i < fc.items.length - 1)
          onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
        if (props.comment) {
          if (coll.comment)
            coll.comment += "\n" + props.comment;
          else
            coll.comment = props.comment;
        }
        offset = props.end;
        continue;
      }
      if (!isMap2 && ctx.options.strict && containsNewline(key))
        onError(
          key,
          // checked by containsNewline()
          "MULTILINE_IMPLICIT_KEY",
          "Implicit keys of flow sequence pairs need to be on a single line"
        );
    }
    if (i === 0) {
      if (props.comma)
        onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
    } else {
      if (!props.comma)
        onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
      if (props.comment) {
        let prevItemComment = "";
        loop: for (const st of start) {
          switch (st.type) {
            case "comma":
            case "space":
              break;
            case "comment":
              prevItemComment = st.source.substring(1);
              break loop;
            default:
              break loop;
          }
        }
        if (prevItemComment) {
          let prev = coll.items[coll.items.length - 1];
          if (isPair(prev))
            prev = prev.value ?? prev.key;
          if (prev.comment)
            prev.comment += "\n" + prevItemComment;
          else
            prev.comment = prevItemComment;
          props.comment = props.comment.substring(prevItemComment.length + 1);
        }
      }
    }
    if (!isMap2 && !sep && !props.found) {
      const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
      coll.items.push(valueNode);
      offset = valueNode.range[2];
      if (isBlock(value))
        onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
    } else {
      ctx.atKey = true;
      const keyStart = props.end;
      const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start, null, props, onError);
      if (isBlock(key))
        onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
      ctx.atKey = false;
      const valueProps = resolveProps(sep ?? [], {
        flow: fcName,
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (valueProps.found) {
        if (!isMap2 && !props.found && ctx.options.strict) {
          if (sep)
            for (const st of sep) {
              if (st === valueProps.found)
                break;
              if (st.type === "newline") {
                onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                break;
              }
            }
          if (props.start < valueProps.found.offset - 1024)
            onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
        }
      } else if (value) {
        if ("source" in value && value.source?.[0] === ":")
          onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
        else
          onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
      if (valueNode) {
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      if (isMap2) {
        const map2 = coll;
        if (mapIncludes(ctx, map2.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        map2.items.push(pair);
      } else {
        const map2 = new YAMLMap(ctx.schema);
        map2.flow = true;
        map2.items.push(pair);
        const endRange = (valueNode ?? keyNode).range;
        map2.range = [keyNode.range[0], endRange[1], endRange[2]];
        coll.items.push(map2);
      }
      offset = valueNode ? valueNode.range[2] : valueProps.end;
    }
  }
  const expectedEnd = isMap2 ? "}" : "]";
  const [ce, ...ee] = fc.end;
  let cePos = offset;
  if (ce?.source === expectedEnd)
    cePos = ce.offset + ce.source.length;
  else {
    const name = fcName[0].toUpperCase() + fcName.substring(1);
    const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
    onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
    if (ce && ce.source.length !== 1)
      ee.unshift(ce);
  }
  if (ee.length > 0) {
    const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
    if (end.comment) {
      if (coll.comment)
        coll.comment += "\n" + end.comment;
      else
        coll.comment = end.comment;
    }
    coll.range = [fc.offset, cePos, end.offset];
  } else {
    coll.range = [fc.offset, cePos, cePos];
  }
  return coll;
}

// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
  const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
  const Coll = coll.constructor;
  if (tagName === "!" || tagName === Coll.tagName) {
    coll.tag = Coll.tagName;
    return coll;
  }
  if (tagName)
    coll.tag = tagName;
  return coll;
}
function composeCollection(CN2, ctx, token, props, onError) {
  const tagToken = props.tag;
  const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
  if (token.type === "block-seq") {
    const { anchor, newlineAfterProp: nl } = props;
    const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
    if (lastProp && (!nl || nl.offset < lastProp.offset)) {
      const message = "Missing newline after block sequence props";
      onError(lastProp, "MISSING_CHAR", message);
    }
  }
  const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
  if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
    return resolveCollection(CN2, ctx, token, onError, tagName);
  }
  let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
  if (!tag) {
    const kt = ctx.schema.knownTags[tagName];
    if (kt?.collection === expType) {
      ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
      tag = kt;
    } else {
      if (kt) {
        onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
      } else {
        onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
      }
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
  }
  const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
  const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
  const node = isNode(res) ? res : new Scalar(res);
  node.range = coll.range;
  node.tag = tagName;
  if (tag?.format)
    node.format = tag.format;
  return node;
}

// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
  const start = scalar.offset;
  const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
  if (!header)
    return { value: "", type: null, comment: "", range: [start, start, start] };
  const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
  const lines = scalar.source ? splitLines(scalar.source) : [];
  let chompStart = lines.length;
  for (let i = lines.length - 1; i >= 0; --i) {
    const content = lines[i][1];
    if (content === "" || content === "\r")
      chompStart = i;
    else
      break;
  }
  if (chompStart === 0) {
    const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
    let end2 = start + header.length;
    if (scalar.source)
      end2 += scalar.source.length;
    return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
  }
  let trimIndent = scalar.indent + header.indent;
  let offset = scalar.offset + header.length;
  let contentStart = 0;
  for (let i = 0; i < chompStart; ++i) {
    const [indent, content] = lines[i];
    if (content === "" || content === "\r") {
      if (header.indent === 0 && indent.length > trimIndent)
        trimIndent = indent.length;
    } else {
      if (indent.length < trimIndent) {
        const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
        onError(offset + indent.length, "MISSING_CHAR", message);
      }
      if (header.indent === 0)
        trimIndent = indent.length;
      contentStart = i;
      if (trimIndent === 0 && !ctx.atRoot) {
        const message = "Block scalar values in collections must be indented";
        onError(offset, "BAD_INDENT", message);
      }
      break;
    }
    offset += indent.length + content.length + 1;
  }
  for (let i = lines.length - 1; i >= chompStart; --i) {
    if (lines[i][0].length > trimIndent)
      chompStart = i + 1;
  }
  let value = "";
  let sep = "";
  let prevMoreIndented = false;
  for (let i = 0; i < contentStart; ++i)
    value += lines[i][0].slice(trimIndent) + "\n";
  for (let i = contentStart; i < chompStart; ++i) {
    let [indent, content] = lines[i];
    offset += indent.length + content.length + 1;
    const crlf = content[content.length - 1] === "\r";
    if (crlf)
      content = content.slice(0, -1);
    if (content && indent.length < trimIndent) {
      const src = header.indent ? "explicit indentation indicator" : "first line";
      const message = `Block scalar lines must not be less indented than their ${src}`;
      onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
      indent = "";
    }
    if (type === Scalar.BLOCK_LITERAL) {
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
    } else if (indent.length > trimIndent || content[0] === "	") {
      if (sep === " ")
        sep = "\n";
      else if (!prevMoreIndented && sep === "\n")
        sep = "\n\n";
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
      prevMoreIndented = true;
    } else if (content === "") {
      if (sep === "\n")
        value += "\n";
      else
        sep = "\n";
    } else {
      value += sep + content;
      sep = " ";
      prevMoreIndented = false;
    }
  }
  switch (header.chomp) {
    case "-":
      break;
    case "+":
      for (let i = chompStart; i < lines.length; ++i)
        value += "\n" + lines[i][0].slice(trimIndent);
      if (value[value.length - 1] !== "\n")
        value += "\n";
      break;
    default:
      value += "\n";
  }
  const end = start + header.length + scalar.source.length;
  return { value, type, comment: header.comment, range: [start, end, end] };
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
  if (props[0].type !== "block-scalar-header") {
    onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
    return null;
  }
  const { source } = props[0];
  const mode = source[0];
  let indent = 0;
  let chomp = "";
  let error = -1;
  for (let i = 1; i < source.length; ++i) {
    const ch = source[i];
    if (!chomp && (ch === "-" || ch === "+"))
      chomp = ch;
    else {
      const n = Number(ch);
      if (!indent && n)
        indent = n;
      else if (error === -1)
        error = offset + i;
    }
  }
  if (error !== -1)
    onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
  let hasSpace = false;
  let comment = "";
  let length = source.length;
  for (let i = 1; i < props.length; ++i) {
    const token = props[i];
    switch (token.type) {
      case "space":
        hasSpace = true;
      // fallthrough
      case "newline":
        length += token.source.length;
        break;
      case "comment":
        if (strict && !hasSpace) {
          const message = "Comments must be separated from other tokens by white space characters";
          onError(token, "MISSING_CHAR", message);
        }
        length += token.source.length;
        comment = token.source.substring(1);
        break;
      case "error":
        onError(token, "UNEXPECTED_TOKEN", token.message);
        length += token.source.length;
        break;
      /* istanbul ignore next should not happen */
      default: {
        const message = `Unexpected token in block scalar header: ${token.type}`;
        onError(token, "UNEXPECTED_TOKEN", message);
        const ts = token.source;
        if (ts && typeof ts === "string")
          length += ts.length;
      }
    }
  }
  return { mode, indent, chomp, comment, length };
}
function splitLines(source) {
  const split = source.split(/\n( *)/);
  const first = split[0];
  const m = first.match(/^( *)/);
  const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
  const lines = [line0];
  for (let i = 1; i < split.length; i += 2)
    lines.push([split[i], split[i + 1]]);
  return lines;
}

// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
  const { offset, type, source, end } = scalar;
  let _type;
  let value;
  const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
  switch (type) {
    case "scalar":
      _type = Scalar.PLAIN;
      value = plainValue(source, _onError);
      break;
    case "single-quoted-scalar":
      _type = Scalar.QUOTE_SINGLE;
      value = singleQuotedValue(source, _onError);
      break;
    case "double-quoted-scalar":
      _type = Scalar.QUOTE_DOUBLE;
      value = doubleQuotedValue(source, _onError);
      break;
    /* istanbul ignore next should not happen */
    default:
      onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
      return {
        value: "",
        type: null,
        comment: "",
        range: [offset, offset + source.length, offset + source.length]
      };
  }
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, strict, onError);
  return {
    value,
    type: _type,
    comment: re.comment,
    range: [offset, valueEnd, re.offset]
  };
}
function plainValue(source, onError) {
  let badChar = "";
  switch (source[0]) {
    /* istanbul ignore next should not happen */
    case "	":
      badChar = "a tab character";
      break;
    case ",":
      badChar = "flow indicator character ,";
      break;
    case "%":
      badChar = "directive indicator character %";
      break;
    case "|":
    case ">": {
      badChar = `block scalar indicator ${source[0]}`;
      break;
    }
    case "@":
    case "`": {
      badChar = `reserved character ${source[0]}`;
      break;
    }
  }
  if (badChar)
    onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
  return unfoldLines(source);
}
function singleQuotedValue(source, onError) {
  if (source[source.length - 1] !== "'" || source.length === 1)
    onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
  return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source) {
  const line = /(.*?)\r?\n/sy;
  let match = line.exec(source);
  if (!match)
    return source;
  let trimEnd, trimBoth;
  try {
    trimEnd = new RegExp("(?<![ 	])[ 	]+$");
    trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
  } catch {
    trimEnd = /[ \t]+$/;
    trimBoth = /^[ \t]+|[ \t]+$/g;
  }
  let res = match[1].replace(trimEnd, "");
  let sep = " ";
  let pos = line.lastIndex;
  while (match = line.exec(source)) {
    const lm = match[1].replace(trimBoth, "");
    if (lm === "") {
      if (sep === "\n")
        res += sep;
      else
        sep = "\n";
    } else {
      res += sep + lm;
      sep = " ";
    }
    pos = line.lastIndex;
  }
  const last = /[ \t]*(.*)/sy;
  last.lastIndex = pos;
  match = last.exec(source);
  return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source, onError) {
  let res = "";
  for (let i = 1; i < source.length - 1; ++i) {
    const ch = source[i];
    if (ch === "\r" && source[i + 1] === "\n")
      continue;
    if (ch === "\n") {
      const { fold, offset } = foldNewline(source, i);
      res += fold;
      i = offset;
    } else if (ch === "\\") {
      let next = source[++i];
      const cc = escapeCodes[next];
      if (cc)
        res += cc;
      else if (next === "\n") {
        next = source[i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "\r" && source[i + 1] === "\n") {
        next = source[++i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "x" || next === "u" || next === "U") {
        const length = next === "x" ? 2 : next === "u" ? 4 : 8;
        res += parseCharCode(source, i + 1, length, onError);
        i += length;
      } else {
        const raw = source.substr(i - 1, 2);
        onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        res += raw;
      }
    } else if (ch === " " || ch === "	") {
      const wsStart = i;
      let next = source[i + 1];
      while (next === " " || next === "	")
        next = source[++i + 1];
      if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
        res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
    } else {
      res += ch;
    }
  }
  if (source[source.length - 1] !== '"' || source.length === 1)
    onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
  return res;
}
function foldNewline(source, offset) {
  let fold = "";
  let ch = source[offset + 1];
  while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
    if (ch === "\r" && source[offset + 2] !== "\n")
      break;
    if (ch === "\n")
      fold += "\n";
    offset += 1;
    ch = source[offset + 1];
  }
  if (!fold)
    fold = " ";
  return { fold, offset };
}
var escapeCodes = {
  "0": "\0",
  // null character
  a: "\x07",
  // bell character
  b: "\b",
  // backspace
  e: "\x1B",
  // escape character
  f: "\f",
  // form feed
  n: "\n",
  // line feed
  r: "\r",
  // carriage return
  t: "	",
  // horizontal tab
  v: "\v",
  // vertical tab
  N: "",
  // Unicode next line
  _: " ",
  // Unicode non-breaking space
  L: "\u2028",
  // Unicode line separator
  P: "\u2029",
  // Unicode paragraph separator
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  "	": "	"
};
function parseCharCode(source, offset, length, onError) {
  const cc = source.substr(offset, length);
  const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
  const code = ok ? parseInt(cc, 16) : NaN;
  try {
    return String.fromCodePoint(code);
  } catch {
    const raw = source.substr(offset - 2, length + 2);
    onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
    return raw;
  }
}

// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
  const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
  const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
  let tag;
  if (ctx.options.stringKeys && ctx.atKey) {
    tag = ctx.schema[SCALAR];
  } else if (tagName)
    tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
  else if (token.type === "scalar")
    tag = findScalarTagByTest(ctx, value, token, onError);
  else
    tag = ctx.schema[SCALAR];
  let scalar;
  try {
    const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
    scalar = isScalar(res) ? res : new Scalar(res);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
    scalar = new Scalar(value);
  }
  scalar.range = range;
  scalar.source = value;
  if (type)
    scalar.type = type;
  if (tagName)
    scalar.tag = tagName;
  if (tag.format)
    scalar.format = tag.format;
  if (comment)
    scalar.comment = comment;
  return scalar;
}
function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
  if (tagName === "!")
    return schema4[SCALAR];
  const matchWithTest = [];
  for (const tag of schema4.tags) {
    if (!tag.collection && tag.tag === tagName) {
      if (tag.default && tag.test)
        matchWithTest.push(tag);
      else
        return tag;
    }
  }
  for (const tag of matchWithTest)
    if (tag.test?.test(value))
      return tag;
  const kt = schema4.knownTags[tagName];
  if (kt && !kt.collection) {
    schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
    return kt;
  }
  onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
  return schema4[SCALAR];
}
function findScalarTagByTest({ atKey, directives, schema: schema4 }, value, token, onError) {
  const tag = schema4.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema4[SCALAR];
  if (schema4.compat) {
    const compat = schema4.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema4[SCALAR];
    if (tag.tag !== compat.tag) {
      const ts = directives.tagString(tag.tag);
      const cs = directives.tagString(compat.tag);
      const msg = `Value may be parsed as either ${ts} or ${cs}`;
      onError(token, "TAG_RESOLVE_FAILED", msg, true);
    }
  }
  return tag;
}

// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
  if (before) {
    pos ?? (pos = before.length);
    for (let i = pos - 1; i >= 0; --i) {
      let st = before[i];
      switch (st.type) {
        case "space":
        case "comment":
        case "newline":
          offset -= st.source.length;
          continue;
      }
      st = before[++i];
      while (st?.type === "space") {
        offset += st.source.length;
        st = before[++i];
      }
      break;
    }
  }
  return offset;
}

// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = { composeNode, composeEmptyNode };
function composeNode(ctx, token, props, onError) {
  const atKey = ctx.atKey;
  const { spaceBefore, comment, anchor, tag } = props;
  let node;
  let isSrcToken = true;
  switch (token.type) {
    case "alias":
      node = composeAlias(ctx, token, onError);
      if (anchor || tag)
        onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
      break;
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "block-scalar":
      node = composeScalar(ctx, token, tag, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    case "block-map":
    case "block-seq":
    case "flow-collection":
      try {
        node = composeCollection(CN, ctx, token, props, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        onError(token, "RESOURCE_EXHAUSTION", message);
      }
      break;
    default: {
      const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
      onError(token, "UNEXPECTED_TOKEN", message);
      isSrcToken = false;
    }
  }
  node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
  if (anchor && node.anchor === "")
    onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
    const msg = "With stringKeys, all keys must be strings";
    onError(tag ?? token, "NON_STRING_KEY", msg);
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    if (token.type === "scalar" && token.source === "")
      node.comment = comment;
    else
      node.commentBefore = comment;
  }
  if (ctx.options.keepSourceTokens && isSrcToken)
    node.srcToken = token;
  return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
  const token = {
    type: "scalar",
    offset: emptyScalarPosition(offset, before, pos),
    indent: -1,
    source: ""
  };
  const node = composeScalar(ctx, token, tag, onError);
  if (anchor) {
    node.anchor = anchor.source.substring(1);
    if (node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    node.comment = comment;
    node.range[2] = end;
  }
  return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
  const alias = new Alias(source.substring(1));
  if (alias.source === "")
    onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
  if (alias.source.endsWith(":"))
    onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, options.strict, onError);
  alias.range = [offset, valueEnd, re.offset];
  if (re.comment)
    alias.comment = re.comment;
  return alias;
}

// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start, value, end }, onError) {
  const opts = Object.assign({ _directives: directives }, options);
  const doc = new Document(void 0, opts);
  const ctx = {
    atKey: false,
    atRoot: true,
    directives: doc.directives,
    options: doc.options,
    schema: doc.schema
  };
  const props = resolveProps(start, {
    indicator: "doc-start",
    next: value ?? end?.[0],
    offset,
    onError,
    parentIndent: 0,
    startOnNewline: true
  });
  if (props.found) {
    doc.directives.docStart = true;
    if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
      onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
  }
  doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
  const contentEnd = doc.contents.range[2];
  const re = resolveEnd(end, contentEnd, false, onError);
  if (re.comment)
    doc.comment = re.comment;
  doc.range = [offset, contentEnd, re.offset];
  return doc;
}

// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
  if (typeof src === "number")
    return [src, src + 1];
  if (Array.isArray(src))
    return src.length === 2 ? src : [src[0], src[1]];
  const { offset, source } = src;
  return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
  let comment = "";
  let atComment = false;
  let afterEmptyLine = false;
  for (let i = 0; i < prelude.length; ++i) {
    const source = prelude[i];
    switch (source[0]) {
      case "#":
        comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
        atComment = true;
        afterEmptyLine = false;
        break;
      case "%":
        if (prelude[i + 1]?.[0] !== "#")
          i += 1;
        atComment = false;
        break;
      default:
        if (!atComment)
          afterEmptyLine = true;
        atComment = false;
    }
  }
  return { comment, afterEmptyLine };
}
var Composer = class {
  constructor(options = {}) {
    this.doc = null;
    this.atDirectives = false;
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
    this.onError = (source, code, message, warning) => {
      const pos = getErrorPos(source);
      if (warning)
        this.warnings.push(new YAMLWarning(pos, code, message));
      else
        this.errors.push(new YAMLParseError(pos, code, message));
    };
    this.directives = new Directives({ version: options.version || "1.2" });
    this.options = options;
  }
  decorate(doc, afterDoc) {
    const { comment, afterEmptyLine } = parsePrelude(this.prelude);
    if (comment) {
      const dc = doc.contents;
      if (afterDoc) {
        doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
      } else if (afterEmptyLine || doc.directives.docStart || !dc) {
        doc.commentBefore = comment;
      } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
        let it = dc.items[0];
        if (isPair(it))
          it = it.key;
        const cb = it.commentBefore;
        it.commentBefore = cb ? `${comment}
${cb}` : comment;
      } else {
        const cb = dc.commentBefore;
        dc.commentBefore = cb ? `${comment}
${cb}` : comment;
      }
    }
    if (afterDoc) {
      for (let i = 0; i < this.errors.length; ++i)
        doc.errors.push(this.errors[i]);
      for (let i = 0; i < this.warnings.length; ++i)
        doc.warnings.push(this.warnings[i]);
    } else {
      doc.errors = this.errors;
      doc.warnings = this.warnings;
    }
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
  }
  /**
   * Current stream status information.
   *
   * Mostly useful at the end of input for an empty stream.
   */
  streamInfo() {
    return {
      comment: parsePrelude(this.prelude).comment,
      directives: this.directives,
      errors: this.errors,
      warnings: this.warnings
    };
  }
  /**
   * Compose tokens into documents.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *compose(tokens, forceDoc = false, endOffset = -1) {
    for (const token of tokens)
      yield* this.next(token);
    yield* this.end(forceDoc, endOffset);
  }
  /** Advance the composer by one CST token. */
  *next(token) {
    switch (token.type) {
      case "directive":
        this.directives.add(token.source, (offset, message, warning) => {
          const pos = getErrorPos(token);
          pos[0] += offset;
          this.onError(pos, "BAD_DIRECTIVE", message, warning);
        });
        this.prelude.push(token.source);
        this.atDirectives = true;
        break;
      case "document": {
        const doc = composeDoc(this.options, this.directives, token, this.onError);
        if (this.atDirectives && !doc.directives.docStart)
          this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
        this.decorate(doc, false);
        if (this.doc)
          yield this.doc;
        this.doc = doc;
        this.atDirectives = false;
        break;
      }
      case "byte-order-mark":
      case "space":
        break;
      case "comment":
      case "newline":
        this.prelude.push(token.source);
        break;
      case "error": {
        const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
        const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
        if (this.atDirectives || !this.doc)
          this.errors.push(error);
        else
          this.doc.errors.push(error);
        break;
      }
      case "doc-end": {
        if (!this.doc) {
          const msg = "Unexpected doc-end without preceding document";
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
          break;
        }
        this.doc.directives.docEnd = true;
        const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
        this.decorate(this.doc, true);
        if (end.comment) {
          const dc = this.doc.comment;
          this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
        }
        this.doc.range[2] = end.offset;
        break;
      }
      default:
        this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
    }
  }
  /**
   * Call at end of input to yield any remaining document.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *end(forceDoc = false, endOffset = -1) {
    if (this.doc) {
      this.decorate(this.doc, true);
      yield this.doc;
      this.doc = null;
    } else if (forceDoc) {
      const opts = Object.assign({ _directives: this.directives }, this.options);
      const doc = new Document(void 0, opts);
      if (this.atDirectives)
        this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
      doc.range = [0, endOffset, endOffset];
      this.decorate(doc, false);
      yield doc;
    }
  }
};

// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK2 = /* @__PURE__ */ Symbol("break visit");
var SKIP2 = /* @__PURE__ */ Symbol("skip children");
var REMOVE2 = /* @__PURE__ */ Symbol("remove item");
function visit2(cst, visitor) {
  if ("type" in cst && cst.type === "document")
    cst = { start: cst.start, value: cst.value };
  _visit(Object.freeze([]), cst, visitor);
}
visit2.BREAK = BREAK2;
visit2.SKIP = SKIP2;
visit2.REMOVE = REMOVE2;
visit2.itemAtPath = (cst, path9) => {
  let item = cst;
  for (const [field, index] of path9) {
    const tok = item?.[field];
    if (tok && "items" in tok) {
      item = tok.items[index];
    } else
      return void 0;
  }
  return item;
};
visit2.parentCollection = (cst, path9) => {
  const parent = visit2.itemAtPath(cst, path9.slice(0, -1));
  const field = path9[path9.length - 1][0];
  const coll = parent?.[field];
  if (coll && "items" in coll)
    return coll;
  throw new Error("Parent collection not found");
};
function _visit(path9, item, visitor) {
  let ctrl = visitor(item, path9);
  if (typeof ctrl === "symbol")
    return ctrl;
  for (const field of ["key", "value"]) {
    const token = item[field];
    if (token && "items" in token) {
      for (let i = 0; i < token.items.length; ++i) {
        const ci = _visit(Object.freeze(path9.concat([[field, i]])), token.items[i], visitor);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK2)
          return BREAK2;
        else if (ci === REMOVE2) {
          token.items.splice(i, 1);
          i -= 1;
        }
      }
      if (typeof ctrl === "function" && field === "key")
        ctrl = ctrl(item, path9);
    }
  }
  return typeof ctrl === "function" ? ctrl(item, path9) : ctrl;
}

// node_modules/yaml/browser/dist/parse/cst.js
var BOM = "\uFEFF";
var DOCUMENT = "";
var FLOW_END = "";
var SCALAR2 = "";
function tokenType(source) {
  switch (source) {
    case BOM:
      return "byte-order-mark";
    case DOCUMENT:
      return "doc-mode";
    case FLOW_END:
      return "flow-error-end";
    case SCALAR2:
      return "scalar";
    case "---":
      return "doc-start";
    case "...":
      return "doc-end";
    case "":
    case "\n":
    case "\r\n":
      return "newline";
    case "-":
      return "seq-item-ind";
    case "?":
      return "explicit-key-ind";
    case ":":
      return "map-value-ind";
    case "{":
      return "flow-map-start";
    case "}":
      return "flow-map-end";
    case "[":
      return "flow-seq-start";
    case "]":
      return "flow-seq-end";
    case ",":
      return "comma";
  }
  switch (source[0]) {
    case " ":
    case "	":
      return "space";
    case "#":
      return "comment";
    case "%":
      return "directive-line";
    case "*":
      return "alias";
    case "&":
      return "anchor";
    case "!":
      return "tag";
    case "'":
      return "single-quoted-scalar";
    case '"':
      return "double-quoted-scalar";
    case "|":
    case ">":
      return "block-scalar-header";
  }
  return null;
}

// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
  switch (ch) {
    case void 0:
    case " ":
    case "\n":
    case "\r":
    case "	":
      return true;
    default:
      return false;
  }
}
var hexDigits = new Set("0123456789ABCDEFabcdef");
var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = new Set(",[]{}");
var invalidAnchorChars = new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
var Lexer = class {
  constructor() {
    this.atEnd = false;
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    this.buffer = "";
    this.flowKey = false;
    this.flowLevel = 0;
    this.indentNext = 0;
    this.indentValue = 0;
    this.lineEndPos = null;
    this.next = null;
    this.pos = 0;
  }
  /**
   * Generate YAML tokens from the `source` string. If `incomplete`,
   * a part of the last line may be left as a buffer for the next call.
   *
   * @returns A generator of lexical tokens
   */
  *lex(source, incomplete = false) {
    if (source) {
      if (typeof source !== "string")
        throw TypeError("source is not a string");
      this.buffer = this.buffer ? this.buffer + source : source;
      this.lineEndPos = null;
    }
    this.atEnd = !incomplete;
    let next = this.next ?? "stream";
    while (next && (incomplete || this.hasChars(1)))
      next = yield* this.parseNext(next);
  }
  atLineEnd() {
    let i = this.pos;
    let ch = this.buffer[i];
    while (ch === " " || ch === "	")
      ch = this.buffer[++i];
    if (!ch || ch === "#" || ch === "\n")
      return true;
    if (ch === "\r")
      return this.buffer[i + 1] === "\n";
    return false;
  }
  charAt(n) {
    return this.buffer[this.pos + n];
  }
  continueScalar(offset) {
    let ch = this.buffer[offset];
    if (this.indentNext > 0) {
      let indent = 0;
      while (ch === " ")
        ch = this.buffer[++indent + offset];
      if (ch === "\r") {
        const next = this.buffer[indent + offset + 1];
        if (next === "\n" || !next && !this.atEnd)
          return offset + indent + 1;
      }
      return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
    }
    if (ch === "-" || ch === ".") {
      const dt = this.buffer.substr(offset, 3);
      if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
        return -1;
    }
    return offset;
  }
  getLine() {
    let end = this.lineEndPos;
    if (typeof end !== "number" || end !== -1 && end < this.pos) {
      end = this.buffer.indexOf("\n", this.pos);
      this.lineEndPos = end;
    }
    if (end === -1)
      return this.atEnd ? this.buffer.substring(this.pos) : null;
    if (this.buffer[end - 1] === "\r")
      end -= 1;
    return this.buffer.substring(this.pos, end);
  }
  hasChars(n) {
    return this.pos + n <= this.buffer.length;
  }
  setNext(state) {
    this.buffer = this.buffer.substring(this.pos);
    this.pos = 0;
    this.lineEndPos = null;
    this.next = state;
    return null;
  }
  peek(n) {
    return this.buffer.substr(this.pos, n);
  }
  *parseNext(next) {
    switch (next) {
      case "stream":
        return yield* this.parseStream();
      case "line-start":
        return yield* this.parseLineStart();
      case "block-start":
        return yield* this.parseBlockStart();
      case "doc":
        return yield* this.parseDocument();
      case "flow":
        return yield* this.parseFlowCollection();
      case "quoted-scalar":
        return yield* this.parseQuotedScalar();
      case "block-scalar":
        return yield* this.parseBlockScalar();
      case "plain-scalar":
        return yield* this.parsePlainScalar();
    }
  }
  *parseStream() {
    let line = this.getLine();
    if (line === null)
      return this.setNext("stream");
    if (line[0] === BOM) {
      yield* this.pushCount(1);
      line = line.substring(1);
    }
    if (line[0] === "%") {
      let dirEnd = line.length;
      let cs = line.indexOf("#");
      while (cs !== -1) {
        const ch = line[cs - 1];
        if (ch === " " || ch === "	") {
          dirEnd = cs - 1;
          break;
        } else {
          cs = line.indexOf("#", cs + 1);
        }
      }
      while (true) {
        const ch = line[dirEnd - 1];
        if (ch === " " || ch === "	")
          dirEnd -= 1;
        else
          break;
      }
      const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
      yield* this.pushCount(line.length - n);
      this.pushNewline();
      return "stream";
    }
    if (this.atLineEnd()) {
      const sp = yield* this.pushSpaces(true);
      yield* this.pushCount(line.length - sp);
      yield* this.pushNewline();
      return "stream";
    }
    yield DOCUMENT;
    return yield* this.parseLineStart();
  }
  *parseLineStart() {
    const ch = this.charAt(0);
    if (!ch && !this.atEnd)
      return this.setNext("line-start");
    if (ch === "-" || ch === ".") {
      if (!this.atEnd && !this.hasChars(4))
        return this.setNext("line-start");
      const s = this.peek(3);
      if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
        yield* this.pushCount(3);
        this.indentValue = 0;
        this.indentNext = 0;
        return s === "---" ? "doc" : "stream";
      }
    }
    this.indentValue = yield* this.pushSpaces(false);
    if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
      this.indentNext = this.indentValue;
    return yield* this.parseBlockStart();
  }
  *parseBlockStart() {
    const [ch0, ch1] = this.peek(2);
    if (!ch1 && !this.atEnd)
      return this.setNext("block-start");
    if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
      const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
      this.indentNext = this.indentValue + 1;
      this.indentValue += n;
      return "block-start";
    }
    return "doc";
  }
  *parseDocument() {
    yield* this.pushSpaces(true);
    const line = this.getLine();
    if (line === null)
      return this.setNext("doc");
    let n = yield* this.pushIndicators();
    switch (line[n]) {
      case "#":
        yield* this.pushCount(line.length - n);
      // fallthrough
      case void 0:
        yield* this.pushNewline();
        return yield* this.parseLineStart();
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel = 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        return "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "doc";
      case '"':
      case "'":
        return yield* this.parseQuotedScalar();
      case "|":
      case ">":
        n += yield* this.parseBlockScalarHeader();
        n += yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - n);
        yield* this.pushNewline();
        return yield* this.parseBlockScalar();
      default:
        return yield* this.parsePlainScalar();
    }
  }
  *parseFlowCollection() {
    let nl, sp;
    let indent = -1;
    do {
      nl = yield* this.pushNewline();
      if (nl > 0) {
        sp = yield* this.pushSpaces(false);
        this.indentValue = indent = sp;
      } else {
        sp = 0;
      }
      sp += yield* this.pushSpaces(true);
    } while (nl + sp > 0);
    const line = this.getLine();
    if (line === null)
      return this.setNext("flow");
    if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
      const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
      if (!atFlowEndMarker) {
        this.flowLevel = 0;
        yield FLOW_END;
        return yield* this.parseLineStart();
      }
    }
    let n = 0;
    while (line[n] === ",") {
      n += yield* this.pushCount(1);
      n += yield* this.pushSpaces(true);
      this.flowKey = false;
    }
    n += yield* this.pushIndicators();
    switch (line[n]) {
      case void 0:
        return "flow";
      case "#":
        yield* this.pushCount(line.length - n);
        return "flow";
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel += 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        this.flowKey = true;
        this.flowLevel -= 1;
        return this.flowLevel ? "flow" : "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "flow";
      case '"':
      case "'":
        this.flowKey = true;
        return yield* this.parseQuotedScalar();
      case ":": {
        const next = this.charAt(1);
        if (this.flowKey || isEmpty(next) || next === ",") {
          this.flowKey = false;
          yield* this.pushCount(1);
          yield* this.pushSpaces(true);
          return "flow";
        }
      }
      // fallthrough
      default:
        this.flowKey = false;
        return yield* this.parsePlainScalar();
    }
  }
  *parseQuotedScalar() {
    const quote = this.charAt(0);
    let end = this.buffer.indexOf(quote, this.pos + 1);
    if (quote === "'") {
      while (end !== -1 && this.buffer[end + 1] === "'")
        end = this.buffer.indexOf("'", end + 2);
    } else {
      while (end !== -1) {
        let n = 0;
        while (this.buffer[end - 1 - n] === "\\")
          n += 1;
        if (n % 2 === 0)
          break;
        end = this.buffer.indexOf('"', end + 1);
      }
    }
    const qb = this.buffer.substring(0, end);
    let nl = qb.indexOf("\n", this.pos);
    if (nl !== -1) {
      while (nl !== -1) {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = qb.indexOf("\n", cs);
      }
      if (nl !== -1) {
        end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
      }
    }
    if (end === -1) {
      if (!this.atEnd)
        return this.setNext("quoted-scalar");
      end = this.buffer.length;
    }
    yield* this.pushToIndex(end + 1, false);
    return this.flowLevel ? "flow" : "doc";
  }
  *parseBlockScalarHeader() {
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    let i = this.pos;
    while (true) {
      const ch = this.buffer[++i];
      if (ch === "+")
        this.blockScalarKeep = true;
      else if (ch > "0" && ch <= "9")
        this.blockScalarIndent = Number(ch) - 1;
      else if (ch !== "-")
        break;
    }
    return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
  }
  *parseBlockScalar() {
    let nl = this.pos - 1;
    let indent = 0;
    let ch;
    loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
      switch (ch) {
        case " ":
          indent += 1;
          break;
        case "\n":
          nl = i2;
          indent = 0;
          break;
        case "\r": {
          const next = this.buffer[i2 + 1];
          if (!next && !this.atEnd)
            return this.setNext("block-scalar");
          if (next === "\n")
            break;
        }
        // fallthrough
        default:
          break loop;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("block-scalar");
    if (indent >= this.indentNext) {
      if (this.blockScalarIndent === -1)
        this.indentNext = indent;
      else {
        this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
      }
      do {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = this.buffer.indexOf("\n", cs);
      } while (nl !== -1);
      if (nl === -1) {
        if (!this.atEnd)
          return this.setNext("block-scalar");
        nl = this.buffer.length;
      }
    }
    let i = nl + 1;
    ch = this.buffer[i];
    while (ch === " ")
      ch = this.buffer[++i];
    if (ch === "	") {
      while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
        ch = this.buffer[++i];
      nl = i - 1;
    } else if (!this.blockScalarKeep) {
      do {
        let i2 = nl - 1;
        let ch2 = this.buffer[i2];
        if (ch2 === "\r")
          ch2 = this.buffer[--i2];
        const lastChar = i2;
        while (ch2 === " ")
          ch2 = this.buffer[--i2];
        if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
          nl = i2;
        else
          break;
      } while (true);
    }
    yield SCALAR2;
    yield* this.pushToIndex(nl + 1, true);
    return yield* this.parseLineStart();
  }
  *parsePlainScalar() {
    const inFlow = this.flowLevel > 0;
    let end = this.pos - 1;
    let i = this.pos - 1;
    let ch;
    while (ch = this.buffer[++i]) {
      if (ch === ":") {
        const next = this.buffer[i + 1];
        if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
          break;
        end = i;
      } else if (isEmpty(ch)) {
        let next = this.buffer[i + 1];
        if (ch === "\r") {
          if (next === "\n") {
            i += 1;
            ch = "\n";
            next = this.buffer[i + 1];
          } else
            end = i;
        }
        if (next === "#" || inFlow && flowIndicatorChars.has(next))
          break;
        if (ch === "\n") {
          const cs = this.continueScalar(i + 1);
          if (cs === -1)
            break;
          i = Math.max(i, cs - 2);
        }
      } else {
        if (inFlow && flowIndicatorChars.has(ch))
          break;
        end = i;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("plain-scalar");
    yield SCALAR2;
    yield* this.pushToIndex(end + 1, true);
    return inFlow ? "flow" : "doc";
  }
  *pushCount(n) {
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos += n;
      return n;
    }
    return 0;
  }
  *pushToIndex(i, allowEmpty) {
    const s = this.buffer.slice(this.pos, i);
    if (s) {
      yield s;
      this.pos += s.length;
      return s.length;
    } else if (allowEmpty)
      yield "";
    return 0;
  }
  *pushIndicators() {
    let n = 0;
    loop: while (true) {
      switch (this.charAt(0)) {
        case "!":
          n += yield* this.pushTag();
          n += yield* this.pushSpaces(true);
          continue loop;
        case "&":
          n += yield* this.pushUntil(isNotAnchorChar);
          n += yield* this.pushSpaces(true);
          continue loop;
        case "-":
        // this is an error
        case "?":
        // this is an error outside flow collections
        case ":": {
          const inFlow = this.flowLevel > 0;
          const ch1 = this.charAt(1);
          if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
            if (!inFlow)
              this.indentNext = this.indentValue + 1;
            else if (this.flowKey)
              this.flowKey = false;
            n += yield* this.pushCount(1);
            n += yield* this.pushSpaces(true);
            continue loop;
          }
        }
      }
      break loop;
    }
    return n;
  }
  *pushTag() {
    if (this.charAt(1) === "<") {
      let i = this.pos + 2;
      let ch = this.buffer[i];
      while (!isEmpty(ch) && ch !== ">")
        ch = this.buffer[++i];
      return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
    } else {
      let i = this.pos + 1;
      let ch = this.buffer[i];
      while (ch) {
        if (tagChars.has(ch))
          ch = this.buffer[++i];
        else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
          ch = this.buffer[i += 3];
        } else
          break;
      }
      return yield* this.pushToIndex(i, false);
    }
  }
  *pushNewline() {
    const ch = this.buffer[this.pos];
    if (ch === "\n")
      return yield* this.pushCount(1);
    else if (ch === "\r" && this.charAt(1) === "\n")
      return yield* this.pushCount(2);
    else
      return 0;
  }
  *pushSpaces(allowTabs) {
    let i = this.pos - 1;
    let ch;
    do {
      ch = this.buffer[++i];
    } while (ch === " " || allowTabs && ch === "	");
    const n = i - this.pos;
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos = i;
    }
    return n;
  }
  *pushUntil(test) {
    let i = this.pos;
    let ch = this.buffer[i];
    while (!test(ch))
      ch = this.buffer[++i];
    return yield* this.pushToIndex(i, false);
  }
};

// node_modules/yaml/browser/dist/parse/line-counter.js
var LineCounter = class {
  constructor() {
    this.lineStarts = [];
    this.addNewLine = (offset) => this.lineStarts.push(offset);
    this.linePos = (offset) => {
      let low = 0;
      let high = this.lineStarts.length;
      while (low < high) {
        const mid = low + high >> 1;
        if (this.lineStarts[mid] < offset)
          low = mid + 1;
        else
          high = mid;
      }
      if (this.lineStarts[low] === offset)
        return { line: low + 1, col: 1 };
      if (low === 0)
        return { line: 0, col: offset };
      const start = this.lineStarts[low - 1];
      return { line: low, col: offset - start + 1 };
    };
  }
};

// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
  for (let i = 0; i < list.length; ++i)
    if (list[i].type === type)
      return true;
  return false;
}
function findNonEmptyIndex(list) {
  for (let i = 0; i < list.length; ++i) {
    switch (list[i].type) {
      case "space":
      case "comment":
      case "newline":
        break;
      default:
        return i;
    }
  }
  return -1;
}
function isFlowToken(token) {
  switch (token?.type) {
    case "alias":
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "flow-collection":
      return true;
    default:
      return false;
  }
}
function getPrevProps(parent) {
  switch (parent.type) {
    case "document":
      return parent.start;
    case "block-map": {
      const it = parent.items[parent.items.length - 1];
      return it.sep ?? it.start;
    }
    case "block-seq":
      return parent.items[parent.items.length - 1].start;
    /* istanbul ignore next should not happen */
    default:
      return [];
  }
}
function getFirstKeyStartProps(prev) {
  if (prev.length === 0)
    return [];
  let i = prev.length;
  loop: while (--i >= 0) {
    switch (prev[i].type) {
      case "doc-start":
      case "explicit-key-ind":
      case "map-value-ind":
      case "seq-item-ind":
      case "newline":
        break loop;
    }
  }
  while (prev[++i]?.type === "space") {
  }
  return prev.splice(i, prev.length);
}
function arrayPushArray(target, source) {
  if (source.length < 1e5)
    Array.prototype.push.apply(target, source);
  else
    for (let i = 0; i < source.length; ++i)
      target.push(source[i]);
}
function fixFlowSeqItems(fc) {
  if (fc.start.type === "flow-seq-start") {
    for (const it of fc.items) {
      if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
        if (it.key)
          it.value = it.key;
        delete it.key;
        if (isFlowToken(it.value)) {
          if (it.value.end)
            arrayPushArray(it.value.end, it.sep);
          else
            it.value.end = it.sep;
        } else
          arrayPushArray(it.start, it.sep);
        delete it.sep;
      }
    }
  }
}
var Parser = class {
  /**
   * @param onNewLine - If defined, called separately with the start position of
   *   each new line (in `parse()`, including the start of input).
   */
  constructor(onNewLine) {
    this.atNewLine = true;
    this.atScalar = false;
    this.indent = 0;
    this.offset = 0;
    this.onKeyLine = false;
    this.stack = [];
    this.source = "";
    this.type = "";
    this.lexer = new Lexer();
    this.onNewLine = onNewLine;
  }
  /**
   * Parse `source` as a YAML stream.
   * If `incomplete`, a part of the last line may be left as a buffer for the next call.
   *
   * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
   *
   * @returns A generator of tokens representing each directive, document, and other structure.
   */
  *parse(source, incomplete = false) {
    if (this.onNewLine && this.offset === 0)
      this.onNewLine(0);
    for (const lexeme of this.lexer.lex(source, incomplete))
      yield* this.next(lexeme);
    if (!incomplete)
      yield* this.end();
  }
  /**
   * Advance the parser by the `source` of one lexical token.
   */
  *next(source) {
    this.source = source;
    if (this.atScalar) {
      this.atScalar = false;
      yield* this.step();
      this.offset += source.length;
      return;
    }
    const type = tokenType(source);
    if (!type) {
      const message = `Not a YAML token: ${source}`;
      yield* this.pop({ type: "error", offset: this.offset, message, source });
      this.offset += source.length;
    } else if (type === "scalar") {
      this.atNewLine = false;
      this.atScalar = true;
      this.type = "scalar";
    } else {
      this.type = type;
      yield* this.step();
      switch (type) {
        case "newline":
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine)
            this.onNewLine(this.offset + source.length);
          break;
        case "space":
          if (this.atNewLine && source[0] === " ")
            this.indent += source.length;
          break;
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
          if (this.atNewLine)
            this.indent += source.length;
          break;
        case "doc-mode":
        case "flow-error-end":
          return;
        default:
          this.atNewLine = false;
      }
      this.offset += source.length;
    }
  }
  /** Call at end of input to push out any remaining constructions */
  *end() {
    while (this.stack.length > 0)
      yield* this.pop();
  }
  get sourceToken() {
    const st = {
      type: this.type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
    return st;
  }
  *step() {
    const top = this.peek(1);
    if (this.type === "doc-end" && top?.type !== "doc-end") {
      while (this.stack.length > 0)
        yield* this.pop();
      this.stack.push({
        type: "doc-end",
        offset: this.offset,
        source: this.source
      });
      return;
    }
    if (!top)
      return yield* this.stream();
    switch (top.type) {
      case "document":
        return yield* this.document(top);
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return yield* this.scalar(top);
      case "block-scalar":
        return yield* this.blockScalar(top);
      case "block-map":
        return yield* this.blockMap(top);
      case "block-seq":
        return yield* this.blockSequence(top);
      case "flow-collection":
        return yield* this.flowCollection(top);
      case "doc-end":
        return yield* this.documentEnd(top);
    }
    yield* this.pop();
  }
  peek(n) {
    return this.stack[this.stack.length - n];
  }
  *pop(error) {
    const token = error ?? this.stack.pop();
    if (!token) {
      const message = "Tried to pop an empty stack";
      yield { type: "error", offset: this.offset, source: "", message };
    } else if (this.stack.length === 0) {
      yield token;
    } else {
      const top = this.peek(1);
      if (token.type === "block-scalar") {
        token.indent = "indent" in top ? top.indent : 0;
      } else if (token.type === "flow-collection" && top.type === "document") {
        token.indent = 0;
      }
      if (token.type === "flow-collection")
        fixFlowSeqItems(token);
      switch (top.type) {
        case "document":
          top.value = token;
          break;
        case "block-scalar":
          top.props.push(token);
          break;
        case "block-map": {
          const it = top.items[top.items.length - 1];
          if (it.value) {
            top.items.push({ start: [], key: token, sep: [] });
            this.onKeyLine = true;
            return;
          } else if (it.sep) {
            it.value = token;
          } else {
            Object.assign(it, { key: token, sep: [] });
            this.onKeyLine = !it.explicitKey;
            return;
          }
          break;
        }
        case "block-seq": {
          const it = top.items[top.items.length - 1];
          if (it.value)
            top.items.push({ start: [], value: token });
          else
            it.value = token;
          break;
        }
        case "flow-collection": {
          const it = top.items[top.items.length - 1];
          if (!it || it.value)
            top.items.push({ start: [], key: token, sep: [] });
          else if (it.sep)
            it.value = token;
          else
            Object.assign(it, { key: token, sep: [] });
          return;
        }
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.pop(token);
      }
      if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
        const last = token.items[token.items.length - 1];
        if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
          if (top.type === "document")
            top.end = last.start;
          else
            top.items.push({ start: last.start });
          token.items.splice(-1, 1);
        }
      }
    }
  }
  *stream() {
    switch (this.type) {
      case "directive-line":
        yield { type: "directive", offset: this.offset, source: this.source };
        return;
      case "byte-order-mark":
      case "space":
      case "comment":
      case "newline":
        yield this.sourceToken;
        return;
      case "doc-mode":
      case "doc-start": {
        const doc = {
          type: "document",
          offset: this.offset,
          start: []
        };
        if (this.type === "doc-start")
          doc.start.push(this.sourceToken);
        this.stack.push(doc);
        return;
      }
    }
    yield {
      type: "error",
      offset: this.offset,
      message: `Unexpected ${this.type} token in YAML stream`,
      source: this.source
    };
  }
  *document(doc) {
    if (doc.value)
      return yield* this.lineEnd(doc);
    switch (this.type) {
      case "doc-start": {
        if (findNonEmptyIndex(doc.start) !== -1) {
          yield* this.pop();
          yield* this.step();
        } else
          doc.start.push(this.sourceToken);
        return;
      }
      case "anchor":
      case "tag":
      case "space":
      case "comment":
      case "newline":
        doc.start.push(this.sourceToken);
        return;
    }
    const bv = this.startBlockValue(doc);
    if (bv)
      this.stack.push(bv);
    else {
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML document`,
        source: this.source
      };
    }
  }
  *scalar(scalar) {
    if (this.type === "map-value-ind") {
      const prev = getPrevProps(this.peek(2));
      const start = getFirstKeyStartProps(prev);
      let sep;
      if (scalar.end) {
        sep = scalar.end;
        sep.push(this.sourceToken);
        delete scalar.end;
      } else
        sep = [this.sourceToken];
      const map2 = {
        type: "block-map",
        offset: scalar.offset,
        indent: scalar.indent,
        items: [{ start, key: scalar, sep }]
      };
      this.onKeyLine = true;
      this.stack[this.stack.length - 1] = map2;
    } else
      yield* this.lineEnd(scalar);
  }
  *blockScalar(scalar) {
    switch (this.type) {
      case "space":
      case "comment":
      case "newline":
        scalar.props.push(this.sourceToken);
        return;
      case "scalar":
        scalar.source = this.source;
        this.atNewLine = true;
        this.indent = 0;
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        yield* this.pop();
        break;
      /* istanbul ignore next should not happen */
      default:
        yield* this.pop();
        yield* this.step();
    }
  }
  *blockMap(map2) {
    const it = map2.items[map2.items.length - 1];
    switch (this.type) {
      case "newline":
        this.onKeyLine = false;
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          it.start.push(this.sourceToken);
        }
        return;
      case "space":
      case "comment":
        if (it.value) {
          map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          if (this.atIndentedComment(it.start, map2.indent)) {
            const prev = map2.items[map2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it.start);
              end.push(this.sourceToken);
              map2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
    }
    if (this.indent >= map2.indent) {
      const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
      const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
      let start = [];
      if (atNextItem && it.sep && !it.value) {
        const nl = [];
        for (let i = 0; i < it.sep.length; ++i) {
          const st = it.sep[i];
          switch (st.type) {
            case "newline":
              nl.push(i);
              break;
            case "space":
              break;
            case "comment":
              if (st.indent > map2.indent)
                nl.length = 0;
              break;
            default:
              nl.length = 0;
          }
        }
        if (nl.length >= 2)
          start = it.sep.splice(nl[1]);
      }
      switch (this.type) {
        case "anchor":
        case "tag":
          if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start });
            this.onKeyLine = true;
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "explicit-key-ind":
          if (!it.sep && !it.explicitKey) {
            it.start.push(this.sourceToken);
            it.explicitKey = true;
          } else if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start, explicitKey: true });
          } else {
            this.stack.push({
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken], explicitKey: true }]
            });
          }
          this.onKeyLine = true;
          return;
        case "map-value-ind":
          if (it.explicitKey) {
            if (!it.sep) {
              if (includesToken(it.start, "newline")) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else {
                const start2 = getFirstKeyStartProps(it.start);
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                });
              }
            } else if (it.value) {
              map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start, key: null, sep: [this.sourceToken] }]
              });
            } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
              const start2 = getFirstKeyStartProps(it.start);
              const key = it.key;
              const sep = it.sep;
              sep.push(this.sourceToken);
              delete it.key;
              delete it.sep;
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start2, key, sep }]
              });
            } else if (start.length > 0) {
              it.sep = it.sep.concat(start, this.sourceToken);
            } else {
              it.sep.push(this.sourceToken);
            }
          } else {
            if (!it.sep) {
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            } else if (it.value || atNextItem) {
              map2.items.push({ start, key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [], key: null, sep: [this.sourceToken] }]
              });
            } else {
              it.sep.push(this.sourceToken);
            }
          }
          this.onKeyLine = true;
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (atNextItem || it.value) {
            map2.items.push({ start, key: fs, sep: [] });
            this.onKeyLine = true;
          } else if (it.sep) {
            this.stack.push(fs);
          } else {
            Object.assign(it, { key: fs, sep: [] });
            this.onKeyLine = true;
          }
          return;
        }
        default: {
          const bv = this.startBlockValue(map2);
          if (bv) {
            if (bv.type === "block-seq") {
              if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                yield* this.pop({
                  type: "error",
                  offset: this.offset,
                  message: "Unexpected block-seq-ind on same line with key",
                  source: this.source
                });
                return;
              }
            } else if (atMapIndent) {
              map2.items.push({ start });
            }
            this.stack.push(bv);
            return;
          }
        }
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *blockSequence(seq2) {
    const it = seq2.items[seq2.items.length - 1];
    switch (this.type) {
      case "newline":
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            seq2.items.push({ start: [this.sourceToken] });
        } else
          it.start.push(this.sourceToken);
        return;
      case "space":
      case "comment":
        if (it.value)
          seq2.items.push({ start: [this.sourceToken] });
        else {
          if (this.atIndentedComment(it.start, seq2.indent)) {
            const prev = seq2.items[seq2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it.start);
              end.push(this.sourceToken);
              seq2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
      case "anchor":
      case "tag":
        if (it.value || this.indent <= seq2.indent)
          break;
        it.start.push(this.sourceToken);
        return;
      case "seq-item-ind":
        if (this.indent !== seq2.indent)
          break;
        if (it.value || includesToken(it.start, "seq-item-ind"))
          seq2.items.push({ start: [this.sourceToken] });
        else
          it.start.push(this.sourceToken);
        return;
    }
    if (this.indent > seq2.indent) {
      const bv = this.startBlockValue(seq2);
      if (bv) {
        this.stack.push(bv);
        return;
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *flowCollection(fc) {
    const it = fc.items[fc.items.length - 1];
    if (this.type === "flow-error-end") {
      let top;
      do {
        yield* this.pop();
        top = this.peek(1);
      } while (top?.type === "flow-collection");
    } else if (fc.end.length === 0) {
      switch (this.type) {
        case "comma":
        case "explicit-key-ind":
          if (!it || it.sep)
            fc.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
        case "map-value-ind":
          if (!it || it.value)
            fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            Object.assign(it, { key: null, sep: [this.sourceToken] });
          return;
        case "space":
        case "comment":
        case "newline":
        case "anchor":
        case "tag":
          if (!it || it.value)
            fc.items.push({ start: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            it.start.push(this.sourceToken);
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (!it || it.value)
            fc.items.push({ start: [], key: fs, sep: [] });
          else if (it.sep)
            this.stack.push(fs);
          else
            Object.assign(it, { key: fs, sep: [] });
          return;
        }
        case "flow-map-end":
        case "flow-seq-end":
          fc.end.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(fc);
      if (bv)
        this.stack.push(bv);
      else {
        yield* this.pop();
        yield* this.step();
      }
    } else {
      const parent = this.peek(2);
      if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
        yield* this.pop();
        yield* this.step();
      } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        fixFlowSeqItems(fc);
        const sep = fc.end.splice(1, fc.end.length);
        sep.push(this.sourceToken);
        const map2 = {
          type: "block-map",
          offset: fc.offset,
          indent: fc.indent,
          items: [{ start, key: fc, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else {
        yield* this.lineEnd(fc);
      }
    }
  }
  flowScalar(type) {
    if (this.onNewLine) {
      let nl = this.source.indexOf("\n") + 1;
      while (nl !== 0) {
        this.onNewLine(this.offset + nl);
        nl = this.source.indexOf("\n", nl) + 1;
      }
    }
    return {
      type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
  }
  startBlockValue(parent) {
    switch (this.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return this.flowScalar(this.type);
      case "block-scalar-header":
        return {
          type: "block-scalar",
          offset: this.offset,
          indent: this.indent,
          props: [this.sourceToken],
          source: ""
        };
      case "flow-map-start":
      case "flow-seq-start":
        return {
          type: "flow-collection",
          offset: this.offset,
          indent: this.indent,
          start: this.sourceToken,
          items: [],
          end: []
        };
      case "seq-item-ind":
        return {
          type: "block-seq",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: [this.sourceToken] }]
        };
      case "explicit-key-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        start.push(this.sourceToken);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, explicitKey: true }]
        };
      }
      case "map-value-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, key: null, sep: [this.sourceToken] }]
        };
      }
    }
    return null;
  }
  atIndentedComment(start, indent) {
    if (this.type !== "comment")
      return false;
    if (this.indent <= indent)
      return false;
    return start.every((st) => st.type === "newline" || st.type === "space");
  }
  *documentEnd(docEnd) {
    if (this.type !== "doc-mode") {
      if (docEnd.end)
        docEnd.end.push(this.sourceToken);
      else
        docEnd.end = [this.sourceToken];
      if (this.type === "newline")
        yield* this.pop();
    }
  }
  *lineEnd(token) {
    switch (this.type) {
      case "comma":
      case "doc-start":
      case "doc-end":
      case "flow-seq-end":
      case "flow-map-end":
      case "map-value-ind":
        yield* this.pop();
        yield* this.step();
        break;
      case "newline":
        this.onKeyLine = false;
      // fallthrough
      case "space":
      case "comment":
      default:
        if (token.end)
          token.end.push(this.sourceToken);
        else
          token.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
    }
  }
};

// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
  const prettyErrors = options.prettyErrors !== false;
  const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
  return { lineCounter, prettyErrors };
}
function parseDocument(source, options = {}) {
  const { lineCounter, prettyErrors } = parseOptions(options);
  const parser = new Parser(lineCounter?.addNewLine);
  const composer = new Composer(options);
  let doc = null;
  for (const _doc of composer.compose(parser.parse(source), true, source.length)) {
    if (!doc)
      doc = _doc;
    else if (doc.options.logLevel !== "silent") {
      doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
      break;
    }
  }
  if (prettyErrors && lineCounter) {
    doc.errors.forEach(prettifyError(source, lineCounter));
    doc.warnings.forEach(prettifyError(source, lineCounter));
  }
  return doc;
}

// src/parser.ts
var VALID_RULE_ID_SET = new Set(ALL_RULE_IDS);
var MAX_EXACT_MATRIX_COMBINATIONS = 5e3;
function toPosixPath(p) {
  return p.replace(/\\/g, "/");
}
function getNodeRange(node) {
  if (node && typeof node === "object" && "range" in node && Array.isArray(node.range)) {
    const r = node.range;
    if (typeof r[0] === "number" && typeof r[1] === "number") {
      return [r[0], r[1], typeof r[2] === "number" ? r[2] : r[1]];
    }
  }
  return void 0;
}
function safeLinePos(lineCounter, rawText, offset) {
  const clamped = Math.max(0, Math.min(offset, rawText.length));
  try {
    return lineCounter.linePos(clamped);
  } catch {
    return { line: 1, col: 1 };
  }
}
function trimTrailingNewlinesOffset(rawText, startOffset, endOffset) {
  let cursor = Math.min(endOffset, rawText.length);
  while (cursor > startOffset) {
    const ch = rawText[cursor - 1];
    if (ch === "\n" || ch === "\r" || ch === " " || ch === "	") {
      cursor -= 1;
    } else {
      break;
    }
  }
  return Math.max(startOffset, cursor - 1);
}
function locFromRange(range, lineCounter, rawText) {
  if (!range) {
    return { line: 1, column: 1, endLine: 1, endColumn: 1 };
  }
  const [startOffset, valueEndOffset] = range;
  const start = safeLinePos(lineCounter, rawText, startOffset);
  const endTarget = valueEndOffset > startOffset ? trimTrailingNewlinesOffset(rawText, startOffset, valueEndOffset) : startOffset;
  const end = safeLinePos(lineCounter, rawText, endTarget);
  return {
    line: start.line,
    column: start.col,
    endLine: Math.max(start.line, end.line),
    endColumn: end.col
  };
}
function locFromPair(pair, lineCounter, rawText) {
  const keyRange = getNodeRange(pair.key);
  const valRange = getNodeRange(pair.value);
  if (!keyRange) {
    return locFromRange(valRange, lineCounter, rawText);
  }
  const startOffset = keyRange[0];
  const endOffset = valRange ? Math.max(keyRange[1], valRange[1]) : keyRange[1];
  return locFromRange([startOffset, endOffset, endOffset], lineCounter, rawText);
}
function nodeToJs(node) {
  if (node === null || node === void 0) {
    return node;
  }
  if (isScalar(node)) {
    return node.value;
  }
  if (isSeq(node)) {
    return node.items.map((item) => nodeToJs(item));
  }
  if (isMap(node)) {
    const out = {};
    for (const item of node.items) {
      if (isPair(item)) {
        const key = scalarToString(item.key);
        if (key !== void 0) {
          out[key] = nodeToJs(item.value);
        }
      }
    }
    return out;
  }
  if (typeof node === "object" && "toJSON" in node && typeof node.toJSON === "function") {
    try {
      return node.toJSON();
    } catch {
      return void 0;
    }
  }
  return node;
}
function scalarToString(node) {
  if (isScalar(node)) {
    if (node.value === null || node.value === void 0) {
      return void 0;
    }
    return String(node.value);
  }
  if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
    return String(node);
  }
  return void 0;
}
function findMapPair(map2, keyName) {
  for (const item of map2.items) {
    if (isPair(item) && scalarToString(item.key) === keyName) {
      return item;
    }
  }
  return void 0;
}
function extractStringArray(value) {
  if (typeof value === "string") {
    return [value];
  }
  if (Array.isArray(value)) {
    const out = value.filter((v) => v !== null && v !== void 0).map((v) => String(v));
    return out;
  }
  return void 0;
}
function extractEnvRecord(node) {
  const out = {};
  if (!isMap(node)) {
    return out;
  }
  for (const item of node.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (key === void 0) continue;
    const val = nodeToJs(item.value);
    out[key] = val === null || val === void 0 ? "" : String(val);
  }
  return out;
}
function parseConcurrencyNode(pair, lineCounter, rawText) {
  const loc = locFromPair(pair, lineCounter, rawText);
  const raw = nodeToJs(pair.value);
  if (typeof raw === "string") {
    return { group: raw, loc, raw };
  }
  if (isMap(pair.value)) {
    const groupPair = findMapPair(pair.value, "group");
    const cancelPair = findMapPair(pair.value, "cancel-in-progress");
    const groupVal = groupPair ? scalarToString(groupPair.value) : void 0;
    const cancelRaw = cancelPair ? nodeToJs(cancelPair.value) : void 0;
    const cancelInProgress = typeof cancelRaw === "boolean" || typeof cancelRaw === "string" ? cancelRaw : void 0;
    return {
      group: groupVal,
      cancelInProgress,
      loc,
      raw
    };
  }
  return { loc, raw };
}
function parseScheduleCrons(seqNode, lineCounter, rawText) {
  const crons = [];
  for (const item of seqNode.items) {
    if (!isMap(item)) continue;
    const cronPair = findMapPair(item, "cron");
    if (!cronPair) continue;
    const expr = scalarToString(cronPair.value);
    if (expr !== void 0) {
      crons.push({
        expression: expr,
        loc: locFromPair(cronPair, lineCounter, rawText)
      });
    }
  }
  return crons;
}
function parseTriggers(onPair, lineCounter, rawText) {
  const triggers = {};
  const val = onPair.value;
  if (isScalar(val)) {
    const name = scalarToString(val);
    if (name) {
      triggers[name] = {
        name,
        loc: locFromRange(getNodeRange(val), lineCounter, rawText),
        raw: name
      };
    }
    return triggers;
  }
  if (isSeq(val)) {
    for (const item of val.items) {
      const name = scalarToString(item);
      if (name) {
        triggers[name] = {
          name,
          loc: locFromRange(getNodeRange(item), lineCounter, rawText),
          raw: name
        };
      }
    }
    return triggers;
  }
  if (isMap(val)) {
    for (const entry of val.items) {
      if (!isPair(entry)) continue;
      const name = scalarToString(entry.key);
      if (!name) continue;
      const loc = locFromPair(entry, lineCounter, rawText);
      const raw = nodeToJs(entry.value);
      const trigger = { name, loc, raw };
      if (name === "schedule" && isSeq(entry.value)) {
        trigger.crons = parseScheduleCrons(entry.value, lineCounter, rawText);
      } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        const obj = raw;
        trigger.branches = extractStringArray(obj["branches"]);
        trigger.branchesIgnore = extractStringArray(obj["branches-ignore"]);
        trigger.paths = extractStringArray(obj["paths"]);
        trigger.pathsIgnore = extractStringArray(obj["paths-ignore"]);
        trigger.tags = extractStringArray(obj["tags"]);
        trigger.tagsIgnore = extractStringArray(obj["tags-ignore"]);
        trigger.types = extractStringArray(obj["types"]);
      }
      triggers[name] = trigger;
    }
  }
  return triggers;
}
function hasExpression(value) {
  if (typeof value === "string") {
    return value.includes("${{");
  }
  if (Array.isArray(value)) {
    return value.some(hasExpression);
  }
  if (value && typeof value === "object") {
    return Object.values(value).some(hasExpression);
  }
  return false;
}
function deepEqual(a, b) {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every(
      (k) => deepEqual(
        a[k],
        b[k]
      )
    );
  }
  return false;
}
function estimateMatrixCombinations(dimensions, include, exclude) {
  const dimKeys = Object.keys(dimensions);
  const incList = Array.isArray(include) ? include : [];
  const excList = Array.isArray(exclude) ? exclude : [];
  if (dimKeys.length === 0) {
    return incList.length;
  }
  let product = 1;
  for (const key of dimKeys) {
    const len = dimensions[key].length;
    if (len === 0) {
      return incList.length;
    }
    product *= len;
    if (product > MAX_EXACT_MATRIX_COMBINATIONS) {
      const remaining = dimKeys.slice(dimKeys.indexOf(key) + 1);
      for (const rk of remaining) {
        product *= Math.max(1, dimensions[rk].length);
      }
      return Math.max(0, product - excList.length + incList.length);
    }
  }
  let combos = [{}];
  for (const key of dimKeys) {
    const next = [];
    for (const combo of combos) {
      for (const val of dimensions[key]) {
        next.push({ ...combo, [key]: val });
      }
    }
    combos = next;
  }
  if (excList.length > 0) {
    combos = combos.filter(
      (combo) => !excList.some((ex) => {
        const exKeys = Object.keys(ex);
        if (exKeys.length === 0) return false;
        return exKeys.every((k) => k in combo && deepEqual(combo[k], ex[k]));
      })
    );
  }
  for (const inc of incList) {
    const sharedDimKeys = dimKeys.filter((k) => k in inc);
    const matchesExisting = sharedDimKeys.length > 0 && combos.some((combo) => sharedDimKeys.every((k) => deepEqual(combo[k], inc[k])));
    if (!matchesExisting) {
      combos.push({ ...inc });
    }
  }
  return combos.length;
}
function parseMatrixNode(matrixPair, lineCounter, rawText) {
  const loc = locFromPair(matrixPair, lineCounter, rawText);
  const raw = nodeToJs(matrixPair.value);
  if (typeof raw === "string" && raw.includes("${{")) {
    return {
      dimensions: {},
      isDynamic: true,
      estimatedCombinations: 0,
      loc,
      raw
    };
  }
  const dimensions = {};
  let include;
  let exclude;
  let isDynamic = false;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [key, val] of Object.entries(raw)) {
      if (key === "include") {
        if (Array.isArray(val)) {
          include = val.filter(
            (item) => item !== null && typeof item === "object" && !Array.isArray(item)
          );
        } else if (hasExpression(val)) {
          isDynamic = true;
        }
        continue;
      }
      if (key === "exclude") {
        if (Array.isArray(val)) {
          exclude = val.filter(
            (item) => item !== null && typeof item === "object" && !Array.isArray(item)
          );
        } else if (hasExpression(val)) {
          isDynamic = true;
        }
        continue;
      }
      if (Array.isArray(val)) {
        dimensions[key] = val;
        if (val.some(hasExpression)) {
          isDynamic = true;
        }
      } else if (hasExpression(val)) {
        isDynamic = true;
      }
    }
  }
  return {
    dimensions,
    isDynamic,
    include,
    exclude,
    estimatedCombinations: estimateMatrixCombinations(dimensions, include, exclude),
    loc,
    raw
  };
}
function parseStrategyNode(strategyPair, lineCounter, rawText) {
  const loc = locFromPair(strategyPair, lineCounter, rawText);
  const strategy = { loc };
  if (!isMap(strategyPair.value)) {
    return strategy;
  }
  const matrixPair = findMapPair(strategyPair.value, "matrix");
  if (matrixPair) {
    strategy.matrix = parseMatrixNode(matrixPair, lineCounter, rawText);
  }
  const failFastPair = findMapPair(strategyPair.value, "fail-fast");
  if (failFastPair) {
    const val = nodeToJs(failFastPair.value);
    if (typeof val === "boolean" || typeof val === "string") {
      strategy.failFast = val;
    }
  }
  const maxParallelPair = findMapPair(strategyPair.value, "max-parallel");
  if (maxParallelPair) {
    const val = nodeToJs(maxParallelPair.value);
    if (typeof val === "number" || typeof val === "string") {
      strategy.maxParallel = val;
    }
  }
  return strategy;
}
function parseStepNode(stepNode, index, lineCounter, rawText) {
  const loc = locFromRange(getNodeRange(stepNode), lineCounter, rawText);
  const rawObj = nodeToJs(stepNode);
  const raw = rawObj && typeof rawObj === "object" && !Array.isArray(rawObj) ? rawObj : {};
  const step = {
    index,
    with: {},
    withLocs: {},
    env: {},
    loc,
    raw
  };
  if (!isMap(stepNode)) {
    return step;
  }
  for (const item of stepNode.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;
    switch (key) {
      case "id":
        step.id = scalarToString(item.value);
        break;
      case "name":
        step.name = scalarToString(item.value);
        break;
      case "uses":
        step.uses = scalarToString(item.value);
        step.usesLoc = locFromPair(item, lineCounter, rawText);
        break;
      case "run":
        step.run = scalarToString(item.value);
        step.runLoc = locFromPair(item, lineCounter, rawText);
        break;
      case "shell":
        step.shell = scalarToString(item.value);
        break;
      case "working-directory":
        step.workingDirectory = scalarToString(item.value);
        break;
      case "if":
        step.if = scalarToString(item.value);
        break;
      case "continue-on-error": {
        const val = nodeToJs(item.value);
        if (typeof val === "boolean" || typeof val === "string") {
          step.continueOnError = val;
        }
        break;
      }
      case "timeout-minutes": {
        const val = nodeToJs(item.value);
        if (typeof val === "number" || typeof val === "string") {
          step.timeoutMinutes = val;
        }
        break;
      }
      case "env":
        step.env = extractEnvRecord(item.value);
        break;
      case "with":
        if (isMap(item.value)) {
          for (const wItem of item.value.items) {
            if (!isPair(wItem)) continue;
            const wKey = scalarToString(wItem.key);
            if (!wKey) continue;
            step.with[wKey] = nodeToJs(wItem.value);
            step.withLocs[wKey] = locFromPair(wItem, lineCounter, rawText);
          }
        }
        break;
      default:
        break;
    }
  }
  return step;
}
function normalizeRunsOn(raw) {
  if (typeof raw === "string") {
    return raw.trim().length > 0 ? [raw.trim()] : [];
  }
  if (Array.isArray(raw)) {
    return raw.filter((v) => v !== null && v !== void 0).map((v) => String(v).trim()).filter((v) => v.length > 0);
  }
  if (raw && typeof raw === "object") {
    const obj = raw;
    const labels = extractStringArray(obj["labels"]) ?? [];
    if (labels.length > 0) {
      return labels.map((l) => l.trim()).filter((l) => l.length > 0);
    }
    if (typeof obj["group"] === "string" && obj["group"].trim().length > 0) {
      return [obj["group"].trim()];
    }
  }
  return [];
}
function parseJobPair(jobPair, lineCounter, rawText) {
  const id = scalarToString(jobPair.key);
  if (!id) {
    return void 0;
  }
  const loc = locFromPair(jobPair, lineCounter, rawText);
  const rawObj = nodeToJs(jobPair.value);
  const raw = rawObj && typeof rawObj === "object" && !Array.isArray(rawObj) ? rawObj : {};
  const job = {
    id,
    runsOn: [],
    needs: [],
    env: {},
    steps: [],
    loc,
    raw
  };
  if (!isMap(jobPair.value)) {
    return job;
  }
  for (const item of jobPair.value.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;
    switch (key) {
      case "name":
        job.name = scalarToString(item.value);
        break;
      case "runs-on": {
        const val = nodeToJs(item.value);
        job.runsOnRaw = val;
        job.runsOn = normalizeRunsOn(val);
        job.runsOnLoc = locFromPair(item, lineCounter, rawText);
        break;
      }
      case "uses":
        job.uses = scalarToString(item.value);
        break;
      case "needs":
        job.needs = extractStringArray(nodeToJs(item.value)) ?? [];
        break;
      case "if":
        job.if = scalarToString(item.value);
        break;
      case "timeout-minutes": {
        const val = nodeToJs(item.value);
        if (typeof val === "number" || typeof val === "string") {
          job.timeoutMinutes = val;
        }
        job.timeoutMinutesLoc = locFromPair(item, lineCounter, rawText);
        break;
      }
      case "concurrency":
        job.concurrency = parseConcurrencyNode(item, lineCounter, rawText);
        break;
      case "strategy":
        job.strategy = parseStrategyNode(item, lineCounter, rawText);
        break;
      case "container":
        job.container = nodeToJs(item.value);
        break;
      case "services": {
        const val = nodeToJs(item.value);
        if (val && typeof val === "object" && !Array.isArray(val)) {
          job.services = val;
        }
        break;
      }
      case "environment":
        job.environment = nodeToJs(item.value);
        break;
      case "permissions":
        job.permissions = nodeToJs(item.value);
        break;
      case "env":
        job.env = extractEnvRecord(item.value);
        break;
      case "steps":
        job.stepsLoc = locFromPair(item, lineCounter, rawText);
        if (isSeq(item.value)) {
          job.steps = item.value.items.map(
            (stepNode, idx) => parseStepNode(stepNode, idx, lineCounter, rawText)
          );
        }
        break;
      default:
        break;
    }
  }
  return job;
}
function findCommentStart(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inSingle) {
      if (ch === "'") {
        if (line[i + 1] === "'") {
          i += 1;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      if (ch === "\\") {
        i += 1;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "#" && (i === 0 || line[i - 1] === " " || line[i - 1] === "	")) {
      return i;
    }
  }
  return -1;
}
function findNextCodeLine(lines, fromIndex) {
  for (let i = fromIndex + 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    return i + 1;
  }
  return void 0;
}
function parseIgnoreDirectives(rawText) {
  const lines = rawText.split(/\r?\n/);
  const directives = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const hashIndex = findCommentStart(line);
    if (hashIndex === -1) {
      continue;
    }
    const commentBody = line.slice(hashIndex + 1);
    const match = commentBody.match(
      /^\s*ci-burn-ignore(?:-(file|next-line))?(?=$|[\s:=])(?:\s*[:=]?\s*(.*))?$/i
    );
    if (!match) {
      continue;
    }
    const suffix = match[1]?.toLowerCase();
    const rawRest = (match[2] ?? "").trim();
    const reasonSplit = rawRest.split(/\s+--\s+/);
    const rulePart = (reasonSplit[0] ?? "").trim();
    const reason = reasonSplit.length > 1 ? reasonSplit.slice(1).join(" -- ").trim() : void 0;
    let rules;
    if (rulePart.length === 0 || /^(all|\*)$/i.test(rulePart)) {
      rules = "all";
    } else {
      const tokens = rulePart.split(/[\s,]+/).filter((t) => t.length > 0);
      const parsed = [];
      for (const token of tokens) {
        const upper = token.toUpperCase();
        if (VALID_RULE_ID_SET.has(upper) && !parsed.includes(upper)) {
          parsed.push(upper);
        }
      }
      rules = parsed;
    }
    const lineNumber = i + 1;
    const codeBeforeComment = line.slice(0, hashIndex).trim();
    if (suffix === "file") {
      directives.push({
        scope: "file",
        line: lineNumber,
        rules,
        ...reason ? { reason } : {}
      });
    } else if (suffix === "next-line" || codeBeforeComment.length === 0) {
      const targetLine = findNextCodeLine(lines, i);
      directives.push({
        scope: "next-line",
        line: lineNumber,
        targetLine: targetLine ?? lineNumber + 1,
        rules,
        ...reason ? { reason } : {}
      });
    } else {
      directives.push({
        scope: "line",
        line: lineNumber,
        targetLine: lineNumber,
        rules,
        ...reason ? { reason } : {}
      });
    }
  }
  return directives;
}
function parseWorkflowString(rawText, filePath = "workflow.yml", relativePath) {
  const lineCounter = new LineCounter();
  const lines = rawText.split(/\r?\n/);
  const normalizedDisplay = toPosixPath(relativePath ?? filePath);
  const parseErrors = [];
  const doc = parseDocument(rawText, {
    lineCounter,
    keepSourceTokens: true,
    prettyErrors: false
  });
  for (const err of doc.errors) {
    let line = 1;
    let column = 1;
    if (err.linePos && err.linePos[0]) {
      line = err.linePos[0].line;
      column = err.linePos[0].col;
    } else if (Array.isArray(err.pos) && typeof err.pos[0] === "number") {
      const pos = safeLinePos(lineCounter, rawText, err.pos[0]);
      line = pos.line;
      column = pos.col;
    }
    parseErrors.push({
      message: err.message,
      line,
      column,
      code: err.code
    });
  }
  const workflow = {
    file: normalizedDisplay,
    filePath,
    relativePath: normalizedDisplay,
    loc: {
      line: 1,
      column: 1,
      endLine: Math.max(1, lines.length)
    },
    on: {},
    env: {},
    jobs: [],
    jobsById: {},
    rawText,
    lineCount: lines.length,
    ignores: parseIgnoreDirectives(rawText),
    parseErrors
  };
  const contents = doc.contents;
  if (!contents) {
    return workflow;
  }
  if (!isMap(contents)) {
    if (parseErrors.length === 0) {
      const loc = locFromRange(getNodeRange(contents), lineCounter, rawText);
      parseErrors.push({
        message: "Workflow root document must be a YAML mapping",
        line: loc.line,
        column: loc.column,
        code: "NON_MAPPING_ROOT"
      });
    }
    return workflow;
  }
  for (const item of contents.items) {
    if (!isPair(item)) continue;
    const key = scalarToString(item.key);
    if (!key) continue;
    switch (key) {
      case "name":
        workflow.name = scalarToString(item.value);
        break;
      case "on":
        workflow.onLoc = locFromPair(item, lineCounter, rawText);
        workflow.onRaw = nodeToJs(item.value);
        workflow.on = parseTriggers(item, lineCounter, rawText);
        break;
      case "concurrency":
        workflow.concurrency = parseConcurrencyNode(item, lineCounter, rawText);
        break;
      case "permissions":
        workflow.permissions = nodeToJs(item.value);
        break;
      case "env":
        workflow.env = extractEnvRecord(item.value);
        break;
      case "defaults": {
        const val = nodeToJs(item.value);
        if (val && typeof val === "object" && !Array.isArray(val)) {
          workflow.defaults = val;
        }
        break;
      }
      case "jobs":
        workflow.jobsLoc = locFromPair(item, lineCounter, rawText);
        if (isMap(item.value)) {
          for (const jobPair of item.value.items) {
            if (!isPair(jobPair)) continue;
            const parsedJob = parseJobPair(jobPair, lineCounter, rawText);
            if (parsedJob) {
              workflow.jobs.push(parsedJob);
              workflow.jobsById[parsedJob.id] = parsedJob;
            }
          }
        }
        break;
      default:
        break;
    }
  }
  return workflow;
}
async function parseWorkflowFile(filePath, rootDir) {
  const absPath = path.resolve(filePath);
  const relPath = rootDir ? toPosixPath(path.relative(path.resolve(rootDir), absPath)) : toPosixPath(filePath);
  try {
    const rawText = await readFile(absPath, "utf8");
    return parseWorkflowString(rawText, absPath, relPath || path.basename(absPath));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const displayPath = relPath || path.basename(absPath);
    return {
      file: displayPath,
      filePath: absPath,
      relativePath: displayPath,
      loc: { line: 1, column: 1, endLine: 1 },
      on: {},
      env: {},
      jobs: [],
      jobsById: {},
      rawText: "",
      lineCount: 0,
      ignores: [],
      parseErrors: [
        {
          message: `Failed to read workflow file: ${message}`,
          line: 1,
          column: 1,
          code: "READ_ERROR"
        }
      ]
    };
  }
}
function globToRegExp(pattern) {
  const normalized = toPosixPath(pattern.trim());
  let regexStr = "^";
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === "*") {
      if (normalized[i + 1] === "*") {
        if (normalized[i + 2] === "/") {
          regexStr += "(?:.*/)?";
          i += 3;
        } else {
          regexStr += ".*";
          i += 2;
        }
      } else {
        regexStr += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      regexStr += "[^/]";
      i += 1;
    } else if ("\\^$+?.()|[]{}".includes(ch)) {
      regexStr += `\\${ch}`;
      i += 1;
    } else {
      regexStr += ch;
      i += 1;
    }
  }
  regexStr += "$";
  return new RegExp(regexStr, "i");
}
function matchesAnyIgnorePattern(absPath, rootDir, ignorePaths) {
  if (!ignorePaths || ignorePaths.length === 0) {
    return false;
  }
  const rel = toPosixPath(path.relative(rootDir, absPath));
  const base = path.basename(absPath);
  for (const pattern of ignorePaths) {
    const trimmed = pattern.trim();
    if (!trimmed) continue;
    const regex = globToRegExp(trimmed);
    if (regex.test(rel) || regex.test(base)) {
      return true;
    }
  }
  return false;
}
function isWorkflowYamlFile(fileName) {
  const lower = fileName.toLowerCase();
  return lower.endsWith(".yml") || lower.endsWith(".yaml");
}
async function listYamlFilesInDir(dirPath) {
  const entries = await readdir(dirPath, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && isWorkflowYamlFile(entry.name)).map((entry) => path.join(dirPath, entry.name)).sort((a, b) => a.localeCompare(b));
}
async function discoverWorkflowFiles(targetPath, ignorePaths) {
  const resolvedTarget = path.resolve(targetPath);
  const info = await stat(resolvedTarget);
  if (info.isFile()) {
    const baseDir = path.dirname(resolvedTarget);
    if (matchesAnyIgnorePattern(resolvedTarget, baseDir, ignorePaths)) {
      return [];
    }
    return [resolvedTarget];
  }
  if (!info.isDirectory()) {
    return [];
  }
  const githubWorkflowsDir = path.join(resolvedTarget, ".github", "workflows");
  let scanDir;
  try {
    const wfStat = await stat(githubWorkflowsDir);
    if (wfStat.isDirectory()) {
      scanDir = githubWorkflowsDir;
    }
  } catch {
  }
  const candidateFiles = scanDir ? await listYamlFilesInDir(scanDir) : await listYamlFilesInDir(resolvedTarget);
  return candidateFiles.filter(
    (file) => !matchesAnyIgnorePattern(file, resolvedTarget, ignorePaths)
  );
}

// src/config.ts
import { readFile as readFile2, stat as stat2 } from "node:fs/promises";
import path2 from "node:path";
var CONFIG_FILE_NAMES = [".ciburnrc.json", "ci-burn.config.json"];
var VALID_RULE_IDS = new Set(ALL_RULE_IDS);
var VALID_SEVERITIES = /* @__PURE__ */ new Set(["error", "warning", "info"]);
var VALID_FAIL_ON = /* @__PURE__ */ new Set(["error", "warning", "info", "none"]);
var SEVERITY_RANK = {
  error: 3,
  warning: 2,
  info: 1
};
var DEFAULT_CONFIG = Object.freeze({
  disabledRules: [],
  rules: {},
  ignorePaths: [],
  customRunnerRates: {},
  failOn: "error",
  monthlyRunEstimate: 100
});
function toPosixPath2(p) {
  return p.replace(/\\/g, "/");
}
function normalizeRuleId(value) {
  const upper = value.trim().toUpperCase();
  return VALID_RULE_IDS.has(upper) ? upper : void 0;
}
function sanitizeUserConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("ci-burn configuration must be a JSON object");
  }
  const obj = raw;
  const clean = {};
  if (Array.isArray(obj["disabledRules"])) {
    const disabled = [];
    for (const item of obj["disabledRules"]) {
      if (typeof item !== "string") continue;
      const id = normalizeRuleId(item);
      if (id && !disabled.includes(id)) {
        disabled.push(id);
      }
    }
    clean.disabledRules = disabled;
  }
  if (obj["rules"] && typeof obj["rules"] === "object" && !Array.isArray(obj["rules"])) {
    const rules = {};
    for (const [key, val] of Object.entries(obj["rules"])) {
      const id = normalizeRuleId(key);
      if (!id || typeof val !== "string") continue;
      const lower = val.trim().toLowerCase();
      if (lower === "off" || VALID_SEVERITIES.has(lower)) {
        rules[id] = lower;
      }
    }
    clean.rules = rules;
  }
  if (Array.isArray(obj["ignorePaths"])) {
    clean.ignorePaths = obj["ignorePaths"].filter((p) => typeof p === "string" && p.trim().length > 0).map((p) => p.trim());
  }
  if (obj["customRunnerRates"] && typeof obj["customRunnerRates"] === "object" && !Array.isArray(obj["customRunnerRates"])) {
    const rates = {};
    for (const [key, val] of Object.entries(obj["customRunnerRates"])) {
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
        rates[key.trim()] = val;
      }
    }
    clean.customRunnerRates = rates;
  }
  if (typeof obj["failOn"] === "string") {
    const lower = obj["failOn"].trim().toLowerCase();
    if (VALID_FAIL_ON.has(lower)) {
      clean.failOn = lower;
    }
  }
  if (typeof obj["monthlyRunEstimate"] === "number" && Number.isFinite(obj["monthlyRunEstimate"]) && obj["monthlyRunEstimate"] > 0) {
    clean.monthlyRunEstimate = obj["monthlyRunEstimate"];
  }
  return clean;
}
function mergeConfig(base, override, configPath) {
  const disabledSet = new Set(base.disabledRules);
  if (override.disabledRules) {
    for (const id of override.disabledRules) {
      disabledSet.add(id);
    }
  }
  return {
    disabledRules: Array.from(disabledSet),
    rules: {
      ...base.rules,
      ...override.rules ?? {}
    },
    ignorePaths: override.ignorePaths ? Array.from(/* @__PURE__ */ new Set([...base.ignorePaths, ...override.ignorePaths])) : [...base.ignorePaths],
    customRunnerRates: {
      ...base.customRunnerRates,
      ...override.customRunnerRates ?? {}
    },
    failOn: override.failOn ?? base.failOn,
    monthlyRunEstimate: override.monthlyRunEstimate ?? base.monthlyRunEstimate,
    configPath: configPath ?? base.configPath
  };
}
async function readConfigFile(filePath) {
  const rawText = await readFile2(filePath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in config file ${filePath}: ${msg}`);
  }
  return sanitizeUserConfig(parsed);
}
async function findConfigInDirectories(searchDirs) {
  for (const dir of searchDirs) {
    for (const fileName of CONFIG_FILE_NAMES) {
      const candidate = path2.join(dir, fileName);
      try {
        const info = await stat2(candidate);
        if (info.isFile()) {
          return candidate;
        }
      } catch {
      }
    }
  }
  return void 0;
}
async function loadConfig(targetPath, explicitConfigPath) {
  const base = {
    disabledRules: [],
    rules: {},
    ignorePaths: [],
    customRunnerRates: {},
    failOn: DEFAULT_CONFIG.failOn,
    monthlyRunEstimate: DEFAULT_CONFIG.monthlyRunEstimate
  };
  if (explicitConfigPath) {
    const absConfig = path2.resolve(explicitConfigPath);
    const userCfg2 = await readConfigFile(absConfig);
    return mergeConfig(base, userCfg2, absConfig);
  }
  const resolvedTarget = path2.resolve(targetPath);
  let startDir = resolvedTarget;
  try {
    const info = await stat2(resolvedTarget);
    if (info.isFile()) {
      startDir = path2.dirname(resolvedTarget);
    }
  } catch {
    startDir = path2.dirname(resolvedTarget);
  }
  const searchDirs = [startDir];
  const normalizedStart = toPosixPath2(startDir);
  if (normalizedStart.endsWith("/.github/workflows")) {
    searchDirs.push(path2.resolve(startDir, "..", ".."));
  } else if (normalizedStart.endsWith("/.github")) {
    searchDirs.push(path2.resolve(startDir, ".."));
  }
  const foundPath = await findConfigInDirectories(searchDirs);
  if (!foundPath) {
    return base;
  }
  const userCfg = await readConfigFile(foundPath);
  return mergeConfig(base, userCfg, foundPath);
}
function isRuleEnabled(ruleId, config) {
  if (config.disabledRules.includes(ruleId)) {
    return false;
  }
  if (config.rules[ruleId] === "off") {
    return false;
  }
  return true;
}
function getEffectiveRuleSeverity(rule, config) {
  if (!isRuleEnabled(rule.id, config)) {
    return "off";
  }
  const override = config.rules[rule.id];
  if (override && override !== "off") {
    return override;
  }
  return rule.defaultSeverity;
}
function directiveMatchesRule(directive, ruleId) {
  if (directive.rules === "all") {
    return true;
  }
  return directive.rules.includes(ruleId);
}
function isSuppressedByWorkflowDirectives(diagnostic, workflow) {
  if (!workflow || workflow.ignores.length === 0) {
    return false;
  }
  for (const directive of workflow.ignores) {
    if (!directiveMatchesRule(directive, diagnostic.ruleId)) {
      continue;
    }
    if (directive.scope === "file") {
      return true;
    }
    if (directive.targetLine === diagnostic.line) {
      return true;
    }
  }
  return false;
}
function filterDiagnostics(diagnostics, workflows, config) {
  const workflowByFile = /* @__PURE__ */ new Map();
  for (const wf of workflows) {
    workflowByFile.set(toPosixPath2(wf.file), wf);
    workflowByFile.set(toPosixPath2(wf.relativePath), wf);
    workflowByFile.set(toPosixPath2(wf.filePath), wf);
  }
  const kept = [];
  let suppressedCount = 0;
  for (const diag of diagnostics) {
    if (!isRuleEnabled(diag.ruleId, config)) {
      suppressedCount += 1;
      continue;
    }
    const wf = workflowByFile.get(toPosixPath2(diag.file));
    if (isSuppressedByWorkflowDirectives(diag, wf)) {
      suppressedCount += 1;
      continue;
    }
    const override = config.rules[diag.ruleId];
    const effectiveSeverity = override && override !== "off" ? override : diag.severity;
    kept.push(
      effectiveSeverity === diag.severity ? diag : { ...diag, severity: effectiveSeverity }
    );
  }
  return { diagnostics: kept, suppressedCount };
}
function shouldFail(diagnostics, failOn) {
  if (failOn === "none") {
    return false;
  }
  const threshold = SEVERITY_RANK[failOn];
  return diagnostics.some((diag) => SEVERITY_RANK[diag.severity] >= threshold);
}
function computeHealthScore(diagnostics, filesScanned) {
  if (filesScanned <= 0 || diagnostics.length === 0) {
    return 100;
  }
  let penalty = 0;
  for (const diag of diagnostics) {
    switch (diag.severity) {
      case "error":
        penalty += 15;
        break;
      case "warning":
        penalty += 6;
        break;
      case "info":
        penalty += 2;
        break;
    }
  }
  const normalizationFactor = Math.max(1, Math.sqrt(filesScanned));
  const normalizedPenalty = penalty / normalizationFactor;
  return Math.max(0, Math.min(100, Math.round(100 - normalizedPenalty)));
}

// src/pricing.ts
var RUNNER_RATES_USD_PER_MIN = Object.freeze({
  // Standard Linux x64 1-core (slim)
  "ubuntu-slim": 2e-3,
  "linux-1-core": 2e-3,
  // Standard Linux x64 2-core
  "ubuntu-latest": 6e-3,
  "ubuntu-24.04": 6e-3,
  "ubuntu-22.04": 6e-3,
  "ubuntu-20.04": 6e-3,
  "linux-2-core": 6e-3,
  // Standard Linux arm64 2-core
  "ubuntu-latest-arm": 5e-3,
  "ubuntu-24.04-arm": 5e-3,
  "ubuntu-22.04-arm": 5e-3,
  "linux-2-core-arm": 5e-3,
  // Standard Windows x64 2-core
  "windows-latest": 0.01,
  "windows-2025": 0.01,
  "windows-2022": 0.01,
  "windows-2019": 0.01,
  "windows-2-core": 0.01,
  // Standard Windows arm64 2-core
  "windows-11-arm": 0.01,
  "windows-latest-arm": 0.01,
  // Standard macOS 3-core (M1) / 4-core (Intel)
  "macos-latest": 0.062,
  "macos-15": 0.062,
  "macos-15-intel": 0.062,
  "macos-14": 0.062,
  "macos-13": 0.062,
  "macos-13-intel": 0.062,
  "macos-12": 0.062,
  // Larger Linux x64 runners
  "linux-4-core": 0.012,
  "ubuntu-latest-4-cores": 0.012,
  "linux-8-core": 0.022,
  "ubuntu-latest-8-cores": 0.022,
  "linux-16-core": 0.042,
  "ubuntu-latest-16-cores": 0.042,
  "linux-32-core": 0.082,
  "ubuntu-latest-32-cores": 0.082,
  "linux-64-core": 0.162,
  "ubuntu-latest-64-cores": 0.162,
  "linux-96-core": 0.252,
  "ubuntu-latest-96-cores": 0.252,
  // Larger Linux arm64 runners
  "linux-4-core-arm": 8e-3,
  "linux-8-core-arm": 0.014,
  "linux-16-core-arm": 0.026,
  "linux-32-core-arm": 0.05,
  "linux-64-core-arm": 0.098,
  // Larger Windows x64 runners
  "windows-4-core": 0.022,
  "windows-latest-4-cores": 0.022,
  "windows-8-core": 0.042,
  "windows-latest-8-cores": 0.042,
  "windows-16-core": 0.082,
  "windows-latest-16-cores": 0.082,
  "windows-32-core": 0.162,
  "windows-latest-32-cores": 0.162,
  "windows-64-core": 0.322,
  "windows-latest-64-cores": 0.322,
  "windows-96-core": 0.552,
  "windows-latest-96-cores": 0.552,
  // Larger Windows arm64 runners
  "windows-2-core-arm": 8e-3,
  "windows-4-core-arm": 0.014,
  "windows-8-core-arm": 0.026,
  "windows-16-core-arm": 0.05,
  "windows-32-core-arm": 0.098,
  "windows-64-core-arm": 0.194,
  // Larger macOS runners (12-core L / 5-core M2 Pro XL)
  "macos-l": 0.077,
  "macos-latest-large": 0.077,
  "macos-15-large": 0.077,
  "macos-14-large": 0.077,
  "macos-13-large": 0.077,
  "macos-xl": 0.102,
  "macos-latest-xlarge": 0.102,
  "macos-15-xlarge": 0.102,
  "macos-14-xlarge": 0.102,
  "macos-13-xlarge": 0.102,
  // GPU larger runners
  "linux-4-core-gpu": 0.052,
  "ubuntu-gpu": 0.052,
  "windows-4-core-gpu": 0.102,
  "windows-gpu": 0.102,
  // Self-hosted runners (override via customRunnerRates to model cloud infra cost)
  "self-hosted": 0
});
var DEFAULT_LINUX_RATE = 6e-3;
var LINUX_X64_CORE_RATES = {
  1: 2e-3,
  2: 6e-3,
  4: 0.012,
  8: 0.022,
  16: 0.042,
  32: 0.082,
  64: 0.162,
  96: 0.252
};
var LINUX_ARM_CORE_RATES = {
  2: 5e-3,
  4: 8e-3,
  8: 0.014,
  16: 0.026,
  32: 0.05,
  64: 0.098
};
var WINDOWS_X64_CORE_RATES = {
  2: 0.01,
  4: 0.022,
  8: 0.042,
  16: 0.082,
  32: 0.162,
  64: 0.322,
  96: 0.552
};
var WINDOWS_ARM_CORE_RATES = {
  2: 8e-3,
  4: 0.014,
  8: 0.026,
  16: 0.05,
  32: 0.098,
  64: 0.194
};
function normalizeLabels(runsOn) {
  if (!runsOn) {
    return [];
  }
  const raw = Array.isArray(runsOn) ? runsOn : [runsOn];
  return raw.map((item) => String(item).trim()).filter((item) => item.length > 0);
}
function lookupCustomRate(labels, customRates) {
  if (!customRates) {
    return void 0;
  }
  const normalizedCustom = /* @__PURE__ */ new Map();
  for (const [key, value] of Object.entries(customRates)) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      normalizedCustom.set(key.trim().toLowerCase(), { key, rate: value });
    }
  }
  if (normalizedCustom.size === 0) {
    return void 0;
  }
  for (const label of labels) {
    const match = normalizedCustom.get(label.toLowerCase());
    if (match) {
      return match;
    }
  }
  const joined = labels.join(",").toLowerCase();
  return normalizedCustom.get(joined);
}
function inferOsFromLabel(lower) {
  if (lower.includes("self-hosted")) {
    return "self-hosted";
  }
  if (lower.includes("macos") || lower.includes("osx")) {
    return "macos";
  }
  if (lower.includes("windows") || lower.includes("win32")) {
    return "windows";
  }
  if (lower.includes("ubuntu") || lower.includes("linux")) {
    return "linux";
  }
  return "unknown";
}
function extractCoreCount(lower) {
  const match = lower.match(/(?:^|[-_])(1|2|4|8|16|32|64|96)[-_]?(?:cores?|vcpu)(?:$|[-_])/);
  if (!match) {
    return void 0;
  }
  return Number.parseInt(match[1], 10);
}
function isArmLabel(lower) {
  return /(?:^|[-_])(arm64|arm)(?:$|[-_])/.test(lower);
}
function isGpuLabel(lower) {
  return /(?:^|[-_])gpu(?:$|[-_])/.test(lower);
}
function resolveRunnerDetails(runsOn, customRates) {
  const labels = normalizeLabels(runsOn);
  if (labels.length === 0) {
    return {
      ratePerMinuteUsd: DEFAULT_LINUX_RATE,
      matchedKey: "default-linux",
      os: "unknown",
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false
    };
  }
  const customMatch = lookupCustomRate(labels, customRates);
  if (customMatch) {
    const lowerKey = customMatch.key.toLowerCase();
    const isSelfHosted = labels.some((l) => l.toLowerCase() === "self-hosted");
    return {
      ratePerMinuteUsd: customMatch.rate,
      matchedKey: customMatch.key,
      os: isSelfHosted ? "self-hosted" : inferOsFromLabel(lowerKey),
      isLargerRunner: false,
      isSelfHosted,
      isDynamic: labels.some((l) => l.includes("${{"))
    };
  }
  if (labels.some((l) => l.toLowerCase() === "self-hosted")) {
    return {
      ratePerMinuteUsd: 0,
      matchedKey: "self-hosted",
      os: "self-hosted",
      isLargerRunner: false,
      isSelfHosted: true,
      isDynamic: false
    };
  }
  for (const label of labels) {
    const lower = label.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(RUNNER_RATES_USD_PER_MIN, lower)) {
      const rate = RUNNER_RATES_USD_PER_MIN[lower];
      const os = inferOsFromLabel(lower);
      const cores2 = extractCoreCount(lower);
      const isLargerRunner = cores2 !== void 0 && cores2 >= 4 || lower.endsWith("-large") || lower.endsWith("-xlarge") || lower === "macos-l" || lower === "macos-xl" || isGpuLabel(lower);
      return {
        ratePerMinuteUsd: rate,
        matchedKey: lower,
        os,
        isLargerRunner,
        isSelfHosted: false,
        isDynamic: false
      };
    }
  }
  const hasDynamic = labels.some((l) => l.includes("${{"));
  const combined = labels.join("-").toLowerCase();
  if (hasDynamic) {
    return {
      ratePerMinuteUsd: DEFAULT_LINUX_RATE,
      matchedKey: "dynamic-default-linux",
      os: "unknown",
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: true
    };
  }
  const isArm = isArmLabel(combined);
  const isGpu = isGpuLabel(combined);
  const cores = extractCoreCount(combined);
  if (combined.includes("macos")) {
    if (/(?:^|[-_])(xlarge|xl)(?:$|[-_])/.test(combined)) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["macos-xl"],
        matchedKey: "macos-xl",
        os: "macos",
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    if (/(?:^|[-_])(large|l)(?:$|[-_])/.test(combined) || cores === 12) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["macos-l"],
        matchedKey: "macos-l",
        os: "macos",
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["macos-latest"],
      matchedKey: "macos-latest",
      os: "macos",
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false
    };
  }
  if (combined.includes("windows")) {
    if (isGpu) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["windows-4-core-gpu"],
        matchedKey: "windows-4-core-gpu",
        os: "windows",
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    if (cores !== void 0) {
      const rateTable = isArm ? WINDOWS_ARM_CORE_RATES : WINDOWS_X64_CORE_RATES;
      const matchedRate = rateTable[cores];
      if (matchedRate !== void 0) {
        return {
          ratePerMinuteUsd: matchedRate,
          matchedKey: `windows-${cores}-core${isArm ? "-arm" : ""}`,
          os: "windows",
          isLargerRunner: cores >= 4,
          isSelfHosted: false,
          isDynamic: false
        };
      }
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["windows-latest"],
      matchedKey: isArm ? "windows-latest-arm" : "windows-latest",
      os: "windows",
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false
    };
  }
  if (combined.includes("ubuntu") || combined.includes("linux")) {
    if (isGpu) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["linux-4-core-gpu"],
        matchedKey: "linux-4-core-gpu",
        os: "linux",
        isLargerRunner: true,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    if (/(?:^|[-_])slim(?:$|[-_])/.test(combined)) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["ubuntu-slim"],
        matchedKey: "ubuntu-slim",
        os: "linux",
        isLargerRunner: false,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    if (cores !== void 0) {
      const rateTable = isArm ? LINUX_ARM_CORE_RATES : LINUX_X64_CORE_RATES;
      const matchedRate = rateTable[cores];
      if (matchedRate !== void 0) {
        return {
          ratePerMinuteUsd: matchedRate,
          matchedKey: `linux-${cores}-core${isArm ? "-arm" : ""}`,
          os: "linux",
          isLargerRunner: cores >= 4,
          isSelfHosted: false,
          isDynamic: false
        };
      }
    }
    if (isArm) {
      return {
        ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["linux-2-core-arm"],
        matchedKey: "linux-2-core-arm",
        os: "linux",
        isLargerRunner: false,
        isSelfHosted: false,
        isDynamic: false
      };
    }
    return {
      ratePerMinuteUsd: RUNNER_RATES_USD_PER_MIN["ubuntu-latest"],
      matchedKey: "ubuntu-latest",
      os: "linux",
      isLargerRunner: false,
      isSelfHosted: false,
      isDynamic: false
    };
  }
  return {
    ratePerMinuteUsd: DEFAULT_LINUX_RATE,
    matchedKey: "default-linux",
    os: "unknown",
    isLargerRunner: false,
    isSelfHosted: false,
    isDynamic: false
  };
}
function resolveRunnerRate(runsOn, customRates) {
  return resolveRunnerDetails(runsOn, customRates).ratePerMinuteUsd;
}
function calculateBilledMinutes(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(durationSeconds / 60));
}
function calculateRoundUpTaxSeconds(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0;
  }
  const billedSeconds = calculateBilledMinutes(durationSeconds) * 60;
  const tax = Math.max(0, billedSeconds - durationSeconds);
  return Math.round(tax * 1e6) / 1e6;
}
function calculateRoundUpTaxMinutes(durationSeconds) {
  return calculateRoundUpTaxSeconds(durationSeconds) / 60;
}
function calculateJobCostUsd(durationSeconds, ratePerMinuteUsd) {
  if (!Number.isFinite(ratePerMinuteUsd) || ratePerMinuteUsd <= 0) {
    return 0;
  }
  return calculateBilledMinutes(durationSeconds) * ratePerMinuteUsd;
}
function formatUsd(amount) {
  if (!Number.isFinite(amount) || Object.is(amount, -0) || amount === 0) {
    return "$0.00";
  }
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs < 1e-4) {
    return "$0.00";
  }
  if (abs < 0.01) {
    const fixed4 = abs.toFixed(4);
    const trimmed = fixed4.endsWith("0") ? abs.toFixed(3) : fixed4;
    return `${sign}$${trimmed}`;
  }
  if (abs < 1) {
    const fixed3 = abs.toFixed(3);
    if (!fixed3.endsWith("0")) {
      return `${sign}$${fixed3}`;
    }
  }
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `${sign}$${formatted}`;
}

// src/rules/index.ts
import { stat as stat3 } from "node:fs/promises";
import path6 from "node:path";

// src/rules/caching.ts
var GENERIC_CACHE_ACTIONS = [
  "actions/cache",
  "actions/cache/restore",
  "actions/cache/save"
];
var RUST_CACHE_ACTIONS = [
  "swatinem/rust-cache",
  "mozilla-actions/sccache-action",
  "taiki-e/cache-cargo-install-action",
  ...GENERIC_CACHE_ACTIONS
];
var CARGO_RUN_RE = /(?:^|[\s;&|(])cargo\s+(?:build|test|check|clippy|run|bench|nextest|install|doc|package|publish|fetch)\b/m;
var CARGO_PREBUILT_ARCHIVE_RE = /\bcargo\s+nextest\b[\s\S]*--archive-file\b|--archive-file\b[\s\S]*\bcargo\s+nextest\b/;
var NODE_DEP_INSTALL_OR_BUILD_RE = /\b(?:npm\s+(?:ci|install|i)(?!\s+(?:-g|--global))|pnpm\s+(?:install|i|dlx|run|test|build|exec)|yarn(?:\s|$)|bun\s+(?:install|i)|corepack)\b/i;
var PYTHON_DEP_INSTALL_RE = /\b(?:pip3?\s+install|pipenv\s+install|poetry\s+install|pdm\s+install|hatch\b|flit\b|uv\s+(?:sync|pip|run|tool)|tox\b|nox\b|pytest\b|mypy\b|pre-commit\b|prek\b)\b/i;
function isExplicitlyDisabled(value) {
  if (value === false) return true;
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "false";
  }
  return false;
}
function jobHasCachedPnpmSetup(job) {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    return (base === "pnpm/action-setup" || base === "pnpm/setup") && isTruthyWithOption(step.with["cache"]);
  });
}
function jobInstallsNodeDependencies(job) {
  const nonSetupSteps = job.steps.filter((s) => {
    const base = getActionBaseName(s.uses);
    return base !== "actions/checkout" && base !== "actions/setup-node";
  });
  if (nonSetupSteps.length === 0) return true;
  for (const step of nonSetupSteps) {
    const base = getActionBaseName(step.uses);
    if (base === "pnpm/action-setup" || base === "pnpm/setup") {
      if (isTruthyWithOption(step.with["run_install"])) return true;
    }
    if (step.run && NODE_DEP_INSTALL_OR_BUILD_RE.test(step.run)) {
      return true;
    }
  }
  return false;
}
function jobInstallsPythonDependencies(job) {
  const nonSetupSteps = job.steps.filter((s) => {
    const base = getActionBaseName(s.uses);
    return base !== "actions/checkout" && base !== "actions/setup-python";
  });
  if (nonSetupSteps.length === 0) return true;
  for (const step of nonSetupSteps) {
    if (step.run && PYTHON_DEP_INSTALL_RE.test(step.run)) {
      return true;
    }
  }
  return false;
}
function extractActionMajorVersion(step, rawText) {
  const ref = step.uses?.split("@")[1]?.trim();
  if (ref) {
    const tagMatch = ref.match(/^v(\d+)(?:\.|$)/i);
    if (tagMatch) {
      return Number.parseInt(tagMatch[1], 10);
    }
  }
  const lineNum = step.usesLoc?.line ?? step.loc.line;
  const line = rawText.split(/\r?\n/)[lineNum - 1] ?? "";
  const commentMatch = line.match(/#.*?(?:@|\b)v(\d+)(?:\.\d+)*\b/i);
  if (commentMatch) {
    return Number.parseInt(commentMatch[1], 10);
  }
  return void 0;
}
function jobHasRustCache(job) {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    if (RUST_CACHE_ACTIONS.includes(base)) {
      return true;
    }
    if (base === "moonrepo/setup-rust" && !isExplicitlyDisabled(step.with["cache"])) {
      return true;
    }
    if (base.startsWith("./") && /\b(?:rust|cargo|cache)\b/i.test(base.replace(/[-_/]/g, " "))) {
      return true;
    }
    return false;
  });
}
function jobHasEarlierFrozenYarnInstall(job, beforeIndex) {
  return job.steps.some(
    (s) => s.index < beforeIndex && typeof s.run === "string" && /\byarn\b[^\n]*(?:--immutable|--frozen-lockfile)\b/.test(s.run)
  );
}
function getActionBaseName(uses) {
  if (!uses) return "";
  return uses.split("@")[0].trim().toLowerCase();
}
function isTruthyWithOption(value) {
  if (value === true) return true;
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    return trimmed.length > 0 && trimmed !== "false" && trimmed !== "0";
  }
  return false;
}
function isEnabledTrueOption(value) {
  if (value === true) return true;
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    return trimmed === "true" || trimmed.includes("${{");
  }
  return false;
}
function jobHasGenericCache(job) {
  return job.steps.some((step) => {
    const base = getActionBaseName(step.uses);
    return GENERIC_CACHE_ACTIONS.includes(base);
  });
}
function detectNodePackageManager(job) {
  for (const step of job.steps) {
    const base = getActionBaseName(step.uses);
    if (base === "pnpm/action-setup") return "pnpm";
    if (step.run) {
      if (/\bpnpm\s+(?:install|i|run|test|build)\b/.test(step.run)) return "pnpm";
      if (/\byarn\b/.test(step.run)) return "yarn";
    }
  }
  return "npm";
}
function detectPythonCacheManager(job) {
  for (const step of job.steps) {
    if (!step.run) continue;
    if (/\bpoetry\s+install\b/.test(step.run)) return "poetry";
    if (/\bpipenv\s+install\b/.test(step.run)) return "pipenv";
  }
  return "pip";
}
function extractShellCommands(runScript) {
  const commands = [];
  const rawLines = runScript.split(/\r?\n/);
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const withoutComment = trimmed.replace(/\s+#.*$/, "");
    const segments = withoutComment.split(/\s*(?:&&|\|\||;)\s*/);
    for (const seg of segments) {
      const clean = seg.trim();
      if (clean) {
        commands.push(clean);
      }
    }
  }
  return commands;
}
function findUnpinnedInstallCommand(step) {
  if (!step.run) return void 0;
  const commands = extractShellCommands(step.run);
  for (const cmd of commands) {
    const npmMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*npm\s+(?:install|i)(?:\s+(.*))?$/
    );
    if (npmMatch) {
      const args = npmMatch[1] ?? "";
      if (/(?:^|\s)(-g|--global|--location=global|--no-save)(?:\s|$)/.test(args)) {
        continue;
      }
      return { tool: "npm", command: cmd };
    }
    const yarnInstallMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn\s+install(?:\s+(.*))?$/
    );
    if (yarnInstallMatch) {
      const args = yarnInstallMatch[1] ?? "";
      if (/(?:^|\s)(--frozen-lockfile|--immutable|--no-immutable)(?:\s|$)/.test(args)) {
        continue;
      }
      if (commands.some((c) => /\byarn\s+dedupe\s+--check\b/.test(c))) {
        continue;
      }
      return { tool: "yarn", command: cmd };
    }
    const bareYarnMatch = cmd.match(
      /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn(?:\s+(.*))?$/
    );
    if (bareYarnMatch) {
      const args = (bareYarnMatch[1] ?? "").trim();
      if (commands.some((c) => /\byarn\s+dedupe\s+--check\b/.test(c))) {
        continue;
      }
      if (args.length === 0) {
        return { tool: "yarn", command: cmd };
      }
      const tokens = args.split(/\s+/);
      const onlyFlags = tokens.every((t) => t.startsWith("-"));
      const hasLockFlag = tokens.some(
        (t) => t === "--frozen-lockfile" || t === "--immutable" || t === "--no-immutable"
      );
      if (onlyFlags && !hasLockFlag) {
        return { tool: "yarn", command: cmd };
      }
    }
  }
  return void 0;
}
var cb005UncachedNode = {
  id: "CB005",
  title: "Uncached actions/setup-node",
  category: "speed",
  defaultSeverity: "warning",
  description: "Detects actions/setup-node without built-in cache configuration when no actions/cache step is present in the job.",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses || jobHasGenericCache(job) || jobHasCachedPnpmSetup(job)) {
        continue;
      }
      if (!jobInstallsNodeDependencies(job)) {
        continue;
      }
      const pkgManager = detectNodePackageManager(job);
      let reportedForJob = false;
      for (const step of job.steps) {
        if (getActionBaseName(step.uses) !== "actions/setup-node") {
          continue;
        }
        if (isTruthyWithOption(step.with["cache"])) {
          reportedForJob = true;
          continue;
        }
        if (reportedForJob) {
          continue;
        }
        reportedForJob = true;
        const loc = step.usesLoc ?? step.loc;
        const nodeVersion = step.with["node-version"] !== void 0 ? String(step.with["node-version"]) : "20";
        diagnostics.push({
          ruleId: "CB005",
          severity: "warning",
          category: "speed",
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses actions/setup-node without dependency caching.`,
          why: "Re-downloading Node packages from the registry on every run adds 20–90 seconds of wall-clock latency and billable runner minutes.",
          estimatedSavings: "20–60s per run (30–60% faster dependency installs)",
          fixYaml: [
            "- uses: actions/setup-node@v4",
            "  with:",
            `    node-version: '${nodeVersion}'`,
            `    cache: '${pkgManager}'`
          ].join("\n")
        });
      }
    }
    return diagnostics;
  }
};
var cb006UncachedPython = {
  id: "CB006",
  title: "Uncached Python / uv setup",
  category: "speed",
  defaultSeverity: "warning",
  description: "Detects actions/setup-python without cache or astral-sh/setup-uv without enable-cache: true when no actions/cache step exists.",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses || jobHasGenericCache(job)) {
        continue;
      }
      const hasUvStep = job.steps.some(
        (s) => getActionBaseName(s.uses) === "astral-sh/setup-uv"
      );
      const pythonManager = detectPythonCacheManager(job);
      const installsPythonDeps = jobInstallsPythonDependencies(job);
      for (const step of job.steps) {
        const base = getActionBaseName(step.uses);
        if (base === "actions/setup-python") {
          if (isTruthyWithOption(step.with["cache"]) || hasUvStep || !installsPythonDeps) {
            continue;
          }
          const loc = step.usesLoc ?? step.loc;
          const pyVersion = step.with["python-version"] !== void 0 ? String(step.with["python-version"]) : "3.12";
          diagnostics.push({
            ruleId: "CB006",
            severity: "warning",
            category: "speed",
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" uses actions/setup-python without dependency caching.`,
            why: "Without caching wheels and package downloads, every CI run re-fetches and rebuilds Python dependencies from PyPI.",
            estimatedSavings: "20–90s per run",
            fixYaml: [
              "- uses: actions/setup-python@v5",
              "  with:",
              `    python-version: '${pyVersion}'`,
              `    cache: '${pythonManager}'`
            ].join("\n")
          });
        } else if (base === "astral-sh/setup-uv") {
          const uvCacheEnabled = isEnabledTrueOption(step.with["enable-cache"]) || !isExplicitlyDisabled(step.with["enable-cache"]) && isTruthyWithOption(step.with["cache-dependency-glob"]);
          if (uvCacheEnabled) {
            continue;
          }
          const loc = step.usesLoc ?? step.loc;
          diagnostics.push({
            ruleId: "CB006",
            severity: "warning",
            category: "speed",
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" uses astral-sh/setup-uv without enable-cache: true.`,
            why: "Leaving uv cache persistence disabled forces fresh PyPI downloads and wheel unpacking on every workflow run.",
            estimatedSavings: "15–60s per run",
            fixYaml: [
              "- uses: astral-sh/setup-uv@v5",
              "  with:",
              "    enable-cache: true"
            ].join("\n")
          });
        }
      }
    }
    return diagnostics;
  }
};
var cb007UncachedBuildToolchains = {
  id: "CB007",
  title: "Uncached Go, Rust, or Docker build",
  category: "speed",
  defaultSeverity: "warning",
  description: "Detects actions/setup-go without cache, Rust cargo jobs without Swatinem/rust-cache or actions/cache, and docker/build-push-action without cache-from and cache-to.",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses) continue;
      const hasGenericCache = jobHasGenericCache(job);
      const hasRustCache = jobHasRustCache(job);
      let reportedRustForJob = false;
      for (const step of job.steps) {
        const base = getActionBaseName(step.uses);
        if (base === "actions/setup-go" && !hasGenericCache) {
          const explicitlyDisabled = isExplicitlyDisabled(step.with["cache"]);
          const majorVersion = extractActionMajorVersion(step, workflow.rawText);
          const defaultsToCached = majorVersion !== void 0 && majorVersion >= 4;
          const hasGoCache = !explicitlyDisabled && (isEnabledTrueOption(step.with["cache"]) || isTruthyWithOption(step.with["cache-dependency-path"]) || defaultsToCached);
          if (!hasGoCache) {
            const loc = step.usesLoc ?? step.loc;
            const goVersion = step.with["go-version"] !== void 0 ? String(step.with["go-version"]) : "1.23";
            diagnostics.push({
              ruleId: "CB007",
              severity: "warning",
              category: "speed",
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: explicitlyDisabled ? `Job "${job.id}" disables Go caching (cache: false) on actions/setup-go.` : `Job "${job.id}" uses actions/setup-go without caching enabled.`,
              why: "Enabling Go module and build caching prevents cold module downloads and recompilation on every run.",
              estimatedSavings: "20–90s per run",
              fixYaml: [
                "- uses: actions/setup-go@v5",
                "  with:",
                `    go-version: '${goVersion}'`,
                "    cache: true"
              ].join("\n")
            });
          }
          continue;
        }
        if (base === "docker/build-push-action") {
          const hasCacheFrom = isTruthyWithOption(step.with["cache-from"]);
          const hasCacheTo = isTruthyWithOption(step.with["cache-to"]);
          if (!hasCacheFrom || !hasCacheTo) {
            const loc = step.usesLoc ?? step.loc;
            const missingParts = [
              !hasCacheFrom ? "cache-from" : void 0,
              !hasCacheTo ? "cache-to" : void 0
            ].filter(Boolean);
            diagnostics.push({
              ruleId: "CB007",
              severity: "warning",
              category: "speed",
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: `Job "${job.id}" runs docker/build-push-action without ${missingParts.join(" and ")}.`,
              why: "Without Buildx layer caching (cache-from + cache-to), Docker rebuilds every image layer from scratch on every workflow run.",
              estimatedSavings: "1–4 min per Docker build",
              fixYaml: [
                "- uses: docker/build-push-action@v6",
                "  with:",
                "    context: .",
                "    cache-from: type=gha",
                "    cache-to: type=gha,mode=max"
              ].join("\n")
            });
          }
          continue;
        }
        if (!hasRustCache && !reportedRustForJob) {
          const isCargoStep = base === "actions-rs/cargo" || typeof step.run === "string" && CARGO_RUN_RE.test(step.run) && !CARGO_PREBUILT_ARCHIVE_RE.test(step.run);
          if (isCargoStep) {
            reportedRustForJob = true;
            const loc = step.runLoc ?? step.usesLoc ?? step.loc;
            diagnostics.push({
              ruleId: "CB007",
              severity: "warning",
              category: "speed",
              file: workflow.file,
              line: loc.line,
              column: loc.column,
              endLine: loc.endLine,
              jobId: job.id,
              message: `Job "${job.id}" runs Cargo without Swatinem/rust-cache or actions/cache.`,
              why: "Rust crate compilation is CPU-intensive; rebuilding dependencies from scratch on every run wastes several minutes of billable runner time.",
              estimatedSavings: "1–5 min per run (up to 70% faster Rust builds)",
              fixYaml: "- uses: Swatinem/rust-cache@v2"
            });
          }
        }
      }
    }
    return diagnostics;
  }
};
var cb013UnpinnedPackageInstall = {
  id: "CB013",
  title: "Use npm ci / frozen lockfile in CI",
  category: "speed",
  defaultSeverity: "warning",
  description: "Detects npm install or yarn install without --frozen-lockfile/--immutable in CI run steps (ignoring global -g installs).",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses) continue;
      for (const step of job.steps) {
        const match = findUnpinnedInstallCommand(step);
        if (!match) continue;
        if (match.tool === "yarn" && jobHasEarlierFrozenYarnInstall(job, step.index)) {
          continue;
        }
        const loc = step.runLoc ?? step.loc;
        if (match.tool === "npm") {
          diagnostics.push({
            ruleId: "CB013",
            severity: "warning",
            category: "speed",
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" runs "npm install" instead of "npm ci".`,
            why: "npm install resolves dependency ranges dynamically, can drift from package-lock.json, and is 20–50% slower than clean lockfile-based npm ci.",
            estimatedSavings: "15–45s per run + deterministic lockfile builds",
            fixYaml: "- run: npm ci"
          });
        } else {
          diagnostics.push({
            ruleId: "CB013",
            severity: "warning",
            category: "speed",
            file: workflow.file,
            line: loc.line,
            column: loc.column,
            endLine: loc.endLine,
            jobId: job.id,
            message: `Job "${job.id}" runs Yarn install without --frozen-lockfile (or --immutable).`,
            why: "Unpinned Yarn installs re-resolve dependency trees and risk mutating yarn.lock silently instead of failing fast on lockfile drift.",
            estimatedSavings: "10–30s per run + reproducible CI installs",
            fixYaml: "- run: yarn install --frozen-lockfile"
          });
        }
      }
    }
    return diagnostics;
  }
};

// src/rules/efficiency.ts
import path3 from "node:path";
var BOOTSTRAP_ACTION_PREFIXES = [
  "actions/checkout",
  "actions/setup-node",
  "actions/setup-python",
  "actions/setup-go",
  "actions/setup-java",
  "actions/cache",
  "pnpm/action-setup",
  "oven-sh/setup-bun",
  "astral-sh/setup-uv",
  "ruby/setup-ruby"
];
var DEP_INSTALL_SEGMENT_RE = /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*(?:npm\s+(?:ci|install|i)(?:\s|$)|pnpm\s+(?:install|i)(?:\s|$)|yarn\s+install(?:\s|$)|bun\s+(?:install|i)(?:\s|$)|pip3?\s+install(?:\s|$)|poetry\s+install(?:\s|$)|uv\s+(?:sync|pip\s+install)(?:\s|$)|bundle\s+install(?:\s|$)|composer\s+install(?:\s|$)|go\s+mod\s+download(?:\s|$)|cargo\s+fetch(?:\s|$)|dotnet\s+restore(?:\s|$))/;
function extractShellSegments(runScript) {
  const segments = [];
  for (const rawLine of runScript.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const withoutComment = trimmed.replace(/\s+#.*$/, "");
    for (const seg of withoutComment.split(/\s*(?:&&|\|\||;)\s*/)) {
      const clean = seg.trim();
      if (clean) segments.push(clean);
    }
  }
  return segments;
}
function isDependencyInstallCommand(cmd) {
  if (/^npm\s+(?:install|i)\b.*(?:^|\s)(-g|--global|--location=global)(?:\s|$)/.test(cmd)) {
    return false;
  }
  if (DEP_INSTALL_SEGMENT_RE.test(cmd)) {
    return true;
  }
  const bareYarn = cmd.match(
    /^(?:\(\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=\S+|env|sudo|time)\s+)*yarn(?:\s+(.*))?$/
  );
  if (bareYarn) {
    const args = (bareYarn[1] ?? "").trim();
    if (args.length === 0) return true;
    return args.split(/\s+/).every((token) => token.startsWith("-"));
  }
  return false;
}
var HEAVY_MICRO_JOB_RE = /\b(build|compile|test|tests|unit|integration|e2e|end-to-end|playwright|cypress|selenium|docker|deploy|release|publish|migrate|benchmark|perf|load-test|fuzz|coverage|xcodebuild|gradle|maven|package|bundle)\b/i;
var LIGHTWEIGHT_CHECK_RE = /\b(lint|linter|format|fmt|prettier|eslint|biome|typecheck|type-check|tsc|types|mypy|pyright|ruff|flake8|black|isort|spell|cspell|codespell|markdown|markdownlint|yamllint|actionlint|shellcheck|hadolint|commitlint|style|stylecheck|check|validate|audit|links|link-check|docs|vet|clippy|rubocop|ktlint|echo)\b/i;
var FULL_HISTORY_WORKFLOW_OR_JOB_RE = /(?:^|[-_.\s/])(release|changelog|changesets?|semantic-release|release-please|version|bump|sonar|sonarcloud|sonarqube|codeql|gitleaks|trufflehog|secret-scan|secrets|security|commitlint|danger|affected|deploy|publish|mirror|sync|backport|pages|gh-pages)(?:$|[-_.\s.])/i;
var FULL_HISTORY_ACTION_PREFIXES = [
  "sonarsource/",
  "github/codeql-action",
  "changesets/action",
  "googleapis/release-please-action",
  "cycjimmy/semantic-release-action",
  "softprops/action-gh-release",
  "ncipollo/release-action",
  "gitleaks/",
  "trufflesecurity/trufflehog",
  "wagoid/commitlint-github-action",
  "nrwl/nx-set-shas",
  "tj-actions/changed-files",
  "dorny/paths-filter",
  "peaceiris/actions-gh-pages",
  "jamesives/github-pages-deploy-action",
  "goreleaser/goreleaser-action",
  "autofix-ci/action",
  "nxtlvlsoftware/git-subtree-action"
];
var FULL_HISTORY_RUN_RE = /\b(semantic-release|changeset|standard-version|release-it|conventional-changelog|git\s+(?:log|rev-list|describe|diff|merge-base|shortlog|tag|blame|cherry-pick|subtree|cat-file|format-patch)|goreleaser|sonar-scanner|gitleaks|trufflehog|nx\s+affected|turbo\b.*--filter|commitlint|pre-commit|prek)\b|--from-ref\b|github\.event\.pull_request\.base\.sha|github\.event\.before|GITHUB_BASE_REF/i;
var FULL_HISTORY_ENV_RE = /github\.event\.pull_request\.base\.sha|github\.event\.before/i;
function getActionBaseName2(uses) {
  if (!uses) return "";
  return uses.split("@")[0].trim().toLowerCase();
}
function isTruthyWithOption2(value) {
  if (value === true) return true;
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    return trimmed.length > 0 && trimmed !== "false" && trimmed !== "0";
  }
  return false;
}
function isBootstrapOrInstallStep(step) {
  if (step.uses) {
    const base = getActionBaseName2(step.uses);
    if (BOOTSTRAP_ACTION_PREFIXES.some((prefix) => base === prefix || base.startsWith(`${prefix}/`))) {
      return true;
    }
  }
  if (step.run && !step.uses) {
    const segments = extractShellSegments(step.run);
    if (segments.length > 0 && segments.every(isDependencyInstallCommand)) {
      return true;
    }
  }
  return false;
}
function isLightweightMicroJob(job) {
  if (job.uses) return false;
  if (job.needs.length > 0) return false;
  if (job.strategy?.matrix && job.strategy.matrix.estimatedCombinations > 1) return false;
  if (job.services || job.container) return false;
  if (job.steps.length === 0 || job.steps.length > 5) return false;
  const jobHeader = `${job.id} ${job.name ?? ""}`;
  if (HEAVY_MICRO_JOB_RE.test(jobHeader)) {
    return false;
  }
  const workSteps = job.steps.filter((step) => !isBootstrapOrInstallStep(step));
  if (workSteps.length === 0 || workSteps.length > 3) {
    return false;
  }
  if (job.steps.length > 3 && workSteps.length > 2) {
    return false;
  }
  for (const step of workSteps) {
    const text = `${step.name ?? ""}
${step.uses ?? ""}
${step.run ?? ""}`;
    if (HEAVY_MICRO_JOB_RE.test(text)) {
      return false;
    }
  }
  if (LIGHTWEIGHT_CHECK_RE.test(jobHeader)) {
    return true;
  }
  const allWorkStepsLightweight = workSteps.every((step) => {
    const text = `${step.name ?? ""}
${step.uses ?? ""}
${step.run ?? ""}`;
    return LIGHTWEIGHT_CHECK_RE.test(text);
  });
  return allWorkStepsLightweight || job.steps.length <= 3;
}
function needsFullGitHistory(workflow, job) {
  const baseFile = path3.basename(workflow.file, path3.extname(workflow.file));
  if (FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(baseFile) || workflow.name && FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(workflow.name) || FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(job.id) || job.name && FULL_HISTORY_WORKFLOW_OR_JOB_RE.test(job.name)) {
    return true;
  }
  if (workflow.on["release"]) {
    return true;
  }
  const push = workflow.on["push"];
  if (push?.tags && push.tags.length > 0 && !push.branches) {
    return true;
  }
  for (const step of job.steps) {
    const base = getActionBaseName2(step.uses);
    if (FULL_HISTORY_ACTION_PREFIXES.some((prefix) => base === prefix || base.startsWith(prefix))) {
      return true;
    }
    if (step.run && FULL_HISTORY_RUN_RE.test(step.run)) {
      return true;
    }
    if (Object.values(step.env).some((v) => FULL_HISTORY_ENV_RE.test(v))) {
      return true;
    }
  }
  return false;
}
function jobHasCheckout(job) {
  return job.steps.some((step) => getActionBaseName2(step.uses) === "actions/checkout");
}
function jobHasDependencyInstall(job) {
  return job.steps.some((step) => {
    if (!step.run) return false;
    const segments = extractShellSegments(step.run);
    return segments.some(isDependencyInstallCommand);
  });
}
function jobHasDependencyCache(job) {
  return job.steps.some((step) => {
    const base = getActionBaseName2(step.uses);
    if (base === "actions/cache" || base === "actions/cache/restore" || base === "actions/cache/save" || base === "swatinem/rust-cache" || base === "mozilla-actions/sccache-action") {
      return true;
    }
    if ((base === "actions/setup-node" || base === "actions/setup-python" || base === "actions/setup-go") && isTruthyWithOption2(step.with["cache"])) {
      return true;
    }
    if (base === "astral-sh/setup-uv" && isTruthyWithOption2(step.with["enable-cache"])) {
      return true;
    }
    return false;
  });
}
function jobUploadsArtifact(job) {
  return job.steps.some((step) => getActionBaseName2(step.uses) === "actions/upload-artifact");
}
function jobDownloadsArtifact(job) {
  return job.steps.some((step) => getActionBaseName2(step.uses) === "actions/download-artifact");
}
function findLongestRedundantSerialChain(workflow) {
  const qualifyingIds = /* @__PURE__ */ new Set();
  for (const job of workflow.jobs) {
    if (!job.uses && jobHasCheckout(job) && jobHasDependencyInstall(job)) {
      qualifyingIds.add(job.id);
    }
  }
  if (qualifyingIds.size < 3) {
    return [];
  }
  const dependents = /* @__PURE__ */ new Map();
  for (const job of workflow.jobs) {
    for (const depId of job.needs) {
      if (!workflow.jobsById[depId] || depId === job.id) continue;
      const list = dependents.get(depId) ?? [];
      list.push(job.id);
      dependents.set(depId, list);
    }
  }
  let bestChain = [];
  function dfs(currentId, visited, qualifyingPath) {
    const nextQualifying = qualifyingIds.has(currentId) ? [...qualifyingPath, currentId] : qualifyingPath;
    if (nextQualifying.length > bestChain.length) {
      bestChain = nextQualifying;
    }
    const nextIds = dependents.get(currentId) ?? [];
    for (const nextId of nextIds) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      dfs(nextId, visited, nextQualifying);
      visited.delete(nextId);
    }
  }
  for (const job of workflow.jobs) {
    const visited = /* @__PURE__ */ new Set([job.id]);
    dfs(job.id, visited, []);
  }
  return bestChain.map((id) => workflow.jobsById[id]).filter((j) => j !== void 0);
}
function getWritePermissionSignature(permissions) {
  if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) {
    return typeof permissions === "string" && permissions.toLowerCase() === "write-all" ? "write-all" : "";
  }
  return Object.entries(permissions).filter(([, level]) => String(level).trim().toLowerCase() === "write").map(([scope]) => scope.trim().toLowerCase()).sort().join(",");
}
var cb010MicroJobRoundUpTax = {
  id: "CB010",
  title: "Micro-job 60-second round-up tax risk",
  category: "billing",
  defaultSeverity: "warning",
  description: "Detects >=3 tiny independent lightweight jobs on the same runner that each bill a full rounded-up minute instead of sharing one combined job.",
  check(workflow, config) {
    const diagnostics = [];
    const byExecutionGroup = /* @__PURE__ */ new Map();
    for (const job of workflow.jobs) {
      if (!isLightweightMicroJob(job)) continue;
      if (job.runsOn.length === 0) continue;
      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      if (details.isDynamic) continue;
      const runnerKey = job.runsOn.map((r) => r.toLowerCase()).sort().join(",");
      const ifKey = (job.if ?? "").trim().replace(/\s+/g, " ").toLowerCase();
      const writePermKey = getWritePermissionSignature(job.permissions);
      const groupKey = `${runnerKey}::${ifKey}::${writePermKey}`;
      const group = byExecutionGroup.get(groupKey) ?? [];
      group.push(job);
      byExecutionGroup.set(groupKey, group);
    }
    for (const group of byExecutionGroup.values()) {
      if (group.length < 3) continue;
      const firstJob = group[0];
      const runnerLabel = firstJob.runsOn.join(", ");
      const details = resolveRunnerDetails(firstJob.runsOn, config.customRunnerRates);
      const jobIds = group.map((j) => j.id);
      const count = group.length;
      const savedMinutesPerRun = count - 1;
      const reductionPct = Math.round(savedMinutesPerRun / count * 100);
      const monthlySavingsUsd = savedMinutesPerRun * details.ratePerMinuteUsd * config.monthlyRunEstimate;
      const savingsStr = monthlySavingsUsd > 0 ? `~${savedMinutesPerRun} billed min/run (~${reductionPct}% less billing on these checks, ~${formatUsd(monthlySavingsUsd)}/mo at ${config.monthlyRunEstimate} runs)` : `~${savedMinutesPerRun} billed min/run (~${reductionPct}% fewer runner boots)`;
      diagnostics.push({
        ruleId: "CB010",
        severity: "warning",
        category: "billing",
        file: workflow.file,
        line: firstJob.loc.line,
        column: firstJob.loc.column,
        endLine: firstJob.loc.endLine,
        jobId: firstJob.id,
        message: `Workflow splits ${count} lightweight micro-jobs (${jobIds.join(", ")}) on ${runnerLabel}, triggering GitHub's 60-second round-up billing tax.`,
        why: `GitHub rounds every job's execution time UP to the next whole minute. ${count} independent sub-minute jobs bill at least ${count} full minutes plus ${count}x VM boot and checkout overhead instead of 1 combined job.`,
        estimatedSavings: savingsStr,
        fixYaml: [
          "jobs:",
          "  checks:",
          `    runs-on: ${runnerLabel}`,
          "    timeout-minutes: 10",
          "    steps:",
          "      - uses: actions/checkout@v4",
          `      # Run ${jobIds.join(", ")} sequentially in one job to avoid ${count}x 60s billing round-up`,
          "      - run: npm run lint && npm run format:check && npm run typecheck"
        ].join("\n")
      });
    }
    return diagnostics;
  }
};
var cb011UnnecessaryFullClone = {
  id: "CB011",
  title: "Unnecessary full git clone (fetch-depth: 0)",
  category: "speed",
  defaultSeverity: "info",
  description: "Detects actions/checkout with fetch-depth: 0 in jobs that do not perform releases, changelogs, Sonar/CodeQL scanning, or git-history analysis.",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses) continue;
      if (needsFullGitHistory(workflow, job)) continue;
      for (const step of job.steps) {
        if (getActionBaseName2(step.uses) !== "actions/checkout") continue;
        const fetchDepth = step.with["fetch-depth"];
        const isFullClone = fetchDepth === 0 || String(fetchDepth ?? "").trim() === "0";
        if (!isFullClone) continue;
        const loc = step.withLocs["fetch-depth"] ?? step.usesLoc ?? step.loc;
        diagnostics.push({
          ruleId: "CB011",
          severity: "info",
          category: "speed",
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses fetch-depth: 0 on actions/checkout without a detected release, changelog, Sonar, or CodeQL requirement.`,
          why: "Downloading the full commit history on every CI job increases clone time, network I/O, and billable runner minutes on mature repositories.",
          estimatedSavings: "5–45s faster checkout per job on mature repositories",
          fixYaml: [
            "- uses: actions/checkout@v4",
            "  with:",
            "    fetch-depth: 1"
          ].join("\n")
        });
      }
    }
    return diagnostics;
  }
};
var cb012MissingArtifactRetention = {
  id: "CB012",
  title: "Missing retention-days on upload-artifact",
  category: "storage",
  defaultSeverity: "info",
  description: "Detects actions/upload-artifact steps without explicit retention-days (which defaults to 90 days of storage billing).",
  check(workflow, _config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses) continue;
      for (const step of job.steps) {
        if (getActionBaseName2(step.uses) !== "actions/upload-artifact") continue;
        const retention = step.with["retention-days"];
        const hasRetention = typeof retention === "number" && Number.isFinite(retention) && retention > 0 || typeof retention === "string" && retention.trim().length > 0;
        if (hasRetention) continue;
        const loc = step.usesLoc ?? step.loc;
        const artifactName = step.with["name"] !== void 0 ? String(step.with["name"]) : "build-artifacts";
        const artifactPath = step.with["path"] !== void 0 ? String(step.with["path"]) : "dist/";
        diagnostics.push({
          ruleId: "CB012",
          severity: "info",
          category: "storage",
          file: workflow.file,
          line: loc.line,
          column: loc.column,
          endLine: loc.endLine,
          jobId: job.id,
          message: `Job "${job.id}" uses actions/upload-artifact without retention-days (defaults to 90 days).`,
          why: "GitHub retains uploaded artifacts for 90 days by default, accumulating recurring storage billing for transient build logs, coverage reports, and test outputs.",
          estimatedSavings: "Up to 92% lower artifact storage usage (7 days vs 90 days)",
          fixYaml: [
            "- uses: actions/upload-artifact@v4",
            "  with:",
            `    name: ${artifactName}`,
            `    path: ${artifactPath}`,
            "    retention-days: 7"
          ].join("\n")
        });
      }
    }
    return diagnostics;
  }
};
var cb015RedundantSerialInstalls = {
  id: "CB015",
  title: "Redundant checkout and installs across serial jobs",
  category: "speed",
  defaultSeverity: "warning",
  description: "Detects >=3 serial jobs linked by needs: that each repeat actions/checkout and dependency installation without cache or artifact sharing.",
  check(workflow, _config) {
    const chain = findLongestRedundantSerialChain(workflow);
    if (chain.length < 3) {
      return [];
    }
    const sharesArtifacts = chain.some(jobUploadsArtifact) && chain.some(jobDownloadsArtifact);
    const allCached = chain.every(jobHasDependencyCache);
    if (sharesArtifacts || allCached) {
      return [];
    }
    const firstJob = chain[0];
    const chainIds = chain.map((j) => j.id);
    return [
      {
        ruleId: "CB015",
        severity: "warning",
        category: "speed",
        file: workflow.file,
        line: firstJob.loc.line,
        column: firstJob.loc.column,
        endLine: firstJob.loc.endLine,
        jobId: firstJob.id,
        message: `Serial job chain (${chainIds.join(" -> ")}) repeats checkout and dependency installation across ${chain.length} sequential jobs without cache or artifact sharing.`,
        why: `Each sequential job provisions a fresh runner, re-clones the repository, and reinstalls all dependencies from scratch, multiplying setup latency and billed minutes.`,
        estimatedSavings: `30–120s per run across ${chain.length} serial jobs`,
        fixYaml: [
          "# Combine sequential steps into one job, or cache dependencies & pass build artifacts:",
          "- uses: actions/upload-artifact@v4",
          "  with:",
          "    name: build-output",
          "    path: dist/",
          "    retention-days: 1"
        ].join("\n")
      }
    ];
  }
};

// src/rules/runners.ts
import path4 from "node:path";
var RELEASE_MATRIX_WORKFLOW_RE = /(?:^|[-_.\s/])(release|publish|deploy|deployment|beta|preview|canary)(?:$|[-_.\s.])/i;
var NATIVE_MACOS_RE = /(?:^|[\s/._:-])(xcode|xcodebuild|xcrun|xcframework|swift|swiftc|swiftpm|swiftlint|cocoapods|fastlane|carthage|homebrew|brew|ios|watchos|tvos|visionos|simulator|notarytool|codesign|pkgbuild|productbuild|dmg|hdiutil|mas|apple|appstore|testflight)(?:$|[\s/._:-])|\bpod\s+(?:install|update|repo)\b/i;
var NATIVE_WINDOWS_RE = /(?:^|[\s/._:-])(msbuild|visualstudio|vswhere|nuget|dotnet|choco|chocolatey|winget|scoop|wix|nsis|inno|signtool|pwsh|powershell|msvc|cygwin|msys2|mingw|win32|win64|wpf|winui|uwp|vcproj|sln)(?:$|[\s/._:-])|\.exe\b|\.msi\b/i;
var CROSS_PLATFORM_NATIVE_RE = /(?:^|[\s/._:-])(electron-builder|tauri|capacitor|react-native|flutter|cmake|nmake|msbuild|cargo|zig|bazel|vcpkg|conan|node-gyp|prebuild|pyinstaller|cx_freeze|nuitka|cgo|playwright|cypress|selenium|appium)(?:$|[\s/._:-])/i;
var OS_AGNOSTIC_JOB_RE = /(?:^|[-_.\s])(lint|linter|linting|format|fmt|formatting|prettier|eslint|biome|style|stylecheck|typecheck|type-check|types|tsc|mypy|pyright|docs?|documentation|spell|spellcheck|spelling|cspell|codespell|markdown|markdownlint|validate|schema|yamllint|jsonlint|audit|license|links?|link-check|commitlint|actionlint|static-analysis|code-quality)(?:$|[-_.\s])/i;
var OS_AGNOSTIC_STEP_RE = /\b(eslint|prettier|biome|stylelint|oxlint|tsc|typecheck|type-check|mypy|pyright|ruff|flake8|black|isort|pylint|markdownlint|cspell|codespell|yamllint|actionlint|shellcheck|hadolint|commitlint|spectral|vale|textlint|lychee|linkchecker|mkdocs|docusaurus|typedoc|jsdoc|alex|remark|super-linter|reviewdog|lint|format|fmt|npm\s+audit|pnpm\s+audit|yarn\s+audit)\b/i;
var BOOTSTRAP_ACTION_PREFIXES2 = [
  "actions/checkout",
  "actions/setup-node",
  "actions/setup-python",
  "actions/setup-go",
  "actions/setup-java",
  "actions/cache",
  "actions/upload-artifact",
  "actions/download-artifact",
  "pnpm/action-setup",
  "oven-sh/setup-bun",
  "astral-sh/setup-uv",
  "ruby/setup-ruby"
];
var BOOTSTRAP_RUN_RE = /^\s*(?:npm\s+(?:ci|install|i)|pnpm\s+(?:install|i)|yarn(?:\s+install)?|bun\s+(?:install|i)|pip3?\s+install|poetry\s+install|uv\s+(?:sync|pip\s+install)|corepack\s+enable)\b/i;
var HEAVY_BUILD_OR_TEST_RE = /\b(jest|vitest|mocha|pytest|unittest|go\s+test|cargo\s+(?:test|build)|rspec|phpunit|mvn|gradle|docker\s+build|build-push-action|make\b|gcc|clang|g\+\+|rustc|javac|(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|e2e|integration))\b/i;
var OS_MATRIX_KEY_RE = /^(os|runner|runs[-_]?on|platform|image|target[-_]?os)$/i;
function getActionBaseName3(uses) {
  if (!uses) return "";
  return uses.split("@")[0].trim().toLowerCase();
}
function isBootstrapStep(step) {
  if (step.uses) {
    const base = getActionBaseName3(step.uses);
    if (BOOTSTRAP_ACTION_PREFIXES2.some((prefix) => base === prefix || base.startsWith(`${prefix}/`))) {
      return true;
    }
  }
  if (step.run && !step.uses) {
    const lines = step.run.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("#"));
    if (lines.length > 0 && lines.every((l) => BOOTSTRAP_RUN_RE.test(l))) {
      return true;
    }
  }
  return false;
}
function hasNativeOsSignals(job, runnerOs) {
  const jobLabels = [job.id, job.name ?? ""].join(" ");
  if (NATIVE_MACOS_RE.test(jobLabels) || NATIVE_WINDOWS_RE.test(jobLabels) || CROSS_PLATFORM_NATIVE_RE.test(jobLabels)) {
    return true;
  }
  for (const step of job.steps) {
    if (runnerOs === "windows" && step.shell && /^(pwsh|powershell|cmd)$/i.test(step.shell.trim())) {
      return true;
    }
    const text = [step.name ?? "", step.uses ?? "", step.run ?? ""].join("\n");
    if (NATIVE_MACOS_RE.test(text) || NATIVE_WINDOWS_RE.test(text) || CROSS_PLATFORM_NATIVE_RE.test(text)) {
      return true;
    }
  }
  return false;
}
function isClearlyOsAgnosticJob(job, runnerOs) {
  if (hasNativeOsSignals(job, runnerOs)) {
    return false;
  }
  const jobText = [job.id, job.name ?? ""].join(" ");
  const jobNameLooksAgnostic = OS_AGNOSTIC_JOB_RE.test(jobText);
  const workSteps = job.steps.filter((s) => !isBootstrapStep(s));
  const hasHeavyStep = workSteps.some((step) => {
    const text = [step.name ?? "", step.uses ?? "", step.run ?? ""].join("\n");
    return HEAVY_BUILD_OR_TEST_RE.test(text);
  });
  if (hasHeavyStep) {
    return false;
  }
  if (jobNameLooksAgnostic) {
    return true;
  }
  if (workSteps.length > 0) {
    const allWorkStepsAgnostic = workSteps.every((step) => {
      const text = [step.name ?? "", step.uses ?? "", step.run ?? ""].join("\n");
      return OS_AGNOSTIC_STEP_RE.test(text);
    });
    if (allWorkStepsAgnostic) {
      return true;
    }
  }
  return false;
}
function detectOsFamilyFromValue(val) {
  if (typeof val !== "string") return void 0;
  const lower = val.toLowerCase();
  if (lower.includes("macos") || lower.includes("osx")) return "macos";
  if (lower.includes("windows") || lower.includes("win32")) return "windows";
  if (lower.includes("ubuntu") || lower.includes("linux")) return "linux";
  return void 0;
}
function hasMultiOsCrossProduct(job) {
  const matrix = job.strategy?.matrix;
  if (!matrix) return false;
  const dimEntries = Object.entries(matrix.dimensions);
  if (dimEntries.length < 2) {
    return false;
  }
  let osDimKey;
  let osFamilies = /* @__PURE__ */ new Set();
  for (const [key, values] of dimEntries) {
    const detected = /* @__PURE__ */ new Set();
    for (const v of values) {
      const fam = detectOsFamilyFromValue(v);
      if (fam) detected.add(fam);
    }
    if (detected.size >= 2 || OS_MATRIX_KEY_RE.test(key) && values.length >= 2 && detected.size >= 1) {
      if (detected.size >= 2) {
        osDimKey = key;
        osFamilies = detected;
        break;
      }
    }
  }
  if (!osDimKey || osFamilies.size < 2) {
    return false;
  }
  return dimEntries.some(([key, values]) => key !== osDimKey && values.length >= 2);
}
function isJobGuardedFromPullRequests(job) {
  if (!job.if) return false;
  const cond = job.if.toLowerCase();
  if (/github\.event_name\s*!=\s*['"]pull_request/.test(cond) || /github\.event_name\s*==\s*['"](?:push|schedule|workflow_dispatch|release)['"]/.test(cond) || /github\.ref\s*==\s*['"]refs\/heads\/(main|master)['"]/.test(cond)) {
    return true;
  }
  return false;
}
var cb002MissingTimeout = {
  id: "CB002",
  title: "Missing job timeout-minutes",
  category: "reliability",
  defaultSeverity: "warning",
  description: "Detects non-reusable jobs without an explicit timeout-minutes setting (GitHub defaults to 360 minutes / 6 hours).",
  check(workflow, config) {
    const diagnostics = [];
    for (const job of workflow.jobs) {
      if (job.uses) {
        continue;
      }
      if (job.timeoutMinutes !== void 0) {
        continue;
      }
      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      const runnerLabel = job.runsOn.join(", ") || "ubuntu-latest";
      const maxHangCost = 360 * details.ratePerMinuteUsd;
      const costDetail = maxHangCost > 0 ? `up to ${formatUsd(maxHangCost)} per hung run on ${runnerLabel}` : `up to 360 minutes of blocked runner capacity on ${runnerLabel}`;
      diagnostics.push({
        ruleId: "CB002",
        severity: "warning",
        category: "reliability",
        file: workflow.file,
        line: job.loc.line,
        column: job.loc.column,
        endLine: job.loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" is missing timeout-minutes and defaults to 360 minutes (6 hours).`,
        why: `A hung test, deadlocked process, or stalled network call can burn ${costDetail} before GitHub forcefully cancels the job.`,
        estimatedSavings: maxHangCost > 0 ? `Prevents up to 360 min (${formatUsd(maxHangCost)}) per hung job` : "Prevents up to 360 min of stalled runner time per hung job",
        fixYaml: [`jobs:`, `  ${job.id}:`, `    timeout-minutes: 15`].join("\n")
      });
    }
    return diagnostics;
  }
};
var cb008ExpensiveRunnerOnOsAgnosticJob = {
  id: "CB008",
  title: "Expensive runner on OS-agnostic job",
  category: "billing",
  defaultSeverity: "error",
  description: "Detects macOS or Windows runners used for clearly OS-agnostic tasks such as linting, formatting, typechecking, or docs checks.",
  check(workflow, config) {
    const diagnostics = [];
    const linuxRate = resolveRunnerRate("ubuntu-latest", config.customRunnerRates);
    for (const job of workflow.jobs) {
      if (job.uses || job.runsOn.length === 0) {
        continue;
      }
      const details = resolveRunnerDetails(job.runsOn, config.customRunnerRates);
      if (details.isSelfHosted || details.isDynamic) {
        continue;
      }
      if (details.os !== "macos" && details.os !== "windows") {
        continue;
      }
      if (!isClearlyOsAgnosticJob(job, details.os)) {
        continue;
      }
      const runnerLabel = job.runsOn.join(", ");
      const currentRate = details.ratePerMinuteUsd;
      const ratio = linuxRate > 0 ? (currentRate / linuxRate).toFixed(1) : "1.0";
      const savingsPct = currentRate > linuxRate ? Math.round((currentRate - linuxRate) / currentRate * 100) : 0;
      const loc = job.runsOnLoc ?? job.loc;
      diagnostics.push({
        ruleId: "CB008",
        severity: "error",
        category: "billing",
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" runs an OS-agnostic check on ${runnerLabel} (${formatUsd(currentRate)}/min) instead of ubuntu-latest (${formatUsd(linuxRate)}/min).`,
        why: `${runnerLabel} costs ${ratio}x more per minute than ubuntu-latest (${formatUsd(currentRate)} vs ${formatUsd(linuxRate)}/min) while no ${details.os === "macos" ? "macOS/Apple" : "Windows"}-specific tooling was detected in this job.`,
        estimatedSavings: savingsPct > 0 ? `~${savingsPct}% lower runner cost on "${job.id}" (${formatUsd(currentRate)} -> ${formatUsd(linuxRate)}/min)` : "Switch to faster, lower-cost ubuntu-latest runner",
        fixYaml: [`jobs:`, `  ${job.id}:`, `    runs-on: ubuntu-latest`].join("\n")
      });
    }
    return diagnostics;
  }
};
var cb009MatrixExplosion = {
  id: "CB009",
  title: "Unguarded strategy.matrix explosion",
  category: "billing",
  defaultSeverity: "warning",
  description: "Detects large strategy.matrix configurations (>=6 combinations) lacking explicit fail-fast/max-parallel guards or running full OS x version cross-products on every PR.",
  check(workflow, _config) {
    const diagnostics = [];
    const triggersPr = Boolean(workflow.on["pull_request"] || workflow.on["pull_request_target"]);
    const baseName = path4.basename(workflow.file, path4.extname(workflow.file));
    const isNonPrReleaseWorkflow = !triggersPr && (Boolean(workflow.on["release"]) || RELEASE_MATRIX_WORKFLOW_RE.test(baseName) || workflow.name !== void 0 && RELEASE_MATRIX_WORKFLOW_RE.test(workflow.name));
    if (isNonPrReleaseWorkflow) {
      return [];
    }
    for (const job of workflow.jobs) {
      if (job.uses) continue;
      const strategy = job.strategy;
      const matrix = strategy?.matrix;
      if (!strategy || !matrix) continue;
      const combos = matrix.estimatedCombinations;
      if (combos < 6) {
        continue;
      }
      const missingFailFast = strategy.failFast === void 0;
      const disabledFailFastUncapped = (strategy.failFast === false || String(strategy.failFast).toLowerCase() === "false") && strategy.maxParallel === void 0;
      const multiOsPrCrossProduct = triggersPr && hasMultiOsCrossProduct(job) && !isJobGuardedFromPullRequests(job);
      if (!missingFailFast && !disabledFailFastUncapped && !multiOsPrCrossProduct) {
        continue;
      }
      const reasons = [];
      if (multiOsPrCrossProduct) {
        reasons.push("runs a full multi-OS cross-product on every pull request");
      }
      if (missingFailFast) {
        reasons.push("does not explicitly set fail-fast");
      } else if (disabledFailFastUncapped) {
        reasons.push("sets fail-fast: false without a max-parallel cap");
      }
      const loc = matrix.loc ?? strategy.loc ?? job.loc;
      diagnostics.push({
        ruleId: "CB009",
        severity: "warning",
        category: "billing",
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        jobId: job.id,
        message: `Job "${job.id}" expands a ${combos}-combination matrix that ${reasons.join(" and ")}.`,
        why: `Each matrix leg provisions a separate runner and incurs GitHub's 60-second ceiling round-up tax. Running ${combos} jobs per commit—especially across macOS/Windows—multiplies CI spend rapidly.`,
        estimatedSavings: `40–75% fewer matrix jobs per PR (${combos} legs -> slim PR matrix + full nightly)`,
        fixYaml: [
          "strategy:",
          "  fail-fast: true",
          "  max-parallel: 4",
          "  matrix:",
          "    os: [ubuntu-latest]",
          "    node: [20, 22]"
        ].join("\n")
      });
    }
    return diagnostics;
  }
};

// src/rules/triggers.ts
import path5 from "node:path";
var RELEASE_OR_DEPLOY_NAME_RE = /(?:^|[-_.\s/])(release|deploy|deployment|publish|rollback|promote|cd|terraform|infra|migration|migrate|backport|subtree)(?:$|[-_.\s.])/i;
var DOCS_OR_META_WORKFLOW_RE = /(?:^|[-_.\s/])(docs?|documentation|markdown|spell|spelling|links?|link-check|stale|labeler|label|labels|triage|pr-title|pull[-_]?request[-_]?title|semantic[-_]?pr|semantic[-_]?pull[-_]?request|commitlint|greetings?|welcome|lock|codeowners|autofix|pre[-_]?commit|scorecard|dependency[-_]?review|cla|bot|ai[-_]?policy|conflict)(?:$|[-_.\s.])/i;
var COPILOT_SETUP_FILE_RE = /^copilot-setup-steps\.ya?ml$/i;
var PATH_FILTER_ACTIONS = [
  "dorny/paths-filter",
  "tj-actions/changed-files",
  "jitterbit/get-changed-files",
  "trilom/file-changes-action"
];
function getActionBaseName4(uses) {
  if (!uses) return "";
  return uses.split("@")[0].trim().toLowerCase();
}
function isCopilotSetupWorkflow(workflow) {
  return COPILOT_SETUP_FILE_RE.test(path5.basename(workflow.file));
}
function isCodeSyncPullRequestTrigger(trigger) {
  if (!trigger) return false;
  if (!Array.isArray(trigger.types) || trigger.types.length === 0) {
    return true;
  }
  return trigger.types.some((t) => t.trim().toLowerCase() === "synchronize");
}
function isApiMetadataOnlyWorkflow(workflow) {
  if (workflow.jobs.length === 0) return false;
  for (const job of workflow.jobs) {
    if (job.uses) return false;
    for (const step of job.steps) {
      if (getActionBaseName4(step.uses) === "actions/checkout") {
        return false;
      }
      if (step.run && !/^\s*(?:gh\s+api|echo\b|:\s*$)/i.test(step.run.trim())) {
        return false;
      }
    }
  }
  return true;
}
function isTagOnlyPush(push) {
  if (!push) return false;
  const hasTags = Array.isArray(push.tags) && push.tags.length > 0;
  const hasBranches = Array.isArray(push.branches) && push.branches.length > 0;
  const hasBranchesIgnore = Array.isArray(push.branchesIgnore) && push.branchesIgnore.length > 0;
  return hasTags && !hasBranches && !hasBranchesIgnore;
}
function isReleaseOrDeployWorkflow(workflow) {
  const baseName = path5.basename(workflow.file, path5.extname(workflow.file));
  if (RELEASE_OR_DEPLOY_NAME_RE.test(baseName)) {
    return true;
  }
  if (workflow.name && RELEASE_OR_DEPLOY_NAME_RE.test(workflow.name)) {
    return true;
  }
  if (workflow.on["release"] || workflow.on["deployment"] || workflow.on["deployment_status"]) {
    return true;
  }
  const triggerNames = Object.keys(workflow.on);
  if (triggerNames.length > 0 && triggerNames.every((t) => t === "push" || t === "workflow_dispatch") && isTagOnlyPush(workflow.on["push"])) {
    return true;
  }
  if (workflow.jobs.length > 0 && workflow.jobs.every(
    (job) => job.environment !== void 0 || RELEASE_OR_DEPLOY_NAME_RE.test(job.id) || job.name !== void 0 && RELEASE_OR_DEPLOY_NAME_RE.test(job.name)
  )) {
    return true;
  }
  return false;
}
function isDocsOrMetadataWorkflow(workflow) {
  const baseName = path5.basename(workflow.file, path5.extname(workflow.file));
  if (DOCS_OR_META_WORKFLOW_RE.test(baseName)) {
    return true;
  }
  if (workflow.name && DOCS_OR_META_WORKFLOW_RE.test(workflow.name)) {
    return true;
  }
  if (workflow.jobs.length > 0 && workflow.jobs.every(
    (job) => DOCS_OR_META_WORKFLOW_RE.test(job.id) || job.name !== void 0 && DOCS_OR_META_WORKFLOW_RE.test(job.name)
  )) {
    return true;
  }
  return false;
}
function hasValidCancelInProgress(cancelInProgress) {
  if (cancelInProgress === true) {
    return true;
  }
  if (typeof cancelInProgress === "string") {
    const trimmed = cancelInProgress.trim();
    if (trimmed.toLowerCase() === "true") {
      return true;
    }
    if (trimmed.includes("${{")) {
      return true;
    }
  }
  return false;
}
function isCatchAllBranchPattern(pattern) {
  const trimmed = pattern.trim();
  return trimmed === "*" || trimmed === "**" || trimmed === "*/*" || trimmed === "**/*";
}
function hasPathFilterAction(workflow) {
  for (const job of workflow.jobs) {
    for (const step of job.steps) {
      const action = getActionBaseName4(step.uses);
      if (PATH_FILTER_ACTIONS.some((pf) => action === pf || action.startsWith(`${pf}/`))) {
        return true;
      }
    }
  }
  return false;
}
function hasEventNameGuardsOnAllJobs(workflow) {
  if (workflow.jobs.length === 0) return false;
  return workflow.jobs.every(
    (job) => typeof job.if === "string" && /github\.event_name/i.test(job.if)
  );
}
function expandCronField(field, min, max) {
  const trimmed = field.trim();
  if (!trimmed) return void 0;
  const values = /* @__PURE__ */ new Set();
  const parts = trimmed.split(",");
  for (const part of parts) {
    const [rangePart, stepPart] = part.split("/");
    if (part.split("/").length > 2) return void 0;
    let step = 1;
    if (stepPart !== void 0) {
      if (!/^\d+$/.test(stepPart)) return void 0;
      step = Number.parseInt(stepPart, 10);
      if (step <= 0) return void 0;
    }
    let start = min;
    let end = max;
    if (rangePart === "*" || rangePart === "?") {
      start = min;
      end = max;
    } else if (rangePart.includes("-")) {
      const [sStr, eStr] = rangePart.split("-");
      if (!/^\d+$/.test(sStr) || !/^\d+$/.test(eStr)) return void 0;
      start = Number.parseInt(sStr, 10);
      end = Number.parseInt(eStr, 10);
      if (start < min || end > max || start > end) return void 0;
    } else {
      if (!/^\d+$/.test(rangePart)) return void 0;
      start = Number.parseInt(rangePart, 10);
      if (start < min || start > max) return void 0;
      end = stepPart !== void 0 ? max : start;
    }
    for (let v = start; v <= end; v += step) {
      values.add(v);
    }
  }
  return Array.from(values).sort((a, b) => a - b);
}
function analyzeCronFrequency(expression) {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) {
    return void 0;
  }
  const [minField, hourField, domField, monthField, dowField] = fields;
  const minutes = expandCronField(minField, 0, 59);
  const hours = expandCronField(hourField, 0, 23);
  if (!minutes || minutes.length === 0 || !hours || hours.length === 0) {
    return void 0;
  }
  let minGapMinutes = 24 * 60;
  if (minutes.length >= 2) {
    for (let i = 1; i < minutes.length; i += 1) {
      minGapMinutes = Math.min(minGapMinutes, minutes[i] - minutes[i - 1]);
    }
    const wrapGap = 60 - minutes[minutes.length - 1] + minutes[0];
    if (hours.length >= 2 || hours.length === 24) {
      minGapMinutes = Math.min(minGapMinutes, wrapGap);
    }
  } else if (hours.length >= 2) {
    for (let i = 1; i < hours.length; i += 1) {
      minGapMinutes = Math.min(minGapMinutes, (hours[i] - hours[i - 1]) * 60);
    }
    const wrapHourGap = (24 - hours[hours.length - 1] + hours[0]) * 60;
    minGapMinutes = Math.min(minGapMinutes, wrapHourGap);
  }
  let activeDaysPerMonth = 30;
  const domWild = domField === "*" || domField === "?";
  const dowWild = dowField === "*" || dowField === "?";
  if (!domWild) {
    const doms = expandCronField(domField, 1, 31);
    if (doms && doms.length > 0) {
      activeDaysPerMonth = Math.min(30, doms.length);
    }
  } else if (!dowWild) {
    const dows = expandCronField(dowField, 0, 7);
    if (dows && dows.length > 0) {
      const normalized = new Set(dows.map((d) => d === 7 ? 0 : d));
      activeDaysPerMonth = Math.round(normalized.size / 7 * 30);
    }
  }
  if (monthField !== "*" && monthField !== "?") {
    const months = expandCronField(monthField, 1, 12);
    if (months && months.length > 0) {
      activeDaysPerMonth = Math.max(1, Math.round(activeDaysPerMonth * (months.length / 12)));
    }
  }
  const runsPerDay = minutes.length * hours.length;
  const estimatedMonthlyRuns = Math.max(1, Math.round(runsPerDay * activeDaysPerMonth));
  return {
    intervalMinutes: minGapMinutes,
    runsPerDay,
    estimatedMonthlyRuns
  };
}
function hasScheduleChangeGuard(workflow) {
  const hasOutputGatedJob = workflow.jobs.some(
    (job) => job.needs.length > 0 && typeof job.if === "string" && /needs\.[a-zA-Z0-9_-]+\.outputs\./i.test(job.if)
  );
  return hasOutputGatedJob;
}
var cb001MissingConcurrency = {
  id: "CB001",
  title: "Missing concurrency cancellation",
  category: "billing",
  defaultSeverity: "warning",
  description: "Detects push and pull_request workflows missing a concurrency group with cancel-in-progress enabled.",
  check(workflow, _config) {
    if (workflow.jobs.length === 0 || isCopilotSetupWorkflow(workflow)) {
      return [];
    }
    const push = workflow.on["push"];
    const hasPrTrigger = isCodeSyncPullRequestTrigger(workflow.on["pull_request"]) || isCodeSyncPullRequestTrigger(workflow.on["pull_request_target"]);
    const hasBranchPush = Boolean(push && !isTagOnlyPush(push));
    if (!hasPrTrigger && !hasBranchPush) {
      return [];
    }
    if (isReleaseOrDeployWorkflow(workflow)) {
      return [];
    }
    if (workflow.concurrency && hasValidCancelInProgress(workflow.concurrency.cancelInProgress)) {
      return [];
    }
    const concreteJobs = workflow.jobs.filter((j) => !j.uses);
    if (concreteJobs.length > 0 && concreteJobs.every(
      (j) => j.concurrency && hasValidCancelInProgress(j.concurrency.cancelInProgress)
    )) {
      return [];
    }
    const loc = workflow.concurrency?.loc ?? workflow.onLoc ?? workflow.loc;
    const message = workflow.concurrency ? "Workflow concurrency block does not enable cancel-in-progress, allowing superseded runs to finish burning minutes." : "Workflow is missing a concurrency block with cancel-in-progress: true.";
    return [
      {
        ruleId: "CB001",
        severity: "warning",
        category: "billing",
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message,
        why: "Rapid commits pushed to an active PR or branch leave stale workflow runs executing in parallel, wasting billable runner minutes.",
        estimatedSavings: "20–40% fewer redundant runs on active PRs",
        fixYaml: [
          "concurrency:",
          "  group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}",
          "  cancel-in-progress: true"
        ].join("\n")
      }
    ];
  }
};
var cb003DuplicateTriggers = {
  id: "CB003",
  title: "Duplicate push and pull_request triggers",
  category: "billing",
  defaultSeverity: "error",
  description: "Detects workflows configured with both unfiltered push and pull_request triggers that run CI twice per PR commit.",
  check(workflow, _config) {
    if (isCopilotSetupWorkflow(workflow)) {
      return [];
    }
    const push = workflow.on["push"];
    const pr = workflow.on["pull_request"] ?? workflow.on["pull_request_target"];
    if (!push || !pr || !isCodeSyncPullRequestTrigger(pr)) {
      return [];
    }
    if (isTagOnlyPush(push)) {
      return [];
    }
    if (Array.isArray(push.branches) && push.branches.length > 0 && !push.branches.some(isCatchAllBranchPattern)) {
      return [];
    }
    if (hasEventNameGuardsOnAllJobs(workflow)) {
      return [];
    }
    const loc = push.loc ?? workflow.onLoc ?? workflow.loc;
    const prEventName = workflow.on["pull_request"] ? "pull_request" : "pull_request_target";
    return [
      {
        ruleId: "CB003",
        severity: "error",
        category: "billing",
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message: `Workflow triggers on both unfiltered push and ${prEventName}, running CI twice on every PR commit.`,
        why: "Pushing to a branch with an open pull request triggers both push and pull_request events simultaneously, immediately doubling runner billing.",
        estimatedSavings: "~50% reduction in PR CI runner minutes",
        fixYaml: [
          "on:",
          "  push:",
          "    branches: [main]",
          `  ${prEventName}:`,
          "    branches: [main]"
        ].join("\n")
      }
    ];
  }
};
var cb004MissingPathFilters = {
  id: "CB004",
  title: "Missing path filters on CI workflow",
  category: "billing",
  defaultSeverity: "info",
  description: "Detects push and pull_request test/build workflows without paths or paths-ignore filters so docs-only edits trigger full CI.",
  check(workflow, _config) {
    if (workflow.jobs.length === 0 || isCopilotSetupWorkflow(workflow)) {
      return [];
    }
    const relevantTriggers = [];
    const push = workflow.on["push"];
    if (push && !isTagOnlyPush(push)) {
      relevantTriggers.push(push);
    }
    if (isCodeSyncPullRequestTrigger(workflow.on["pull_request"])) {
      relevantTriggers.push(workflow.on["pull_request"]);
    }
    if (isCodeSyncPullRequestTrigger(workflow.on["pull_request_target"])) {
      relevantTriggers.push(workflow.on["pull_request_target"]);
    }
    if (relevantTriggers.length === 0) {
      return [];
    }
    if (isReleaseOrDeployWorkflow(workflow) || isDocsOrMetadataWorkflow(workflow) || isApiMetadataOnlyWorkflow(workflow)) {
      return [];
    }
    if (hasPathFilterAction(workflow)) {
      return [];
    }
    const hasAnyPathFilter = relevantTriggers.some(
      (trigger) => Array.isArray(trigger.paths) && trigger.paths.length > 0 || Array.isArray(trigger.pathsIgnore) && trigger.pathsIgnore.length > 0
    );
    if (hasAnyPathFilter) {
      return [];
    }
    const loc = workflow.onLoc ?? relevantTriggers[0].loc ?? workflow.loc;
    return [
      {
        ruleId: "CB004",
        severity: "info",
        category: "billing",
        file: workflow.file,
        line: loc.line,
        column: loc.column,
        endLine: loc.endLine,
        message: "Workflow has no paths or paths-ignore filters, so docs and README edits trigger full CI runs.",
        why: "Documentation, markdown, and license changes do not impact build or test results but still consume full CI runner minutes.",
        estimatedSavings: "10–25% fewer unnecessary CI runs",
        fixYaml: [
          "on:",
          "  pull_request:",
          "    paths-ignore:",
          "      - '**.md'",
          "      - 'docs/**'",
          "      - 'LICENSE'"
        ].join("\n")
      }
    ];
  }
};
function jobExcludesSchedule(job) {
  if (!job.if) return false;
  const cond = job.if.toLowerCase();
  if (/github\.event_name\s*!=\s*['"]schedule['"]/.test(cond)) {
    return true;
  }
  if (/github\.event_name\s*==\s*['"]schedule['"]/.test(cond)) {
    return false;
  }
  return /github\.event_name\s*==\s*['"](?:pull_request|pull_request_target|push|workflow_dispatch|release|issue_comment|workflow_call)['"]/.test(
    cond
  );
}
function estimateScheduledJobRunRate(job, customRunnerRates) {
  const matrix = job.strategy?.matrix;
  const combos = matrix && matrix.estimatedCombinations > 1 ? matrix.estimatedCombinations : 1;
  if (combos > 1 && matrix) {
    for (const label of job.runsOn) {
      const exprMatch = label.match(/\$\{\{\s*matrix\.([a-zA-Z0-9_-]+)\s*\}\}/);
      if (!exprMatch) continue;
      const dimValues = matrix.dimensions[exprMatch[1]];
      if (Array.isArray(dimValues) && dimValues.length > 0) {
        const totalDimRate = dimValues.reduce((sum, val) => {
          const normalized = Array.isArray(val) ? val.map(String) : String(val);
          return sum + resolveRunnerRate(normalized, customRunnerRates);
        }, 0);
        const avgRate = totalDimRate / dimValues.length;
        return { jobsPerRun: combos, ratePerRun: combos * avgRate };
      }
    }
  }
  return {
    jobsPerRun: combos,
    ratePerRun: combos * resolveRunnerRate(job.runsOn, customRunnerRates)
  };
}
var cb014HighFrequencySchedule = {
  id: "CB014",
  title: "High-frequency scheduled cron trigger",
  category: "billing",
  defaultSeverity: "error",
  description: "Detects scheduled workflows running every 30 minutes or less, or hourly without change-detection guards.",
  check(workflow, config) {
    const schedule = workflow.on["schedule"];
    if (!schedule || !schedule.crons || schedule.crons.length === 0) {
      return [];
    }
    const guarded = hasScheduleChangeGuard(workflow);
    const concreteJobs = workflow.jobs.filter((j) => !j.uses);
    const scheduledJobs = concreteJobs.filter((j) => !jobExcludesSchedule(j));
    let jobsPerRun = 0;
    let minJobRatePerRun = 0;
    if (scheduledJobs.length > 0) {
      for (const job of scheduledJobs) {
        const est = estimateScheduledJobRunRate(job, config.customRunnerRates);
        jobsPerRun += est.jobsPerRun;
        minJobRatePerRun += est.ratePerRun;
      }
    } else if (concreteJobs.length === 0) {
      jobsPerRun = 1;
      minJobRatePerRun = resolveRunnerRate("ubuntu-latest", config.customRunnerRates);
    }
    const diagnostics = [];
    for (const cron of schedule.crons) {
      const freq = analyzeCronFrequency(cron.expression);
      if (!freq) {
        continue;
      }
      const isSubHalfHour = freq.intervalMinutes <= 30;
      const isUnguardedHourly = freq.intervalMinutes <= 60 && freq.runsPerDay >= 12 && !guarded;
      if (!isSubHalfHour && !isUnguardedHourly) {
        continue;
      }
      const cadenceDesc = freq.intervalMinutes === 1 ? "every minute" : freq.intervalMinutes < 60 ? `every ${freq.intervalMinutes} minutes` : "every hour";
      const runsFormatted = freq.estimatedMonthlyRuns.toLocaleString("en-US");
      const monthlyFloorCost = freq.estimatedMonthlyRuns * minJobRatePerRun;
      const jobScope = jobsPerRun > 1 ? `1 min/job across ${jobsPerRun} jobs/run` : "1 min/job";
      const floorDetail = monthlyFloorCost > 0 ? `at least ${formatUsd(monthlyFloorCost)}/mo at ${jobScope}` : void 0;
      const dailyReductionPct = freq.runsPerDay > 1 ? Math.round((freq.runsPerDay - 1) / freq.runsPerDay * 100) : 0;
      const why = floorDetail ? `High-frequency scheduled workflows execute continuously around the clock even when no code has changed, accumulating ~${runsFormatted} runs/mo (${floorDetail}) in runner billing and 60-second round-up overhead.` : `High-frequency scheduled workflows execute continuously around the clock even when no code has changed, accumulating ~${runsFormatted} scheduled runs/mo in runner overhead.`;
      const estimatedSavings = dailyReductionPct > 0 ? floorDetail ? `Switching to daily cuts scheduled runs by ~${dailyReductionPct}% (~${runsFormatted} runs/mo, ${floorDetail})` : `Switching to daily cuts scheduled runs by ~${dailyReductionPct}% (~${runsFormatted} scheduled runs/mo)` : `Reduce schedule frequency (~${runsFormatted} scheduled runs/mo)`;
      diagnostics.push({
        ruleId: "CB014",
        severity: "error",
        category: "billing",
        file: workflow.file,
        line: cron.loc.line,
        column: cron.loc.column,
        endLine: cron.loc.endLine,
        message: `Scheduled cron "${cron.expression}" fires ${cadenceDesc} (~${runsFormatted} runs/month).`,
        why,
        estimatedSavings,
        fixYaml: [
          "on:",
          "  schedule:",
          "    - cron: '0 3 * * *' # Run once daily at 03:00 UTC"
        ].join("\n")
      });
    }
    return diagnostics;
  }
};

// src/rules/index.ts
var ALL_RULES = Object.freeze([
  cb001MissingConcurrency,
  cb002MissingTimeout,
  cb003DuplicateTriggers,
  cb004MissingPathFilters,
  cb005UncachedNode,
  cb006UncachedPython,
  cb007UncachedBuildToolchains,
  cb008ExpensiveRunnerOnOsAgnosticJob,
  cb009MatrixExplosion,
  cb010MicroJobRoundUpTax,
  cb011UnnecessaryFullClone,
  cb012MissingArtifactRetention,
  cb013UnpinnedPackageInstall,
  cb014HighFrequencySchedule,
  cb015RedundantSerialInstalls
]);
var RULES_BY_ID = Object.freeze({
  CB001: cb001MissingConcurrency,
  CB002: cb002MissingTimeout,
  CB003: cb003DuplicateTriggers,
  CB004: cb004MissingPathFilters,
  CB005: cb005UncachedNode,
  CB006: cb006UncachedPython,
  CB007: cb007UncachedBuildToolchains,
  CB008: cb008ExpensiveRunnerOnOsAgnosticJob,
  CB009: cb009MatrixExplosion,
  CB010: cb010MicroJobRoundUpTax,
  CB011: cb011UnnecessaryFullClone,
  CB012: cb012MissingArtifactRetention,
  CB013: cb013UnpinnedPackageInstall,
  CB014: cb014HighFrequencySchedule,
  CB015: cb015RedundantSerialInstalls
});
function compareDiagnostics(a, b) {
  const fileCmp = a.file.localeCompare(b.file);
  if (fileCmp !== 0) return fileCmp;
  if (a.line !== b.line) return a.line - b.line;
  if (a.column !== b.column) return a.column - b.column;
  return a.ruleId.localeCompare(b.ruleId);
}
function buildStaticSummary(diagnostics, workflows, suppressedCount) {
  const bySeverity = {
    error: 0,
    warning: 0,
    info: 0
  };
  const byCategory = {
    billing: 0,
    speed: 0,
    storage: 0,
    reliability: 0
  };
  for (const diag of diagnostics) {
    bySeverity[diag.severity] += 1;
    byCategory[diag.category] += 1;
  }
  const parseErrors = workflows.reduce((sum, wf) => sum + wf.parseErrors.length, 0);
  return {
    total: diagnostics.length,
    bySeverity,
    byCategory,
    parseErrors,
    suppressedCount
  };
}
function runStaticRules(workflows, config = DEFAULT_CONFIG, targetPath) {
  const rawDiagnostics = [];
  for (const workflow of workflows) {
    if (workflow.parseErrors.length > 0 && workflow.jobs.length === 0 && Object.keys(workflow.on).length === 0) {
      continue;
    }
    for (const rule of ALL_RULES) {
      if (!isRuleEnabled(rule.id, config)) {
        continue;
      }
      const effectiveSeverity = getEffectiveRuleSeverity(rule, config);
      if (effectiveSeverity === "off") {
        continue;
      }
      const findings = rule.check(workflow, config);
      for (const finding of findings) {
        rawDiagnostics.push(
          finding.severity === effectiveSeverity ? finding : { ...finding, severity: effectiveSeverity }
        );
      }
    }
  }
  const { diagnostics: filtered, suppressedCount } = filterDiagnostics(
    rawDiagnostics,
    workflows,
    config
  );
  const diagnostics = [...filtered].sort(compareDiagnostics);
  const filesScanned = workflows.length;
  const summary = buildStaticSummary(diagnostics, workflows, suppressedCount);
  const healthScore = computeHealthScore(diagnostics, filesScanned);
  return {
    targetPath: targetPath ?? (workflows.length === 1 ? workflows[0].relativePath : "."),
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    filesScanned,
    workflows,
    diagnostics,
    summary,
    healthScore
  };
}
function isInsideBaseDir(baseDir, targetPath) {
  const rel = path6.relative(baseDir, targetPath);
  return rel.length > 0 && rel !== ".." && !rel.startsWith(`..${path6.sep}`) && !rel.startsWith("../") && !path6.isAbsolute(rel);
}
async function resolveRootDirForTarget(targetPath) {
  const resolvedTarget = path6.resolve(targetPath);
  const info = await stat3(resolvedTarget);
  const cwd = process.cwd();
  if (info.isDirectory()) {
    if (isInsideBaseDir(cwd, resolvedTarget)) {
      return cwd;
    }
    const posixDir = resolvedTarget.replace(/\\/g, "/").replace(/\/+$/, "");
    if (posixDir.endsWith("/.github/workflows")) {
      return path6.resolve(resolvedTarget, "..", "..");
    }
    return resolvedTarget;
  }
  if (isInsideBaseDir(cwd, resolvedTarget)) {
    return cwd;
  }
  const parentDir = path6.dirname(resolvedTarget);
  const posixParent = parentDir.replace(/\\/g, "/").replace(/\/+$/, "");
  if (posixParent.endsWith("/.github/workflows")) {
    return path6.resolve(parentDir, "..", "..");
  }
  return parentDir;
}
async function analyzeTarget(targetPath, config) {
  const resolvedConfig = config ?? await loadConfig(targetPath);
  const files = await discoverWorkflowFiles(targetPath, resolvedConfig.ignorePaths);
  const rootDir = files.length > 0 ? await resolveRootDirForTarget(targetPath) : path6.resolve(targetPath);
  const workflows = await Promise.all(
    files.map((filePath) => parseWorkflowFile(filePath, rootDir))
  );
  return runStaticRules(workflows, resolvedConfig, targetPath);
}

// src/live/analyzer.ts
var MS_PER_DAY = 864e5;
var MONTHLY_DAYS = 30;
var MAX_TOP_OFFENDERS = 10;
var FAILURE_CONCLUSIONS = /* @__PURE__ */ new Set([
  "failure",
  "timed_out",
  "startup_failure"
]);
function roundTo(value, decimals) {
  if (!Number.isFinite(value) || Object.is(value, -0) || value === 0) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
function parseTimestampMs(iso) {
  if (!iso) {
    return void 0;
  }
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : void 0;
}
function detectDuplicateFailureRerunIds(runs) {
  const rerunRunIds = /* @__PURE__ */ new Set();
  const byWorkflowAndSha = /* @__PURE__ */ new Map();
  for (const run of runs) {
    if ((run.run_attempt ?? 1) > 1) {
      rerunRunIds.add(run.id);
    }
    const sha = run.head_sha?.trim();
    if (!sha) {
      continue;
    }
    const key = `${run.workflow_id}::${sha}`;
    let group = byWorkflowAndSha.get(key);
    if (!group) {
      group = [];
      byWorkflowAndSha.set(key, group);
    }
    group.push(run);
  }
  for (const group of byWorkflowAndSha.values()) {
    if (group.length < 2) {
      continue;
    }
    group.sort((a, b) => {
      const aTime = parseTimestampMs(a.created_at) ?? 0;
      const bTime = parseTimestampMs(b.created_at) ?? 0;
      if (aTime !== bTime) {
        return aTime - bTime;
      }
      return a.id - b.id;
    });
    let sawEarlierFailure = false;
    for (const run of group) {
      if (sawEarlierFailure && run.status === "completed") {
        rerunRunIds.add(run.id);
      }
      if (run.conclusion && FAILURE_CONCLUSIONS.has(run.conclusion.toLowerCase())) {
        sawEarlierFailure = true;
      }
    }
  }
  return rerunRunIds;
}
function formatRunnerLabel(labels, details) {
  const cleaned = (labels ?? []).map((label) => String(label).trim()).filter((label) => label.length > 0);
  if (cleaned.length > 0) {
    return cleaned.join(", ");
  }
  return details.matchedKey;
}
function resolveWorkflowName(run, job) {
  const candidates = [run.name, job.workflow_name, run.path];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return `Workflow #${run.workflow_id}`;
}
function computeObservedDays(runs, samples, requestedDays) {
  let earliestMs = Number.POSITIVE_INFINITY;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const sample of samples) {
    const startedMs = parseTimestampMs(sample.startedAt);
    const completedMs = parseTimestampMs(sample.completedAt);
    if (startedMs !== void 0 && startedMs < earliestMs) {
      earliestMs = startedMs;
    }
    if (completedMs !== void 0 && completedMs > latestMs) {
      latestMs = completedMs;
    }
  }
  for (const run of runs) {
    const createdMs = parseTimestampMs(run.created_at);
    if (createdMs !== void 0) {
      if (createdMs < earliestMs) {
        earliestMs = createdMs;
      }
      if (createdMs > latestMs) {
        latestMs = createdMs;
      }
    }
  }
  if (!Number.isFinite(earliestMs) || !Number.isFinite(latestMs)) {
    return Math.max(1, requestedDays);
  }
  const actualObservedSpanDays = Math.max(0, (latestMs - earliestMs) / MS_PER_DAY);
  return Math.max(1, actualObservedSpanDays);
}
function computeSampleWasteUsd(sample) {
  if (sample.isSuperseded || sample.isRerun) {
    return sample.billedCostUsd;
  }
  return sample.roundUpTaxCostUsd;
}
function buildOffenderReason(acc, roundUpTaxPercent, monthlyCostUsd) {
  const avgSec = acc.executions > 0 ? acc.totalActualSeconds / acc.executions : 0;
  const roundedAvgSec = Math.round(avgSec);
  const roundedTaxPct = Math.round(roundUpTaxPercent);
  const isExpensiveRunner = acc.runnerDetails.os === "macos" || acc.runnerDetails.os === "windows" || acc.runnerDetails.isLargerRunner;
  if (acc.supersededCount > 0 && acc.supersededBurnMinutes >= acc.roundUpTaxMinutes) {
    return `${acc.supersededCount}/${acc.executions} executions cancelled mid-run (${acc.supersededBurnMinutes} billed min burned) — add concurrency cancel-in-progress or tighten triggers`;
  }
  if (acc.rerunCount > 0 && acc.rerunBurnMinutes >= acc.roundUpTaxMinutes) {
    return `${acc.rerunCount}/${acc.executions} executions were reruns (${acc.rerunBurnMinutes} billed min burned) — stabilize flaky checks`;
  }
  if (isExpensiveRunner && roundUpTaxPercent >= 50) {
    return `Micro-job on ${acc.runnerLabel} (${formatUsd(acc.ratePerMinuteUsd)}/min) averages ${roundedAvgSec}s with ${roundedTaxPct}% 60s round-up tax — combine jobs or move to ubuntu-latest`;
  }
  if (roundUpTaxPercent >= 50 && avgSec < 60) {
    return `Micro-job averaging ${roundedAvgSec}s loses ${roundedTaxPct}% of billed minutes to 60s round-up tax — merge with sibling lightweight jobs`;
  }
  if (isExpensiveRunner) {
    return `High-cost ${acc.runnerLabel} runner (${formatUsd(acc.ratePerMinuteUsd)}/min) projected at ${formatUsd(monthlyCostUsd)}/mo (${roundedTaxPct}% round-up tax)`;
  }
  if (acc.supersededCount > 0) {
    return `${acc.supersededCount}/${acc.executions} cancelled runs (${acc.supersededBurnMinutes} billed min) and ${roundedTaxPct}% 60s round-up tax`;
  }
  if (acc.rerunCount > 0) {
    return `${acc.rerunCount}/${acc.executions} rerun executions (${acc.rerunBurnMinutes} billed min) and ${roundedTaxPct}% 60s round-up tax`;
  }
  return `${roundTo(acc.roundUpTaxMinutes, 2)} min (${roundedTaxPct}%) lost to 60s ceiling round-up (avg ${roundedAvgSec}s)`;
}
function analyzeLiveRuns(runs, jobsByRunId, options) {
  const requestedDays = options.requestedDays !== void 0 && options.requestedDays > 0 ? options.requestedDays : MONTHLY_DAYS;
  const generatedAt = (options.generatedAt ?? /* @__PURE__ */ new Date()).toISOString();
  const rerunRunIds = detectDuplicateFailureRerunIds(runs);
  const samples = [];
  const sampleRunnerDetails = /* @__PURE__ */ new Map();
  for (const run of runs) {
    const runJobs = jobsByRunId.get(run.id) ?? [];
    const runIsCancelled = (run.conclusion ?? "").toLowerCase() === "cancelled";
    const runIsRerun = rerunRunIds.has(run.id);
    for (const job of runJobs) {
      if (job.status !== "completed") {
        continue;
      }
      if ((job.conclusion ?? "").toLowerCase() === "skipped") {
        continue;
      }
      const startedMs = parseTimestampMs(job.started_at);
      const completedMs = parseTimestampMs(job.completed_at);
      if (startedMs === void 0 || completedMs === void 0 || completedMs <= startedMs) {
        continue;
      }
      const actualSeconds = roundTo((completedMs - startedMs) / 1e3, 6);
      const billedMinutes = calculateBilledMinutes(actualSeconds);
      const roundUpTaxSeconds = calculateRoundUpTaxSeconds(actualSeconds);
      const roundUpTaxMinutes2 = calculateRoundUpTaxMinutes(actualSeconds);
      const runnerLabels = Array.isArray(job.labels) ? job.labels : [];
      const runnerDetails = resolveRunnerDetails(runnerLabels, options.customRunnerRates);
      const ratePerMinuteUsd = resolveRunnerRate(runnerLabels, options.customRunnerRates);
      const runnerLabel = formatRunnerLabel(runnerLabels, runnerDetails);
      const billedCostUsd = roundTo(calculateJobCostUsd(actualSeconds, ratePerMinuteUsd), 6);
      const roundUpTaxCostUsd = roundTo(roundUpTaxMinutes2 * ratePerMinuteUsd, 6);
      const jobIsCancelled = (job.conclusion ?? "").toLowerCase() === "cancelled";
      const effectiveAttempt = Math.max(1, job.run_attempt ?? run.run_attempt ?? 1);
      const isSuperseded = runIsCancelled || jobIsCancelled;
      const isRerun = runIsRerun || effectiveAttempt > 1;
      const sample = {
        runId: run.id,
        jobId: job.id,
        workflowId: run.workflow_id,
        workflowName: resolveWorkflowName(run, job),
        workflowPath: run.path ?? void 0,
        jobName: job.name,
        runnerLabel,
        ratePerMinuteUsd,
        conclusion: job.conclusion,
        status: job.status,
        runAttempt: effectiveAttempt,
        event: run.event,
        startedAt: job.started_at,
        completedAt: job.completed_at,
        actualSeconds: roundTo(actualSeconds, 2),
        billedMinutes,
        roundUpTaxSeconds: roundTo(roundUpTaxSeconds, 2),
        roundUpTaxMinutes: roundTo(roundUpTaxMinutes2, 4),
        billedCostUsd,
        roundUpTaxCostUsd,
        isSuperseded,
        isRerun,
        htmlUrl: job.html_url ?? run.html_url ?? void 0
      };
      samples.push(sample);
      sampleRunnerDetails.set(sample, runnerDetails);
    }
  }
  const observedDays = computeObservedDays(runs, samples, requestedDays);
  const monthlyScale = MONTHLY_DAYS / observedDays;
  let totalActualSeconds = 0;
  let totalBilledMinutes = 0;
  let roundUpTaxMinutes = 0;
  let supersededBurnMinutes = 0;
  let rerunBurnMinutes = 0;
  let totalCostUsd = 0;
  let totalWasteCostUsd = 0;
  const workflowMap = /* @__PURE__ */ new Map();
  const offenderMap = /* @__PURE__ */ new Map();
  for (const sample of samples) {
    const sampleWasteUsd = computeSampleWasteUsd(sample);
    const runnerDetails = sampleRunnerDetails.get(sample);
    totalActualSeconds += sample.actualSeconds;
    totalBilledMinutes += sample.billedMinutes;
    roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      rerunBurnMinutes += sample.billedMinutes;
    }
    totalCostUsd += sample.billedCostUsd;
    totalWasteCostUsd += sampleWasteUsd;
    let wf = workflowMap.get(sample.workflowId);
    if (!wf) {
      wf = {
        workflowId: sample.workflowId,
        workflowName: sample.workflowName,
        workflowPath: sample.workflowPath,
        runIds: /* @__PURE__ */ new Set(),
        jobCount: 0,
        totalActualSeconds: 0,
        totalBilledMinutes: 0,
        roundUpTaxMinutes: 0,
        supersededBurnMinutes: 0,
        rerunBurnMinutes: 0,
        totalCostUsd: 0,
        wasteCostUsd: 0,
        subMinuteJobCount: 0
      };
      workflowMap.set(sample.workflowId, wf);
    }
    wf.runIds.add(sample.runId);
    wf.jobCount += 1;
    wf.totalActualSeconds += sample.actualSeconds;
    wf.totalBilledMinutes += sample.billedMinutes;
    wf.roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      wf.supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      wf.rerunBurnMinutes += sample.billedMinutes;
    }
    wf.totalCostUsd += sample.billedCostUsd;
    wf.wasteCostUsd += sampleWasteUsd;
    if (sample.actualSeconds < 60) {
      wf.subMinuteJobCount += 1;
    }
    const offenderKey = `${sample.workflowId}::${sample.jobName}::${sample.runnerLabel}`;
    let off = offenderMap.get(offenderKey);
    if (!off) {
      off = {
        workflowId: sample.workflowId,
        workflowName: sample.workflowName,
        jobName: sample.jobName,
        runnerLabel: sample.runnerLabel,
        runnerDetails,
        ratePerMinuteUsd: sample.ratePerMinuteUsd,
        executions: 0,
        totalActualSeconds: 0,
        totalBilledMinutes: 0,
        roundUpTaxMinutes: 0,
        supersededCount: 0,
        supersededBurnMinutes: 0,
        rerunCount: 0,
        rerunBurnMinutes: 0,
        totalCostUsd: 0,
        totalWasteUsd: 0
      };
      offenderMap.set(offenderKey, off);
    }
    off.executions += 1;
    off.totalActualSeconds += sample.actualSeconds;
    off.totalBilledMinutes += sample.billedMinutes;
    off.roundUpTaxMinutes += sample.roundUpTaxMinutes;
    if (sample.isSuperseded) {
      off.supersededCount += 1;
      off.supersededBurnMinutes += sample.billedMinutes;
    }
    if (sample.isRerun) {
      off.rerunCount += 1;
      off.rerunBurnMinutes += sample.billedMinutes;
    }
    off.totalCostUsd += sample.billedCostUsd;
    off.totalWasteUsd += sampleWasteUsd;
  }
  const workflows = Array.from(workflowMap.values()).map((wf) => {
    const wfTaxPercent = wf.totalBilledMinutes > 0 ? wf.roundUpTaxMinutes / wf.totalBilledMinutes * 100 : 0;
    return {
      workflowId: wf.workflowId,
      workflowName: wf.workflowName,
      workflowPath: wf.workflowPath,
      runCount: wf.runIds.size,
      jobCount: wf.jobCount,
      totalActualSeconds: roundTo(wf.totalActualSeconds, 2),
      totalBilledMinutes: wf.totalBilledMinutes,
      roundUpTaxMinutes: roundTo(wf.roundUpTaxMinutes, 4),
      roundUpTaxPercent: roundTo(wfTaxPercent, 2),
      supersededBurnMinutes: wf.supersededBurnMinutes,
      rerunBurnMinutes: wf.rerunBurnMinutes,
      totalCostUsd: roundTo(wf.totalCostUsd, 6),
      wasteCostUsd: roundTo(wf.wasteCostUsd, 6),
      estimatedMonthlyCostUsd: roundTo(wf.totalCostUsd * monthlyScale, 6),
      estimatedMonthlyWasteUsd: roundTo(wf.wasteCostUsd * monthlyScale, 6),
      avgJobActualSeconds: roundTo(wf.totalActualSeconds / wf.jobCount, 2),
      subMinuteJobCount: wf.subMinuteJobCount
    };
  }).sort((a, b) => {
    if (b.estimatedMonthlyWasteUsd !== a.estimatedMonthlyWasteUsd) {
      return b.estimatedMonthlyWasteUsd - a.estimatedMonthlyWasteUsd;
    }
    if (b.estimatedMonthlyCostUsd !== a.estimatedMonthlyCostUsd) {
      return b.estimatedMonthlyCostUsd - a.estimatedMonthlyCostUsd;
    }
    if (b.totalBilledMinutes !== a.totalBilledMinutes) {
      return b.totalBilledMinutes - a.totalBilledMinutes;
    }
    return a.workflowName.localeCompare(b.workflowName);
  });
  const offenderCandidates = Array.from(offenderMap.values()).map((acc) => {
    const taxPct = acc.totalBilledMinutes > 0 ? acc.roundUpTaxMinutes / acc.totalBilledMinutes * 100 : 0;
    const estimatedMonthlyCostUsd = roundTo(acc.totalCostUsd * monthlyScale, 6);
    const estimatedMonthlyWasteUsd = roundTo(acc.totalWasteUsd * monthlyScale, 6);
    const isExpensiveRunner = acc.runnerDetails.os === "macos" || acc.runnerDetails.os === "windows" || acc.runnerDetails.isLargerRunner;
    const isNotable = estimatedMonthlyWasteUsd > 0 || taxPct >= 50 || acc.supersededBurnMinutes > 0 || acc.rerunBurnMinutes > 0 || isExpensiveRunner;
    const totalWasteMinutes = acc.roundUpTaxMinutes + acc.supersededBurnMinutes + acc.rerunBurnMinutes;
    const offender = {
      workflowName: acc.workflowName,
      jobName: acc.jobName,
      runnerLabel: acc.runnerLabel,
      executions: acc.executions,
      avgActualSeconds: roundTo(acc.totalActualSeconds / acc.executions, 2),
      totalBilledMinutes: acc.totalBilledMinutes,
      roundUpTaxMinutes: roundTo(acc.roundUpTaxMinutes, 4),
      roundUpTaxPercent: roundTo(taxPct, 2),
      estimatedMonthlyCostUsd,
      estimatedMonthlyWasteUsd,
      reason: buildOffenderReason(acc, taxPct, estimatedMonthlyCostUsd)
    };
    return { offender, isNotable, totalWasteMinutes };
  }).filter((entry) => entry.isNotable).sort((a, b) => {
    if (b.offender.estimatedMonthlyWasteUsd !== a.offender.estimatedMonthlyWasteUsd) {
      return b.offender.estimatedMonthlyWasteUsd - a.offender.estimatedMonthlyWasteUsd;
    }
    if (b.totalWasteMinutes !== a.totalWasteMinutes) {
      return b.totalWasteMinutes - a.totalWasteMinutes;
    }
    if (b.offender.estimatedMonthlyCostUsd !== a.offender.estimatedMonthlyCostUsd) {
      return b.offender.estimatedMonthlyCostUsd - a.offender.estimatedMonthlyCostUsd;
    }
    if (b.offender.roundUpTaxPercent !== a.offender.roundUpTaxPercent) {
      return b.offender.roundUpTaxPercent - a.offender.roundUpTaxPercent;
    }
    return `${a.offender.workflowName}:${a.offender.jobName}`.localeCompare(
      `${b.offender.workflowName}:${b.offender.jobName}`
    );
  }).slice(0, MAX_TOP_OFFENDERS).map((entry) => entry.offender);
  const roundUpTaxPercent = totalBilledMinutes > 0 ? roundUpTaxMinutes / totalBilledMinutes * 100 : 0;
  const report = {
    repo: options.repo,
    daysAnalyzed: roundTo(observedDays, 2),
    runsAnalyzed: runs.length,
    jobsAnalyzed: samples.length,
    generatedAt,
    totalActualSeconds: roundTo(totalActualSeconds, 2),
    totalBilledMinutes,
    roundUpTaxMinutes: roundTo(roundUpTaxMinutes, 4),
    roundUpTaxPercent: roundTo(roundUpTaxPercent, 2),
    supersededBurnMinutes,
    rerunBurnMinutes,
    totalCostUsd: roundTo(totalCostUsd, 6),
    totalWasteCostUsd: roundTo(totalWasteCostUsd, 6),
    estimatedMonthlyCostUsd: roundTo(totalCostUsd * monthlyScale, 6),
    estimatedMonthlyWasteUsd: roundTo(totalWasteCostUsd * monthlyScale, 6),
    workflows,
    topOffenders: offenderCandidates,
    ...options.includeSamples === false ? {} : { samples }
  };
  return report;
}

// src/live/github-api.ts
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
var execFileAsync = promisify(execFileCallback);
var DEFAULT_API_BASE_URL = "https://api.github.com";
var DEFAULT_DAYS = 30;
var DEFAULT_RUN_LIMIT = 50;
var PER_PAGE = 100;
var MAX_RUN_PAGES = 10;
var MAX_JOB_PAGES_PER_RUN = 5;
var DEFAULT_JOB_CONCURRENCY = 5;
var USER_AGENT = "ci-burn/1.0.1";
var GITHUB_API_VERSION = "2022-11-28";
var GitHubApiError = class extends Error {
  code;
  status;
  rateLimitResetAt;
  constructor(code, message, options) {
    super(message, options?.cause !== void 0 ? { cause: options.cause } : void 0);
    this.name = "GitHubApiError";
    this.code = code;
    this.status = options?.status;
    this.rateLimitResetAt = options?.rateLimitResetAt;
  }
};
var defaultExecFile = async (file, args, options) => {
  const result = await execFileAsync(file, [...args], {
    cwd: options?.cwd,
    timeout: options?.timeout ?? 5e3,
    windowsHide: options?.windowsHide ?? true,
    encoding: "utf8"
  });
  return {
    stdout: String(result.stdout ?? ""),
    stderr: String(result.stderr ?? "")
  };
};
var VALID_REPO_SEGMENT = /^[A-Za-z0-9_.-]+$/;
function isGitHubHost(hostname) {
  const lower = hostname.toLowerCase();
  return lower === "github.com" || lower.endsWith(".github.com") || lower.startsWith("github.");
}
function normalizeRepoSlug(raw) {
  if (!raw) {
    return void 0;
  }
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
  const parts = trimmed.split("/");
  if (parts.length !== 2) {
    return void 0;
  }
  const [owner, repo] = parts;
  if (!owner || !repo || owner === "." || owner === ".." || repo === "." || repo === ".." || !VALID_REPO_SEGMENT.test(owner) || !VALID_REPO_SEGMENT.test(repo)) {
    return void 0;
  }
  return `${owner}/${repo}`;
}
function parseGitHubRemoteUrl(remoteUrl) {
  const trimmed = remoteUrl.trim();
  if (!trimmed) {
    return void 0;
  }
  const scpMatch = trimmed.match(/^(?:[^@\s/]+@)?([^:/\s]+):([^/\s][^?\s#]*)$/);
  if (scpMatch && !trimmed.includes("://")) {
    const [, host, pathPart] = scpMatch;
    if (!isGitHubHost(host)) {
      return void 0;
    }
    return normalizeRepoSlug(pathPart);
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== "https:" && protocol !== "http:" && protocol !== "ssh:" && protocol !== "git:") {
      return void 0;
    }
    if (!isGitHubHost(parsed.hostname)) {
      return void 0;
    }
    return normalizeRepoSlug(parsed.pathname);
  } catch {
    return void 0;
  }
}
async function detectGitHubRepo(cwd, deps) {
  const env = deps?.env ?? process.env;
  const fromEnv = normalizeRepoSlug(env.GITHUB_REPOSITORY);
  if (fromEnv) {
    return fromEnv;
  }
  const execFn = deps?.execFileFn ?? defaultExecFile;
  try {
    const { stdout } = await execFn("git", ["remote", "get-url", "origin"], {
      cwd,
      timeout: 5e3,
      windowsHide: true
    });
    return parseGitHubRemoteUrl(stdout);
  } catch {
    return void 0;
  }
}
async function resolveGitHubToken(explicitToken, deps) {
  const trimmedExplicit = explicitToken?.trim();
  if (trimmedExplicit) {
    return trimmedExplicit;
  }
  const env = deps?.env ?? process.env;
  const fromGithubToken = env.GITHUB_TOKEN?.trim();
  if (fromGithubToken) {
    return fromGithubToken;
  }
  const fromGhToken = env.GH_TOKEN?.trim();
  if (fromGhToken) {
    return fromGhToken;
  }
  const execFn = deps?.execFileFn ?? defaultExecFile;
  try {
    const { stdout } = await execFn("gh", ["auth", "token"], {
      timeout: 5e3,
      windowsHide: true
    });
    const token = stdout.trim();
    return token.length > 0 ? token : void 0;
  } catch {
    return void 0;
  }
}
async function mapWithConcurrency(items, concurrency, mapper) {
  if (items.length === 0) {
    return [];
  }
  const workerCount = Math.max(1, Math.min(Math.floor(concurrency), items.length));
  const results = new Array(items.length);
  let nextIndex = 0;
  let aborted = false;
  const runWorker = async () => {
    while (!aborted) {
      const current = nextIndex;
      if (current >= items.length) {
        return;
      }
      nextIndex += 1;
      try {
        results[current] = await mapper(items[current], current);
      } catch (error) {
        aborted = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}
function matchesWorkflowFilter(run, filter) {
  const needle = filter.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  if (String(run.workflow_id) === needle) {
    return true;
  }
  const name = (run.name ?? "").trim().toLowerCase();
  if (name === needle) {
    return true;
  }
  const rawPath = (run.path ?? "").trim().toLowerCase().replace(/\\/g, "/");
  if (rawPath) {
    if (rawPath === needle) {
      return true;
    }
    const baseName = rawPath.split("/").pop() ?? "";
    if (baseName === needle) {
      return true;
    }
  }
  return false;
}
async function extractApiErrorMessage(response) {
  try {
    const text = await response.text();
    if (!text.trim()) {
      return response.statusText || `HTTP ${response.status}`;
    }
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed.message === "string" && parsed.message.trim().length > 0) {
        return parsed.message.trim();
      }
    } catch {
    }
    return text.trim().slice(0, 240);
  } catch {
    return response.statusText || `HTTP ${response.status}`;
  }
}
function formatRateLimitReset(resetHeader, retryAfterHeader, now) {
  if (resetHeader) {
    const resetSeconds = Number.parseInt(resetHeader.trim(), 10);
    if (Number.isFinite(resetSeconds) && resetSeconds > 0) {
      const resetMs = resetSeconds * 1e3;
      const resetIso = new Date(resetMs).toISOString();
      const diffMs = resetMs - now.getTime();
      if (diffMs > 0) {
        const mins = Math.max(1, Math.ceil(diffMs / 6e4));
        return {
          resetIso,
          detail: `Rate limit resets at ${resetIso} (in ~${mins} min).`
        };
      }
      return {
        resetIso,
        detail: `Rate limit resets at ${resetIso}.`
      };
    }
  }
  if (retryAfterHeader) {
    const retrySeconds = Number.parseInt(retryAfterHeader.trim(), 10);
    if (Number.isFinite(retrySeconds) && retrySeconds > 0) {
      return {
        detail: `Retry after ${retrySeconds} seconds.`
      };
    }
  }
  return {
    detail: "Wait for your GitHub API quota window to reset before retrying."
  };
}
async function fetchGitHubJson(url, context) {
  let response;
  try {
    response = await context.fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${context.token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": USER_AGENT
      }
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new GitHubApiError(
      "NETWORK_ERROR",
      `Failed to contact GitHub API (${url}): ${msg}`,
      { cause: error }
    );
  }
  if (response.ok) {
    return await response.json();
  }
  const apiMessage = await extractApiErrorMessage(response);
  const status = response.status;
  if (status === 401) {
    throw new GitHubApiError(
      "UNAUTHORIZED",
      `GitHub API authentication failed (401): ${apiMessage}. Verify your GITHUB_TOKEN is valid and not expired, or re-authenticate with gh auth login.`,
      { status }
    );
  }
  const remaining = response.headers.get("x-ratelimit-remaining");
  const resetHeader = response.headers.get("x-ratelimit-reset");
  const retryAfterHeader = response.headers.get("retry-after");
  const isRateLimit = status === 429 || status === 403 && (remaining === "0" || retryAfterHeader !== null || /rate limit/i.test(apiMessage));
  if (isRateLimit) {
    const { resetIso, detail } = formatRateLimitReset(
      resetHeader,
      retryAfterHeader,
      context.now
    );
    throw new GitHubApiError(
      "RATE_LIMITED",
      `GitHub API rate limit exceeded (${status}): ${apiMessage}. ${detail}`,
      { status, rateLimitResetAt: resetIso }
    );
  }
  if (status === 403) {
    throw new GitHubApiError(
      "FORBIDDEN",
      `GitHub API access denied (403) for "${context.repo}": ${apiMessage}. Ensure your token grants "actions:read" (or "repo") access to this repository.`,
      { status }
    );
  }
  if (status === 404) {
    throw new GitHubApiError(
      "NOT_FOUND",
      `GitHub repository "${context.repo}" was not found (404). Check the owner/repo name, or if the repository is private, ensure your token has "actions:read" permission.`,
      { status }
    );
  }
  throw new GitHubApiError(
    "HTTP_ERROR",
    `GitHub API request failed (${status} ${response.statusText || "Error"}): ${apiMessage}`,
    { status }
  );
}
async function fetchWorkflowRunsAndJobs(options, deps) {
  const normalizedRepo = normalizeRepoSlug(options.repo);
  if (!normalizedRepo) {
    throw new GitHubApiError(
      "INVALID_REPO",
      `Invalid GitHub repository "${options.repo}". Expected "owner/repo" format (e.g. "octocat/hello-world").`
    );
  }
  const token = await resolveGitHubToken(options.token, deps);
  if (!token) {
    throw new GitHubApiError(
      "MISSING_TOKEN",
      "Missing GitHub token for --live profiling. Set GITHUB_TOKEN or authenticate with gh auth login (or pass --token)."
    );
  }
  const fetchFn = deps?.fetchFn ?? globalThis.fetch;
  const now = deps?.now ?? /* @__PURE__ */ new Date();
  const days = options.days !== void 0 && Number.isFinite(options.days) && options.days > 0 ? Math.floor(options.days) : DEFAULT_DAYS;
  const limit = options.limit !== void 0 && Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : DEFAULT_RUN_LIMIT;
  const concurrency = deps?.concurrency ?? DEFAULT_JOB_CONCURRENCY;
  const baseUrl = (options.apiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "");
  const [owner, repoName] = normalizedRepo.split("/");
  const encodedRepoPath = `${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
  const sinceDate = new Date(now.getTime() - days * 864e5);
  const sinceIso = sinceDate.toISOString().replace(/\.\d{3}Z$/, "Z");
  const basePagesNeeded = Math.ceil(limit / PER_PAGE);
  const maxRunPages = Math.min(
    MAX_RUN_PAGES,
    Math.max(1, options.workflow ? basePagesNeeded + 3 : basePagesNeeded)
  );
  const matchedRuns = [];
  let totalRunsFetched = 0;
  for (let page = 1; page <= maxRunPages && matchedRuns.length < limit; page += 1) {
    const runsUrl = `${baseUrl}/repos/${encodedRepoPath}/actions/runs?per_page=${PER_PAGE}&created=${encodeURIComponent(`>${sinceIso}`)}&page=${page}`;
    const data = await fetchGitHubJson(runsUrl, {
      repo: normalizedRepo,
      token,
      fetchFn,
      now
    });
    const pageRuns = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
    if (pageRuns.length === 0) {
      break;
    }
    totalRunsFetched += pageRuns.length;
    for (const run of pageRuns) {
      if (options.workflow && !matchesWorkflowFilter(run, options.workflow)) {
        continue;
      }
      matchedRuns.push(run);
      if (matchedRuns.length >= limit) {
        break;
      }
    }
    if (pageRuns.length < PER_PAGE || typeof data.total_count === "number" && totalRunsFetched >= data.total_count) {
      break;
    }
  }
  const jobsByRunId = /* @__PURE__ */ new Map();
  const runJobPairs = await mapWithConcurrency(
    matchedRuns,
    concurrency,
    async (run) => {
      const jobs = [];
      for (let page = 1; page <= MAX_JOB_PAGES_PER_RUN; page += 1) {
        const jobsUrl = `${baseUrl}/repos/${encodedRepoPath}/actions/runs/${run.id}/jobs?per_page=${PER_PAGE}&page=${page}`;
        const data = await fetchGitHubJson(jobsUrl, {
          repo: normalizedRepo,
          token,
          fetchFn,
          now
        });
        const pageJobs = Array.isArray(data.jobs) ? data.jobs : [];
        if (pageJobs.length === 0) {
          break;
        }
        jobs.push(...pageJobs);
        if (pageJobs.length < PER_PAGE || typeof data.total_count === "number" && jobs.length >= data.total_count) {
          break;
        }
      }
      return { runId: run.id, jobs };
    }
  );
  for (const pair of runJobPairs) {
    jobsByRunId.set(pair.runId, pair.jobs);
  }
  return {
    repo: normalizedRepo,
    runs: matchedRuns,
    jobsByRunId,
    fetchedAt: now,
    requestedDays: days,
    requestedLimit: limit
  };
}

// src/live/index.ts
async function runLiveProfile(options, deps) {
  const mergedDeps = {
    fetchFn: deps?.fetchFn ?? options.fetchFn,
    execFileFn: deps?.execFileFn ?? options.execFileFn,
    env: deps?.env ?? options.env,
    now: deps?.now ?? options.now,
    cwd: deps?.cwd ?? options.cwd,
    concurrency: deps?.concurrency ?? options.concurrency,
    includeSamples: deps?.includeSamples ?? options.includeSamples
  };
  const repo = options.repo?.trim() || await detectGitHubRepo(mergedDeps.cwd, mergedDeps);
  if (!repo) {
    throw new GitHubApiError(
      "INVALID_REPO",
      "Could not detect GitHub repository. Pass --repo owner/repo or run inside a git clone with a GitHub origin remote."
    );
  }
  const fetched = await fetchWorkflowRunsAndJobs(
    {
      ...options,
      repo
    },
    mergedDeps
  );
  return analyzeLiveRuns(fetched.runs, fetched.jobsByRunId, {
    repo: fetched.repo,
    requestedDays: fetched.requestedDays,
    customRunnerRates: options.customRunnerRates,
    generatedAt: fetched.fetchedAt,
    includeSamples: mergedDeps.includeSamples
  });
}

// src/reporters/terminal.ts
var CI_BURN_VERSION = "1.0.1";
var SEVERITY_SORT_ORDER = {
  error: 0,
  warning: 1,
  info: 2
};
var CATEGORY_ORDER = [
  "billing",
  "speed",
  "storage",
  "reliability"
];
function shouldUseColor(explicit, isTTY, env = process.env) {
  if (explicit !== void 0) {
    return explicit;
  }
  if (env["NO_COLOR"] !== void 0 && env["NO_COLOR"] !== "") {
    return false;
  }
  const forceColor = env["FORCE_COLOR"];
  if (forceColor !== void 0 && forceColor !== "") {
    return forceColor !== "0" && forceColor.toLowerCase() !== "false";
  }
  if (env["TERM"]?.toLowerCase() === "dumb") {
    return false;
  }
  return Boolean(isTTY ?? process.stdout?.isTTY);
}
function createPalette(enabled) {
  if (!enabled) {
    const id = (s) => s;
    return {
      bold: id,
      dim: id,
      red: id,
      yellow: id,
      green: id,
      cyan: id,
      magenta: id,
      white: id,
      gray: id,
      bgRed: id,
      bgYellow: id,
      bgGreen: id
    };
  }
  const wrap = (open, close = "\x1B[0m") => (s) => `${open}${s}${close}`;
  return {
    bold: wrap("\x1B[1m"),
    dim: wrap("\x1B[2m"),
    red: wrap("\x1B[31m"),
    yellow: wrap("\x1B[33m"),
    green: wrap("\x1B[32m"),
    cyan: wrap("\x1B[36m"),
    magenta: wrap("\x1B[35m"),
    white: wrap("\x1B[37m"),
    gray: wrap("\x1B[90m"),
    bgRed: wrap("\x1B[41m\x1B[97m\x1B[1m"),
    bgYellow: wrap("\x1B[43m\x1B[30m\x1B[1m"),
    bgGreen: wrap("\x1B[42m\x1B[30m\x1B[1m")
  };
}
function healthRating(score) {
  if (score >= 85) {
    return { label: "Healthy", tier: "good" };
  }
  if (score >= 60) {
    return { label: "Needs Attention", tier: "warn" };
  }
  return { label: "High Burn", tier: "bad" };
}
function formatHealthBadge(score, p, useColor) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const { label, tier } = healthRating(clamped);
  if (!useColor) {
    return `[${clamped}/100] ${label}`;
  }
  const badge = ` ${clamped}/100 `;
  if (tier === "good") {
    return `${p.bgGreen(badge)} ${p.green(label)}`;
  }
  if (tier === "warn") {
    return `${p.bgYellow(badge)} ${p.yellow(label)}`;
  }
  return `${p.bgRed(badge)} ${p.red(label)}`;
}
function formatSeverityTag(severity, p) {
  switch (severity) {
    case "error":
      return p.red(p.bold("x error  "));
    case "warning":
      return p.yellow(p.bold("! warning"));
    case "info":
      return p.cyan("i info   ");
  }
}
function sortDiagnostics(diagnostics) {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const sevCmp = SEVERITY_SORT_ORDER[a.severity] - SEVERITY_SORT_ORDER[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.ruleId.localeCompare(b.ruleId);
  });
}
function formatMinutes(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0.0m";
  }
  if (minutes >= 1e3) {
    return `${minutes.toLocaleString("en-US", { maximumFractionDigits: 0 })}m`;
  }
  if (minutes >= 100) {
    return `${minutes.toFixed(0)}m`;
  }
  return `${minutes.toFixed(1)}m`;
}
function formatDurationSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "0s";
  }
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins < 60) {
    return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins === 0 ? `${hours}h` : `${hours}h ${remMins}m`;
}
function formatPercent(pct) {
  if (!Number.isFinite(pct) || pct <= 0) {
    return "0.0%";
  }
  return `${pct.toFixed(1)}%`;
}
function truncateText(text, maxLen) {
  if (text.length <= maxLen) {
    return text;
  }
  if (maxLen <= 3) {
    return text.slice(0, maxLen);
  }
  return `${text.slice(0, maxLen - 3)}...`;
}
function buildAsciiProportionBar(percent, width = 30) {
  const clamped = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const filled = Math.round(clamped / 100 * width);
  const empty = Math.max(0, width - filled);
  return `[${"#".repeat(filled)}${".".repeat(empty)}]`;
}
function computeRoundUpTaxCostUsd(report) {
  if (report.samples && report.samples.length > 0) {
    return report.samples.reduce((sum, sample) => sum + sample.roundUpTaxCostUsd, 0);
  }
  if (report.totalBilledMinutes <= 0 || report.totalCostUsd <= 0) {
    return 0;
  }
  const ratio = Math.max(0, Math.min(1, report.roundUpTaxMinutes / report.totalBilledMinutes));
  return report.totalCostUsd * ratio;
}
function renderAsciiTable(headers, rows, alignments, p) {
  const widths = headers.map((h, i) => {
    const maxCell = rows.reduce((max, row) => Math.max(max, (row[i] ?? "").length), h.length);
    return maxCell;
  });
  const border = `+${widths.map((w) => "-".repeat(w + 2)).join("+")}+`;
  const formatRow = (cells, isHeader = false) => {
    const padded = cells.map((cell, i) => {
      const w = widths[i];
      const text = alignments[i] === "right" ? cell.padStart(w, " ") : cell.padEnd(w, " ");
      return isHeader ? p.bold(text) : text;
    });
    return `| ${padded.join(" | ")} |`;
  };
  const lines = [p.dim(border), formatRow(headers, true), p.dim(border)];
  for (const row of rows) {
    lines.push(formatRow(row));
  }
  lines.push(p.dim(border));
  return lines;
}
function formatStaticTerminalReport(report, options = {}) {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = "=".repeat(72);
  const thinHr = "-".repeat(72);
  const lines = [];
  lines.push(
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim("- GitHub Actions Cost & Efficiency Profiler")}`
  );
  lines.push(p.dim(hr));
  lines.push(
    `${p.bold("Health Score:")} ${formatHealthBadge(report.healthScore, p, useColor)}   ${p.dim("|")}   ${p.bold("Files:")} ${report.filesScanned}   ${p.dim("|")}   ${p.bold("Findings:")} ${report.summary.total}`
  );
  const workflowsWithErrors = report.workflows.filter((wf) => wf.parseErrors.length > 0);
  if (workflowsWithErrors.length > 0) {
    lines.push("");
    lines.push(p.red(p.bold("Parse Errors")));
    lines.push(p.dim(thinHr));
    for (const wf of workflowsWithErrors) {
      for (const err of wf.parseErrors) {
        lines.push(
          `  ${p.red("x")} ${p.bold(`${wf.file}:${err.line}:${err.column}`)} ${err.message}`
        );
      }
    }
  }
  if (report.filesScanned === 0) {
    lines.push("");
    lines.push(p.yellow(`No workflow YAML files found under ${report.targetPath}.`));
    lines.push(p.dim(hr));
    return lines.join("\n");
  }
  if (report.diagnostics.length === 0) {
    lines.push("");
    lines.push(
      p.green(
        p.bold(
          `OK No workflow waste detected across ${report.filesScanned} ${report.filesScanned === 1 ? "file" : "files"}.`
        )
      )
    );
  } else {
    const sorted = sortDiagnostics(report.diagnostics);
    const grouped = /* @__PURE__ */ new Map();
    for (const diag of sorted) {
      const bucket = grouped.get(diag.file);
      if (bucket) {
        bucket.push(diag);
      } else {
        grouped.set(diag.file, [diag]);
      }
    }
    for (const [file, diags] of grouped.entries()) {
      lines.push("");
      const countLabel = diags.length === 1 ? "1 finding" : `${diags.length} findings`;
      lines.push(`${p.bold(p.white(file))} ${p.dim(`(${countLabel})`)}`);
      lines.push(p.dim(thinHr));
      for (const diag of diags) {
        const location = `${diag.file}:${diag.line}:${diag.column}`;
        const ruleTag = p.bold(p.magenta(`[${diag.ruleId}]`));
        const sevTag = formatSeverityTag(diag.severity, p);
        lines.push(`  ${sevTag} ${ruleTag} ${p.dim(location)}`);
        lines.push(`    ${p.bold(diag.message)}`);
        lines.push(`    ${p.dim("Why:")}     ${diag.why}`);
        if (diag.estimatedSavings) {
          lines.push(`    ${p.dim("Savings:")} ${p.green(diag.estimatedSavings)}`);
        }
        if (diag.fixYaml) {
          lines.push(`    ${p.dim("Fix:")}`);
          const fixLines = diag.fixYaml.trimEnd().split(/\r?\n/);
          for (const fixLine of fixLines) {
            lines.push(`      ${p.cyan(fixLine)}`);
          }
        }
        lines.push("");
      }
    }
  }
  lines.push(p.dim(hr));
  const errCount = report.summary.bySeverity.error;
  const warnCount = report.summary.bySeverity.warning;
  const infoCount = report.summary.bySeverity.info;
  const sevParts = [
    errCount > 0 ? p.red(p.bold(`${errCount} error${errCount === 1 ? "" : "s"}`)) : p.dim("0 errors"),
    warnCount > 0 ? p.yellow(p.bold(`${warnCount} warning${warnCount === 1 ? "" : "s"}`)) : p.dim("0 warnings"),
    infoCount > 0 ? p.cyan(`${infoCount} info`) : p.dim("0 info")
  ];
  lines.push(
    `${p.bold("Summary:")} ${sevParts.join(p.dim(", "))} ` + p.dim(`(${report.filesScanned} ${report.filesScanned === 1 ? "file" : "files"} scanned)`)
  );
  const catParts = CATEGORY_ORDER.map((cat) => {
    const n = report.summary.byCategory[cat];
    return n > 0 ? `${cat}: ${p.bold(String(n))}` : p.dim(`${cat}: 0`);
  });
  lines.push(`${p.bold("Categories:")} ${catParts.join(p.dim(" | "))}`);
  if (report.summary.suppressedCount > 0) {
    lines.push(
      p.dim(
        `Suppressed: ${report.summary.suppressedCount} finding${report.summary.suppressedCount === 1 ? "" : "s"} ignored via config or inline comments`
      )
    );
  }
  return lines.join("\n");
}
function formatLiveTerminalReport(report, options = {}) {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = "=".repeat(72);
  const lines = [];
  lines.push(
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim("- Live GitHub Actions Billing & 60s Round-Up Tax")}`
  );
  lines.push(p.dim(hr));
  const actualMinutes = report.totalActualSeconds / 60;
  const roundUpTaxUsd = computeRoundUpTaxCostUsd(report);
  const actualPct = report.totalBilledMinutes > 0 ? Math.max(0, Math.min(100, actualMinutes / report.totalBilledMinutes * 100)) : 0;
  const taxPct = Math.max(0, Math.min(100, report.roundUpTaxPercent));
  lines.push(
    `${p.bold("Repository:")} ${p.white(p.bold(report.repo))}   ${p.dim("|")}   ${p.bold("Window:")} Last ${report.daysAnalyzed}d   ${p.dim("|")}   ${p.bold("Sampled:")} ${report.runsAnalyzed} runs / ${report.jobsAnalyzed} jobs`
  );
  if (report.jobsAnalyzed === 0) {
    lines.push("");
    lines.push(
      p.yellow(
        `No completed GitHub Actions jobs found for ${report.repo} in the last ${report.daysAnalyzed} days.`
      )
    );
    lines.push(p.dim(hr));
    return lines.join("\n");
  }
  lines.push("");
  lines.push(p.bold("Billing & Waste Breakdown"));
  lines.push(p.dim("-".repeat(72)));
  lines.push(
    `  Actual Execution Time:   ${p.bold(formatMinutes(actualMinutes))} ` + p.dim(`(${formatDurationSeconds(report.totalActualSeconds)})`)
  );
  lines.push(
    `  GitHub Billed Time:      ${p.bold(formatMinutes(report.totalBilledMinutes))} ` + p.dim(`(${formatUsd(report.totalCostUsd)} observed)`)
  );
  const taxHighlight = taxPct >= 40 ? p.red : taxPct >= 20 ? p.yellow : p.green;
  lines.push("");
  lines.push(
    `  ${p.bold("60s Round-Up Tax:")}        ` + taxHighlight(
      p.bold(
        `${formatMinutes(report.roundUpTaxMinutes)} (${formatPercent(taxPct)} of billed time, ${formatUsd(roundUpTaxUsd)})`
      )
    )
  );
  lines.push(
    `    Round-Up Tax  ${taxHighlight(buildAsciiProportionBar(taxPct, 30))} ${formatPercent(taxPct)}`
  );
  lines.push(
    `    Actual Work   ${p.green(buildAsciiProportionBar(actualPct, 30))} ${formatPercent(actualPct)}`
  );
  lines.push("");
  lines.push(
    `  Superseded / Cancelled:  ${report.supersededBurnMinutes > 0 ? p.yellow(p.bold(formatMinutes(report.supersededBurnMinutes))) : p.dim("0.0m")}`
  );
  lines.push(
    `  Rerun / Flaky Burn:      ${report.rerunBurnMinutes > 0 ? p.yellow(p.bold(formatMinutes(report.rerunBurnMinutes))) : p.dim("0.0m")}`
  );
  lines.push(
    `  Total Observed Waste:    ${report.totalWasteCostUsd > 0 ? p.red(p.bold(formatUsd(report.totalWasteCostUsd))) : p.green("$0.00")}`
  );
  lines.push("");
  lines.push(
    `  ${p.bold("Estimated Monthly Spend:")} ${p.bold(formatUsd(report.estimatedMonthlyCostUsd))}/mo   ${p.dim("|")}   ${p.bold("Est. Monthly Savings:")} ` + (report.estimatedMonthlyWasteUsd > 0 ? p.green(p.bold(`${formatUsd(report.estimatedMonthlyWasteUsd)}/mo`)) : p.dim("$0.00/mo"))
  );
  if (report.workflows.length > 0) {
    lines.push("");
    lines.push(p.bold("Per-Workflow Breakdown"));
    const headers = [
      "Workflow",
      "Runs",
      "Jobs",
      "Actual",
      "Billed",
      "60s Tax",
      "Cost",
      "Est/Mo"
    ];
    const alignments = [
      "left",
      "right",
      "right",
      "right",
      "right",
      "right",
      "right",
      "right"
    ];
    const tableRows = report.workflows.map((wf) => [
      truncateText(wf.workflowName, 26),
      String(wf.runCount),
      String(wf.jobCount),
      formatMinutes(wf.totalActualSeconds / 60),
      formatMinutes(wf.totalBilledMinutes),
      `${formatMinutes(wf.roundUpTaxMinutes)} (${Math.round(wf.roundUpTaxPercent)}%)`,
      formatUsd(wf.totalCostUsd),
      formatUsd(wf.estimatedMonthlyCostUsd)
    ]);
    lines.push(...renderAsciiTable(headers, tableRows, alignments, p));
  }
  if (report.topOffenders.length > 0) {
    lines.push("");
    lines.push(p.bold("Top Offenders"));
    lines.push(p.dim("-".repeat(72)));
    report.topOffenders.forEach((offender, idx) => {
      const rank = p.bold(`${idx + 1}.`);
      const title = `${p.white(p.bold(offender.workflowName))} ${p.dim(">")} ${p.cyan(offender.jobName)} ${p.dim(`[${offender.runnerLabel}]`)}`;
      lines.push(`  ${rank} ${title}`);
      lines.push(
        `     ${offender.executions} runs | ${formatDurationSeconds(offender.avgActualSeconds)} avg | ${formatMinutes(offender.totalBilledMinutes)} billed | ${p.yellow(`${formatPercent(offender.roundUpTaxPercent)} round-up tax`)} | ${p.red(`${formatUsd(offender.estimatedMonthlyWasteUsd)}/mo waste`)}`
      );
      lines.push(`     ${p.dim("Why:")} ${offender.reason}`);
    });
  }
  lines.push(p.dim(hr));
  return lines.join("\n");
}
function formatTerminalReport(input, options = {}) {
  if ("diagnostics" in input && "healthScore" in input) {
    return formatStaticTerminalReport(input, options);
  }
  if ("repo" in input && "roundUpTaxMinutes" in input) {
    return formatLiveTerminalReport(input, options);
  }
  const sections = [];
  if (input.static) {
    sections.push(formatStaticTerminalReport(input.static, options));
  }
  if (input.live) {
    sections.push(formatLiveTerminalReport(input.live, options));
  }
  return sections.join("\n\n");
}
function formatRulesListTerminal(rules, options = {}) {
  const useColor = shouldUseColor(options.color, options.isTTY, options.env);
  const p = createPalette(useColor);
  const version = options.version ?? CI_BURN_VERSION;
  const hr = "=".repeat(72);
  const lines = [
    `${p.bold(p.cyan(`ci-burn v${version}`))} ${p.dim(`- Built-in Rules (${rules.length})`)}`,
    p.dim(hr)
  ];
  for (const rule of rules) {
    const sev = rule.defaultSeverity === "error" ? p.red("error  ") : rule.defaultSeverity === "warning" ? p.yellow("warning") : p.cyan("info   ");
    const cat = p.dim(rule.category.padEnd(11, " "));
    lines.push(`  ${p.bold(p.magenta(rule.id))}  ${sev}  ${cat}  ${p.bold(rule.title)}`);
    lines.push(`         ${p.dim(rule.description)}`);
  }
  lines.push(p.dim(hr));
  return lines.join("\n");
}

// src/reporters/json.ts
var SEVERITY_ORDER = {
  error: 0,
  warning: 1,
  info: 2
};
function sortDiagnosticsDeterministically(diagnostics) {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const sevCmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.ruleId.localeCompare(b.ruleId);
  }).map((diag) => {
    const clean = {
      ruleId: diag.ruleId,
      severity: diag.severity,
      category: diag.category,
      file: diag.file,
      line: diag.line,
      column: diag.column,
      ...diag.endLine !== void 0 ? { endLine: diag.endLine } : {},
      ...diag.jobId !== void 0 ? { jobId: diag.jobId } : {},
      message: diag.message,
      why: diag.why,
      ...diag.fixYaml !== void 0 ? { fixYaml: diag.fixYaml } : {},
      ...diag.estimatedSavings !== void 0 ? { estimatedSavings: diag.estimatedSavings } : {},
      ...diag.docsUrl !== void 0 ? { docsUrl: diag.docsUrl } : {}
    };
    return clean;
  });
}
function serializeStaticPayload(report, includeWorkflows) {
  const bySeverity = {
    error: report.summary.bySeverity.error,
    warning: report.summary.bySeverity.warning,
    info: report.summary.bySeverity.info
  };
  const byCategory = {
    billing: report.summary.byCategory.billing,
    speed: report.summary.byCategory.speed,
    storage: report.summary.byCategory.storage,
    reliability: report.summary.byCategory.reliability
  };
  const payload = {
    targetPath: report.targetPath,
    generatedAt: report.generatedAt,
    filesScanned: report.filesScanned,
    healthScore: report.healthScore,
    summary: {
      total: report.summary.total,
      bySeverity,
      byCategory,
      parseErrors: report.summary.parseErrors,
      suppressedCount: report.summary.suppressedCount
    },
    diagnostics: sortDiagnosticsDeterministically(report.diagnostics)
  };
  if (includeWorkflows) {
    payload["workflows"] = report.workflows.map((wf) => ({
      file: wf.file,
      relativePath: wf.relativePath,
      name: wf.name,
      jobCount: wf.jobs.length,
      parseErrors: wf.parseErrors
    }));
  }
  return payload;
}
function serializeLivePayload(report, includeSamples) {
  const payload = {
    repo: report.repo,
    daysAnalyzed: report.daysAnalyzed,
    runsAnalyzed: report.runsAnalyzed,
    jobsAnalyzed: report.jobsAnalyzed,
    generatedAt: report.generatedAt,
    totalActualSeconds: report.totalActualSeconds,
    totalBilledMinutes: report.totalBilledMinutes,
    roundUpTaxMinutes: report.roundUpTaxMinutes,
    roundUpTaxPercent: report.roundUpTaxPercent,
    supersededBurnMinutes: report.supersededBurnMinutes,
    rerunBurnMinutes: report.rerunBurnMinutes,
    totalCostUsd: report.totalCostUsd,
    totalWasteCostUsd: report.totalWasteCostUsd,
    estimatedMonthlyCostUsd: report.estimatedMonthlyCostUsd,
    estimatedMonthlyWasteUsd: report.estimatedMonthlyWasteUsd,
    workflows: [...report.workflows],
    topOffenders: [...report.topOffenders]
  };
  if (includeSamples && report.samples) {
    payload["samples"] = [...report.samples];
  }
  return payload;
}
function isStaticReport(input) {
  return typeof input === "object" && input !== null && "diagnostics" in input && "healthScore" in input && "summary" in input;
}
function isLiveReport(input) {
  return typeof input === "object" && input !== null && "repo" in input && "roundUpTaxMinutes" in input && "totalBilledMinutes" in input;
}
function formatStaticJsonReport(report, options = {}) {
  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload = {
    tool: "ci-burn",
    version,
    ...serializeStaticPayload(report, Boolean(options.includeWorkflows))
  };
  return JSON.stringify(payload, null, indent > 0 ? indent : void 0);
}
function formatLiveJsonReport(report, options = {}) {
  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload = {
    tool: "ci-burn",
    version,
    ...serializeLivePayload(report, Boolean(options.includeSamples))
  };
  return JSON.stringify(payload, null, indent > 0 ? indent : void 0);
}
function formatJsonReport(input, options = {}) {
  if (isStaticReport(input)) {
    return formatStaticJsonReport(input, options);
  }
  if (isLiveReport(input)) {
    return formatLiveJsonReport(input, options);
  }
  const indent = options.indent ?? 2;
  const version = options.version ?? CI_BURN_VERSION;
  const payload = {
    tool: "ci-burn",
    version
  };
  if (input.static) {
    payload["static"] = serializeStaticPayload(input.static, Boolean(options.includeWorkflows));
  }
  if (input.live) {
    payload["live"] = serializeLivePayload(input.live, Boolean(options.includeSamples));
  }
  return JSON.stringify(payload, null, indent > 0 ? indent : void 0);
}

// src/reporters/sarif.ts
import path7 from "node:path";
var SARIF_SCHEMA_URI = "https://json.schemastore.org/sarif-2.1.0.json";
var SARIF_VERSION = "2.1.0";
var TOOL_INFORMATION_URI = "https://github.com/haiderfaraj162-lgtm/ci-burn";
function mapSeverityToSarifLevel(severity) {
  switch (severity) {
    case "error":
      return "error";
    case "warning":
      return "warning";
    case "info":
      return "note";
  }
}
function toRelativePosixUri(filePath, baseDir = process.cwd()) {
  const trimmed = filePath.trim();
  if (!trimmed) {
    return "workflow.yml";
  }
  const isWinAbs = /^[a-zA-Z]:[\\/]/.test(trimmed);
  const isAbs = isWinAbs || path7.isAbsolute(trimmed);
  let candidate = trimmed;
  if (isAbs) {
    const pathImpl = isWinAbs ? path7.win32 : path7;
    const rel = pathImpl.relative(baseDir, trimmed);
    const escapesBase = rel === ".." || rel.startsWith("../") || rel.startsWith("..\\");
    if (rel.length > 0 && !escapesBase && !pathImpl.isAbsolute(rel)) {
      candidate = rel;
    }
  }
  let normalized = candidate.replace(/\\/g, "/");
  normalized = normalized.replace(/^[a-zA-Z]:\//, "");
  while (normalized.startsWith("./")) {
    normalized = normalized.slice(2);
  }
  while (normalized.startsWith("/")) {
    normalized = normalized.slice(1);
  }
  return normalized || "workflow.yml";
}
function buildRuleDescriptor(rule, infoUri) {
  return {
    id: rule.id,
    name: rule.id,
    shortDescription: { text: rule.title },
    fullDescription: { text: rule.description },
    helpUri: `${infoUri}#rule-${rule.id.toLowerCase()}`,
    defaultConfiguration: {
      level: mapSeverityToSarifLevel(rule.defaultSeverity)
    },
    properties: {
      category: rule.category,
      tags: ["github-actions", "ci-cost", rule.category]
    }
  };
}
function buildResultMessage(diag) {
  const parts = [diag.message];
  if (diag.why) {
    parts.push(`Why: ${diag.why}`);
  }
  if (diag.estimatedSavings) {
    parts.push(`Estimated savings: ${diag.estimatedSavings}`);
  }
  return parts.join(" ");
}
function sortDiagnosticsForSarif(diagnostics) {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    return a.ruleId.localeCompare(b.ruleId);
  });
}
function buildSarifLog(report, options = {}) {
  const rules = options.rules ?? ALL_RULES;
  const version = options.version ?? CI_BURN_VERSION;
  const informationUri = options.informationUri ?? TOOL_INFORMATION_URI;
  const baseDir = options.baseDir ?? process.cwd();
  const descriptors = rules.map((rule) => buildRuleDescriptor(rule, informationUri));
  const ruleIndexById = /* @__PURE__ */ new Map();
  descriptors.forEach((desc, idx) => {
    ruleIndexById.set(desc.id, idx);
  });
  const sortedDiagnostics = sortDiagnosticsForSarif(report.diagnostics);
  const results = sortedDiagnostics.map((diag) => {
    const startLine = Math.max(1, Math.floor(diag.line));
    const startColumn = Math.max(1, Math.floor(diag.column));
    const region = {
      startLine,
      startColumn,
      ...diag.endLine !== void 0 && diag.endLine >= startLine ? { endLine: Math.floor(diag.endLine) } : {}
    };
    const properties = {
      category: diag.category
    };
    if (diag.jobId) {
      properties["jobId"] = diag.jobId;
    }
    if (diag.estimatedSavings) {
      properties["estimatedSavings"] = diag.estimatedSavings;
    }
    if (diag.fixYaml) {
      properties["fixYaml"] = diag.fixYaml;
    }
    const ruleIndex = ruleIndexById.get(diag.ruleId);
    return {
      ruleId: diag.ruleId,
      ...ruleIndex !== void 0 ? { ruleIndex } : {},
      level: mapSeverityToSarifLevel(diag.severity),
      message: {
        text: buildResultMessage(diag)
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: {
              uri: toRelativePosixUri(diag.file, baseDir),
              uriBaseId: "%SRCROOT%"
            },
            region
          }
        }
      ],
      properties
    };
  });
  return {
    $schema: SARIF_SCHEMA_URI,
    version: SARIF_VERSION,
    runs: [
      {
        tool: {
          driver: {
            name: "ci-burn",
            version,
            semanticVersion: version,
            informationUri,
            rules: descriptors
          }
        },
        results
      }
    ]
  };
}
function formatSarifReport(report, options = {}) {
  const indent = options.indent ?? 2;
  const log = buildSarifLog(report, options);
  return JSON.stringify(log, null, indent > 0 ? indent : void 0);
}

// src/reporters/markdown.ts
var CI_BURN_MARKDOWN_MARKER = "<!-- ci-burn-report -->";
var SEVERITY_ORDER2 = {
  error: 0,
  warning: 1,
  info: 2
};
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeTableCell(text) {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}
function severityIcon(severity) {
  switch (severity) {
    case "error":
      return "🔴";
    case "warning":
      return "🟡";
    case "info":
      return "🔵";
  }
}
function healthStatusBadge(score) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 85) {
    return `🟢 **${clamped}/100** (Healthy)`;
  }
  if (clamped >= 60) {
    return `🟡 **${clamped}/100** (Needs Attention)`;
  }
  return `🔴 **${clamped}/100** (High Burn)`;
}
function formatMinutes2(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0.0 min";
  }
  return `${minutes.toFixed(1)} min`;
}
function formatDurationSeconds2(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "0s";
  }
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}
function computeRoundUpTaxCostUsd2(report) {
  if (report.samples && report.samples.length > 0) {
    return report.samples.reduce((sum, sample) => sum + sample.roundUpTaxCostUsd, 0);
  }
  if (report.totalBilledMinutes <= 0 || report.totalCostUsd <= 0) {
    return 0;
  }
  const ratio = Math.max(0, Math.min(1, report.roundUpTaxMinutes / report.totalBilledMinutes));
  return report.totalCostUsd * ratio;
}
function sortDiagnostics2(diagnostics) {
  return [...diagnostics].sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const sevCmp = SEVERITY_ORDER2[a.severity] - SEVERITY_ORDER2[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.ruleId.localeCompare(b.ruleId);
  });
}
function renderStaticSection(report) {
  const lines = [];
  lines.push(`## 🔥 ci-burn Report — Health Score: ${healthStatusBadge(report.healthScore)}`);
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | ---: |");
  lines.push(`| Workflows scanned | ${report.filesScanned} |`);
  lines.push(`| Total findings | ${report.summary.total} |`);
  lines.push(`| Errors | ${report.summary.bySeverity.error} |`);
  lines.push(`| Warnings | ${report.summary.bySeverity.warning} |`);
  lines.push(`| Info | ${report.summary.bySeverity.info} |`);
  if (report.summary.suppressedCount > 0) {
    lines.push(`| Suppressed | ${report.summary.suppressedCount} |`);
  }
  lines.push(
    `| Categories | billing: ${report.summary.byCategory.billing}, speed: ${report.summary.byCategory.speed}, storage: ${report.summary.byCategory.storage}, reliability: ${report.summary.byCategory.reliability} |`
  );
  const workflowsWithErrors = report.workflows.filter((wf) => wf.parseErrors.length > 0);
  if (workflowsWithErrors.length > 0) {
    lines.push("");
    lines.push("### ⚠️ Workflow Parse Errors");
    lines.push("");
    for (const wf of workflowsWithErrors) {
      for (const err of wf.parseErrors) {
        lines.push(`- \`${wf.file}:${err.line}:${err.column}\` — ${err.message}`);
      }
    }
  }
  if (report.filesScanned === 0) {
    lines.push("");
    lines.push(`> No workflow YAML files were found under \`${report.targetPath}\`.`);
    return lines;
  }
  if (report.diagnostics.length === 0) {
    lines.push("");
    lines.push("✅ **No workflow waste detected.** Every scanned workflow looks lean.");
    return lines;
  }
  lines.push("");
  lines.push("### Findings");
  const sorted = sortDiagnostics2(report.diagnostics);
  const grouped = /* @__PURE__ */ new Map();
  for (const diag of sorted) {
    const bucket = grouped.get(diag.file);
    if (bucket) {
      bucket.push(diag);
    } else {
      grouped.set(diag.file, [diag]);
    }
  }
  for (const [file, diags] of grouped.entries()) {
    lines.push("");
    lines.push(`#### \`${file}\` (${diags.length})`);
    lines.push("");
    for (const diag of diags) {
      const icon = severityIcon(diag.severity);
      const loc = `${diag.file}:${diag.line}:${diag.column}`;
      const summaryLine = `${icon} <code>[${diag.ruleId}]</code> <strong>${diag.severity}</strong> — ${escapeHtml(diag.message)} (<code>${escapeHtml(loc)}</code>)`;
      lines.push("<details>");
      lines.push(`<summary>${summaryLine}</summary>`);
      lines.push("");
      lines.push(`- **Category:** \`${diag.category}\``);
      if (diag.jobId) {
        lines.push(`- **Job:** \`${diag.jobId}\``);
      }
      lines.push(`- **Why:** ${diag.why}`);
      if (diag.estimatedSavings) {
        lines.push(`- **Estimated savings:** ${diag.estimatedSavings}`);
      }
      if (diag.fixYaml) {
        lines.push("");
        lines.push("**Suggested fix:**");
        lines.push("");
        lines.push("```yaml");
        lines.push(diag.fixYaml.trimEnd());
        lines.push("```");
      }
      lines.push("");
      lines.push("</details>");
      lines.push("");
    }
  }
  return lines;
}
function renderLiveSection(report, standalone) {
  const lines = [];
  const heading = standalone ? `## 🔥 ci-burn Live Billing Report — \`${report.repo}\`` : `### 📊 Live 60-Second Round-Up Tax (\`${report.repo}\`, last ${report.daysAnalyzed} days)`;
  lines.push(heading);
  lines.push("");
  if (report.jobsAnalyzed === 0) {
    lines.push(
      `> No completed GitHub Actions jobs found for \`${report.repo}\` in the last ${report.daysAnalyzed} days.`
    );
    return lines;
  }
  const actualMinutes = report.totalActualSeconds / 60;
  const roundUpTaxUsd = computeRoundUpTaxCostUsd2(report);
  lines.push("| Billing Metric | Value |");
  lines.push("| --- | ---: |");
  lines.push(`| Repository | \`${escapeTableCell(report.repo)}\` |`);
  lines.push(`| Lookback window | Last ${report.daysAnalyzed} days |`);
  lines.push(`| Sampled volume | ${report.runsAnalyzed} runs / ${report.jobsAnalyzed} jobs |`);
  lines.push(`| Actual runtime | ${formatMinutes2(actualMinutes)} |`);
  lines.push(`| GitHub billed time | ${formatMinutes2(report.totalBilledMinutes)} |`);
  lines.push(
    `| **60s Round-Up Tax** | **${formatMinutes2(report.roundUpTaxMinutes)} (${report.roundUpTaxPercent.toFixed(1)}%, ${formatUsd(roundUpTaxUsd)})** |`
  );
  lines.push(`| Superseded / cancelled burn | ${formatMinutes2(report.supersededBurnMinutes)} |`);
  lines.push(`| Rerun / flaky burn | ${formatMinutes2(report.rerunBurnMinutes)} |`);
  lines.push(`| Observed spend / waste | ${formatUsd(report.totalCostUsd)} / ${formatUsd(report.totalWasteCostUsd)} |`);
  lines.push(
    `| **Estimated monthly spend / savings** | **${formatUsd(report.estimatedMonthlyCostUsd)}/mo** / **${formatUsd(report.estimatedMonthlyWasteUsd)}/mo** |`
  );
  if (report.workflows.length > 0) {
    lines.push("");
    lines.push("#### Per-Workflow Summary");
    lines.push("");
    lines.push("| Workflow | Runs | Jobs | Actual | Billed | 60s Tax | Observed Cost | Est/Mo |");
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const wf of report.workflows) {
      lines.push(
        `| ${escapeTableCell(wf.workflowName)} | ${wf.runCount} | ${wf.jobCount} | ${formatMinutes2(wf.totalActualSeconds / 60)} | ${formatMinutes2(wf.totalBilledMinutes)} | ${formatMinutes2(wf.roundUpTaxMinutes)} (${wf.roundUpTaxPercent.toFixed(0)}%) | ${formatUsd(wf.totalCostUsd)} | ${formatUsd(wf.estimatedMonthlyCostUsd)} |`
      );
    }
  }
  if (report.topOffenders.length > 0) {
    lines.push("");
    lines.push("#### Top Offenders");
    lines.push("");
    for (const offender of report.topOffenders) {
      lines.push(
        `- **${offender.workflowName} → \`${offender.jobName}\`** (\`${offender.runnerLabel}\`): ${offender.executions} runs, ${formatDurationSeconds2(offender.avgActualSeconds)} avg, ${offender.roundUpTaxPercent.toFixed(1)}% round-up tax, **${formatUsd(offender.estimatedMonthlyWasteUsd)}/mo** est. waste — ${offender.reason}`
      );
    }
  }
  return lines;
}
function formatStaticMarkdownReport(report, options = {}) {
  const version = options.version ?? CI_BURN_VERSION;
  const lines = [
    CI_BURN_MARKDOWN_MARKER,
    ...renderStaticSection(report),
    "",
    "---",
    `<sub>Generated by <strong>ci-burn v${version}</strong></sub>`
  ];
  return lines.join("\n");
}
function formatLiveMarkdownReport(report, options = {}) {
  const version = options.version ?? CI_BURN_VERSION;
  const lines = [
    CI_BURN_MARKDOWN_MARKER,
    ...renderLiveSection(report, true),
    "",
    "---",
    `<sub>Generated by <strong>ci-burn v${version}</strong></sub>`
  ];
  return lines.join("\n");
}
function formatMarkdownReport(input, options = {}) {
  if ("diagnostics" in input && "healthScore" in input) {
    return formatStaticMarkdownReport(input, options);
  }
  if ("repo" in input && "roundUpTaxMinutes" in input) {
    return formatLiveMarkdownReport(input, options);
  }
  const version = options.version ?? CI_BURN_VERSION;
  const lines = [CI_BURN_MARKDOWN_MARKER];
  if (input.static) {
    lines.push(...renderStaticSection(input.static));
  }
  if (input.live) {
    if (input.static) {
      lines.push("");
    }
    lines.push(...renderLiveSection(input.live, !input.static));
  }
  lines.push("");
  lines.push("---");
  lines.push(`<sub>Generated by <strong>ci-burn v${version}</strong></sub>`);
  return lines.join("\n");
}

// src/reporters/csv.ts
var STATIC_COLUMNS = [
  "file",
  "line",
  "column",
  "ruleId",
  "severity",
  "category",
  "jobId",
  "message",
  "estimatedSavings"
];
var LIVE_COLUMNS = [
  "workflow",
  "runs",
  "actualSeconds",
  "billedMinutes",
  "roundUpTaxMinutes",
  "roundUpTaxPercent",
  "supersededMinutes",
  "estimatedMonthlyCostUsd",
  "estimatedMonthlyWasteUsd"
];
function escapeCsvCell(value) {
  if (value === void 0 || value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function toCsv(columns, rows) {
  return [columns.join(","), ...rows.map((row) => row.map(escapeCsvCell).join(","))].join("\r\n");
}
function formatStaticCsvReport(report) {
  return toCsv(
    STATIC_COLUMNS,
    report.diagnostics.map((d) => [
      d.file,
      d.line,
      d.column,
      d.ruleId,
      d.severity,
      d.category,
      d.jobId ?? "",
      d.message,
      d.estimatedSavings ?? ""
    ])
  );
}
function formatLiveCsvReport(report) {
  return toCsv(
    LIVE_COLUMNS,
    report.workflows.map((w) => [
      w.workflowName,
      w.runCount,
      w.totalActualSeconds,
      w.totalBilledMinutes,
      w.roundUpTaxMinutes,
      w.roundUpTaxPercent,
      w.supersededBurnMinutes,
      w.estimatedMonthlyCostUsd,
      w.estimatedMonthlyWasteUsd
    ])
  );
}
function isStaticReport2(input) {
  return typeof input === "object" && input !== null && "diagnostics" in input && "healthScore" in input && "summary" in input;
}
function isLiveReport2(input) {
  return typeof input === "object" && input !== null && "repo" in input && "roundUpTaxMinutes" in input && "totalBilledMinutes" in input;
}
function formatCsvReport(input) {
  if (isStaticReport2(input)) return formatStaticCsvReport(input);
  if (isLiveReport2(input)) return formatLiveCsvReport(input);
  const parts = [];
  if (input.static) parts.push(formatStaticCsvReport(input.static));
  if (input.live) parts.push(formatLiveCsvReport(input.live));
  return parts.join("\r\n\r\n");
}

// src/cli.ts
import { realpathSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path8 from "node:path";
import { fileURLToPath } from "node:url";
var CliUsageError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "CliUsageError";
  }
};
var VALID_FORMATS = /* @__PURE__ */ new Set(["terminal", "json", "sarif", "markdown", "csv"]);
var VALID_FAIL_ON2 = /* @__PURE__ */ new Set(["error", "warning", "info", "none"]);
var VALID_RULE_IDS2 = new Set(ALL_RULE_IDS);
function parsePositiveInt(flagName, raw) {
  if (!/^\d+$/.test(raw.trim())) {
    throw new CliUsageError(`Invalid value for ${flagName}: "${raw}" (expected a positive integer)`);
  }
  const value = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new CliUsageError(`Invalid value for ${flagName}: "${raw}" (expected a positive integer)`);
  }
  return value;
}
function parseDisableList(raw) {
  const tokens = raw.split(",").map((part) => part.trim()).filter((part) => part.length > 0);
  if (tokens.length === 0) {
    throw new CliUsageError("Option --disable requires one or more comma-separated rule IDs (e.g. CB001,CB002)");
  }
  const parsed = [];
  for (const token of tokens) {
    const upper = token.toUpperCase();
    if (!VALID_RULE_IDS2.has(upper)) {
      throw new CliUsageError(
        `Unknown rule ID "${token}" in --disable. Valid rule IDs: ${ALL_RULE_IDS.join(", ")}`
      );
    }
    if (!parsed.includes(upper)) {
      parsed.push(upper);
    }
  }
  return parsed;
}
function parseCliArgs(argv) {
  const result = {
    targetPath: ".",
    hasExplicitPath: false,
    format: "terminal",
    live: false,
    days: 30,
    limit: 50,
    disabledRules: [],
    showRules: false,
    showVersion: false,
    showHelp: false
  };
  let endOfOptions = false;
  const consumeValue = (flag, inlineVal, idx) => {
    if (inlineVal !== void 0) {
      if (inlineVal.length === 0) {
        throw new CliUsageError(`Option ${flag} requires a value`);
      }
      return { value: inlineVal, nextIdx: idx };
    }
    const next = argv[idx + 1];
    if (next === void 0 || next.startsWith("-") && next !== "-") {
      throw new CliUsageError(`Option ${flag} requires a value`);
    }
    return { value: next, nextIdx: idx + 1 };
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!endOfOptions && arg === "--") {
      endOfOptions = true;
      continue;
    }
    if (endOfOptions || !arg.startsWith("-") || arg === "-") {
      if (result.hasExplicitPath) {
        throw new CliUsageError(
          `Unexpected extra positional argument "${arg}". Only one target path may be specified.`
        );
      }
      result.targetPath = arg;
      result.hasExplicitPath = true;
      continue;
    }
    let flag = arg;
    let inlineVal;
    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flag = arg.slice(0, eqIdx);
        inlineVal = arg.slice(eqIdx + 1);
      }
    }
    const rejectInlineValue = () => {
      if (inlineVal !== void 0) {
        throw new CliUsageError(`Flag ${flag} does not accept a value`);
      }
    };
    switch (flag) {
      case "-h":
      case "--help":
        rejectInlineValue();
        result.showHelp = true;
        break;
      case "-v":
      case "-V":
      case "--version":
        rejectInlineValue();
        result.showVersion = true;
        break;
      case "--rules":
        rejectInlineValue();
        result.showRules = true;
        break;
      case "--live":
        rejectInlineValue();
        result.live = true;
        break;
      case "--no-color":
        rejectInlineValue();
        result.color = false;
        break;
      case "--color":
        rejectInlineValue();
        result.color = true;
        break;
      case "-f":
      case "--format": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const lower = value.toLowerCase();
        if (!VALID_FORMATS.has(lower)) {
          throw new CliUsageError(
            `Invalid format "${value}". Supported formats: terminal, json, sarif, markdown, csv`
          );
        }
        result.format = lower;
        break;
      }
      case "-o":
      case "--output": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.outputPath = value;
        break;
      }
      case "--repo": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const trimmed = value.trim();
        if (!/^[^/\s]+\/[^/\s]+$/.test(trimmed)) {
          throw new CliUsageError(
            `Invalid --repo value "${value}". Expected "owner/repo" format.`
          );
        }
        result.repo = trimmed;
        break;
      }
      case "--days": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.days = parsePositiveInt("--days", value);
        break;
      }
      case "--limit": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.limit = parsePositiveInt("--limit", value);
        break;
      }
      case "--token": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.token = value;
        break;
      }
      case "--workflow": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.workflow = value;
        break;
      }
      case "-c":
      case "--config": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        result.configPath = value;
        break;
      }
      case "--fail-on": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        const lower = value.toLowerCase();
        if (!VALID_FAIL_ON2.has(lower)) {
          throw new CliUsageError(
            `Invalid --fail-on value "${value}". Supported levels: error, warning, info, none`
          );
        }
        result.failOn = lower;
        break;
      }
      case "--disable": {
        const { value, nextIdx } = consumeValue(flag, inlineVal, i);
        i = nextIdx;
        for (const id of parseDisableList(value)) {
          if (!result.disabledRules.includes(id)) {
            result.disabledRules.push(id);
          }
        }
        break;
      }
      default:
        throw new CliUsageError(`Unknown option "${arg}". Run "ci-burn --help" to see valid options.`);
    }
  }
  return result;
}
function formatHelpText(version = CI_BURN_VERSION) {
  return [
    `ci-burn v${version} - GitHub Actions cost, 60-second round-up tax & CI waste profiler`,
    "",
    "Usage:",
    "  ci-burn [path] [options]",
    "",
    "Arguments:",
    '  path                     Workflow file, workflows directory, or repo root (default: ".")',
    "",
    "Options:",
    "  -f, --format <fmt>       Output format: terminal | json | sarif | markdown | csv (default: terminal)",
    "  -o, --output <file>      Write formatted report to a file instead of stdout",
    "  -c, --config <path>      Path to .ciburnrc.json or ci-burn.config.json",
    "      --fail-on <level>    Exit 1 when diagnostics meet level: error | warning | info | none (default: error)",
    "      --disable <ids>      Comma-separated rule IDs to disable (e.g. CB004,CB012)",
    "      --live               Profile live GitHub Actions billing & 60s round-up tax via API",
    "      --repo <owner/repo>  Target GitHub repository for --live (auto-detected from git remote)",
    "      --days <n>           Lookback window in days for --live (default: 30)",
    "      --limit <n>          Maximum workflow runs to sample for --live (default: 50)",
    "      --token <token>      GitHub token for --live (defaults to GITHUB_TOKEN / GH_TOKEN / gh auth)",
    "      --workflow <name>    Filter --live analysis to a single workflow name or filename",
    "      --no-color           Disable ANSI color output (also respects NO_COLOR env var)",
    "      --rules              List all built-in rules (CB001-CB015) and exit",
    "  -v, --version            Print version and exit",
    "  -h, --help               Show this help message and exit",
    "",
    "Examples:",
    "  ci-burn                                        # Scan .github/workflows in current repo",
    "  ci-burn .github/workflows/ci.yml --fail-on warning",
    "  ci-burn --format sarif --output ci-burn.sarif  # Export SARIF 2.1.0 for GitHub Code Scanning",
    "  ci-burn --format markdown --output report.md   # Generate sticky GitHub PR comment",
    "  ci-burn --live --days 30                       # Measure real 60s round-up tax via GitHub API",
    "  ci-burn . --live --repo acme/app               # Run static scan + live billing profile together",
    "",
    "Exit Codes:",
    "  0  Clean run (diagnostics below --fail-on threshold)",
    "  1  Diagnostics met or exceeded --fail-on threshold",
    "  2  Invalid CLI usage or runtime error"
  ].join("\n");
}
async function emitOutput(content, outputPath, cwd, stdout) {
  const withNewline = content.endsWith("\n") ? content : `${content}
`;
  if (outputPath) {
    const resolvedOut = path8.resolve(cwd, outputPath);
    await mkdir(path8.dirname(resolvedOut), { recursive: true });
    await writeFile(resolvedOut, withNewline, "utf8");
    return;
  }
  stdout(withNewline);
}
async function runCli(argv, io = {}) {
  const stdout = io.stdout ?? ((text) => {
    process.stdout.write(text);
  });
  const stderr = io.stderr ?? ((text) => {
    process.stderr.write(text);
  });
  const env = io.env ?? process.env;
  const cwd = io.cwd ?? process.cwd();
  const rules = io.rules ?? ALL_RULES;
  const loadConfigFn = io.loadConfig ?? loadConfig;
  const analyzeTargetFn = io.analyzeTarget ?? analyzeTarget;
  const runLiveProfileFn = io.runLiveProfile ?? runLiveProfile;
  const detectGitHubRepoFn = io.detectGitHubRepo ?? detectGitHubRepo;
  let args;
  try {
    args = parseCliArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`Error: ${message}
`);
    return 2;
  }
  if (args.showHelp) {
    stdout(`${formatHelpText(CI_BURN_VERSION)}
`);
    return 0;
  }
  if (args.showVersion) {
    stdout(`ci-burn v${CI_BURN_VERSION}
`);
    return 0;
  }
  const useColor = shouldUseColor(args.color, io.isTTY, env);
  if (args.showRules) {
    try {
      const rendered = args.format === "json" ? JSON.stringify(
        {
          tool: "ci-burn",
          version: CI_BURN_VERSION,
          rules: rules.map((r) => ({
            id: r.id,
            title: r.title,
            category: r.category,
            defaultSeverity: r.defaultSeverity,
            description: r.description
          }))
        },
        null,
        2
      ) : formatRulesListTerminal(rules, { color: useColor, version: CI_BURN_VERSION });
      await emitOutput(rendered, args.outputPath, cwd, stdout);
      return 0;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      stderr(`Error: ${message}
`);
      return 2;
    }
  }
  const runStatic = !args.live || args.hasExplicitPath;
  const runLive = args.live;
  if (args.format === "sarif" && !runStatic) {
    stderr(
      "Error: --format sarif requires static workflow analysis. Pass a workflow path alongside --live or omit --live.\n"
    );
    return 2;
  }
  try {
    const effectiveTarget = io.cwd && !path8.isAbsolute(args.targetPath) ? path8.resolve(io.cwd, args.targetPath) : args.targetPath;
    const configTarget = runStatic ? effectiveTarget : cwd;
    const resolvedConfigPath = args.configPath && io.cwd && !path8.isAbsolute(args.configPath) ? path8.resolve(io.cwd, args.configPath) : args.configPath;
    const baseConfig = await loadConfigFn(configTarget, resolvedConfigPath);
    const config = mergeConfig(baseConfig, {
      ...args.disabledRules.length > 0 ? { disabledRules: args.disabledRules } : {},
      ...args.failOn ? { failOn: args.failOn } : {}
    });
    let staticReport;
    let liveReport;
    if (runStatic) {
      staticReport = await analyzeTargetFn(effectiveTarget, config);
    }
    if (runLive) {
      const repo = args.repo ?? await detectGitHubRepoFn(cwd);
      if (!repo) {
        stderr(
          "Error: Unable to detect GitHub repository for --live mode. Pass --repo <owner/repo> or run inside a git repository with a GitHub origin remote.\n"
        );
        return 2;
      }
      const liveOptions = {
        repo,
        days: args.days,
        limit: args.limit,
        ...args.token ? { token: args.token } : {},
        ...args.workflow ? { workflow: args.workflow } : {},
        ...Object.keys(config.customRunnerRates).length > 0 ? { customRunnerRates: config.customRunnerRates } : {}
      };
      liveReport = await runLiveProfileFn(liveOptions);
    }
    let rendered;
    switch (args.format) {
      case "terminal":
        if (staticReport && liveReport) {
          rendered = formatTerminalReport(
            { static: staticReport, live: liveReport },
            { color: useColor, version: CI_BURN_VERSION }
          );
        } else if (staticReport) {
          rendered = formatTerminalReport(staticReport, {
            color: useColor,
            version: CI_BURN_VERSION
          });
        } else if (liveReport) {
          rendered = formatTerminalReport(liveReport, {
            color: useColor,
            version: CI_BURN_VERSION
          });
        } else {
          rendered = "";
        }
        break;
      case "json":
        if (staticReport && liveReport) {
          rendered = formatJsonReport(
            { static: staticReport, live: liveReport },
            { version: CI_BURN_VERSION }
          );
        } else if (staticReport) {
          rendered = formatJsonReport(staticReport, { version: CI_BURN_VERSION });
        } else if (liveReport) {
          rendered = formatJsonReport(liveReport, { version: CI_BURN_VERSION });
        } else {
          rendered = "{}";
        }
        break;
      case "csv":
        if (staticReport && liveReport) {
          rendered = formatCsvReport({ static: staticReport, live: liveReport });
        } else if (staticReport) {
          rendered = formatCsvReport(staticReport);
        } else if (liveReport) {
          rendered = formatCsvReport(liveReport);
        } else {
          rendered = "";
        }
        break;
      case "sarif":
        rendered = formatSarifReport(staticReport, {
          rules,
          version: CI_BURN_VERSION,
          baseDir: cwd
        });
        break;
      case "markdown":
        if (staticReport && liveReport) {
          rendered = formatMarkdownReport(
            { static: staticReport, live: liveReport },
            { version: CI_BURN_VERSION }
          );
        } else if (staticReport) {
          rendered = formatMarkdownReport(staticReport, { version: CI_BURN_VERSION });
        } else if (liveReport) {
          rendered = formatMarkdownReport(liveReport, { version: CI_BURN_VERSION });
        } else {
          rendered = "";
        }
        break;
    }
    await emitOutput(rendered, args.outputPath, cwd, stdout);
    if (staticReport && shouldFail(staticReport.diagnostics, config.failOn)) {
      return 1;
    }
    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`Error: ${message}
`);
    return 2;
  }
}
function isDirectExecution() {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  const normalize = (p) => process.platform === "win32" ? p.toLowerCase() : p;
  try {
    const entryReal = realpathSync(path8.resolve(entry));
    const selfReal = realpathSync(fileURLToPath(import.meta.url));
    return normalize(entryReal) === normalize(selfReal);
  } catch {
    return normalize(path8.resolve(entry)) === normalize(fileURLToPath(import.meta.url));
  }
}
if (isDirectExecution()) {
  void runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
export {
  ALL_RULES,
  ALL_RULE_IDS,
  CI_BURN_MARKDOWN_MARKER,
  CI_BURN_VERSION,
  CONFIG_FILE_NAMES,
  CliUsageError,
  DEFAULT_CONFIG,
  RULES_BY_ID,
  RUNNER_RATES_USD_PER_MIN,
  SARIF_SCHEMA_URI,
  SARIF_VERSION,
  TOOL_INFORMATION_URI,
  analyzeTarget,
  buildSarifLog,
  calculateBilledMinutes,
  calculateJobCostUsd,
  calculateRoundUpTaxMinutes,
  calculateRoundUpTaxSeconds,
  computeHealthScore,
  detectGitHubRepo,
  discoverWorkflowFiles,
  escapeCsvCell,
  filterDiagnostics,
  formatCsvReport,
  formatHelpText,
  formatJsonReport,
  formatLiveCsvReport,
  formatLiveJsonReport,
  formatLiveMarkdownReport,
  formatLiveTerminalReport,
  formatMarkdownReport,
  formatRulesListTerminal,
  formatSarifReport,
  formatStaticCsvReport,
  formatStaticJsonReport,
  formatStaticMarkdownReport,
  formatStaticTerminalReport,
  formatTerminalReport,
  formatUsd,
  getEffectiveRuleSeverity,
  isRuleEnabled,
  loadConfig,
  mapSeverityToSarifLevel,
  mergeConfig,
  parseCliArgs,
  parseIgnoreDirectives,
  parseWorkflowFile,
  parseWorkflowString,
  resolveGitHubToken,
  resolveRunnerDetails,
  resolveRunnerRate,
  runCli,
  runLiveProfile,
  runStaticRules,
  shouldFail,
  shouldUseColor,
  toRelativePosixUri
};
