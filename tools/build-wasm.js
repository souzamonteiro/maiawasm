#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const ASM_DIR = path.join(ROOT_DIR, 'assembler');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const MAIAJS_DIR = path.resolve(ROOT_DIR, '../maiajs');
const MAIACPP_DIR = path.resolve(ROOT_DIR, '../maiacpp');
const MAIAC_DIR = path.resolve(ROOT_DIR, '../maiac');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

function readAsm(name) {
  return fs.readFileSync(path.join(ASM_DIR, name), 'utf8');
}

function stripExports(src) {
  return src
    .replace(/\bmodule\.exports\s*=\s*[\s\S]*?;(?:\r?\n)?/g, '')
    .replace(/\bif\s*\(\s*typeof\s+module\s*!==\s*['"]undefined['"][\s\S]*?\}\s*(?:\r?\n)?/g, '');
}

function inlineModule(src) {
  let body = src.replace(/^'use strict';\s*\r?\n?/, '');
  return stripExports(body);
}

function buildBundleJs(outPath) {
  const bufHelpers = `'use strict';
function bufFrom(x) {
  if (typeof x === 'string') {
    var arr = [];
    for (var i = 0; i < x.length; i++) arr.push(x.charCodeAt(i) & 0xff);
    return arr;
  }
  var out = [];
  if (x && x.length !== undefined) {
    for (var j = 0; j < x.length; j++) out.push(x[j] & 0xff);
  }
  return out;
}
function bufAlloc(n) {
  var out = [];
  for (var i = 0; i < n; i++) out.push(0);
  return out;
}
function bufConcat(list) {
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    if (!item) continue;
    for (var j = 0; j < item.length; j++) out.push(item[j] & 0xff);
  }
  return out;
}
function watParseInt(str, radix) {
  var s = String(str).trim();
  if (!s) return 0;
  var neg = false;
  var i = 0 | 0;
  if (s[0] === '-') { neg = true; i = 1 | 0; }
  else if (s[0] === '+') { i = 1 | 0; }
  var base = radix | 0;
  if (!base) {
    if (s.slice(i, i + 2) === '0x' || s.slice(i, i + 2) === '0X') {
      base = 16 | 0;
      i = (i + 2) | 0;
    } else {
      base = 10 | 0;
    }
  } else if (base === 16 && (s.slice(i, i + 2) === '0x' || s.slice(i, i + 2) === '0X')) {
    i = (i + 2) | 0;
  }
  var val = 0.0;
  for (; i < s.length; i = (i + 1) | 0) {
    var c = s.charCodeAt(i) | 0;
    var d = -1 | 0;
    if (c >= 48 && c <= 57) d = (c - 48) | 0;
    else if (c >= 65 && c <= 90) d = (c - 55) | 0;
    else if (c >= 97 && c <= 122) d = (c - 87) | 0;
    if (d < 0 || d >= base) break;
    val = val * base + d;
  }
  var n = 0.0;
  if (neg) n = 0.0 - val;
  else n = val;
  var out = 0 | 0;
  if (n >= 2147483648.0 && n <= 4294967295.0) {
    out = (n - 4294967296.0) | 0;
    return out;
  }
  if (n < -2147483648.0 && n >= -4294967296.0) {
    out = (n + 4294967296.0) | 0;
    return out;
  }
  out = n | 0;
  return out;
}
function watFloor(x) {
  if (x >= -2147483648 && x <= 2147483647) {
    var i = x | 0;
    return (x < i) ? (i - 1) : i;
  }
  return x;
}
function watTrunc(x) {
  if (x >= -2147483648 && x <= 2147483647) {
    return (x | 0);
  }
  return x;
}
function watLog2(x) {
  var v = x | 0;
  if (v >= 16) return 4;
  if (v >= 8) return 3;
  if (v >= 4) return 2;
  if (v >= 2) return 1;
  return 0;
}
function watPow(base, exp) {
  var r = 1.0;
  var b = base * 1.0;
  var e = exp | 0;
  if (e < 0) {
    b = 1.0 / b;
    e = (-e) | 0;
  }
  while (e > 0) {
    r = r * b;
    e = (e - 1) | 0;
  }
  return r;
}
`;

  let watParserSrc = readAsm('wat-parser.js');
  watParserSrc = stripExports(watParserSrc);
  watParserSrc = watParserSrc
    .replace(/typeof\s+this\.eventHandler\.\w+\s*===\s*['"]function['"]/g, 'true')
    .replace(/this\.eventHandler\.startNonterminal\(/g, 'ptcStartNonterminal(this.eventHandler, ')
    .replace(/this\.eventHandler\.endNonterminal\(/g, 'ptcEndNonterminal(this.eventHandler, ')
    .replace(/this\.eventHandler\.abortNonterminal\(/g, 'ptcAbortNonterminal(this.eventHandler, ')
    .replace(/this\.eventHandler\.terminal\(/g, 'ptcTerminal(this.eventHandler, ')
    .replace(/this\.eventHandler\.checkpoint\(\)/g, 'ptcCheckpoint(this.eventHandler)')
    .replace(/this\.eventHandler\.restore\(/g, 'ptcRestore(this.eventHandler, ');

  let adapterSrc = readAsm('wat-parser-adapter.js');
  adapterSrc = stripExports(adapterSrc);
  adapterSrc = adapterSrc
    .replace(/const\s+OriginalParser\s*=\s*require\(['"]\.\/wat-parser\.js['"]\);/, '')
    .replace(/\bnew\s+OriginalParser\b/g, 'new Parser')
    .replace(/class\s+ParseTreeCollector\s*\{[\s\S]*?\n\}\s*\n/, `
function ptcCreate() {
  return { root: null, stack: [] };
}
function ptcStartNonterminal(c, name, pos) {
  var node = { type: name, children: [] };
  if (c.stack.length > 0) {
    c.stack[c.stack.length - 1].children.push(node);
  }
  c.stack.push(node);
}
function ptcEndNonterminal(c, name, pos) {
  if (c.stack.length === 0) return;
  var node = c.stack.pop();
  if (c.stack.length === 0) {
    c.root = node;
  }
}
function ptcAbortNonterminal(c, name, pos) {
  if (c.stack.length > 0) {
    var node = c.stack.pop();
    if (c.stack.length > 0) {
      var parent = c.stack[c.stack.length - 1];
      for (var i = parent.children.length - 1; i >= 0; i--) {
        if (parent.children[i] === node) {
          parent.children.splice(i, 1);
          break;
        }
      }
    }
  }
}
function ptcTerminal(c, type, text, pos) {
  if (c.stack.length > 0) {
    c.stack[c.stack.length - 1].children.push({ type: type, text: text });
  }
}
function ptcCheckpoint(c) {
  var slen = c.stack.length;
  var tlen = slen > 0 ? c.stack[slen - 1].children.length : 0;
  return (slen * 1048576) + tlen;
}
function ptcRestore(c, mark) {
  var m = mark | 0;
  var slen = (m / 1048576) | 0;
  var tlen = m % 1048576;
  while (c.stack.length > slen) {
    c.stack.pop();
  }
  if (slen > 0 && c.stack.length === slen) {
    var topNode = c.stack[slen - 1];
    while (topNode.children.length > tlen) {
      topNode.children.pop();
    }
  }
}
`)
    .replace(/new\s+ParseTreeCollector\(\)/g, 'ptcCreate()');
  adapterSrc = adapterSrc.replace(
    /for\s*\(\s*const\s*\{\s*node\s*,\s*len\s*\}\s*of\s*mark\s*\)\s*\{\s*node\.children\.length\s*=\s*len;\s*\}/,
    'for (let i = 0; i < mark.length; i++) { mark[i].node.children.length = mark[i].len; }'
  );

  const wasmMemoryMod = inlineModule(readAsm('wasm-memory.js'));
  const wasmFloatsMod = inlineModule(readAsm('wasm-floats.js'));
  const wasmStringsMod = inlineModule(readAsm('wasm-strings.js'));

  let watAsmSrc = readAsm('wat-assembler.js')
    .replace(/^'use strict';\s*\r?\n?/, '')
    .replace(/const\s+WATParser\s*=\s*require\(['"]\.\/wat-parser-adapter\.js['"]\);/, '')
    .replace(/const\s*\{\s*naturalAlignment\s*\}\s*=\s*require\(['"]\.\/wasm-memory\.js['"]\);/, '')
    .replace(/const\s*\{\s*encodeWatFloat\s*\}\s*=\s*require\(['"]\.\/wasm-floats\.js['"]\);/, '')
    .replace(/const\s*\{\s*decodeUTF8\s*,\s*decodeWatString:\s*decodeString\s*,\s*quoteWatBytes\s*\}\s*=\s*require\(['"]\.\/wasm-strings\.js['"]\);/, 'function decodeString(r) { return decodeWatString(r); }');
  watAsmSrc = stripExports(watAsmSrc)
    .replace(/\nif\s*\(\s*require\.main\s*===\s*module\s*\)\s*\{[\s\S]*$/, '')
    .replace(/function\s+encodeUTF8\s*\(\s*s\s*\)\s*\{[\s\S]*?\}/, 'function encodeUTF8(s) { return encodeUTF8Bytes(s); }');

  let bundle = [
    bufHelpers,
    watParserSrc,
    adapterSrc,
    wasmMemoryMod,
    wasmFloatsMod,
    wasmStringsMod,
    watAsmSrc,
    '\nfunction assembleWat(source) { var assembler = new WatAssembler(); return assembler.assemble(String(source)); }\n'
  ].join('\n');

  bundle = bundle
    .replace(/typeof\s+Buffer\s*!==\s*['"]undefined['"]/g, 'true')
    .replace(/\bBuffer\.from\b/g, 'bufFrom')
    .replace(/\bBuffer\.alloc\b/g, 'bufAlloc')
    .replace(/\bBuffer\.concat\b/g, 'bufConcat')
    .replace(/\bNumber\.parseInt\(/g, 'watParseInt(')
    .replace(/\bparseInt\(/g, 'watParseInt(')
    .replace(/\bMath\.floor\(/g, 'watFloor(')
    .replace(/\bMath\.trunc\(/g, 'watTrunc(')
    .replace(/\bMath\.log2\(/g, 'watLog2(')
    .replace(/\bMath\.pow\(/g, 'watPow(');

  fs.writeFileSync(outPath, bundle, 'utf8');
}

const bundleJs = path.join(OUT_DIR, 'maiawasm_bundle.js');
const bundleCpp = path.join(OUT_DIR, 'maiawasm_bundle.cpp');
const bundleC = path.join(OUT_DIR, 'maiawasm_bundle.c');
const bundleWat = path.join(OUT_DIR, 'maiawasm_bundle.wat');
const bundleWasm = path.join(DIST_DIR, 'maiawasm_bundle.wasm');

console.log('[1/6] Building bundle JS...');
buildBundleJs(bundleJs);

console.log('[2/6] Transpiling JS -> C++...');
execFileSync(
  process.execPath,
  [path.join(MAIAJS_DIR, 'compiler/ecmascript-compiler.js'), '--file', bundleJs, '--cpp-out', bundleCpp],
  { cwd: MAIAJS_DIR, stdio: 'inherit' }
);

console.log('[3/6] Transpiling C++ -> C...');
const cppStdout = execFileSync(
  process.execPath,
  [path.join(MAIACPP_DIR, 'compiler/cpp-compiler.js'), bundleCpp],
  { cwd: MAIACPP_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
);
fs.writeFileSync(bundleC, cppStdout.split(/\r?\n/).slice(2).join('\n'), 'utf8');

console.log('[4/6] Patching WASM runtime...');
execFileSync(
  process.execPath,
  [path.join(MAIAJS_DIR, 'tools/wasm/patch_bundle_c_runtime.js'), bundleC],
  { cwd: MAIAJS_DIR, stdio: 'inherit' }
);

console.log('[5/6] Compiling C -> WAT...');
const cToWatScript = `
const fs = require('fs');
const { compileSource } = require(${JSON.stringify(path.join(MAIAC_DIR, 'compiler/c-compiler.js'))});
const src = fs.readFileSync(${JSON.stringify(bundleC)}, 'utf8');
const r = compileSource(src, { validate: false, serializeParseTrees: false });
fs.writeFileSync(${JSON.stringify(bundleWat)}, r.wat, 'utf8');
`;
execFileSync(process.execPath, ['--max-old-space-size=8192', '-e', cToWatScript], {
  cwd: MAIAJS_DIR,
  stdio: 'inherit'
});

console.log('[6/6] Assembling WAT -> WASM...');
const watToWasmScript = `
const fs = require('fs');
const WatAssembler = require(${JSON.stringify(path.join(ASM_DIR, 'wat-assembler.js'))});
const wat = fs.readFileSync(${JSON.stringify(bundleWat)}, 'utf8');
const wasm = new WatAssembler().assemble(wat);
new WebAssembly.Module(wasm);
fs.writeFileSync(${JSON.stringify(bundleWasm)}, wasm);
fs.unlinkSync(${JSON.stringify(bundleWat)});
console.log('[build-wasm] Generated ' + ${JSON.stringify(bundleWasm)} + ' (' + wasm.length + ' bytes)');
`;
execFileSync(process.execPath, ['--max-old-space-size=4096', '-e', watToWasmScript], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});
