// Translates src/engine/*.ts into one GDScript file for the Godot app.
// The TypeScript engine stays the source of truth; never edit the output by hand.
//   node tools/ts2gd.mjs            (needs TypeScript 5.x with the JS API: TS5=path/to/typescript)
// It handles the subset of TypeScript the engine uses and stops with an error on anything else.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const ts = require(process.env.TS5 ?? "typescript5");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const K = ts.SyntaxKind;

const MODULES = ["materials", "metallurgy", "joining", "patterns", "blades", "coarsening", "forge", "properties", "targets", "testgrounds", "recipes", "thermal", "reactions", "inspect", "difficulty", "famous"];
const files = ["util", ...MODULES].map((m) => path.join(root, "src/engine", m + ".ts"));
const parityFile = path.join(root, "test/parity.ts");
const program = ts.createProgram([...files, parityFile], { strict: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, noEmit: true, types: [] });
const checker = program.getTypeChecker();

const RESERVED = new Set(("if elif else for while match when break continue pass return class class_name extends is in as self super signal func static const enum var breakpoint preload await yield assert void PI TAU INF NAN and or not true false null " +
  "abs absf absi acos acosh angle_difference asin asinh atan atan2 atanh bezier_derivative bezier_interpolate bytes_to_var ceil ceilf ceili clamp clampf clampi cos cosh cubic_interpolate db_to_linear deg_to_rad ease error_string exp floor floorf floori fmod fposmod hash instance_from_id inverse_lerp is_equal_approx is_finite is_inf is_instance_valid is_nan is_same is_zero_approx lerp lerp_angle lerpf linear_to_db log max maxf maxi min minf mini move_toward nearest_po2 pingpong posmod pow print printerr push_error push_warning rad_to_deg randf randi remap rid_from_int64 rotate_toward round roundf roundi seed sign signf signi sin sinh smoothstep snapped sqrt step_decimals str str_to_var tan tanh type_convert type_string typeof var_to_str weakref wrap wrapf wrapi range len load char ord convert " +
  "get set call callv free notification connect script tr name to_string has_method Color Node Object Array Dictionary String Vector2 Vector3 Basis Plane").split(" "));
const fail = (node, msg) => {
  const sf = node.getSourceFile(); const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
  throw new Error(`${path.basename(sf.fileName)}:${line + 1}: ${msg}: ${node.getText().slice(0, 120)}`);
};

// ---- names -------------------------------------------------------------------------------
const topNames = new Map(); // symbol → gd name
const used = new Set();
const topFuncs = new Set(); // symbols that become static funcs
const symOf = (id) => {
  let s = id.parent && ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id ? checker.getShorthandAssignmentValueSymbol(id.parent) : checker.getSymbolAtLocation(id);
  while (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
  return s;
};
const safe = (n) => (RESERVED.has(n) ? n + "_" : n);
function declareTop(sf, mod) {
  for (const st of sf.statements) {
    const add = (nameNode, isFn) => {
      const s = symOf(nameNode); let n = safe(nameNode.text);
      if (used.has(n)) n = `${mod}_${nameNode.text}`;
      if (used.has(n)) fail(nameNode, "duplicate name");
      used.add(n); topNames.set(s, n); if (isFn) topFuncs.add(s);
    };
    if (ts.isFunctionDeclaration(st)) add(st.name, true);
    else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
      if (!ts.isIdentifier(d.name)) fail(d, "top-level destructuring");
      add(d.name, d.initializer && ts.isArrowFunction(d.initializer));
    }
  }
}

// ---- which locals must be boxed (written, and seen by a closure) ----------------------------
const boxed = new Set();
const fnOf = (n) => { for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p) || ts.isSourceFile(p)) return p; };
const isAssign = (k) => k >= K.FirstAssignment && k <= K.LastAssignment;
function analyse(sf) {
  const info = new Map();
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const s = symOf(n); const d = s?.valueDeclaration;
      if (d && (ts.isVariableDeclaration(d) || ts.isParameter(d) || ts.isBindingElement(d)) && d.getSourceFile() === sf) {
        const top = fnOf(d) && ts.isSourceFile(fnOf(d));
        const e = info.get(s) ?? { d, top, writes: [], refs: [], exprInc: false };
        e.refs.push(n);
        const p = n.parent;
        if (ts.isBinaryExpression(p) && p.left === n && isAssign(p.operatorToken.kind)) e.writes.push(n);
        if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)) {
          e.writes.push(n);
          if (!ts.isExpressionStatement(p.parent) && !(ts.isForStatement(p.parent) && p.parent.incrementor === p)) e.exprInc = true;
        }
        info.set(s, e);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  for (const [s, e] of info) {
    if (!e.writes.length) continue;
    const home = fnOf(e.d);
    const captured = !e.top && e.refs.some((r) => fnOf(r) !== home);
    const writtenInClosure = !e.top && e.writes.some((r) => fnOf(r) !== home);
    const forVar = ts.isVariableDeclarationList(e.d.parent) && ts.isForStatement(e.d.parent.parent);
    if (e.exprInc || writtenInClosure || (captured && !forVar)) boxed.add(s);
  }
}

// ---- types -------------------------------------------------------------------------------
const typeOf = (n) => checker.getTypeAtLocation(n);
const parts = (t) => (t.isUnion() ? t.types : [t]);
const nonNull = (t) => parts(t).filter((x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)));
const all = (t, f) => { const p = nonNull(t); return p.length > 0 && p.every((x) => x.flags & f || (x.isIntersection() && x.types.some((y) => y.flags & f))); };
const isBool = (t) => t.flags & ts.TypeFlags.Boolean || parts(t).every((x) => x.flags & ts.TypeFlags.BooleanLike);
const isNum = (t) => all(t, ts.TypeFlags.NumberLike);
const isStr = (t) => all(t, ts.TypeFlags.StringLike);
const isArr = (t) => { const p = nonNull(t); return p.length > 0 && p.every((x) => checker.isArrayType(x) || checker.isTupleType(x)); };
const nullable = (t) => parts(t).some((x) => x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null));
const symName = (t) => nonNull(t)[0]?.symbol?.name;
const isObj = (t) => nonNull(t).some((x) => x.flags & ts.TypeFlags.Object);

// ---- emitter -----------------------------------------------------------------------------
let tmp = 0;
let pre = null; // statements hoisted before the current one
const ind = (lines) => lines.map((l) => "\t" + l);
const num = (v) => { let s = String(v); if (!/[.e]/.test(s)) s += ".0"; return s.replace(/e\+/, "e"); };

function name(id) {
  if (id.text === "undefined") return "null";
  if (id.text === "NaN") return "NAN";
  if (id.text === "Infinity") return "INF";
  if (id.text === "Boolean" && !topNames.has(symOf(id))) return "JS.t";
  const s = symOf(id);
  const n = topNames.get(s) ?? safeLocal(id.text);
  return boxed.has(s) ? `${n}[0]` : n;
}
// Locals must not shadow a static function of the same name, or calls would break.
const safeLocal = (n) => (RESERVED.has(n) || used.has(n) ? n + "_" : n);
const rawName = (id) => topNames.get(symOf(id)) ?? safeLocal(id.text);

const truthy = (n) => {
  n = strip(n);
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.AmpersandAmpersandToken) return `(${truthy(n.left)} and ${truthy(n.right)})`;
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.BarBarToken) return `(${truthy(n.left)} or ${truthy(n.right)})`;
  if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) return `(not ${truthy(n.operand)})`;
  const t = typeOf(n);
  return isBool(t) && !nullable(t) ? expr(n) : `JS.t(${expr(n)})`;
};
const strip = (n) => { while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression?.(n)) n = n.expression; return n; };
const strOf = (n) => (isStr(typeOf(n)) && !nullable(typeOf(n)) ? expr(n) : `JS.s(${expr(n)})`);
const args = (list) => {
  if (list.some(ts.isSpreadElement)) return null;
  return list.map(expr).join(", ");
};
const arrayOf = (els) => {
  const chunks = []; let cur = [];
  for (const e of els) {
    if (ts.isSpreadElement(e)) { if (cur.length) chunks.push(`[${cur.join(", ")}]`); cur = []; chunks.push(`JS.iter(${expr(e.expression)})`); }
    else cur.push(expr(e));
  }
  if (cur.length || !chunks.length) chunks.push(`[${cur.join(", ")}]`);
  return chunks.length === 1 ? chunks[0] : `(${chunks.join(" + ")})`;
};

function objectLit(n) {
  const chunks = []; let cur = [];
  const key = (k) => (ts.isComputedPropertyName(k) ? expr(k.expression) : JSON.stringify(k.text));
  for (const p of n.properties) {
    if (ts.isSpreadAssignment(p)) { if (cur.length) chunks.push(`{${cur.join(", ")}}`); cur = []; chunks.push(expr(p.expression)); }
    else if (ts.isPropertyAssignment(p)) cur.push(`${key(p.name)}: ${expr(p.initializer)}`);
    else if (ts.isShorthandPropertyAssignment(p)) cur.push(`${JSON.stringify(p.name.text)}: ${name(p.name)}`);
    else fail(p, "object member");
  }
  if (cur.length || !chunks.length) chunks.push(`{${cur.join(", ")}}`);
  return chunks.length === 1 && !n.properties.some(ts.isSpreadAssignment) ? chunks[0] : `JS.obj([${chunks.join(", ")}])`;
}

function bindParams(params) {
  const sig = [], head = [];
  for (const p of params) {
    if (ts.isIdentifier(p.name)) {
      const n = rawName(p.name);
      // JavaScript also applies the default when undefined is passed explicitly.
      let d = p.initializer || p.questionToken ? " = null" : "";
      if (p.initializer) head.push(`if ${n}${boxed.has(symOf(p.name)) ? "0" : ""} == null:`, `\t${n}${boxed.has(symOf(p.name)) ? "0" : ""} = ${expr(p.initializer)}`);
      if (!d && sig.length && / = /.test(sig[sig.length - 1])) d = " = null";
      if (boxed.has(symOf(p.name))) { sig.push(`${n}0${d}`); head.push(`var ${n} = [${n}0]`); } else sig.push(`${n}${d}`);
    } else { const t = `_p${++tmp}`; sig.push(t); head.push(...destructure(p.name, t)); }
  }
  return { sig: sig.join(", "), head };
}
function destructure(pat, src) {
  const out = [];
  pat.elements.forEach((e, i) => {
    if (ts.isOmittedExpression(e)) return;
    const v = ts.isArrayBindingPattern(pat) ? `${src}[${i}]` : `JS.at(${src}, ${JSON.stringify((e.propertyName ?? e.name).text)})`;
    if (e.initializer) fail(e, "default in destructuring");
    if (!ts.isIdentifier(e.name)) { const t = `_d${++tmp}`; out.push(`var ${t} = ${v}`, ...destructure(e.name, t)); return; }
    out.push(`var ${rawName(e.name)} = ${boxed.has(symOf(e.name)) ? `[${v}]` : v}`);
  });
  return out;
}

/** A closure. Short ones stay inline; ones that need statements are hoisted into a variable first. */
function lambda(n) {
  const { sig, head } = bindParams(n.parameters);
  if (!ts.isBlock(n.body)) {
    const saved = pre; pre = [];
    const body = expr(n.body); const inner = pre; pre = saved;
    if (!inner.length && !head.length) return { inline: `func(${sig}): return ${body}` };
    return { sig, lines: [...head, ...inner, `return ${body}`] };
  }
  return { sig, lines: [...head, ...block(n.body)] };
}
function closure(n) {
  const l = lambda(n);
  if (l.inline) return l.inline;
  if (!pre) fail(n, "cannot hoist here");
  const v = `_f${++tmp}`;
  pre.push(`var ${v} = func(${l.sig}):`, ...ind(l.lines));
  return v;
}

const RNG = { next: "rnext", range: "rrange", normal: "rnormal", chance: "rchance", pick: "rpick" };
const MATH1 = { floor: "floorf", ceil: "ceilf", abs: "absf", sqrt: "sqrt", exp: "exp", log: "log", sin: "sin", cos: "cos", tan: "tan", sign: "signf", atan: "atan", asin: "asin", acos: "acos", tanh: "tanh" };

function propRead(n) {
  const obj = n.expression, key = n.name.text, ot = typeOf(obj);
  if (ts.isIdentifier(obj)) {
    if (obj.text === "Math") { if (key === "PI") return "PI"; fail(n, "Math constant"); }
    if (obj.text === "Number") fail(n, "Number constant");
  }
  const safeNav = !!n.questionDotToken || (n.flags & ts.NodeFlags.OptionalChain);
  const o = expr(obj);
  if (key === "length") { if (safeNav) return `JS.len(${o})`; return isStr(ot) ? `float(${o}.length())` : `float(${o}.size())`; }
  if (key === "size" && ["Set", "Map", "ReadonlySet"].includes(symName(ot))) return `${o}.count()`;
  if (symName(ot) === "Rng") return `${o}.${key}`;
  const t = typeOf(n);
  if (safeNav || nullable(t) || (n.parent && ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === K.QuestionQuestionToken)) return `JS.at(${o}, ${JSON.stringify(key)})`;
  return `${o}[${JSON.stringify(key)}]`;
}
function elemRead(n) {
  const ot = typeOf(n.expression), o = expr(n.expression);
  if (isArr(ot)) {
    const guarded = ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === K.QuestionQuestionToken;
    const i = n.argumentExpression;
    const idx = ts.isNumericLiteral(i) ? String(Number(i.text)) : `int(${expr(i)})`;
    return guarded || nullable(typeOf(n)) ? `JS.at(${o}, ${expr(i)})` : `${o}[${idx}]`;
  }
  return `JS.at(${o}, ${expr(n.argumentExpression)})`;
}
function lvalue(n) {
  n = strip(n);
  if (ts.isIdentifier(n)) return name(n);
  if (ts.isPropertyAccessExpression(n)) return symName(typeOf(n.expression)) === "Rng" ? `${expr(n.expression)}.${n.name.text}` : `${expr(n.expression)}[${JSON.stringify(n.name.text)}]`;
  if (ts.isElementAccessExpression(n)) return isArr(typeOf(n.expression)) ? `${expr(n.expression)}[int(${expr(n.argumentExpression)})]` : `${expr(n.expression)}[${expr(n.argumentExpression)}]`;
  fail(n, "assignment target");
}

function call(n) {
  const f = strip(n.expression), a = n.arguments;
  if (ts.isIdentifier(f)) {
    if (f.text === "parseInt") return `JS.parse_int(${args(a)})`;
    if (f.text === "Number") return `float(${args(a)})`;
    if (f.text === "String") return `JS.s(${args(a)})`;
    const s = symOf(f);
    if (a.some(ts.isSpreadElement)) return `${topFuncs.has(s) ? "Callable(" + name(f) + ")" : name(f)}.callv(${arrayOf(a)})`;
    return topFuncs.has(s) ? `${name(f)}(${args(a)})` : `${name(f)}.call(${args(a)})`;
  }
  if (!ts.isPropertyAccessExpression(f)) fail(n, "call");
  const m = f.name.text, o = f.expression;
  if (ts.isIdentifier(o)) {
    if (o.text === "Math") {
      if (m === "max" || m === "min") {
        if (a.length === 2 && !a.some(ts.isSpreadElement)) return `${m}f(${args(a)})`;
        return `JS.${m}a(${arrayOf(a)})`;
      }
      if (m === "round") return `floorf(${expr(a[0])} + 0.5)`;
      if (m === "pow") return `pow(${args(a)})`;
      if (m === "atan2") return `atan2(${args(a)})`;
      if (m === "log10") return `(log(${args(a)}) / log(10.0))`;
      if (m === "cbrt") return `pow(${args(a)}, 1.0 / 3.0)`;
      if (m === "hypot") return `sqrt(${a.map((x) => `pow(${expr(x)}, 2.0)`).join(" + ")})`;
      if (m === "imul") return `JS.imul(${args(a)})`;
      if (m === "random") return "randf()";
      if (MATH1[m]) return `${MATH1[m]}(${args(a)})`;
    }
    if (o.text === "Number") { if (m === "isFinite") return `JS.isfin(${args(a)})`; if (m === "isNaN") return `JS.isnan(${args(a)})`; }
    if (o.text === "Object") return `JS.o_${m}(${args(a)})`;
    if (o.text === "JSON") {
      if (m === "parse") { const inner = strip(a[0]); if (ts.isCallExpression(inner) && inner.expression.getText() === "JSON.stringify") return `JS.json_clone(${expr(inner.arguments[0])})`; }
    }
    if (o.text === "Date" && m === "now") return "JS.now()";
    if (o.text === "Array" && m === "from") return `JS.iter(${args(a)})`;
    if (["Math", "Number", "JSON", "Date", "Array"].includes(o.text)) fail(n, "builtin");
  }
  const ot = typeOf(o);
  const opt = !!f.questionDotToken || !!(n.flags & ts.NodeFlags.OptionalChain);
  const os = expr(o);
  const wrap = (s) => (opt ? `(${s} if ${os} != null else null)` : s);
  const sn = symName(ot);
  if (sn === "Rng") return `${os}.${RNG[m]}(${args(a)})`;
  if (["Set", "Map", "ReadonlySet", "ReadonlyMap"].includes(sn)) {
    const names = { has: "has", add: "add", get: "fetch", set: "put", delete: "remove", values: "values", keys: "keys", entries: "entries" };
    if (!names[m]) fail(n, "Set/Map method");
    return wrap(`${os}.${names[m]}(${args(a)})`);
  }
  if (isNum(ot)) {
    if (m === "toFixed") return `JS.fixed(${os}, ${a.length ? expr(a[0]) : "0.0"})`;
    if (m === "toString") return a.length ? `JS.radix(${os}, ${expr(a[0])})` : `JS.s(${os})`;
  }
  if (isStr(ot)) {
    const S = { toLowerCase: "to_lower", toUpperCase: "to_upper", trim: "strip_edges", startsWith: "begins_with", endsWith: "ends_with" };
    if (S[m]) return wrap(`${os}.${S[m]}(${args(a)})`);
    if (m === "charCodeAt") return `float(${os}.unicode_at(int(${args(a)})))`;
    if (m === "padStart") return `${os}.lpad(int(${expr(a[0])}), ${expr(a[1])})`;
    if (m === "includes") return wrap(`${os}.contains(${args(a)})`);
    if (m === "slice") return `JS.sslice(${os}, ${args(a)})`;
    if (m === "split") return `JS.split(${os}, ${args(a)})`;
    if (m === "replace" && !ts.isRegularExpressionLiteral(a[0])) return `${os}.replace(${args(a)})`;
    fail(n, "string method");
  }
  if (isArr(ot)) {
    if (m === "push") return a.length === 1 && !ts.isSpreadElement(a[0]) && ts.isExpressionStatement(n.parent) ? `${os}.append(${expr(a[0])})` : `JS.push(${os}, ${arrayOf(a)})`;
    if (m === "includes") return wrap(`${os}.has(${args(a)})`);
    if (m === "indexOf") return `float(${os}.find(${args(a)}))`;
    if (m === "concat") return `(${[os, ...a.map((x) => { if (!isArr(typeOf(x))) fail(x, "concat"); return expr(x); })].join(" + ")})`;
    if (["map", "filter", "reduce", "find", "findIndex", "some", "every", "join", "slice", "sort", "flatMap", "forEach", "reverse", "fill", "pop", "shift", "flat"].includes(m)) return wrap(`JS.${m}(${[os, args(a)].filter(Boolean).join(", ")})`);
    fail(n, "array method");
  }
  fail(n, `method on ${checker.typeToString(ot)}`);
}

const hasCall = (n) => { if (ts.isCallExpression(n) || ts.isNewExpression(n)) return true; let r = false; ts.forEachChild(n, (c) => { r ||= hasCall(c); }); return r; };
const BIN = { [K.PlusToken]: "+", [K.MinusToken]: "-", [K.AsteriskToken]: "*", [K.SlashToken]: "/", [K.LessThanToken]: "<", [K.GreaterThanToken]: ">", [K.LessThanEqualsToken]: "<=", [K.GreaterThanEqualsToken]: ">=" };
function binary(n) {
  const op = n.operatorToken.kind, l = n.left, r = n.right;
  if (isAssign(op)) fail(n, "assignment inside an expression");
  if (op === K.PlusToken && (isStr(typeOf(l)) || isStr(typeOf(r)))) return `(${strOf(l)} + ${strOf(r)})`;
  if (BIN[op]) return `(${expr(l)} ${BIN[op]} ${expr(r)})`;
  if (op === K.PercentToken) return `fmod(${expr(l)}, ${expr(r)})`;
  if (op === K.AsteriskAsteriskToken) return `pow(${expr(l)}, ${expr(r)})`;
  if (op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken) {
    const not = op === K.ExclamationEqualsEqualsToken;
    const lt = typeOf(l), rt = typeOf(r);
    if (isObj(lt) && isObj(rt)) return `(${not ? "not " : ""}is_same(${expr(l)}, ${expr(r)}))`;
    return `(${expr(l)} ${not ? "!=" : "=="} ${expr(r)})`;
  }
  if (op === K.QuestionQuestionToken) {
    // The right side must not run unless it's needed (it may draw a random number).
    if (hasCall(r)) { if (hasCall(l)) { if (!pre) fail(n, "cannot hoist here"); const v = `_v${++tmp}`; pre.push(`var ${v} = ${expr(l)}`); return `(${v} if ${v} != null else ${expr(r)})`; } const a = expr(l); return `(${a} if ${a} != null else ${expr(r)})`; }
    return `JS.nn(${expr(l)}, ${expr(r)})`;
  }
  if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) {
    if (isBool(typeOf(l)) && isBool(typeOf(r))) return truthy(n);
    if (op === K.BarBarToken && hasCall(r)) {
      if (/\b(r|rng)\./.test(l.getText())) fail(n, "|| would run its left side twice");
      return `(${expr(l)} if ${truthy(l)} else ${expr(r)})`;
    }
    if (op === K.BarBarToken) return `JS.either(${expr(l)}, ${expr(r)})`;
    return `(${expr(r)} if ${truthy(l)} else ${expr(l)})`;
  }
  if (op === K.CaretToken) return `JS.xor(${expr(l)}, ${expr(r)})`;
  if (op === K.GreaterThanGreaterThanGreaterThanToken) return `JS.ushr(${expr(l)}, ${expr(r)})`;
  if (op === K.BarToken) return `JS.bor(${expr(l)}, ${expr(r)})`;
  if (op === K.InKeyword) return `${expr(r)}.has(${expr(l)})`;
  fail(n, "operator");
}

function expr(n) {
  switch (n.kind) {
    case K.ParenthesizedExpression: return `(${expr(n.expression)})`;
    case K.AsExpression: case K.NonNullExpression: case K.SatisfiesExpression: return expr(n.expression);
    case K.NumericLiteral: return num(Number(n.text));
    case K.StringLiteral: case K.NoSubstitutionTemplateLiteral: return JSON.stringify(n.text);
    case K.TrueKeyword: return "true";
    case K.FalseKeyword: return "false";
    case K.NullKeyword: return "null";
    case K.Identifier: return name(n);
    case K.TemplateExpression: return "(" + [n.head.text ? JSON.stringify(n.head.text) : null, ...n.templateSpans.flatMap((s) => [strOf(s.expression), s.literal.text ? JSON.stringify(s.literal.text) : null])].filter(Boolean).join(" + ") + ")";
    case K.PropertyAccessExpression: return propRead(n);
    case K.ElementAccessExpression: return elemRead(n);
    case K.CallExpression: return call(n);
    case K.BinaryExpression: return binary(n);
    case K.ConditionalExpression: return `(${expr(n.whenTrue)} if ${truthy(n.condition)} else ${expr(n.whenFalse)})`;
    case K.ArrayLiteralExpression: return arrayOf(n.elements);
    case K.ObjectLiteralExpression: return objectLit(n);
    case K.ArrowFunction: return closure(n);
    case K.TypeOfExpression: return `JS.type_of(${expr(n.expression)})`;
    case K.PrefixUnaryExpression:
      if (n.operator === K.ExclamationToken) return truthy(n);
      if (n.operator === K.MinusToken) return `(-${expr(n.operand)})`;
      if (n.operator === K.PlusToken) return expr(n.operand);
      if (n.operator === K.PlusPlusToken) { if (!boxed.has(symOf(n.operand))) fail(n, "++ on unboxed"); return `JS.inc(${rawName(n.operand)})`; }
      return fail(n, "prefix");
    case K.NewExpression: {
      const c = n.expression.text, a = n.arguments ?? [];
      if (c === "Rng") return `JS.Rng.new(${args(a)})`;
      if (c === "Set") return `JS.JSet.new(${args(a)})`;
      if (c === "Map") return `JS.JMap.new(${args(a)})`;
      return fail(n, "new");
    }
  }
  fail(n, "expression " + K[n.kind]);
}

// ---- statements -----------------------------------------------------------------------------
function withPre(f) { const saved = pre; pre = []; const lines = f(); const out = [...pre, ...lines]; pre = saved; return out; }
const body = (st) => { const l = ts.isBlock(st) ? block(st) : stmt(st); return l.length ? l : ["pass"]; };
const block = (b) => { const l = b.statements.flatMap(stmt); return l.length ? l : ["pass"]; };
let loopStep = [null]; // incrementor to run before `continue`

function varDecls(list) {
  return list.declarations.flatMap((d) => withPre(() => {
    if (!ts.isIdentifier(d.name)) { const t = `_t${++tmp}`; return [`var ${t} = ${expr(d.initializer)}`, ...destructure(d.name, t)]; }
    const n = rawName(d.name), b = boxed.has(symOf(d.name));
    if (d.initializer && ts.isArrowFunction(d.initializer)) {
      const l = lambda(d.initializer);
      return l.inline ? [`var ${n} = ${l.inline}`] : [`var ${n} = func(${l.sig}):`, ...ind(l.lines)];
    }
    const v = d.initializer ? expr(d.initializer) : "null";
    return [`var ${n} = ${b ? `[${v}]` : v}`];
  }));
}
function assign(n) {
  const op = n.operatorToken.kind;
  if (op === K.EqualsToken) {
    const l = strip(n.left);
    if (ts.isPropertyAccessExpression(l) && l.name.text === "length") return [`${expr(l.expression)}.resize(int(${expr(n.right)}))`];
    if (ts.isBinaryExpression(n.right) && isAssign(n.right.operatorToken.kind)) return [...assign(n.right), `${lvalue(n.left)} = ${lvalue(n.right.left)}`];
    return [`${lvalue(n.left)} = ${expr(n.right)}`];
  }
  const o = { [K.PlusEqualsToken]: "+=", [K.MinusEqualsToken]: "-=", [K.AsteriskEqualsToken]: "*=", [K.SlashEqualsToken]: "/=" }[op];
  if (o) return [`${lvalue(n.left)} ${o} ${op === K.PlusEqualsToken && isStr(typeOf(n.left)) ? strOf(n.right) : expr(n.right)}`];
  if (op === K.BarBarEqualsToken) return [`${lvalue(n.left)} = ${lvalue(n.left)} or ${truthy(n.right)}`];
  if (op === K.QuestionQuestionEqualsToken) return [`if ${lvalue(n.left)} == null:`, `\t${lvalue(n.left)} = ${expr(n.right)}`];
  fail(n, "assignment operator");
}
function exprStmt(e) {
  e = strip(e);
  if (ts.isBinaryExpression(e) && isAssign(e.operatorToken.kind)) return assign(e);
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.CommaToken) return [...exprStmt(e.left), ...exprStmt(e.right)];
  if ((ts.isPostfixUnaryExpression(e) || ts.isPrefixUnaryExpression(e)) && [K.PlusPlusToken, K.MinusMinusToken].includes(e.operator)) return [`${lvalue(e.operand)} ${e.operator === K.PlusPlusToken ? "+=" : "-="} 1.0`];
  if (ts.isVoidExpression(e)) return [];
  if (ts.isDeleteExpression(e)) { const t = strip(e.expression); return [`${expr(t.expression)}.erase(${ts.isPropertyAccessExpression(t) ? JSON.stringify(t.name.text) : expr(t.argumentExpression)})`]; }
  return [expr(e)];
}
function hasBreak(n) { // a `break` that belongs to the enclosing switch
  if (ts.isBreakStatement(n)) return true;
  if (ts.isIterationStatement(n, false) || ts.isSwitchStatement(n) || ts.isFunctionLike(n)) return false;
  let r = false; ts.forEachChild(n, (c) => { r ||= hasBreak(c); }); return r;
}
function switchStmt(n) {
  return withPre(() => {
    const v = `_s${++tmp}`; const out = [`var ${v} = ${expr(n.expression)}`];
    let labels = [], first = true, def = null;
    const clauses = n.caseBlock.clauses;
    clauses.forEach((c, i) => {
      const isDef = ts.isDefaultClause(c);
      if (!isDef) labels.push(expr(c.expression));
      if (!c.statements.length && i < clauses.length - 1) return;
      let sts = c.statements.length === 1 && ts.isBlock(c.statements[0]) ? [...c.statements[0].statements] : [...c.statements];
      if (sts.length && ts.isBreakStatement(sts[sts.length - 1])) sts.pop();
      else if (sts.length === 2 && ts.isBlock(sts[0])) sts = [...sts[0].statements];
      if (sts.some(hasBreak)) fail(c, "break inside a case");
      const lines = sts.flatMap(stmt); if (!lines.length) lines.push("pass");
      if (isDef) def = lines;
      else { out.push(`${first ? "if" : "elif"} ${labels.map((l) => `${v} == ${l}`).join(" or ")}:`, ...ind(lines)); first = false; }
      labels = [];
    });
    if (def) out.push("else:", ...ind(def));
    return out;
  });
}
function stmt(n) {
  if (ts.isVariableStatement(n)) return varDecls(n.declarationList);
  if (ts.isExpressionStatement(n)) return withPre(() => exprStmt(n.expression));
  if (ts.isReturnStatement(n)) return withPre(() => [n.expression ? `return ${expr(n.expression)}` : "return"]);
  if (ts.isIfStatement(n)) return withPre(() => {
    const out = [`if ${truthy(n.expression)}:`, ...ind(body(n.thenStatement))];
    if (n.elseStatement) {
      const e = body(n.elseStatement);
      if (ts.isIfStatement(n.elseStatement) && e[0].startsWith("if ")) out.push("el" + e[0], ...e.slice(1)); else out.push("else:", ...ind(e));
    }
    return out;
  });
  if (ts.isForOfStatement(n)) return withPre(() => {
    const d = n.initializer.declarations[0]; const it = `JS.iter(${expr(n.expression)})`;
    loopStep.push(null); const b = body(n.statement); loopStep.pop();
    if (ts.isIdentifier(d.name)) return [`for ${rawName(d.name)} in ${it}:`, ...ind(b)];
    const t = `_e${++tmp}`; return [`for ${t} in ${it}:`, ...ind([...destructure(d.name, t), ...b])];
  });
  if (ts.isForStatement(n)) return withPre(() => {
    const out = varDecls(n.initializer); const step = exprStmt(n.incrementor);
    loopStep.push(step); const b = body(n.statement); loopStep.pop();
    return ["if true:", ...ind([...out, `while ${truthy(n.condition)}:`, ...ind([...b, ...step])])];
  });
  if (ts.isWhileStatement(n)) return withPre(() => { loopStep.push(null); const b = body(n.statement); loopStep.pop(); return [`while ${truthy(n.expression)}:`, ...ind(b)]; });
  if (ts.isBlock(n)) return ["if true:", ...ind(block(n))];
  if (ts.isContinueStatement(n)) return [...(loopStep[loopStep.length - 1] ?? []), "continue"];
  if (ts.isBreakStatement(n)) return ["break"];
  if (ts.isSwitchStatement(n)) return switchStmt(n);
  if (ts.isThrowStatement(n)) return [`push_error(${expr(n.expression.arguments[0])})`, "return null"];
  if (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return [];
  fail(n, "statement " + K[n.kind]);
}

function doc(st) {
  const t = st.getFullText().slice(0, st.getLeadingTriviaWidth());
  const m = t.match(/\/\*\*([\s\S]*?)\*\/\s*$/);
  return m ? m[1].split("\n").map((l) => l.replace(/^\s*\*? ?/, "").trimEnd()).filter(Boolean).map((l) => "## " + l) : [];
}
function module(sf) {
  const out = [];
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st)) {
      if (!st.body) continue;
      const { sig, head } = bindParams(st.parameters);
      out.push("", ...doc(st), `static func ${name(st.name)}(${sig}):`, ...ind([...head, ...block(st.body)]));
    } else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
      if (d.initializer && ts.isArrowFunction(d.initializer)) {
        const l = lambda(d.initializer);
        const sig = l.inline ? l.inline.match(/^func\((.*?)\): return /s)?.[1] : l.sig;
        // Re-emit from parts rather than parsing the inline form when defaults contain brackets.
        const p = bindParams(d.initializer.parameters);
        const lines = l.inline ? ["return " + l.inline.slice(`func(${p.sig}): return `.length)] : l.lines;
        void sig;
        out.push("", ...doc(st), `static func ${rawName(d.name)}(${p.sig}):`, ...ind(lines));
      } else {
        pre = []; const v = expr(d.initializer);
        const hoisted = pre; pre = null;
        if (hoisted.length) {
          out.push("", `static func _make_${rawName(d.name)}():`, ...ind([...hoisted, `return ${v}`]), ...doc(st), `static var ${rawName(d.name)} = _make_${rawName(d.name)}()`);
          continue;
        }
        out.push(...doc(st), `static var ${rawName(d.name)} = ${boxed.has(symOf(d.name)) ? `[${v}]` : v}`);
      }
    } else stmt(st);
  }
  return out;
}

const sfs = files.map((f) => program.getSourceFile(f));
const utilSf = sfs[0];
// util: skip the Rng class (hand-written in js.gd).
sfs.forEach((sf, i) => declareTop(sf, i ? MODULES[i - 1] : "util"));
const psf = program.getSourceFile(parityFile);
sfs.forEach(analyse);
const out = [
  "# GENERATED from src/engine/*.ts by tools/ts2gd.mjs. Do not edit: change the TypeScript and run it again.",
  "@warning_ignore_start(\"unused_variable\", \"unused_parameter\", \"shadowed_variable\", \"shadowed_global_identifier\", \"static_called_on_instance\", \"return_value_discarded\", \"narrowing_conversion\", \"incompatible_ternary\", \"shadowed_variable_base_class\", \"unassigned_variable\", \"untyped_declaration\", \"unsafe_method_access\", \"unsafe_call_argument\", \"unsafe_property_access\")",
  "class_name Eng", "extends RefCounted", "",
];
const noClass = { ...utilSf, statements: utilSf.statements.filter((s) => !ts.isClassDeclaration(s)) };
out.push("# ---- util ----", ...module({ statements: noClass.statements }));
sfs.slice(1).forEach((sf, i) => out.push("", `# ---- ${MODULES[i]} ----`, ...module(sf)));
writeFileSync(path.join(root, "godot/engine/eng.gd"), out.join("\n") + "\n");
if (psf) {
  declareTop(psf, "parity"); analyse(psf); tmp = 0;
  // Inside the parity script engine names are reached through Eng.
  const own = new Set(psf.statements.flatMap((s) => (ts.isFunctionDeclaration(s) ? [symOf(s.name)] : ts.isVariableStatement(s) ? s.declarationList.declarations.map((d) => symOf(d.name)) : [])));
  for (const [s, n] of topNames) if (!own.has(s)) topNames.set(s, "Eng." + n);
  writeFileSync(path.join(root, "godot/tests/parity_cases.gd"), ["# GENERATED from test/parity.ts by tools/ts2gd.mjs.", "extends RefCounted", ...module(psf)].join("\n") + "\n");
}
console.log("wrote godot/engine/eng.gd", out.length, "lines");
