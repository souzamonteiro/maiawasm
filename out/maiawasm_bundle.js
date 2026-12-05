'use strict';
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

class Lexer {
  constructor(input) {
    this.input = input;
    this.position = 0;
    this.tokens = [];
    this.charClassDepth = 0;
    this.templateDepth = 0;
    this.templateBraceDepthStack = [];
    this.tokenPatterns = [    { type: 'TOKEN__28_', regex: /^\(/ },    { type: 'TOKEN_module', regex: /^module/ },    { type: 'TOKEN__29_', regex: /^\)/ },    { type: 'TOKEN_type', regex: /^type/ },    { type: 'TOKEN_rec', regex: /^rec/ },    { type: 'TOKEN_sub', regex: /^sub/ },    { type: 'TOKEN_final', regex: /^final/ },    { type: 'TOKEN_func', regex: /^func/ },    { type: 'TOKEN_struct', regex: /^struct/ },    { type: 'TOKEN_array', regex: /^array/ },    { type: 'TOKEN_field', regex: /^field/ },    { type: 'TOKEN_mut', regex: /^mut/ },    { type: 'TOKEN_i8', regex: /^i8/ },    { type: 'TOKEN_i16', regex: /^i16/ },    { type: 'TOKEN_tag', regex: /^tag/ },    { type: 'TOKEN_global', regex: /^global/ },    { type: 'TOKEN_memory', regex: /^memory/ },    { type: 'TOKEN_table', regex: /^table/ },    { type: 'TOKEN_local', regex: /^local/ },    { type: 'TOKEN_export', regex: /^export/ },    { type: 'TOKEN_import', regex: /^import/ },    { type: 'TOKEN_start', regex: /^start/ },    { type: 'TOKEN_data', regex: /^data/ },    { type: 'TOKEN_elem', regex: /^elem/ },    { type: 'TOKEN_declare', regex: /^declare/ },    { type: 'TOKEN_item', regex: /^item/ },    { type: 'TOKEN_offset', regex: /^offset/ },    { type: 'TOKEN_block', regex: /^block/ },    { type: 'TOKEN_loop', regex: /^loop/ },    { type: 'TOKEN_if', regex: /^if/ },    { type: 'TOKEN_then', regex: /^then/ },    { type: 'TOKEN_else', regex: /^else/ },    { type: 'TOKEN_try', regex: /^try/ },    { type: 'TOKEN_try_5F_table', regex: /^try_table/ },    { type: 'TOKEN_catch', regex: /^catch/ },    { type: 'TOKEN_catch_5F_ref', regex: /^catch_ref/ },    { type: 'TOKEN_catch_5F_all', regex: /^catch_all/ },    { type: 'TOKEN_catch_5F_all_5F_ref', regex: /^catch_all_ref/ },    { type: 'TOKEN_end', regex: /^end/ },    { type: 'TOKEN_nop', regex: /^nop/ },    { type: 'TOKEN_unreachable', regex: /^unreachable/ },    { type: 'TOKEN_drop', regex: /^drop/ },    { type: 'TOKEN_return', regex: /^return/ },    { type: 'TOKEN_throw_5F_ref', regex: /^throw_ref/ },    { type: 'TOKEN_select', regex: /^select/ },    { type: 'TOKEN_local_2E_get', regex: /^local\.get/ },    { type: 'TOKEN_local_2E_set', regex: /^local\.set/ },    { type: 'TOKEN_local_2E_tee', regex: /^local\.tee/ },    { type: 'TOKEN_global_2E_get', regex: /^global\.get/ },    { type: 'TOKEN_global_2E_set', regex: /^global\.set/ },    { type: 'TOKEN_table_2E_get', regex: /^table\.get/ },    { type: 'TOKEN_table_2E_set', regex: /^table\.set/ },    { type: 'TOKEN_table_2E_size', regex: /^table\.size/ },    { type: 'TOKEN_table_2E_grow', regex: /^table\.grow/ },    { type: 'TOKEN_table_2E_fill', regex: /^table\.fill/ },    { type: 'TOKEN_table_2E_copy', regex: /^table\.copy/ },    { type: 'TOKEN_table_2E_init', regex: /^table\.init/ },    { type: 'TOKEN_elem_2E_drop', regex: /^elem\.drop/ },    { type: 'TOKEN_memory_2E_size', regex: /^memory\.size/ },    { type: 'TOKEN_memory_2E_grow', regex: /^memory\.grow/ },    { type: 'TOKEN_memory_2E_fill', regex: /^memory\.fill/ },    { type: 'TOKEN_memory_2E_copy', regex: /^memory\.copy/ },    { type: 'TOKEN_memory_2E_init', regex: /^memory\.init/ },    { type: 'TOKEN_data_2E_drop', regex: /^data\.drop/ },    { type: 'TOKEN_ref_2E_null', regex: /^ref\.null/ },    { type: 'TOKEN_ref_2E_func', regex: /^ref\.func/ },    { type: 'TOKEN_ref_2E_is_5F_null', regex: /^ref\.is_null/ },    { type: 'TOKEN_ref_2E_as_5F_non_5F_null', regex: /^ref\.as_non_null/ },    { type: 'TOKEN_ref_2E_eq', regex: /^ref\.eq/ },    { type: 'TOKEN_ref_2E_test', regex: /^ref\.test/ },    { type: 'TOKEN_ref_2E_cast', regex: /^ref\.cast/ },    { type: 'TOKEN_struct_2E_new', regex: /^struct\.new/ },    { type: 'TOKEN_struct_2E_new_5F_default', regex: /^struct\.new_default/ },    { type: 'TOKEN_struct_2E_get', regex: /^struct\.get/ },    { type: 'TOKEN_struct_2E_get_5F_s', regex: /^struct\.get_s/ },    { type: 'TOKEN_struct_2E_get_5F_u', regex: /^struct\.get_u/ },    { type: 'TOKEN_struct_2E_set', regex: /^struct\.set/ },    { type: 'TOKEN_array_2E_new', regex: /^array\.new/ },    { type: 'TOKEN_array_2E_new_5F_default', regex: /^array\.new_default/ },    { type: 'TOKEN_array_2E_new_5F_fixed', regex: /^array\.new_fixed/ },    { type: 'TOKEN_array_2E_new_5F_data', regex: /^array\.new_data/ },    { type: 'TOKEN_array_2E_new_5F_elem', regex: /^array\.new_elem/ },    { type: 'TOKEN_array_2E_get', regex: /^array\.get/ },    { type: 'TOKEN_array_2E_get_5F_s', regex: /^array\.get_s/ },    { type: 'TOKEN_array_2E_get_5F_u', regex: /^array\.get_u/ },    { type: 'TOKEN_array_2E_set', regex: /^array\.set/ },    { type: 'TOKEN_array_2E_len', regex: /^array\.len/ },    { type: 'TOKEN_array_2E_fill', regex: /^array\.fill/ },    { type: 'TOKEN_array_2E_copy', regex: /^array\.copy/ },    { type: 'TOKEN_array_2E_init_5F_data', regex: /^array\.init_data/ },    { type: 'TOKEN_array_2E_init_5F_elem', regex: /^array\.init_elem/ },    { type: 'TOKEN_ref_2E_i31', regex: /^ref\.i31/ },    { type: 'TOKEN_i31_2E_get_5F_s', regex: /^i31\.get_s/ },    { type: 'TOKEN_i31_2E_get_5F_u', regex: /^i31\.get_u/ },    { type: 'TOKEN_any_2E_convert_5F_extern', regex: /^any\.convert_extern/ },    { type: 'TOKEN_extern_2E_convert_5F_any', regex: /^extern\.convert_any/ },    { type: 'TOKEN_call', regex: /^call/ },    { type: 'TOKEN_call_5F_ref', regex: /^call_ref/ },    { type: 'TOKEN_call_5F_indirect', regex: /^call_indirect/ },    { type: 'TOKEN_return_5F_call', regex: /^return_call/ },    { type: 'TOKEN_return_5F_call_5F_ref', regex: /^return_call_ref/ },    { type: 'TOKEN_return_5F_call_5F_indirect', regex: /^return_call_indirect/ },    { type: 'TOKEN_br', regex: /^br/ },    { type: 'TOKEN_br_5F_if', regex: /^br_if/ },    { type: 'TOKEN_br_5F_table', regex: /^br_table/ },    { type: 'TOKEN_br_5F_on_5F_null', regex: /^br_on_null/ },    { type: 'TOKEN_br_5F_on_5F_non_5F_null', regex: /^br_on_non_null/ },    { type: 'TOKEN_br_5F_on_5F_cast', regex: /^br_on_cast/ },    { type: 'TOKEN_br_5F_on_5F_cast_5F_fail', regex: /^br_on_cast_fail/ },    { type: 'TOKEN_throw', regex: /^throw/ },    { type: 'TOKEN_rethrow', regex: /^rethrow/ },    { type: 'TOKEN_f32_2E_const', regex: /^f32\.const/ },    { type: 'TOKEN_f64_2E_const', regex: /^f64\.const/ },    { type: 'TOKEN_i32_2E_load', regex: /^i32\.load/ },    { type: 'TOKEN_i64_2E_load', regex: /^i64\.load/ },    { type: 'TOKEN_f32_2E_load', regex: /^f32\.load/ },    { type: 'TOKEN_f64_2E_load', regex: /^f64\.load/ },    { type: 'TOKEN_i32_2E_load8_5F_s', regex: /^i32\.load8_s/ },    { type: 'TOKEN_i32_2E_load8_5F_u', regex: /^i32\.load8_u/ },    { type: 'TOKEN_i32_2E_load16_5F_s', regex: /^i32\.load16_s/ },    { type: 'TOKEN_i32_2E_load16_5F_u', regex: /^i32\.load16_u/ },    { type: 'TOKEN_i64_2E_load8_5F_s', regex: /^i64\.load8_s/ },    { type: 'TOKEN_i64_2E_load8_5F_u', regex: /^i64\.load8_u/ },    { type: 'TOKEN_i64_2E_load16_5F_s', regex: /^i64\.load16_s/ },    { type: 'TOKEN_i64_2E_load16_5F_u', regex: /^i64\.load16_u/ },    { type: 'TOKEN_i64_2E_load32_5F_s', regex: /^i64\.load32_s/ },    { type: 'TOKEN_i64_2E_load32_5F_u', regex: /^i64\.load32_u/ },    { type: 'TOKEN_i32_2E_store', regex: /^i32\.store/ },    { type: 'TOKEN_i64_2E_store', regex: /^i64\.store/ },    { type: 'TOKEN_f32_2E_store', regex: /^f32\.store/ },    { type: 'TOKEN_f64_2E_store', regex: /^f64\.store/ },    { type: 'TOKEN_i32_2E_store8', regex: /^i32\.store8/ },    { type: 'TOKEN_i32_2E_store16', regex: /^i32\.store16/ },    { type: 'TOKEN_i64_2E_store8', regex: /^i64\.store8/ },    { type: 'TOKEN_i64_2E_store16', regex: /^i64\.store16/ },    { type: 'TOKEN_i64_2E_store32', regex: /^i64\.store32/ },    { type: 'TOKEN_v128_2E_load', regex: /^v128\.load/ },    { type: 'TOKEN_v128_2E_store', regex: /^v128\.store/ },    { type: 'TOKEN_v128_2E_load8x8_5F_s', regex: /^v128\.load8x8_s/ },    { type: 'TOKEN_v128_2E_load8x8_5F_u', regex: /^v128\.load8x8_u/ },    { type: 'TOKEN_v128_2E_load16x4_5F_s', regex: /^v128\.load16x4_s/ },    { type: 'TOKEN_v128_2E_load16x4_5F_u', regex: /^v128\.load16x4_u/ },    { type: 'TOKEN_v128_2E_load32x2_5F_s', regex: /^v128\.load32x2_s/ },    { type: 'TOKEN_v128_2E_load32x2_5F_u', regex: /^v128\.load32x2_u/ },    { type: 'TOKEN_v128_2E_load8_5F_splat', regex: /^v128\.load8_splat/ },    { type: 'TOKEN_v128_2E_load16_5F_splat', regex: /^v128\.load16_splat/ },    { type: 'TOKEN_v128_2E_load32_5F_splat', regex: /^v128\.load32_splat/ },    { type: 'TOKEN_v128_2E_load64_5F_splat', regex: /^v128\.load64_splat/ },    { type: 'TOKEN_v128_2E_load32_5F_zero', regex: /^v128\.load32_zero/ },    { type: 'TOKEN_v128_2E_load64_5F_zero', regex: /^v128\.load64_zero/ },    { type: 'TOKEN_v128_2E_load8_5F_lane', regex: /^v128\.load8_lane/ },    { type: 'TOKEN_v128_2E_load16_5F_lane', regex: /^v128\.load16_lane/ },    { type: 'TOKEN_v128_2E_load32_5F_lane', regex: /^v128\.load32_lane/ },    { type: 'TOKEN_v128_2E_load64_5F_lane', regex: /^v128\.load64_lane/ },    { type: 'TOKEN_v128_2E_store8_5F_lane', regex: /^v128\.store8_lane/ },    { type: 'TOKEN_v128_2E_store16_5F_lane', regex: /^v128\.store16_lane/ },    { type: 'TOKEN_v128_2E_store32_5F_lane', regex: /^v128\.store32_lane/ },    { type: 'TOKEN_v128_2E_store64_5F_lane', regex: /^v128\.store64_lane/ },    { type: 'TOKEN_v128_2E_const', regex: /^v128\.const/ },    { type: 'TOKEN_i8x16_2E_shuffle', regex: /^i8x16\.shuffle/ },    { type: 'TOKEN_i8x16', regex: /^i8x16/ },    { type: 'TOKEN_i16x8', regex: /^i16x8/ },    { type: 'TOKEN_i32x4', regex: /^i32x4/ },    { type: 'TOKEN_i64x2', regex: /^i64x2/ },    { type: 'TOKEN_f32x4', regex: /^f32x4/ },    { type: 'TOKEN_f64x2', regex: /^f64x2/ },    { type: 'TOKEN_param', regex: /^param/ },    { type: 'TOKEN_result', regex: /^result/ },    { type: 'TOKEN_any', regex: /^any/ },    { type: 'TOKEN_eq', regex: /^eq/ },    { type: 'TOKEN_i31', regex: /^i31/ },    { type: 'TOKEN_none', regex: /^none/ },    { type: 'TOKEN_nofunc', regex: /^nofunc/ },    { type: 'TOKEN_exn', regex: /^exn/ },    { type: 'TOKEN_noexn', regex: /^noexn/ },    { type: 'TOKEN_extern', regex: /^extern/ },    { type: 'TOKEN_noextern', regex: /^noextern/ },    { type: 'TOKEN_funcref', regex: /^funcref/ },    { type: 'TOKEN_externref', regex: /^externref/ },    { type: 'TOKEN_exnref', regex: /^exnref/ },    { type: 'TOKEN_ref', regex: /^ref/ },    { type: 'TOKEN_null', regex: /^null/ },    { type: 'TOKEN_i32', regex: /^i32/ },    { type: 'TOKEN_i64', regex: /^i64/ },    { type: 'TOKEN_f32', regex: /^f32/ },    { type: 'TOKEN_f64', regex: /^f64/ },    { type: 'TOKEN_v128', regex: /^v128/ },    { type: 'TOKEN__5F_s', regex: /^_s/ },    { type: 'TOKEN__5F_u', regex: /^_u/ },    { type: 'TOKEN_offset_3D_', regex: /^offset=/ },    { type: 'TOKEN_align_3D_', regex: /^align=/ },    { type: 'skip', regex: /^(?:[\u0009\u000A\u000D\u0020]+|;;[^\n\r\u2028\u2029]*(?:\n|\r|\u2028|\u2029|$)|\(;[\s\S]*?;\))+/, skip: true },    { type: 'string', regex: /^"(?:(?:[\u0009]|[\u000a]|[\u000d]|[\u0020-\u0021]|[\u0023-\u005b]|[\u005d-\ud7ff]|[\ue000-\ufffd]|(?:[\ud800][\udc00-\udfff]|[\ud801-\udbfe][\udc00-\udfff]|[\udbff][\udc00-\udfff])|\\(?:[\u0000-\ud7ff]|[\ue000-\ufffd]|[\ud800][\udc00-\udfff]|[\ud801-\udbfe][\udc00-\udfff]|[\udbff][\udc00-\udfff])))*"/ },    { type: 'integer', regex: /^-(?:[0-9])+/ },    { type: 'nat', regex: /^(?:[0-9])+/ },    { type: 'float', regex: /^(?:(?:(?:\+|-))?(?:[0-9])+(?:(?:_(?:[0-9])+))*(?:\.(?:(?:[0-9])+(?:(?:_(?:[0-9])+))*)?)(?:(?:(?:e|E)(?:(?:\+|-))?(?:[0-9])+(?:(?:_(?:[0-9])+))*))?|(?:(?:\+|-))?(?:[0-9])+(?:(?:_(?:[0-9])+))*(?:(?:e|E)(?:(?:\+|-))?(?:[0-9])+(?:(?:_(?:[0-9])+))*)|(?:(?:\+|-))?0x(?:[0-9A-Fa-f])+(?:(?:_(?:[0-9A-Fa-f])+))*(?:(?:\.(?:(?:[0-9A-Fa-f])+(?:(?:_(?:[0-9A-Fa-f])+))*)?))?(?:(?:(?:p|P)(?:(?:\+|-))?(?:[0-9])+(?:(?:_(?:[0-9])+))*))?|(?:(?:\+|-))?inf|(?:(?:\+|-))?nan(?:(?::0x(?:[0-9A-Fa-f])+(?:(?:_(?:[0-9A-Fa-f])+))*))?)/ },    { type: 'sign', regex: /^(?:\+|-)/ },    { type: 'identifier', regex: /^\$[A-Za-z_](?:[A-Za-z0-9_])*/ },    { type: 'dottedName', regex: /^[A-Za-z_](?:[A-Za-z0-9_])*(?:(?:\.[A-Za-z_](?:[A-Za-z0-9_])*))+/ },    ];
    const buckets = [];
    for (let bi = 0; bi < 128; bi++) {
      const emptyBucket = [];
      buckets.push(emptyBucket);
    }
    for (let pi = 0; pi < this.tokenPatterns.length; pi++) {
      const pat = this.tokenPatterns[pi];
      const t = String(pat.type || '');
      if (t === 'skip') {
        buckets[32].push(pat); buckets[9].push(pat); buckets[10].push(pat); buckets[13].push(pat); buckets[59].push(pat); buckets[40].push(pat);
      } else if (t === 'string') {
        buckets[34].push(pat);
      } else if (t === 'integer') {
        buckets[45].push(pat);
      } else if (t === 'nat') {
        for (let c = 48; c <= 57; c++) buckets[c].push(pat);
      } else if (t === 'float') {
        for (let c = 48; c <= 57; c++) buckets[c].push(pat);
        buckets[43].push(pat); buckets[45].push(pat); buckets[105].push(pat); buckets[110].push(pat);
      } else if (t === 'sign') {
        buckets[43].push(pat); buckets[45].push(pat);
      } else if (t === 'identifier') {
        buckets[36].push(pat);
      } else if (t === 'dottedName') {
        for (let c = 65; c <= 90; c++) buckets[c].push(pat);
        for (let c = 97; c <= 122; c++) buckets[c].push(pat);
        buckets[95].push(pat);
      } else if (t === 'TOKEN__28_') {
        buckets[40].push(pat);
      } else if (t === 'TOKEN__29_') {
        buckets[41].push(pat);
      } else if (t === 'TOKEN__5F_s' || t === 'TOKEN__5F_u') {
        buckets[95].push(pat);
      } else if (t.startsWith('TOKEN_') && t.length > 6) {
        const fc = t.charCodeAt(6) | 0;
        if (fc >= 0 && fc < 128) buckets[fc].push(pat);
      } else {
        for (let c = 0; c < 128; c++) buckets[c].push(pat);
      }
    }
    this.firstCharBuckets = buckets;
    const kwMap = new Map();
    for (let pi = 0; pi < this.tokenPatterns.length; pi++) {
      const pat = this.tokenPatterns[pi];
      const t = String(pat.type || '');
      if (!t.startsWith('TOKEN_')) continue;
      if (t === 'TOKEN__28_' || t === 'TOKEN__29_' || t === 'TOKEN__5F_s' || t === 'TOKEN__5F_u' || t === 'TOKEN_offset_3D_' || t === 'TOKEN_align_3D_') continue;
      const kw = t.slice(6).replace(/_5F_/g, '_').replace(/_2E_/g, '.');
      kwMap.set(kw, t);
    }
    this.keywordMap = kwMap;
  }

  isTemplateSpanPattern(pos, kind) {
    // Deterministic scan to avoid regex escaping issues in generated code.
    if (this.input[pos] !== '}') return false;
    const BACKTICK = String.fromCharCode(96);
    const max = Math.min(this.input.length, pos + 256);
    let i = pos + 1;
    while (i < max) {
      const ch = this.input[i];
      const next = this.input[i + 1];

      if (ch === '\\') {
        i += 2;
        continue;
      }

      if (ch === '$' && next === '{') {
        return kind === 'TemplateMiddle';
      }

      if (ch === BACKTICK) {
        return kind === 'TemplateTail';
      }

      i++;
    }
    return false;
  }

  enterTemplateSpan() {
    this.templateDepth++;
    this.templateBraceDepthStack.push(0);
  }

  exitTemplateSpan() {
    if (this.templateDepth > 0) {
      this.templateDepth--;
    }
    if (this.templateBraceDepthStack.length > 0) {
      this.templateBraceDepthStack.pop();
    }
  }

  currentTemplateBraceDepth() {
    return this.templateBraceDepthStack.length === 0
      ? 0
      : this.templateBraceDepthStack[this.templateBraceDepthStack.length - 1];
  }

  incrementTemplateBraceDepth() {
    if (this.templateBraceDepthStack.length > 0) {
      this.templateBraceDepthStack[this.templateBraceDepthStack.length - 1] += 1;
    }
  }

  decrementTemplateBraceDepth() {
    const index = this.templateBraceDepthStack.length - 1;
    if (index >= 0 && this.templateBraceDepthStack[index] > 0) {
      this.templateBraceDepthStack[index] -= 1;
    }
  }
  
  tokenize() {
    const fullInput = String(this.input || '');
    const fullLen = fullInput.length | 0;
    if (fullLen <= 512) {
      this._tokenizeChunk(fullInput, 0);
      this.position = fullLen;
      this.tokens.push({ type: 'EOF', value: '', start: fullLen, end: fullLen });
      return this.tokens;
    }
    let lineStart = 0 | 0;
    while (lineStart < fullLen) {
      let nlPos = fullInput.indexOf('\n', lineStart) | 0;
      let lineEnd = (nlPos >= 0 ? nlPos : fullLen) | 0;
      let chunk = fullInput.slice(lineStart, lineEnd);
      if (chunk.indexOf('(;') >= 0 && chunk.indexOf(';)') < 0) {
        const closeBc = fullInput.indexOf(';)', lineStart) | 0;
        if (closeBc >= 0) {
          nlPos = fullInput.indexOf('\n', closeBc) | 0;
          lineEnd = (nlPos >= 0 ? nlPos : fullLen) | 0;
          chunk = fullInput.slice(lineStart, lineEnd);
        }
      }
      this._tokenizeChunk(chunk, lineStart);
      lineStart = (nlPos >= 0 ? (lineEnd + 1) : fullLen) | 0;
    }
    this.position = fullLen;
    this.tokens.push({ type: 'EOF', value: '', start: fullLen, end: fullLen });
    return this.tokens;
  }

  _tokenizeChunk(chunkInput, baseOffset) {
    const origInput = this.input;
    const input = String(chunkInput || '');
    this.input = input;
    this.position = 0;
    const base = baseOffset | 0;
    const len = input.length | 0;
    let pos = 0 | 0;
    while (pos < len) {
      const pos0 = pos | 0;
      const c0 = input.charCodeAt(pos0) | 0;
      if (c0 === 32 || c0 === 9 || c0 === 10 || c0 === 13) {
        let p = (pos0 + 1) | 0;
        while (p < len) {
          const cp = input.charCodeAt(p) | 0;
          if (cp !== 32 && cp !== 9 && cp !== 10 && cp !== 13) break;
          p = (p + 1) | 0;
        }
        pos = p;
        continue;
      }
      if (c0 === 40 && (pos0 + 1 >= len || (input.charCodeAt(pos0 + 1) | 0) !== 59)) {
        const tokOpen = { type: 'TOKEN__28_', value: '(', start: (base + pos0) | 0, end: (base + pos0 + 1) | 0 };
        this.tokens.push(tokOpen);
        pos = (pos0 + 1) | 0;
        continue;
      }
      if (c0 === 41) {
        const tokClose = { type: 'TOKEN__29_', value: ')', start: (base + pos0) | 0, end: (base + pos0 + 1) | 0 };
        this.tokens.push(tokClose);
        pos = (pos0 + 1) | 0;
        continue;
      }
      if (c0 === 36 && pos0 + 1 < len) {
        const c1 = input.charCodeAt(pos0 + 1) | 0;
        if ((c1 >= 65 && c1 <= 90) || (c1 >= 97 && c1 <= 122) || c1 === 95) {
          let p = (pos0 + 2) | 0;
          while (p < len) {
            const cp = input.charCodeAt(p) | 0;
            if (!((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122) || (cp >= 48 && cp <= 57) || cp === 95)) break;
            p = (p + 1) | 0;
          }
          const tokIdent = { type: 'identifier', value: input.slice(pos0, p), start: (base + pos0) | 0, end: (base + p) | 0 };
          this.tokens.push(tokIdent);
          pos = p;
          continue;
        }
      }
      if (c0 === 59 && pos0 + 1 < len && (input.charCodeAt(pos0 + 1) | 0) === 59) {
        let p = (pos0 + 2) | 0;
        while (p < len) {
          const cp = input.charCodeAt(p) | 0;
          if (cp === 10 || cp === 13 || cp === 0x2028 || cp === 0x2029) { p = (p + 1) | 0; break; }
          p = (p + 1) | 0;
        }
        pos = p;
        continue;
      }
      if (c0 >= 48 && c0 <= 57) {
        let p = (pos0 + 1) | 0;
        while (p < len) {
          const cp = input.charCodeAt(p) | 0;
          if (cp < 48 || cp > 57) break;
          p = (p + 1) | 0;
        }
        const nextC = p < len ? (input.charCodeAt(p) | 0) : 32;
        if (nextC === 32 || nextC === 9 || nextC === 10 || nextC === 13 || nextC === 41 || nextC === 40 || nextC === 59) {
          const tokNat = { type: 'nat', value: input.slice(pos0, p), start: (base + pos0) | 0, end: (base + p) | 0 };
          this.tokens.push(tokNat);
          pos = p;
          continue;
        }
      }
      if (c0 === 45 && pos0 + 1 < len) {
        const c1 = input.charCodeAt(pos0 + 1) | 0;
        if (c1 >= 48 && c1 <= 57) {
          let p = (pos0 + 2) | 0;
          while (p < len) {
            const cp = input.charCodeAt(p) | 0;
            if (cp < 48 || cp > 57) break;
            p = (p + 1) | 0;
          }
          const nextC = p < len ? (input.charCodeAt(p) | 0) : 32;
          if (nextC === 32 || nextC === 9 || nextC === 10 || nextC === 13 || nextC === 41 || nextC === 40 || nextC === 59) {
            const tokInt = { type: 'integer', value: input.slice(pos0, p), start: (base + pos0) | 0, end: (base + p) | 0 };
            this.tokens.push(tokInt);
            pos = p;
            continue;
          }
        }
      }
      if ((c0 >= 97 && c0 <= 122) || (c0 >= 65 && c0 <= 90)) {
        let p = (pos0 + 1) | 0;
        while (p < len) {
          const cp = input.charCodeAt(p) | 0;
          if (!((cp >= 97 && cp <= 122) || (cp >= 65 && cp <= 90) || (cp >= 48 && cp <= 57) || cp === 95 || cp === 46)) break;
          p = (p + 1) | 0;
        }
        const nextC = p < len ? (input.charCodeAt(p) | 0) : 32;
        if (nextC === 32 || nextC === 9 || nextC === 10 || nextC === 13 || nextC === 41 || nextC === 40 || nextC === 59) {
          const word = input.slice(pos0, p);
          const kwType = this.keywordMap ? this.keywordMap.get(word) : null;
          if (kwType) {
            const tokKw = { type: kwType, value: word, start: (base + pos0) | 0, end: (base + p) | 0 };
            this.tokens.push(tokKw);
            pos = p;
            continue;
          }
        }
      }
      this.position = pos;
      let bestPattern = null;
      let bestMatch = null;
      const candidates = [];
      const remainingLen = this.input.length - this.position;
      let windowSize = remainingLen < 4096 ? remainingLen : 4096;
      const startCh = this.input[this.position];
      if (startCh === '"' || startCh === "'" || startCh === String.fromCharCode(96)) {
        let j = this.position + 1;
        while (j < this.input.length) {
          const c = this.input[j];
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === startCh) {
            j++;
            break;
          }
          j++;
        }
        const needed = j - this.position;
        if (needed > windowSize) {
          windowSize = needed < remainingLen ? needed : remainingLen;
        }
      } else if (startCh === '/') {
        if (this.input[this.position + 1] === '*') {
          const closeComment = this.input.indexOf('*/', this.position + 2);
          const needed = closeComment >= 0 ? (closeComment + 2 - this.position) : remainingLen;
          if (needed > windowSize) {
            windowSize = needed < remainingLen ? needed : remainingLen;
          }
        } else if (this.input[this.position + 1] !== '/') {
          const nlPos = this.input.indexOf('\n', this.position + 1);
          const needed = nlPos >= 0 ? (nlPos + 1 - this.position) : remainingLen;
          if (needed > windowSize) {
            windowSize = needed < remainingLen ? needed : remainingLen;
          }
        }
      }

      const isGenericNameType = (type) => (
        type === 'Name' || type === 'NameChar' || type === 'NameStartChar'
      );

      const firstCode = input.charCodeAt(this.position) | 0;
      const buckets = this.firstCharBuckets;
      const patternsToTry = (firstCode >= 0 && firstCode < 128 && buckets)
        ? buckets[firstCode]
        : this.tokenPatterns;

      while (true) {
        let remainingInput = this.input.substring(this.position, this.position + windowSize);
        bestPattern = null;
        bestMatch = null;
        candidates.length = 0;

        for (const pattern of patternsToTry) {
          // Template spans are synthesized only when a closing brace ends the
          // active interpolation. Their raw patterns must not consume ordinary
          // braces from nested expressions.
          if (pattern.type === 'TemplateMiddle' || pattern.type === 'TemplateTail') {
            continue;
          }

          const regex = pattern.regex;
          let match = remainingInput.match(regex);
          while (match && match.index === 0 && match[0].length === windowSize && this.position + windowSize < this.input.length) {
            const nextWindowSize = windowSize * 2;
            windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
            remainingInput = this.input.substring(this.position, this.position + windowSize);
            match = remainingInput.match(regex);
          }

          if (match && match.index === 0 && match[0].length > 0) {
            let effectivePattern = pattern;
            let effectiveMatch = match;
            // When parsing template expressions, disambiguate closing brace as template span boundary.
            if (this.templateDepth > 0
              && pattern.type === 'TOKEN__7D_'
              && this.currentTemplateBraceDepth() === 0) {
              if (this.isTemplateSpanPattern(this.position, 'TemplateMiddle')) {
                const templateMiddle = this.tokenPatterns.find((candidate) => candidate.type === 'TemplateMiddle');
                let templateMatch = templateMiddle
                  ? remainingInput.match(templateMiddle.regex)
                  : null;
                while (templateMatch && templateMatch.index === 0 && templateMatch[0].length === windowSize && this.position + windowSize < this.input.length) {
                  const nextWindowSize = windowSize * 2;
                  windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
                  remainingInput = this.input.substring(this.position, this.position + windowSize);
                  templateMatch = remainingInput.match(templateMiddle.regex);
                }
                if (templateMatch && templateMatch.index === 0 && templateMatch[0].length > 0) {
                  effectivePattern = templateMiddle;
                  effectiveMatch = templateMatch;
                }
              } else if (this.isTemplateSpanPattern(this.position, 'TemplateTail')) {
                const templateTail = this.tokenPatterns.find((candidate) => candidate.type === 'TemplateTail');
                let templateMatch = templateTail
                  ? remainingInput.match(templateTail.regex)
                  : null;
                while (templateMatch && templateMatch.index === 0 && templateMatch[0].length === windowSize && this.position + windowSize < this.input.length) {
                  const nextWindowSize = windowSize * 2;
                  windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
                  remainingInput = this.input.substring(this.position, this.position + windowSize);
                  templateMatch = remainingInput.match(templateTail.regex);
                }
                if (templateMatch && templateMatch.index === 0 && templateMatch[0].length > 0) {
                  effectivePattern = templateTail;
                  effectiveMatch = templateMatch;
                }
              }
            }

            candidates.push({ pattern: effectivePattern, match: effectiveMatch });
            if (!bestMatch
                || effectiveMatch[0].length > bestMatch[0].length
                || (effectiveMatch[0].length === bestMatch[0].length && effectivePattern.skip && !bestPattern.skip)
                || (effectiveMatch[0].length === bestMatch[0].length
                    && bestPattern
                    && isGenericNameType(bestPattern.type)
                    && !isGenericNameType(effectivePattern.type))) {
              bestPattern = effectivePattern;
              bestMatch = effectiveMatch;
            }
          }
        }

        if (bestMatch || windowSize >= remainingLen) {
          break;
        }
        const nextWindowSize = windowSize * 2;
        windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
      }

      // Inside character classes, prefer Char/CharCode/CharRange-like tokens
      // over generic global terminals such as '?>' that can overmatch.
      if (this.charClassDepth > 0 && candidates.length > 0) {
        const preferredTypes = new Set(['CharCodeRange', 'CharRange', 'CharCode', 'Char', 'TOKEN__5D_']);
        const preferred = candidates.filter(c => preferredTypes.has(c.pattern.type));
        if (preferred.length > 0) {
          let localBest = preferred[0];
          for (const c of preferred) {
            if (c.match[0].length > localBest.match[0].length) {
              localBest = c;
            }
          }
          bestPattern = localBest.pattern;
          bestMatch = localBest.match;
        }
      }

      // If current input starts with whitespace and a skip token is available,
      // prefer skipping whitespace first instead of consuming it as grammar data.
      if (candidates.length > 0 && /^\s/.test(this.input.substring(this.position, this.position + 1))) {
        const skipCandidates = candidates.filter(c => c.pattern.skip);
        if (skipCandidates.length > 0) {
          let localBest = skipCandidates[0];
          for (const c of skipCandidates) {
            if (c.match[0].length > localBest.match[0].length) {
              localBest = c;
            }
          }
          bestPattern = localBest.pattern;
          bestMatch = localBest.match;
        }
      }

      if (!bestMatch) {
        throw new Error(`Unexpected character at position ${this.position}: '${this.input[this.position]}'`);
      }

      if (!bestPattern.skip) {
        const matchedToken = {
          type: bestPattern.type,
          value: bestMatch[0],
          start: (base + this.position) | 0,
          end: (base + this.position + bestMatch[0].length) | 0
        };
        this.tokens.push(matchedToken);

        if (bestPattern.type === 'TOKEN__5B_' || bestPattern.type === 'TOKEN__5B__5E_') {
          this.charClassDepth++;
        } else if (bestPattern.type === 'TOKEN__5D_' && this.charClassDepth > 0) {
          this.charClassDepth--;
        } else if (bestPattern.type === 'TOKEN__7B_' && this.templateDepth > 0) {
          this.incrementTemplateBraceDepth();
        } else if (bestPattern.type === 'TOKEN__7D_' && this.templateDepth > 0) {
          this.decrementTemplateBraceDepth();
        } else if (bestPattern.type === 'TemplateHead') {
          this.enterTemplateSpan();
        } else if (bestPattern.type === 'TemplateTail') {
          this.exitTemplateSpan();
        }
      }

      this.position += bestMatch[0].length;
      pos = this.position | 0;
    }
    this.input = origInput;
  }
}

class Parser {
  constructor(input, eventHandler = null) {
    this.lexer = new Lexer(input);
    this.tokens = this.lexer.tokenize();
    this.position = 0;
    this.errors = [];
    this._lastError = null;
    this.eventHandler = eventHandler;
    this.failureMemo = new Set();
    this.successMemo = new Map();
    this._canMemoSuccess = !eventHandler || typeof eventHandler.appendNode === 'function';
  }
  
  peek(offset = 0) {
    return this.tokens[this.position + offset];
  }
  
  consume(expectedType) {
    const token = this.peek();
    if (!token || token.type !== expectedType) {
      const errObj = {
        expected: expectedType,
        found: token ? token.type : 'EOF',
        position: this.position
      };
      this._lastError = errObj;
      if (this.errors.length === 0 || this.position >= this.errors[this.errors.length - 1].position) {
        this.errors.length = 0;
        this.errors.push(errObj);
      }
      return false;
    }
    if (this.eventHandler && true) {
      ptcTerminal(this.eventHandler, expectedType, token.value, this.position);
    }
    this.position++;
    return true;
  }
  
  match(expectedType) {
    const token = this.peek();
    if (token && token.type === expectedType) {
      if (this.eventHandler && true) {
        ptcTerminal(this.eventHandler, expectedType, token.value, this.position);
      }
      this.position++;
      return true;
    }
    return false;
  }

  consumeContextual(expectedType) {
    const token = this.peek();
    if (token && token.type === expectedType) {
      return this.consume(expectedType);
    }

    const pattern = this.lexer.tokenPatterns.find((candidate) => candidate.type === expectedType);
    const match = pattern && token ? token.value.match(pattern.regex) : null;
    if (!match || match.index !== 0 || match[0].length !== token.value.length) {
      const errObj = {
        expected: expectedType,
        found: token ? token.type : 'EOF',
        position: this.position
      };
      this._lastError = errObj;
      if (this.errors.length === 0 || this.position >= this.errors[this.errors.length - 1].position) {
        this.errors.length = 0;
        this.errors.push(errObj);
      }
      return false;
    }

    if (this.eventHandler && true) {
      ptcTerminal(this.eventHandler, token.type, token.value, this.position);
    }
    this.position++;
    return true;
  }

  markEventState() {
    if (this.eventHandler && true) {
      return ptcCheckpoint(this.eventHandler);
    }
    return null;
  }

  restoreEventState(mark) {
    if (mark !== null && this.eventHandler && true) {
      ptcRestore(this.eventHandler, mark);
    }
  }
  
  getErrorMessage() {
    if (this.errors.length === 0) return 'No errors';
    const err = this.errors[0];
    return `Syntax error: expected ${err.expected}, got ${err.found}`;
  }
  parse() {
    if (!this.parsewat()) {
      const err = this._lastError || this.errors[this.errors.length - 1];
      throw new Error(err ? `Expected '${err.expected}', got '${err.found}'` : this.getErrorMessage());
    }
    const next = this.peek();
    if (!next && this.position === this.tokens.length) {
      return undefined;
    }
    if (!next || next.type !== 'EOF') {
      throw new Error(`Unexpected token at end: ${next ? next.type : 'EOF(consumed)'}`);
    }
    return undefined;
  }
  parsewat() {
    const __memoStart = this.position;
    const __memoKey = 'wat@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'wat', this.position);
    }
    const __ok = this._parsewatBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'wat', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'wat', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsewatBody() {
    if (!this.parsewatBody()) { return false; }

    return true;
  }
  parsewatBody() {
    const __memoStart = this.position;
    const __memoKey = 'watBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'watBody', this.position);
    }
    const __ok = this._parsewatBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'watBody', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'watBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsewatBodyBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsemodule()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('eof')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsemodule() {
    const __memoStart = this.position;
    const __memoKey = 'module@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'module', this.position);
    }
    const __ok = this._parsemoduleBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'module', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'module', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_module')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsemoduleField()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsemoduleField() {
    const __memoStart = this.position;
    const __memoKey = 'moduleField@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'moduleField', this.position);
    }
    const __ok = this._parsemoduleFieldBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'moduleField', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'moduleField', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleFieldBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsetypeDef()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parserecDef()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parseimportDef()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parsetagDef()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseglobalDef()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.parsememDef()) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.parsetableDef()) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.parsefuncDef()) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.parsedataDef()) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.parseelemDef()) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.parsestartDef()) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.parseexportDef()) { _ok_12 = false; }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetypeDef() {
    const __memoStart = this.position;
    const __memoKey = 'typeDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'typeDef', this.position);
    }
    const __ok = this._parsetypeDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'typeDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'typeDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetypeDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_type')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parserectype()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parserecDef() {
    const __memoStart = this.position;
    const __memoKey = 'recDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'recDef', this.position);
    }
    const __ok = this._parserecDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'recDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'recDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parserecDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_rec')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsetypeDef()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parserectype() {
    const __memoStart = this.position;
    const __memoKey = 'rectype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'rectype', this.position);
    }
    const __ok = this._parserectypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'rectype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'rectype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parserectypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_rec')) { _ok_1 = false; }
      }
      if (_ok_1) {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsesubtype()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        _ok_1 = false;
      }
    }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsesubtype()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesubtype() {
    const __memoStart = this.position;
    const __memoKey = 'subtype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'subtype', this.position);
    }
    const __ok = this._parsesubtypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'subtype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'subtype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesubtypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_sub')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing final
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsefinal()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsesupertype()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
    if (!this.parsecomptype()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsecomptype()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsefinal() {
    const __memoStart = this.position;
    const __memoKey = 'final@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'final', this.position);
    }
    const __ok = this._parsefinalBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'final', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'final', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefinalBody() {
    if (!this.consume('TOKEN_final')) { return false; }

    return true;
  }
  parsesupertype() {
    const __memoStart = this.position;
    const __memoKey = 'supertype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'supertype', this.position);
    }
    const __ok = this._parsesupertypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'supertype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'supertype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesupertypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsetypeidx()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsetypeuse()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecomptype() {
    const __memoStart = this.position;
    const __memoKey = 'comptype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'comptype', this.position);
    }
    const __ok = this._parsecomptypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'comptype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'comptype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecomptypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsefuncType()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsestructType()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsearrayType()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsefuncType() {
    const __memoStart = this.position;
    const __memoKey = 'funcType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'funcType', this.position);
    }
    const __ok = this._parsefuncTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'funcType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'funcType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefuncTypeBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_func')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseparamDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseresultDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsestructType() {
    const __memoStart = this.position;
    const __memoKey = 'structType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'structType', this.position);
    }
    const __ok = this._parsestructTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'structType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'structType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsestructTypeBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_struct')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsefieldDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsearrayType() {
    const __memoStart = this.position;
    const __memoKey = 'arrayType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'arrayType', this.position);
    }
    const __ok = this._parsearrayTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'arrayType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'arrayType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrayTypeBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_array')) { return false; }
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_1 = true;
    if (!this.parsefieldDecl()) { _ok_1 = false; }
        if (_ok_1) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.parsefieldType()) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { return false; }
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsefieldDecl() {
    const __memoStart = this.position;
    const __memoKey = 'fieldDecl@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'fieldDecl', this.position);
    }
    const __ok = this._parsefieldDeclBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'fieldDecl', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'fieldDecl', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefieldDeclBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_field')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parsefieldType()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsefieldType() {
    const __memoStart = this.position;
    const __memoKey = 'fieldType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'fieldType', this.position);
    }
    const __ok = this._parsefieldTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'fieldType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'fieldType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefieldTypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_mut')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsestoragetype()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsestoragetype()) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing mutField
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsemutField()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsemutField() {
    const __memoStart = this.position;
    const __memoKey = 'mutField@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'mutField', this.position);
    }
    const __ok = this._parsemutFieldBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'mutField', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'mutField', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemutFieldBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_mut')) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsestoragetype() {
    const __memoStart = this.position;
    const __memoKey = 'storagetype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'storagetype', this.position);
    }
    const __ok = this._parsestoragetypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'storagetype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'storagetype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsestoragetypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsevalueType()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsepackType()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsepackType() {
    const __memoStart = this.position;
    const __memoKey = 'packType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'packType', this.position);
    }
    const __ok = this._parsepackTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'packType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'packType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepackTypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i8')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i16')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetagDef() {
    const __memoStart = this.position;
    const __memoKey = 'tagDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tagDef', this.position);
    }
    const __ok = this._parsetagDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tagDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tagDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetagDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_tag')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.parsetagType()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsetagType() {
    const __memoStart = this.position;
    const __memoKey = 'tagType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tagType', this.position);
    }
    const __ok = this._parsetagTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tagType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tagType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetagTypeBody() {
    if (!this.parsetypeuse()) { return false; }

    return true;
  }
  parseglobalDef() {
    const __memoStart = this.position;
    const __memoKey = 'globalDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'globalDef', this.position);
    }
    const __ok = this._parseglobalDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'globalDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'globalDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseglobalDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_global')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.parseglobalType()) { return false; }
    if (!this.parseexpr()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseglobalType() {
    const __memoStart = this.position;
    const __memoKey = 'globalType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'globalType', this.position);
    }
    const __ok = this._parseglobalTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'globalType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'globalType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseglobalTypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsevalueType()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_mut')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsevalueType()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememDef() {
    const __memoStart = this.position;
    const __memoKey = 'memDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memDef', this.position);
    }
    const __ok = this._parsememDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_memory')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.parselimits()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsetableDef() {
    const __memoStart = this.position;
    const __memoKey = 'tableDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tableDef', this.position);
    }
    const __ok = this._parsetableDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tableDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tableDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetableDefBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_table')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
    if (!this.parselimits()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsereftype()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_table')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
    if (!this.parselimits()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsereftype()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsetableExpr()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetableExpr() {
    const __memoStart = this.position;
    const __memoKey = 'tableExpr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tableExpr', this.position);
    }
    const __ok = this._parsetableExprBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tableExpr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tableExpr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetableExprBody() {
    if (!this.parseexpr()) { return false; }

    return true;
  }
  parsefuncDef() {
    const __memoStart = this.position;
    const __memoKey = 'funcDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'funcDef', this.position);
    }
    const __ok = this._parsefuncDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'funcDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'funcDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefuncDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_func')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinlineExport()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    // Optional: try parsing typeuse
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsetypeuse()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselocalDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.parseexpr()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parselocalDecl() {
    const __memoStart = this.position;
    const __memoKey = 'localDecl@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'localDecl', this.position);
    }
    const __ok = this._parselocalDeclBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'localDecl', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'localDecl', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselocalDeclBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_local')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.parsevalueType()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_local')) { _ok_2 = false; }
      }
      if (_ok_2) {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsevalueType()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        _ok_2 = false;
      }
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseinlineExport() {
    const __memoStart = this.position;
    const __memoKey = 'inlineExport@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'inlineExport', this.position);
    }
    const __ok = this._parseinlineExportBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'inlineExport', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'inlineExport', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseinlineExportBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_export')) { return false; }
    if (!this.consume('string')) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseimportDef() {
    const __memoStart = this.position;
    const __memoKey = 'importDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'importDef', this.position);
    }
    const __ok = this._parseimportDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'importDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'importDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_import')) { return false; }
    if (!this.consume('string')) { return false; }
    if (!this.consume('string')) { return false; }
    if (!this.parseimportDesc()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseimportDesc() {
    const __memoStart = this.position;
    const __memoKey = 'importDesc@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'importDesc', this.position);
    }
    const __ok = this._parseimportDescBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'importDesc', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'importDesc', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportDescBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_func')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    // Optional: try parsing typeuse
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsetypeuse()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_table')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.parselimits()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsereftype()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_memory')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.parselimits()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN_global')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.parseglobalType()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN__28_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN_tag')) { _ok_5 = false; }
      }
      if (_ok_5) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_5) {
    if (!this.parsetagType()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__29_')) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseexportDef() {
    const __memoStart = this.position;
    const __memoKey = 'exportDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'exportDef', this.position);
    }
    const __ok = this._parseexportDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'exportDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'exportDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_export')) { return false; }
    if (!this.consume('string')) { return false; }
    if (!this.parseexportDesc()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseexportDesc() {
    const __memoStart = this.position;
    const __memoKey = 'exportDesc@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'exportDesc', this.position);
    }
    const __ok = this._parseexportDescBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'exportDesc', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'exportDesc', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportDescBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_func')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseindex()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_table')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseindex()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_memory')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parseindex()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN_global')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parseindex()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN__28_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN_tag')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parseindex()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__29_')) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsestartDef() {
    const __memoStart = this.position;
    const __memoKey = 'startDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'startDef', this.position);
    }
    const __ok = this._parsestartDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'startDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'startDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsestartDefBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_start')) { return false; }
    if (!this.parseindex()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsedataDef() {
    const __memoStart = this.position;
    const __memoKey = 'dataDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'dataDef', this.position);
    }
    const __ok = this._parsedataDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'dataDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'dataDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsedataDefBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_data')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.parsedatastring()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_data')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.parsememUse()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseoffset()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsedatastring()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_data')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.parseoffset()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsedatastring()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsedatastring() {
    const __memoStart = this.position;
    const __memoKey = 'datastring@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'datastring', this.position);
    }
    const __ok = this._parsedatastringBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'datastring', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'datastring', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsedatastringBody() {
    if (!this.consume('string')) { return false; } else { while (this.match('string')) { /* one or more */ } }

    return true;
  }
  parseelemDef() {
    const __memoStart = this.position;
    const __memoKey = 'elemDef@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'elemDef', this.position);
    }
    const __ok = this._parseelemDefBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'elemDef', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'elemDef', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelemDefBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_elem')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.parseelemList()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_elem')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.parsetableUse()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseoffset()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseelemList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_elem')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.parseoffset()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parseelemList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN_elem')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN_declare')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parseelemList()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseelemList() {
    const __memoStart = this.position;
    const __memoKey = 'elemList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'elemList', this.position);
    }
    const __ok = this._parseelemListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'elemList', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'elemList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelemListBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsereftype()) { _ok_1 = false; }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseelemExpr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_func')) { _ok_2 = false; }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsefuncidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseelemExpr() {
    const __memoStart = this.position;
    const __memoKey = 'elemExpr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'elemExpr', this.position);
    }
    const __ok = this._parseelemExprBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'elemExpr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'elemExpr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelemExprBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_item')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseexpr()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseinstr()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememUse() {
    const __memoStart = this.position;
    const __memoKey = 'memUse@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memUse', this.position);
    }
    const __ok = this._parsememUseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memUse', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memUse', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememUseBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_memory')) { return false; }
    if (!this.parsememidx()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parsetableUse() {
    const __memoStart = this.position;
    const __memoKey = 'tableUse@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tableUse', this.position);
    }
    const __ok = this._parsetableUseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tableUse', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tableUse', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetableUseBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_table')) { return false; }
    if (!this.parsetableidx()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseoffset() {
    const __memoStart = this.position;
    const __memoKey = 'offset@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'offset', this.position);
    }
    const __ok = this._parseoffsetBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'offset', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'offset', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseoffsetBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_offset')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseexpr()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseexpr()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseinstr() {
    const __memoStart = this.position;
    const __memoKey = 'instr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'instr', this.position);
    }
    const __ok = this._parseinstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'instr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'instr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseinstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsefoldedInstr()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseseqInstr()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsefoldedInstr() {
    const __memoStart = this.position;
    const __memoKey = 'foldedInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'foldedInstr', this.position);
    }
    const __ok = this._parsefoldedInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'foldedInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'foldedInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefoldedInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_block')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_loop')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_if')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_3) {
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN_then')) { _ok_4 = false; }
      }
      if (_ok_4) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN__28_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN_else')) { _ok_5 = false; }
      }
      if (_ok_5) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__29_')) { _ok_5 = false; }
      }
      if (!_ok_5) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
      }
      if (!_ok_4) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN__28_')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.consume('TOKEN_try')) { _ok_6 = false; }
      }
      if (_ok_6) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_6) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselegacyCatchClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__29_')) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN__28_')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.consume('TOKEN_try_5F_table')) { _ok_7 = false; }
      }
      if (_ok_7) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_7) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_7) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsecatchClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_7) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__29_')) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN__28_')) { _ok_8 = false; }
      if (_ok_8) {
    if (!this.parsenonBlockInstr()) { _ok_8 = false; }
      }
      if (_ok_8) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_8) {
    if (!this.consume('TOKEN__29_')) { _ok_8 = false; }
      }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecatchClause() {
    const __memoStart = this.position;
    const __memoKey = 'catchClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'catchClause', this.position);
    }
    const __ok = this._parsecatchClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'catchClause', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'catchClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecatchClauseBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_catch')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsetagidx()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parselabelidx()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_catch_5F_ref')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsetagidx()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parselabelidx()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN_catch_5F_all')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselabelidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN_catch_5F_all_5F_ref')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parselabelidx()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parselegacyCatchClause() {
    const __memoStart = this.position;
    const __memoKey = 'legacyCatchClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'legacyCatchClause', this.position);
    }
    const __ok = this._parselegacyCatchClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'legacyCatchClause', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'legacyCatchClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselegacyCatchClauseBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_catch')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsetagidx()) { _ok_1 = false; }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_catch_5F_all')) { _ok_2 = false; }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseseqInstr() {
    const __memoStart = this.position;
    const __memoKey = 'seqInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'seqInstr', this.position);
    }
    const __ok = this._parseseqInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'seqInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'seqInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseseqInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsenonBlockInstr()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_block')) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN_end')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_loop')) { _ok_3 = false; }
      if (_ok_3) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN_end')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_if')) { _ok_4 = false; }
      if (_ok_4) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_4) {
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_else')) { _ok_5 = false; }
      if (_ok_5) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_5) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (!_ok_5) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN_end')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_try')) { _ok_6 = false; }
      if (_ok_6) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_6) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselegacyCatchClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN_end')) { _ok_6 = false; }
      }
      if (_ok_6) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_try_5F_table')) { _ok_7 = false; }
      if (_ok_7) {
    // Optional: try parsing label
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parselabel()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_7) {
    // Optional: try parsing blockType
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseblockType()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_7) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsecatchClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_7) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN_end')) { _ok_7 = false; }
      }
      if (_ok_7) {
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsenonBlockInstr() {
    const __memoStart = this.position;
    const __memoKey = 'nonBlockInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'nonBlockInstr', this.position);
    }
    const __ok = this._parsenonBlockInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'nonBlockInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'nonBlockInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenonBlockInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_nop')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_unreachable')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_drop')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_return')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_throw_5F_ref')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_select')) { _ok_6 = false; }
      if (_ok_6) {
    // Optional: try parsing resultTypes
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseresultTypes()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.parsefloatConstInstr()) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.parsememoryAccessInstr()) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.parsesimdLikeInstr()) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.parsenumericLikeInstr()) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.parsememLikeInstr()) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.consume('TOKEN_local_2E_get')) { _ok_12 = false; }
      if (_ok_12) {
    if (!this.parseindex()) { _ok_12 = false; }
      }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.consume('TOKEN_local_2E_set')) { _ok_13 = false; }
      if (_ok_13) {
    if (!this.parseindex()) { _ok_13 = false; }
      }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_14 = true;
    if (!this.consume('TOKEN_local_2E_tee')) { _ok_14 = false; }
      if (_ok_14) {
    if (!this.parseindex()) { _ok_14 = false; }
      }
      if (_ok_14) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_15 = true;
    if (!this.consume('TOKEN_global_2E_get')) { _ok_15 = false; }
      if (_ok_15) {
    if (!this.parseindex()) { _ok_15 = false; }
      }
      if (_ok_15) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_16 = true;
    if (!this.consume('TOKEN_global_2E_set')) { _ok_16 = false; }
      if (_ok_16) {
    if (!this.parseindex()) { _ok_16 = false; }
      }
      if (_ok_16) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_17 = true;
    if (!this.consume('TOKEN_table_2E_get')) { _ok_17 = false; }
      if (_ok_17) {
    if (!this.parsetableidx()) { _ok_17 = false; }
      }
      if (_ok_17) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_18 = true;
    if (!this.consume('TOKEN_table_2E_set')) { _ok_18 = false; }
      if (_ok_18) {
    if (!this.parsetableidx()) { _ok_18 = false; }
      }
      if (_ok_18) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_19 = true;
    if (!this.consume('TOKEN_table_2E_size')) { _ok_19 = false; }
      if (_ok_19) {
    if (!this.parsetableidx()) { _ok_19 = false; }
      }
      if (_ok_19) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_20 = true;
    if (!this.consume('TOKEN_table_2E_grow')) { _ok_20 = false; }
      if (_ok_20) {
    if (!this.parsetableidx()) { _ok_20 = false; }
      }
      if (_ok_20) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_21 = true;
    if (!this.consume('TOKEN_table_2E_fill')) { _ok_21 = false; }
      if (_ok_21) {
    if (!this.parsetableidx()) { _ok_21 = false; }
      }
      if (_ok_21) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_22 = true;
    if (!this.consume('TOKEN_table_2E_copy')) { _ok_22 = false; }
      if (_ok_22) {
    if (!this.parsetableidx()) { _ok_22 = false; }
      }
      if (_ok_22) {
    if (!this.parsetableidx()) { _ok_22 = false; }
      }
      if (_ok_22) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_23 = true;
    if (!this.consume('TOKEN_table_2E_init')) { _ok_23 = false; }
      if (_ok_23) {
    if (!this.parsetableidx()) { _ok_23 = false; }
      }
      if (_ok_23) {
    if (!this.parseelemidx()) { _ok_23 = false; }
      }
      if (_ok_23) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_24 = true;
    if (!this.consume('TOKEN_elem_2E_drop')) { _ok_24 = false; }
      if (_ok_24) {
    if (!this.parseelemidx()) { _ok_24 = false; }
      }
      if (_ok_24) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_25 = true;
    if (!this.consume('TOKEN_memory_2E_size')) { _ok_25 = false; }
      if (_ok_25) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_25) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_26 = true;
    if (!this.consume('TOKEN_memory_2E_grow')) { _ok_26 = false; }
      if (_ok_26) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_26) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_27 = true;
    if (!this.consume('TOKEN_memory_2E_fill')) { _ok_27 = false; }
      if (_ok_27) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_27) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_28 = true;
    if (!this.consume('TOKEN_memory_2E_copy')) { _ok_28 = false; }
      if (_ok_28) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_28) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_28) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_29 = true;
    if (!this.consume('TOKEN_memory_2E_init')) { _ok_29 = false; }
      if (_ok_29) {
    if (!this.parsememidx()) { _ok_29 = false; }
      }
      if (_ok_29) {
    if (!this.parsedataidx()) { _ok_29 = false; }
      }
      if (_ok_29) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_30 = true;
    if (!this.consume('TOKEN_memory_2E_init')) { _ok_30 = false; }
      if (_ok_30) {
    if (!this.parsedataidx()) { _ok_30 = false; }
      }
      if (_ok_30) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_31 = true;
    if (!this.consume('TOKEN_data_2E_drop')) { _ok_31 = false; }
      if (_ok_31) {
    if (!this.parsedataidx()) { _ok_31 = false; }
      }
      if (_ok_31) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_32 = true;
    if (!this.consume('TOKEN_ref_2E_null')) { _ok_32 = false; }
      if (_ok_32) {
    if (!this.parseheaptype()) { _ok_32 = false; }
      }
      if (_ok_32) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_33 = true;
    if (!this.consume('TOKEN_ref_2E_func')) { _ok_33 = false; }
      if (_ok_33) {
    if (!this.parsefuncidx()) { _ok_33 = false; }
      }
      if (_ok_33) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_34 = true;
    if (!this.consume('TOKEN_ref_2E_is_5F_null')) { _ok_34 = false; }
      if (_ok_34) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_35 = true;
    if (!this.consume('TOKEN_ref_2E_as_5F_non_5F_null')) { _ok_35 = false; }
      if (_ok_35) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_36 = true;
    if (!this.consume('TOKEN_ref_2E_eq')) { _ok_36 = false; }
      if (_ok_36) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_37 = true;
    if (!this.consume('TOKEN_ref_2E_test')) { _ok_37 = false; }
      if (_ok_37) {
    if (!this.parsereftype()) { _ok_37 = false; }
      }
      if (_ok_37) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_38 = true;
    if (!this.consume('TOKEN_ref_2E_cast')) { _ok_38 = false; }
      if (_ok_38) {
    if (!this.parsereftype()) { _ok_38 = false; }
      }
      if (_ok_38) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_39 = true;
    if (!this.consume('TOKEN_struct_2E_new')) { _ok_39 = false; }
      if (_ok_39) {
    if (!this.parsetypeidx()) { _ok_39 = false; }
      }
      if (_ok_39) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_40 = true;
    if (!this.consume('TOKEN_struct_2E_new_5F_default')) { _ok_40 = false; }
      if (_ok_40) {
    if (!this.parsetypeidx()) { _ok_40 = false; }
      }
      if (_ok_40) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_41 = true;
    if (!this.consume('TOKEN_struct_2E_get')) { _ok_41 = false; }
      if (_ok_41) {
    if (!this.parsetypeidx()) { _ok_41 = false; }
      }
      if (_ok_41) {
    if (!this.parsefieldidx()) { _ok_41 = false; }
      }
      if (_ok_41) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_42 = true;
    if (!this.consume('TOKEN_struct_2E_get_5F_s')) { _ok_42 = false; }
      if (_ok_42) {
    if (!this.parsetypeidx()) { _ok_42 = false; }
      }
      if (_ok_42) {
    if (!this.parsefieldidx()) { _ok_42 = false; }
      }
      if (_ok_42) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_43 = true;
    if (!this.consume('TOKEN_struct_2E_get_5F_u')) { _ok_43 = false; }
      if (_ok_43) {
    if (!this.parsetypeidx()) { _ok_43 = false; }
      }
      if (_ok_43) {
    if (!this.parsefieldidx()) { _ok_43 = false; }
      }
      if (_ok_43) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_44 = true;
    if (!this.consume('TOKEN_struct_2E_set')) { _ok_44 = false; }
      if (_ok_44) {
    if (!this.parsetypeidx()) { _ok_44 = false; }
      }
      if (_ok_44) {
    if (!this.parsefieldidx()) { _ok_44 = false; }
      }
      if (_ok_44) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_45 = true;
    if (!this.consume('TOKEN_array_2E_new')) { _ok_45 = false; }
      if (_ok_45) {
    if (!this.parsetypeidx()) { _ok_45 = false; }
      }
      if (_ok_45) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_46 = true;
    if (!this.consume('TOKEN_array_2E_new_5F_default')) { _ok_46 = false; }
      if (_ok_46) {
    if (!this.parsetypeidx()) { _ok_46 = false; }
      }
      if (_ok_46) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_47 = true;
    if (!this.consume('TOKEN_array_2E_new_5F_fixed')) { _ok_47 = false; }
      if (_ok_47) {
    if (!this.parsetypeidx()) { _ok_47 = false; }
      }
      if (_ok_47) {
    if (!this.consume('nat')) { _ok_47 = false; }
      }
      if (_ok_47) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_48 = true;
    if (!this.consume('TOKEN_array_2E_new_5F_data')) { _ok_48 = false; }
      if (_ok_48) {
    if (!this.parsetypeidx()) { _ok_48 = false; }
      }
      if (_ok_48) {
    if (!this.parsedataidx()) { _ok_48 = false; }
      }
      if (_ok_48) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_49 = true;
    if (!this.consume('TOKEN_array_2E_new_5F_elem')) { _ok_49 = false; }
      if (_ok_49) {
    if (!this.parsetypeidx()) { _ok_49 = false; }
      }
      if (_ok_49) {
    if (!this.parseelemidx()) { _ok_49 = false; }
      }
      if (_ok_49) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_50 = true;
    if (!this.consume('TOKEN_array_2E_get')) { _ok_50 = false; }
      if (_ok_50) {
    if (!this.parsetypeidx()) { _ok_50 = false; }
      }
      if (_ok_50) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_51 = true;
    if (!this.consume('TOKEN_array_2E_get_5F_s')) { _ok_51 = false; }
      if (_ok_51) {
    if (!this.parsetypeidx()) { _ok_51 = false; }
      }
      if (_ok_51) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_52 = true;
    if (!this.consume('TOKEN_array_2E_get_5F_u')) { _ok_52 = false; }
      if (_ok_52) {
    if (!this.parsetypeidx()) { _ok_52 = false; }
      }
      if (_ok_52) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_53 = true;
    if (!this.consume('TOKEN_array_2E_set')) { _ok_53 = false; }
      if (_ok_53) {
    if (!this.parsetypeidx()) { _ok_53 = false; }
      }
      if (_ok_53) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_54 = true;
    if (!this.consume('TOKEN_array_2E_len')) { _ok_54 = false; }
      if (_ok_54) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_55 = true;
    if (!this.consume('TOKEN_array_2E_fill')) { _ok_55 = false; }
      if (_ok_55) {
    if (!this.parsetypeidx()) { _ok_55 = false; }
      }
      if (_ok_55) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_56 = true;
    if (!this.consume('TOKEN_array_2E_copy')) { _ok_56 = false; }
      if (_ok_56) {
    if (!this.parsetypeidx()) { _ok_56 = false; }
      }
      if (_ok_56) {
    if (!this.parsetypeidx()) { _ok_56 = false; }
      }
      if (_ok_56) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_57 = true;
    if (!this.consume('TOKEN_array_2E_init_5F_data')) { _ok_57 = false; }
      if (_ok_57) {
    if (!this.parsetypeidx()) { _ok_57 = false; }
      }
      if (_ok_57) {
    if (!this.parsedataidx()) { _ok_57 = false; }
      }
      if (_ok_57) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_58 = true;
    if (!this.consume('TOKEN_array_2E_init_5F_elem')) { _ok_58 = false; }
      if (_ok_58) {
    if (!this.parsetypeidx()) { _ok_58 = false; }
      }
      if (_ok_58) {
    if (!this.parseelemidx()) { _ok_58 = false; }
      }
      if (_ok_58) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_59 = true;
    if (!this.consume('TOKEN_ref_2E_i31')) { _ok_59 = false; }
      if (_ok_59) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_60 = true;
    if (!this.consume('TOKEN_i31_2E_get_5F_s')) { _ok_60 = false; }
      if (_ok_60) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_61 = true;
    if (!this.consume('TOKEN_i31_2E_get_5F_u')) { _ok_61 = false; }
      if (_ok_61) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_62 = true;
    if (!this.consume('TOKEN_any_2E_convert_5F_extern')) { _ok_62 = false; }
      if (_ok_62) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_63 = true;
    if (!this.consume('TOKEN_extern_2E_convert_5F_any')) { _ok_63 = false; }
      if (_ok_63) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_64 = true;
    if (!this.consume('TOKEN_call')) { _ok_64 = false; }
      if (_ok_64) {
    if (!this.parsefuncidx()) { _ok_64 = false; }
      }
      if (_ok_64) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_65 = true;
    if (!this.consume('TOKEN_call_5F_ref')) { _ok_65 = false; }
      if (_ok_65) {
    if (!this.parsetypeidx()) { _ok_65 = false; }
      }
      if (_ok_65) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_66 = true;
    if (!this.consume('TOKEN_call_5F_indirect')) { _ok_66 = false; }
      if (_ok_66) {
    // Optional: try parsing tableidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsetableidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_66) {
    if (!this.parsetypeuse()) { _ok_66 = false; }
      }
      if (_ok_66) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_67 = true;
    if (!this.consume('TOKEN_return_5F_call')) { _ok_67 = false; }
      if (_ok_67) {
    if (!this.parsefuncidx()) { _ok_67 = false; }
      }
      if (_ok_67) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_68 = true;
    if (!this.consume('TOKEN_return_5F_call_5F_ref')) { _ok_68 = false; }
      if (_ok_68) {
    if (!this.parsetypeidx()) { _ok_68 = false; }
      }
      if (_ok_68) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_69 = true;
    if (!this.consume('TOKEN_return_5F_call_5F_indirect')) { _ok_69 = false; }
      if (_ok_69) {
    // Optional: try parsing tableidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsetableidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_69) {
    if (!this.parsetypeuse()) { _ok_69 = false; }
      }
      if (_ok_69) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_70 = true;
    if (!this.consume('TOKEN_br')) { _ok_70 = false; }
      if (_ok_70) {
    if (!this.parselabelidx()) { _ok_70 = false; }
      }
      if (_ok_70) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_71 = true;
    if (!this.consume('TOKEN_br_5F_if')) { _ok_71 = false; }
      if (_ok_71) {
    if (!this.parselabelidx()) { _ok_71 = false; }
      }
      if (_ok_71) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_72 = true;
    if (!this.consume('TOKEN_br_5F_table')) { _ok_72 = false; }
      if (_ok_72) {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parselabelidx()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        _ok_72 = false;
      }
    }
      }
      if (_ok_72) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_73 = true;
    if (!this.consume('TOKEN_br_5F_on_5F_null')) { _ok_73 = false; }
      if (_ok_73) {
    if (!this.parselabelidx()) { _ok_73 = false; }
      }
      if (_ok_73) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_74 = true;
    if (!this.consume('TOKEN_br_5F_on_5F_non_5F_null')) { _ok_74 = false; }
      if (_ok_74) {
    if (!this.parselabelidx()) { _ok_74 = false; }
      }
      if (_ok_74) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_75 = true;
    if (!this.consume('TOKEN_br_5F_on_5F_cast')) { _ok_75 = false; }
      if (_ok_75) {
    if (!this.parselabelidx()) { _ok_75 = false; }
      }
      if (_ok_75) {
    if (!this.parsereftype()) { _ok_75 = false; }
      }
      if (_ok_75) {
    if (!this.parsereftype()) { _ok_75 = false; }
      }
      if (_ok_75) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_76 = true;
    if (!this.consume('TOKEN_br_5F_on_5F_cast_5F_fail')) { _ok_76 = false; }
      if (_ok_76) {
    if (!this.parselabelidx()) { _ok_76 = false; }
      }
      if (_ok_76) {
    if (!this.parsereftype()) { _ok_76 = false; }
      }
      if (_ok_76) {
    if (!this.parsereftype()) { _ok_76 = false; }
      }
      if (_ok_76) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_77 = true;
    if (!this.consume('TOKEN_throw')) { _ok_77 = false; }
      if (_ok_77) {
    if (!this.parsetagidx()) { _ok_77 = false; }
      }
      if (_ok_77) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_78 = true;
    if (!this.consume('TOKEN_rethrow')) { _ok_78 = false; }
      if (_ok_78) {
    if (!this.parselabelidx()) { _ok_78 = false; }
      }
      if (_ok_78) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsenumericLikeInstr() {
    const __memoStart = this.position;
    const __memoKey = 'numericLikeInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'numericLikeInstr', this.position);
    }
    const __ok = this._parsenumericLikeInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'numericLikeInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'numericLikeInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenumericLikeInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('dottedName')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsememarg()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('dottedName')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('float')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('dottedName')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('integer')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('dottedName')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsefloatConstInstr() {
    const __memoStart = this.position;
    const __memoKey = 'floatConstInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'floatConstInstr', this.position);
    }
    const __ok = this._parsefloatConstInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'floatConstInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'floatConstInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefloatConstInstrBody() {
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_1 = true;
    if (!this.consume('TOKEN_f32_2E_const')) { _ok_1 = false; }
        if (_ok_1) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN_f64_2E_const')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { return false; }
    }
    if (!this.parsefloatValue()) { return false; }

    return true;
  }
  parsefloatValue() {
    const __memoStart = this.position;
    const __memoKey = 'floatValue@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'floatValue', this.position);
    }
    const __ok = this._parsefloatValueBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'floatValue', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'floatValue', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefloatValueBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('float')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('integer')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (this.match('sign')) { /* optional token matched */ }
      if (_ok_3) {
    if (!this.consume('nat')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememLikeInstr() {
    const __memoStart = this.position;
    const __memoKey = 'memLikeInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memLikeInstr', this.position);
    }
    const __ok = this._parsememLikeInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memLikeInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memLikeInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememLikeInstrBody() {
    if (!this.consume('dottedName')) { return false; }
    // Optional: try parsing memarg
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememarg()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }

    return true;
  }
  parsememoryAccessInstr() {
    const __memoStart = this.position;
    const __memoKey = 'memoryAccessInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memoryAccessInstr', this.position);
    }
    const __ok = this._parsememoryAccessInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memoryAccessInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memoryAccessInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememoryAccessInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsememoryOpcode()) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing memidx
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememidx()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    // Optional: try parsing memarg
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememarg()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsememoryLaneOpcode()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsememidx()) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing memarg
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememarg()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.parselaneidx()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsememoryLaneOpcode()) { _ok_3 = false; }
      if (_ok_3) {
    // Optional: try parsing memarg
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsememarg()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememoryOpcode() {
    const __memoStart = this.position;
    const __memoKey = 'memoryOpcode@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memoryOpcode', this.position);
    }
    const __ok = this._parsememoryOpcodeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memoryOpcode', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memoryOpcode', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememoryOpcodeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i32_2E_load')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i64_2E_load')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_f32_2E_load')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_f64_2E_load')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_i32_2E_load8_5F_s')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_i32_2E_load8_5F_u')) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_i32_2E_load16_5F_s')) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_i32_2E_load16_5F_u')) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN_i64_2E_load8_5F_s')) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN_i64_2E_load8_5F_u')) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.consume('TOKEN_i64_2E_load16_5F_s')) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.consume('TOKEN_i64_2E_load16_5F_u')) { _ok_12 = false; }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.consume('TOKEN_i64_2E_load32_5F_s')) { _ok_13 = false; }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_14 = true;
    if (!this.consume('TOKEN_i64_2E_load32_5F_u')) { _ok_14 = false; }
      if (_ok_14) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_15 = true;
    if (!this.consume('TOKEN_i32_2E_store')) { _ok_15 = false; }
      if (_ok_15) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_16 = true;
    if (!this.consume('TOKEN_i64_2E_store')) { _ok_16 = false; }
      if (_ok_16) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_17 = true;
    if (!this.consume('TOKEN_f32_2E_store')) { _ok_17 = false; }
      if (_ok_17) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_18 = true;
    if (!this.consume('TOKEN_f64_2E_store')) { _ok_18 = false; }
      if (_ok_18) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_19 = true;
    if (!this.consume('TOKEN_i32_2E_store8')) { _ok_19 = false; }
      if (_ok_19) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_20 = true;
    if (!this.consume('TOKEN_i32_2E_store16')) { _ok_20 = false; }
      if (_ok_20) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_21 = true;
    if (!this.consume('TOKEN_i64_2E_store8')) { _ok_21 = false; }
      if (_ok_21) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_22 = true;
    if (!this.consume('TOKEN_i64_2E_store16')) { _ok_22 = false; }
      if (_ok_22) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_23 = true;
    if (!this.consume('TOKEN_i64_2E_store32')) { _ok_23 = false; }
      if (_ok_23) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_24 = true;
    if (!this.consume('TOKEN_v128_2E_load')) { _ok_24 = false; }
      if (_ok_24) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_25 = true;
    if (!this.consume('TOKEN_v128_2E_store')) { _ok_25 = false; }
      if (_ok_25) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_26 = true;
    if (!this.consume('TOKEN_v128_2E_load8x8_5F_s')) { _ok_26 = false; }
      if (_ok_26) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_27 = true;
    if (!this.consume('TOKEN_v128_2E_load8x8_5F_u')) { _ok_27 = false; }
      if (_ok_27) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_28 = true;
    if (!this.consume('TOKEN_v128_2E_load16x4_5F_s')) { _ok_28 = false; }
      if (_ok_28) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_29 = true;
    if (!this.consume('TOKEN_v128_2E_load16x4_5F_u')) { _ok_29 = false; }
      if (_ok_29) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_30 = true;
    if (!this.consume('TOKEN_v128_2E_load32x2_5F_s')) { _ok_30 = false; }
      if (_ok_30) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_31 = true;
    if (!this.consume('TOKEN_v128_2E_load32x2_5F_u')) { _ok_31 = false; }
      if (_ok_31) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_32 = true;
    if (!this.consume('TOKEN_v128_2E_load8_5F_splat')) { _ok_32 = false; }
      if (_ok_32) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_33 = true;
    if (!this.consume('TOKEN_v128_2E_load16_5F_splat')) { _ok_33 = false; }
      if (_ok_33) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_34 = true;
    if (!this.consume('TOKEN_v128_2E_load32_5F_splat')) { _ok_34 = false; }
      if (_ok_34) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_35 = true;
    if (!this.consume('TOKEN_v128_2E_load64_5F_splat')) { _ok_35 = false; }
      if (_ok_35) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_36 = true;
    if (!this.consume('TOKEN_v128_2E_load32_5F_zero')) { _ok_36 = false; }
      if (_ok_36) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_37 = true;
    if (!this.consume('TOKEN_v128_2E_load64_5F_zero')) { _ok_37 = false; }
      if (_ok_37) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememoryLaneOpcode() {
    const __memoStart = this.position;
    const __memoKey = 'memoryLaneOpcode@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memoryLaneOpcode', this.position);
    }
    const __ok = this._parsememoryLaneOpcodeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memoryLaneOpcode', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memoryLaneOpcode', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememoryLaneOpcodeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_v128_2E_load8_5F_lane')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_v128_2E_load16_5F_lane')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_v128_2E_load32_5F_lane')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_v128_2E_load64_5F_lane')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_v128_2E_store8_5F_lane')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_v128_2E_store16_5F_lane')) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_v128_2E_store32_5F_lane')) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_v128_2E_store64_5F_lane')) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesimdLikeInstr() {
    const __memoStart = this.position;
    const __memoKey = 'simdLikeInstr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'simdLikeInstr', this.position);
    }
    const __ok = this._parsesimdLikeInstrBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'simdLikeInstr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'simdLikeInstr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesimdLikeInstrBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_v128_2E_const')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsesimdConst()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('dottedName')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parselaneidx()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_i8x16_2E_shuffle')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parselaneidx()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseblockType() {
    const __memoStart = this.position;
    const __memoKey = 'blockType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'blockType', this.position);
    }
    const __ok = this._parseblockTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'blockType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'blockType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseblockTypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsetypeuse()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseresultTypes()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsevalueType()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parselabel() {
    const __memoStart = this.position;
    const __memoKey = 'label@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'label', this.position);
    }
    const __ok = this._parselabelBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'label', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'label', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselabelBody() {
    if (!this.parseid()) { return false; }

    return true;
  }
  parsesimdConst() {
    const __memoStart = this.position;
    const __memoKey = 'simdConst@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'simdConst', this.position);
    }
    const __ok = this._parsesimdConstBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'simdConst', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'simdConst', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesimdConstBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i8x16')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesignedNat()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i16x8')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesignedNat()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_i32x4')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parsesignedNat()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsesignedNat()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsesignedNat()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsesignedNat()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_i64x2')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.parsesignedNat()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parsesignedNat()) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_f32x4')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.parsefloatValue()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsefloatValue()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsefloatValue()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsefloatValue()) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_f64x2')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.parsefloatValue()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parsefloatValue()) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetypeuse() {
    const __memoStart = this.position;
    const __memoKey = 'typeuse@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'typeuse', this.position);
    }
    const __ok = this._parsetypeuseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'typeuse', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'typeuse', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetypeuseBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_type')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsetypeidx()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseparamDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseresultDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parseparamDecl()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        _ok_2 = false;
      }
    }
      if (_ok_2) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseresultDecl()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parseresultDecl()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        _ok_3 = false;
      }
    }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseparamDecl() {
    const __memoStart = this.position;
    const __memoKey = 'paramDecl@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'paramDecl', this.position);
    }
    const __ok = this._parseparamDeclBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'paramDecl', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'paramDecl', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseparamDeclBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_param')) { return false; }
    // Optional: try parsing id
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseid()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsevalueType()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseresultDecl() {
    const __memoStart = this.position;
    const __memoKey = 'resultDecl@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'resultDecl', this.position);
    }
    const __ok = this._parseresultDeclBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'resultDecl', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'resultDecl', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseresultDeclBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_result')) { return false; }
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsevalueType()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseresultTypes() {
    const __memoStart = this.position;
    const __memoKey = 'resultTypes@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'resultTypes', this.position);
    }
    const __ok = this._parseresultTypesBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'resultTypes', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'resultTypes', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseresultTypesBody() {
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.consume('TOKEN_result')) { return false; }
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsevalueType()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }

    return true;
  }
  parseheaptype() {
    const __memoStart = this.position;
    const __memoKey = 'heaptype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'heaptype', this.position);
    }
    const __ok = this._parseheaptypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'heaptype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'heaptype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseheaptypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_any')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_eq')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_i31')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_struct')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_array')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_none')) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_func')) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_nofunc')) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN_exn')) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN_noexn')) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.consume('TOKEN_extern')) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.consume('TOKEN_noextern')) { _ok_12 = false; }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.consume('TOKEN_funcref')) { _ok_13 = false; }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_14 = true;
    if (!this.consume('TOKEN_externref')) { _ok_14 = false; }
      if (_ok_14) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_15 = true;
    if (!this.consume('TOKEN_exnref')) { _ok_15 = false; }
      if (_ok_15) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_16 = true;
    if (!this.parsetypeidx()) { _ok_16 = false; }
      if (_ok_16) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsereftype() {
    const __memoStart = this.position;
    const __memoKey = 'reftype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'reftype', this.position);
    }
    const __ok = this._parsereftypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'reftype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'reftype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsereftypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN_ref')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (this.match('TOKEN_null')) { /* optional matched */ }
      }
      if (_ok_1) {
    if (!this.parseheaptype()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_funcref')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_externref')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_exnref')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsevalueType() {
    const __memoStart = this.position;
    const __memoKey = 'valueType@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'valueType', this.position);
    }
    const __ok = this._parsevalueTypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'valueType', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'valueType', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevalueTypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i32')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i64')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_f32')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_f64')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_v128')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.parsereftype()) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseid() {
    const __memoStart = this.position;
    const __memoKey = 'id@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'id', this.position);
    }
    const __ok = this._parseidBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'id', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'id', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseidBody() {
    if (!this.consumeContextual('identifier')) { return false; }

    return true;
  }
  parseindex() {
    const __memoStart = this.position;
    const __memoKey = 'index@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'index', this.position);
    }
    const __ok = this._parseindexBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'index', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'index', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseindexBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseid()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('nat')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetypeidx() {
    const __memoStart = this.position;
    const __memoKey = 'typeidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'typeidx', this.position);
    }
    const __ok = this._parsetypeidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'typeidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'typeidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetypeidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsefuncidx() {
    const __memoStart = this.position;
    const __memoKey = 'funcidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'funcidx', this.position);
    }
    const __ok = this._parsefuncidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'funcidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'funcidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefuncidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsetableidx() {
    const __memoStart = this.position;
    const __memoKey = 'tableidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tableidx', this.position);
    }
    const __ok = this._parsetableidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tableidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tableidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetableidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsememidx() {
    const __memoStart = this.position;
    const __memoKey = 'memidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memidx', this.position);
    }
    const __ok = this._parsememidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsetagidx() {
    const __memoStart = this.position;
    const __memoKey = 'tagidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'tagidx', this.position);
    }
    const __ok = this._parsetagidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'tagidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'tagidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetagidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parseelemidx() {
    const __memoStart = this.position;
    const __memoKey = 'elemidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'elemidx', this.position);
    }
    const __ok = this._parseelemidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'elemidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'elemidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelemidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsedataidx() {
    const __memoStart = this.position;
    const __memoKey = 'dataidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'dataidx', this.position);
    }
    const __ok = this._parsedataidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'dataidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'dataidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsedataidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parselabelidx() {
    const __memoStart = this.position;
    const __memoKey = 'labelidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'labelidx', this.position);
    }
    const __ok = this._parselabelidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'labelidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'labelidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselabelidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsefieldidx() {
    const __memoStart = this.position;
    const __memoKey = 'fieldidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'fieldidx', this.position);
    }
    const __ok = this._parsefieldidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'fieldidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'fieldidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefieldidxBody() {
    if (!this.parseindex()) { return false; }

    return true;
  }
  parsesignedNat() {
    const __memoStart = this.position;
    const __memoKey = 'signedNat@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'signedNat', this.position);
    }
    const __ok = this._parsesignedNatBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'signedNat', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'signedNat', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesignedNatBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('integer')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (this.match('sign')) { /* optional token matched */ }
      if (_ok_2) {
    if (!this.consume('nat')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsent() {
    const __memoStart = this.position;
    const __memoKey = 'nt@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'nt', this.position);
    }
    const __ok = this._parsentBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'nt', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'nt', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsentBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i32')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i64')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_f32')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_f64')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesz() {
    const __memoStart = this.position;
    const __memoKey = 'sz@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'sz', this.position);
    }
    const __ok = this._parseszBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'sz', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'sz', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseszBody() {
    if (!this.consume('nat')) { return false; }

    return true;
  }
  parsesx() {
    const __memoStart = this.position;
    const __memoKey = 'sx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'sx', this.position);
    }
    const __ok = this._parsesxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'sx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'sx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesxBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__5F_s')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__5F_u')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parselimits() {
    const __memoStart = this.position;
    const __memoKey = 'limits@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'limits', this.position);
    }
    const __ok = this._parselimitsBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'limits', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'limits', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselimitsBody() {
    // Optional: try parsing addrtype
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseaddrtype()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('nat')) { return false; }
    if (this.match('nat')) { /* optional token matched */ }

    return true;
  }
  parseaddrtype() {
    const __memoStart = this.position;
    const __memoKey = 'addrtype@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'addrtype', this.position);
    }
    const __ok = this._parseaddrtypeBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'addrtype', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'addrtype', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseaddrtypeBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_i32')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_i64')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememarg() {
    const __memoStart = this.position;
    const __memoKey = 'memarg@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'memarg', this.position);
    }
    const __ok = this._parsememargBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'memarg', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'memarg', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememargBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_offset_3D_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('nat')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_align_3D_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('nat')) { _ok_2 = false; }
      }
      if (!_ok_2) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_align_3D_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('nat')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_offset_3D_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('nat')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_align_3D_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('nat')) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parselaneidx() {
    const __memoStart = this.position;
    const __memoKey = 'laneidx@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'laneidx', this.position);
    }
    const __ok = this._parselaneidxBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'laneidx', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'laneidx', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselaneidxBody() {
    if (!this.consume('nat')) { return false; }

    return true;
  }
  parseexpr() {
    const __memoStart = this.position;
    const __memoKey = 'expr@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && true) {
      ptcStartNonterminal(this.eventHandler, 'expr', this.position);
    }
    const __ok = this._parseexprBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && true) {
        ptcEndNonterminal(this.eventHandler, 'expr', this.position);
      }
      if (!__ok && true) {
        ptcAbortNonterminal(this.eventHandler, 'expr', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexprBody() {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinstr()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }

    return true;
  }
}


/**
 * Adapter wrapper for the generated WAT Parser
 * Converts the event stream from the generated parser into a concrete parse
 * tree that wat-assembler.js can traverse.
 */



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
class WATParser {
  constructor(input) {
    this.input = input;
  }

  parse(inputLabel = 'WAT input') {
    const collector = ptcCreate();
    const parser = new Parser(this.input, collector);

    try {
      parser.parse();
      if (!collector.root) throw new Error('Parser produced no tree');
      return collector.root;
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      const offset = extractOffsetFromError(err, parser);
      if (offset === null || this.input.length === 0) {
        throw new Error(`Parse failed for ${inputLabel}: ${message}`);
      }

      const loc = offsetToLineColumn(this.input, offset);
      throw new Error(
        `Parse failed for ${inputLabel}: ${message} at line ${loc.line}, column ${loc.column} (offset ${loc.offset})`
      );
    }
  }
}

function offsetToLineColumn(text, offset) {
  const safeOffset = Math.max(0, Math.min(Number(offset) || 0, text.length));
  let line = 1;
  let column = 1;

  for (let i = 0; i < safeOffset; i++) {
    const ch = text[i];
    if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      line++;
      column = 1;
    } else if (ch === '\n') {
      line++;
      column = 1;
    } else {
      column++;
    }
  }

  return { line, column, offset: safeOffset };
}

function extractOffsetFromError(err, parser) {
  if (parser && Array.isArray(parser.tokens) && Number.isInteger(parser.position)) {
    const token = parser.tokens[parser.position] || null;
    if (token && Number.isInteger(token.start)) {
      return token.start;
    }
  }

  const message = err && err.message ? String(err.message) : '';
  const match = message.match(/\b(?:position|offset)\s+(\d+)\b/i);
  if (match) {
    return Number(match[1]);
  }

  return null;
}


function naturalAlignment(op) {
  if (op === 'v128.load' || op === 'v128.store') return 4;
  if (op === 'v128.load8x8_s' || op === 'v128.load8x8_u' ||
      op === 'v128.load16x4_s' || op === 'v128.load16x4_u' ||
      op === 'v128.load32x2_s' || op === 'v128.load32x2_u') return 3;
  if (op === 'i64.load' || op === 'i64.store' || op === 'f64.load' || op === 'f64.store') return 3;
  if (op === 'i32.load' || op === 'i32.store' || op === 'f32.load' || op === 'f32.store' ||
      op === 'i64.load32_s' || op === 'i64.load32_u' || op === 'i64.store32') return 2;
  if (op === 'i32.load16_s' || op === 'i32.load16_u' || op === 'i32.store16' ||
      op === 'i64.load16_s' || op === 'i64.load16_u' || op === 'i64.store16') return 1;
  if (op === 'i32.load8_s' || op === 'i32.load8_u' || op === 'i32.store8' ||
      op === 'i64.load8_s' || op === 'i64.load8_u' || op === 'i64.store8') return 0;
  if (op.startsWith('v128.load8_') || op.startsWith('v128.store8_')) return 0;
  if (op.startsWith('v128.load16_') || op.startsWith('v128.store16_')) return 1;
  if (op.startsWith('v128.load32_') || op.startsWith('v128.store32_')) return 2;
  if (op.startsWith('v128.load64_') || op.startsWith('v128.store64_')) return 3;
  throw new Error('Unknown memory access instruction ' + op);
}


function bnTrim(a) {
  while (a.length > 0 && a[a.length - 1] === 0) a.pop();
  return a;
}

function bnFromInt(n) {
  if (!n) return [];
  var out = [];
  var v = watFloor(n);
  while (v > 0) {
    out.push(v % 32768);
    v = watFloor(v / 32768);
  }
  return out;
}

function bnIsZero(a) {
  return a.length === 0;
}

function bnCmp(a, b) {
  if (a.length !== b.length) return a.length < b.length ? -1 : 1;
  for (var i = a.length - 1; i >= 0; i--) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

function bnAdd(a, b) {
  var len = Math.max(a.length, b.length);
  var out = [];
  var carry = 0;
  for (var i = 0; i < len; i++) {
    var sum = (i < a.length ? a[i] : 0) + (i < b.length ? b[i] : 0) + carry;
    out.push(sum % 32768);
    carry = watFloor(sum / 32768);
  }
  if (carry > 0) out.push(carry);
  return bnTrim(out);
}

function bnSub(a, b) {
  var out = [];
  var borrow = 0;
  for (var i = 0; i < a.length; i++) {
    var diff = a[i] - (i < b.length ? b[i] : 0) - borrow;
    if (diff < 0) {
      diff += 32768;
      borrow = 1;
    } else {
      borrow = 0;
    }
    out.push(diff);
  }
  return bnTrim(out);
}

function bnMulAddInt(a, mul, add) {
  var out = [];
  var carry = add;
  for (var i = 0; i < a.length; i++) {
    var prod = a[i] * mul + carry;
    out.push(prod % 32768);
    carry = watFloor(prod / 32768);
  }
  while (carry > 0) {
    out.push(carry % 32768);
    carry = watFloor(carry / 32768);
  }
  return bnTrim(out);
}

function bnAlloc(n) {
  var out = [];
  for (var i = 0; i < n; i++) out.push(0);
  return out;
}

function bnMul(a, b) {
  if (a.length === 0 || b.length === 0) return [];
  var out = bnAlloc(a.length + b.length);
  for (var i = 0; i < a.length; i++) {
    var carry = 0;
    var ai = a[i];
    for (var j = 0; j < b.length; j++) {
      var prod = out[i + j] + ai * b[j] + carry;
      out[i + j] = prod % 32768;
      carry = watFloor(prod / 32768);
    }
    if (carry > 0) out[i + b.length] = out[i + b.length] + carry;
  }
  return bnTrim(out);
}

function bnShl(a, bits) {
  if (a.length === 0 || bits <= 0) return a.slice();
  var wordShift = watFloor(bits / 15);
  var bitShift = bits % 15;
  var out = bnAlloc(wordShift);
  var carry = 0;
  for (var i = 0; i < a.length; i++) {
    var val = (a[i] << bitShift) | carry;
    out.push(val & (32768 - 1));
    carry = val >> 15;
  }
  if (carry > 0) out.push(carry);
  return bnTrim(out);
}

function bnShr1(a) {
  var out = bnAlloc(a.length);
  var carry = 0;
  for (var i = a.length - 1; i >= 0; i--) {
    var cur = a[i] + carry * 32768;
    out[i] = cur >> 1;
    carry = cur & 1;
  }
  return bnTrim(out);
}

function bnBitLength(a) {
  if (a.length === 0) return 0;
  var wordCount = (a.length - 1) | 0;
  var top = a[wordCount] | 0;
  var bits = (wordCount * 15) | 0;
  while (top > 0) {
    bits = (bits + 1) | 0;
    top = top >> 1;
  }
  return bits;
}

function bnGetBit(a, bitIndex) {
  var word = watFloor(bitIndex / 15);
  var bit = bitIndex % 15;
  if (word >= a.length) return 0;
  return (a[word] >> bit) & 1;
}

function bnDivMod(a, b) {
  if (bnCmp(a, b) < 0) return { q: [], r: a.slice() };
  var totalBits = bnBitLength(a);
  var q = [];
  var r = [];
  for (var i = totalBits - 1; i >= 0; i--) {
    r = bnShl(r, 1);
    if (bnGetBit(a, i)) r = bnAdd(r, [1]);
    if (bnCmp(r, b) >= 0) {
      r = bnSub(r, b);
      var word = watFloor(i / 15);
      var bit = i % 15;
      while (q.length <= word) q.push(0);
      q[word] = q[word] | (1 << bit);
    }
  }
  return { q: bnTrim(q), r: bnTrim(r) };
}

function bnPow(baseInt, expInt) {
  var result = [1];
  var base = bnFromInt(baseInt);
  var e = expInt;
  while (e > 0) {
    if (e & 1) result = bnMul(result, base);
    e = watFloor(e / 2);
    if (e > 0) base = bnMul(base, base);
  }
  return result;
}

function bnFromDigits(digits, isHex) {
  var out = [];
  var base = isHex ? 16 : 10;
  for (var i = 0; i < digits.length; i++) {
    var d = watParseInt(digits[i], base);
    out = bnMulAddInt(out, base, d);
  }
  return out;
}

function bnToU32Pair(a) {
  var lo = 0 | 0;
  var hi = 0 | 0;
  for (var bit = 0; bit < 32; bit++) {
    if (bnGetBit(a, bit)) lo = (lo | (1 << bit)) | 0;
  }
  for (var bit2 = 0; bit2 < 32; bit2++) {
    if (bnGetBit(a, 32 + bit2)) hi = (hi | (1 << bit2)) | 0;
  }
  return [lo, hi];
}

function u32PairToHex(lo, hi) {
  var hiHex = hi ? ((hi | 0) >>> 0).toString(16) : '';
  var loHex = ((lo | 0) >>> 0).toString(16);
  if (hiHex) {
    while (loHex.length < 8) loHex = '0' + loHex;
    return hiHex + loHex;
  }
  return loHex;
}

function format(width) {
  if (width === 32) return { fraction: 23, exponent: 8, bias: 127 };
  if (width === 64) return { fraction: 52, exponent: 11, bias: 1023 };
  throw new Error('Unsupported float width ' + width);
}

function readBitsPair(bytes, offset, width) {
  format(width);
  if (!Number.isInteger(offset) || offset < 0 || offset + width / 8 > bytes.length) {
    throw new Error('f' + width + ' read out of bounds at offset ' + offset);
  }
  var lo = (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  ) >>> 0;
  var hi = 0;
  if (width === 64) {
    hi = (
      bytes[offset + 4] |
      (bytes[offset + 5] << 8) |
      (bytes[offset + 6] << 16) |
      (bytes[offset + 7] << 24)
    ) >>> 0;
  }
  return [lo, hi];
}

function quoteWatFloat(bytes, offset, width) {
  format(width);
  var fraction = width === 32 ? 23 : 52;
  var exponent = width === 32 ? 8 : 11;
  var bias = width === 32 ? 127 : 1023;
  var pair = readBitsPair(bytes, offset, width);
  var lo = pair[0];
  var hi = pair[1];
  var sign = (width === 32 ? (lo >>> 31) : (hi >>> 31)) ? '-' : '';
  var pLo = 0;
  var pHi = 0;
  var exp = 0;
  if (width === 32) {
    pLo = lo & 0x7fffff;
    exp = (lo >>> 23) & 0xff;
  } else {
    pLo = lo;
    pHi = hi & 0xfffff;
    exp = (hi >>> 20) & 0x7ff;
  }
  if (exp === watPow(2, exponent) - 1) {
    if (pLo !== 0 || pHi !== 0) {
      return sign + 'nan:0x' + u32PairToHex(pLo, pHi);
    }
    return sign + 'inf';
  }
  if (exp === 0 && pLo === 0 && pHi === 0) return sign + '0x0p+0';
  var sigLo = pLo;
  var sigHi = pHi;
  if (exp !== 0) {
    if (width === 32) sigLo = (sigLo | (1 << 23)) >>> 0;
    else sigHi = (sigHi | (1 << 20)) >>> 0;
  }
  var power = (exp || 1) - bias - fraction;
  return sign + '0x' + u32PairToHex(sigLo, sigHi) + 'p' + (power >= 0 ? '+' : '') + power;
}

function roundRatio(numerator, denominator) {
  var dm = bnDivMod(numerator, denominator);
  var quotient = dm.q;
  var remainder = dm.r;
  var twice = bnShl(remainder, 1);
  var cmp = bnCmp(twice, denominator);
  if (cmp > 0 || (cmp === 0 && (quotient.length > 0 && (quotient[0] & 1)))) {
    return bnAdd(quotient, [1]);
  }
  return quotient;
}

function encodeWatFloat(text, width) {
  format(width);
  var fraction = width === 32 ? 23 : 52;
  var exponent = width === 32 ? 8 : 11;
  var bias = width === 32 ? 127 : 1023;
  if (typeof text !== 'string') throw new Error('Missing f' + width + ' literal');
  var negative = text[0] === '-';
  var magnitude = /^[+-]/.test(text) ? text.slice(1) : text;
  var lo = 0;
  var hi = 0;

  if (magnitude === 'inf') {
    if (width === 32) lo = 0x7f800000;
    else hi = 0x7ff00000;
  } else if (magnitude === 'nan' || (magnitude.startsWith('nan:0x') && /^[0-9a-fA-F_]+$/.test(magnitude.slice(6)))) {
    var payloadBn;
    if (magnitude === 'nan') {
      payloadBn = bnShl([1], fraction - 1);
    } else {
      payloadBn = bnFromDigits(magnitude.slice(4).replace(/_/g, ''), true);
    }
    var maxPayload = bnShl([1], fraction);
    if (bnIsZero(payloadBn) || bnCmp(payloadBn, maxPayload) >= 0) {
      throw new Error('Invalid f' + width + ' NaN payload: ' + text);
    }
    var pPair = bnToU32Pair(payloadBn);
    if (width === 32) {
      lo = (0x7f800000 | pPair[0]) | 0;
    } else {
      lo = pPair[0];
      hi = (0x7ff00000 | pPair[1]) | 0;
    }
  } else {
    var isHex = magnitude.startsWith('0x') || magnitude.startsWith('0X');
    var body = isHex ? magnitude.slice(2) : magnitude;
    var expSep = isHex ? (body.indexOf('p') !== -1 ? body.indexOf('p') : body.indexOf('P'))
                       : (body.indexOf('e') !== -1 ? body.indexOf('e') : body.indexOf('E'));
    var mantStr = expSep !== -1 ? body.slice(0, expSep) : body;
    var expStrPart = expSep !== -1 ? body.slice(expSep + 1) : '';
    var dotIdx = mantStr.indexOf('.');
    var wholeRaw = dotIdx !== -1 ? mantStr.slice(0, dotIdx) : mantStr;
    var tailRaw = dotIdx !== -1 ? mantStr.slice(dotIdx + 1) : '';
    function isValidSeg(seg, allowHex) {
      if (!seg || seg[0] === '_' || seg[seg.length - 1] === '_') return false;
      for (var k = 0; k < seg.length; k++) {
        var ch = seg.charCodeAt(k);
        if (ch === 95) {
          if (seg.charCodeAt(k - 1) === 95) return false;
        } else if (ch >= 48 && ch <= 57) {
          // 0-9
        } else if (allowHex && ((ch >= 65 && ch <= 70) || (ch >= 97 && ch <= 102))) {
          // A-F, a-f
        } else {
          return false;
        }
      }
      return true;
    }
    var expUnsigned = (expStrPart[0] === '+' || expStrPart[0] === '-') ? expStrPart.slice(1) : expStrPart;
    if (!isValidSeg(wholeRaw, isHex) ||
        (dotIdx !== -1 && tailRaw !== '' && !isValidSeg(tailRaw, isHex)) ||
        (expSep !== -1 && !isValidSeg(expUnsigned, false))) {
      throw new Error('Invalid f' + width + ' literal: ' + text);
    }
    var hex = isHex;
    var whole = wholeRaw.replace(/_/g, '');
    var tail = tailRaw.replace(/_/g, '');
    var digits = (whole + tail).replace(/^0+/, '');
    var numerator = digits ? bnFromDigits(digits, hex) : [];
    var denominator = [1];
    var expClean = (expStrPart || '0').replace(/_/g, '');
    var expNeg = expClean[0] === '-';
    var expMag = (expNeg || expClean[0] === '+') ? expClean.slice(1) : expClean;
    var expVal = expMag.length > 6 ? (expNeg ? -10000 : 10000) : (watParseInt(expClean, 10) | 0);
    var tailLen = tail.length | 0;
    var power = (expVal - tailLen * (hex ? 4 : 1)) | 0;
    var order = (power + (digits.length | 0) * (hex ? 4 : 1)) | 0;
    if (!bnIsZero(numerator) && order > (hex ? 1100 : 400)) throw new Error('f' + width + ' literal overflow: ' + text);
    if (order < (hex ? -1200 : -400)) numerator = [];
    if (!bnIsZero(numerator)) {
      var factor = bnPow(hex ? 2 : 10, power < 0 ? -power : power);
      if (power >= 0) numerator = bnMul(numerator, factor);
      else denominator = factor;
    }
    if (!bnIsZero(numerator)) {
      var exp = (bnBitLength(numerator) - bnBitLength(denominator)) | 0;
      if (exp >= 0 ? bnCmp(numerator, bnShl(denominator, exp)) < 0 : bnCmp(bnShl(numerator, 0 - exp), denominator) < 0) {
        exp = (exp - 1) | 0;
      }
      var unit = (Math.max(exp, 1 - bias) - fraction) | 0;
      var rounded = unit >= 0
        ? roundRatio(numerator, bnShl(denominator, unit))
        : roundRatio(bnShl(numerator, 0 - unit), denominator);
      var significand = rounded;
      var encodedExp = Math.max(exp + bias, 1);
      var overflowLim = bnShl([1], fraction + 1);
      if (bnCmp(significand, overflowLim) >= 0) {
        significand = bnShr1(significand);
        encodedExp++;
      }
      if (encodedExp >= watPow(2, exponent) - 1) throw new Error('f' + width + ' literal overflow: ' + text);
      var fracLim = bnShl([1], fraction);
      var sigPair = bnToU32Pair(significand);
      if (bnCmp(significand, fracLim) < 0) {
        lo = sigPair[0];
        hi = sigPair[1];
      } else {
        if (width === 32) {
          lo = (((encodedExp & 0xff) << 23) | (sigPair[0] & 0x7fffff)) | 0;
        } else {
          lo = sigPair[0];
          hi = (((encodedExp & 0x7ff) << 20) | (sigPair[1] & 0xfffff)) | 0;
        }
      }
    }
  }

  if (negative) {
    if (width === 32) lo = (lo | 0x80000000) | 0;
    else hi = (hi | 0x80000000) | 0;
  }

  var byteCount = width / 8;
  var bytes = true ? bufAlloc(byteCount) : new Uint8Array(byteCount);
  bytes[0] = lo & 0xff;
  bytes[1] = (lo >>> 8) & 0xff;
  bytes[2] = (lo >>> 16) & 0xff;
  bytes[3] = (lo >>> 24) & 0xff;
  if (width === 64) {
    bytes[4] = hi & 0xff;
    bytes[5] = (hi >>> 8) & 0xff;
    bytes[6] = (hi >>> 16) & 0xff;
    bytes[7] = (hi >>> 24) & 0xff;
  }
  return bytes;
}


function encodeUTF8Bytes(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i) | 0;
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1) | 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
        i++;
      } else {
        bytes.push(0xef, 0xbf, 0xbd);
      }
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function toByteBuffer(bytes) {
  return true ? bufFrom(bytes) : Uint8Array.from(bytes);
}

function decodeUTF8(bytes, context = 'string') {
  let out = '';
  let i = 0;
  const len = bytes.length;
  while (i < len) {
    const b0 = bytes[i++] & 0xff;
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      if (i >= len) throw new Error(`Invalid UTF-8 (${context})`);
      const b1 = bytes[i++] & 0xff;
      if ((b1 & 0xc0) !== 0x80) throw new Error(`Invalid UTF-8 (${context})`);
      const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      if (cp < 0x80) throw new Error(`Invalid UTF-8 (${context})`);
      out += String.fromCharCode(cp);
    } else if ((b0 & 0xf0) === 0xe0) {
      if (i + 1 >= len) throw new Error(`Invalid UTF-8 (${context})`);
      const b1 = bytes[i++] & 0xff;
      const b2 = bytes[i++] & 0xff;
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) throw new Error(`Invalid UTF-8 (${context})`);
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error(`Invalid UTF-8 (${context})`);
      out += String.fromCharCode(cp);
    } else if ((b0 & 0xf8) === 0xf0) {
      if (i + 2 >= len) throw new Error(`Invalid UTF-8 (${context})`);
      const b1 = bytes[i++] & 0xff;
      const b2 = bytes[i++] & 0xff;
      const b3 = bytes[i++] & 0xff;
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) throw new Error(`Invalid UTF-8 (${context})`);
      const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      if (cp < 0x10000 || cp > 0x10ffff) throw new Error(`Invalid UTF-8 (${context})`);
      const s = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (s >> 10), 0xdc00 + (s & 0x3ff));
    } else {
      throw new Error(`Invalid UTF-8 (${context})`);
    }
  }
  return out;
}

function quoteWatBytes(bytes) {
  const hex = '0123456789abcdef';
  let text = '"';
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] & 0xff;
    if (byte >= 0x20 && byte <= 0x7e && byte !== 0x22 && byte !== 0x5c) {
      text += String.fromCharCode(byte);
    } else {
      var hiN = (byte >> 4) & 0xf;
      var loN = byte & 0xf;
      text += '\\' + hex.slice(hiN, hiN + 1) + hex.slice(loN, loN + 1);
    }
  }
  return text + '"';
}

function quoteWatName(name) {
  return quoteWatBytes(encodeUTF8Bytes(name));
}

function decodeWatString(raw) {
  if (raw.length < 2 || raw[0] !== '"' || raw[raw.length - 1] !== '"') throw new Error('Invalid WAT string delimiters');
  const text = raw.slice(1, -1);
  const bytes = [];
  const appendScalar = value => {
    if (value < 0x80) {
      bytes.push(value);
    } else if (value < 0x800) {
      bytes.push(0xc0 | (value >> 6), 0x80 | (value & 0x3f));
    } else if (value < 0x10000) {
      bytes.push(0xe0 | (value >> 12), 0x80 | ((value >> 6) & 0x3f), 0x80 | (value & 0x3f));
    } else {
      bytes.push(0xf0 | (value >> 18), 0x80 | ((value >> 12) & 0x3f), 0x80 | ((value >> 6) & 0x3f), 0x80 | (value & 0x3f));
    }
  };
  const escapes = { n: 10, t: 9, r: 13, '"': 34, "'": 39, '\\': 92 };
  for (let i = 0; i < text.length;) {
    if (text[i] === '\\') {
      const escape = text[i + 1];
      if (Object.prototype.hasOwnProperty.call(escapes, escape)) {
        bytes.push(escapes[escape]);
        i += 2;
      } else if (/^[0-9a-fA-F]{2}$/.test(text.slice(i + 1, i + 3))) {
        bytes.push(watParseInt(text.slice(i + 1, i + 3), 16));
        i += 3;
      } else if (escape === 'u') {
        const match = text.slice(i).match(/^\\u\{([0-9a-fA-F](?:_?[0-9a-fA-F])*)\}/);
        if (!match) throw new Error(`Invalid WAT Unicode escape at string offset ${i}`);
        const value = watParseInt(match[1].replace(/_/g, ''), 16);
        if (value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) {
          throw new Error(`Invalid Unicode scalar in WAT string at offset ${i}`);
        }
        appendScalar(value);
        i += match[0].length;
      } else {
        throw new Error(`Invalid WAT string escape at offset ${i}`);
      }
    } else {
      let value = text.charCodeAt(i) | 0;
      if (value >= 0xd800 && value <= 0xdbff && i + 1 < text.length) {
        const next = text.charCodeAt(i + 1) | 0;
        if (next >= 0xdc00 && next <= 0xdfff) {
          value = 0x10000 + ((value - 0xd800) << 10) + (next - 0xdc00);
        }
      }
      if (value < 0x20 || value === 0x7f || (value >= 0xd800 && value <= 0xdfff) || value === 0x22) {
        throw new Error(`Invalid character in WAT string at offset ${i}`);
      }
      appendScalar(value);
      i += value > 0xffff ? 2 : 1;
    }
  }
  return toByteBuffer(bytes);
}


/**
 * WAT to WASM Assembler
 * Converts WebAssembly Text format to WASM binary
 */
'use strict';




function decodeString(r) { return decodeWatString(r); }

// ============================================================================
// ENCODING HELPERS
// ============================================================================

function encodeULEB128(value) {
  var v = value | 0;
  const bytes = [];
  do {
    let b = v & 0x7f;
    v = (v >>> 7) | 0;
    if (v !== 0) b |= 0x80;
    bytes.push(b);
  } while (v !== 0);
  return bufFrom(bytes);
}

function i64FromNumber(value) {
  var v = value | 0;
  return { lo: v, hi: (v < 0 ? -1 : 0) };
}

function i64Neg(pair) {
  var plo = pair.lo | 0;
  var phi = pair.hi | 0;
  var lo = (~plo + 1) | 0;
  var hi = (~phi + (lo === 0 ? 1 : 0)) | 0;
  return { lo: lo, hi: hi };
}

function i64MulAdd(pair, mul, add) {
  var plo = pair.lo | 0;
  var phi = pair.hi | 0;
  var a0 = plo & 0xffff;
  var a1 = plo >>> 16;
  var a2 = phi & 0xffff;
  var a3 = phi >>> 16;
  var p0 = a0 * mul + add;
  var p1 = a1 * mul + watFloor(p0 / 65536);
  var p2 = a2 * mul + watFloor(p1 / 65536);
  var p3 = a3 * mul + watFloor(p2 / 65536);
  return {
    lo: (((p1 & 0xffff) << 16) | (p0 & 0xffff)) | 0,
    hi: (((p3 & 0xffff) << 16) | (p2 & 0xffff)) | 0
  };
}

function i64ToDecString(pair) {
  var hiI = pair.hi | 0;
  var loI = pair.lo | 0;
  var hiH = (hiI >>> 16) & 0xffff;
  var hiL = hiI & 0xffff;
  var loH = (loI >>> 16) & 0xffff;
  var loL = loI & 0xffff;
  var hi = 0.0;
  hi = hiH * 65536.0 + hiL;
  var lo = 0.0;
  lo = loH * 65536.0 + loL;
  if (hi === 0.0) return String(lo);
  var digits = [];
  while (hi > 0 || lo > 0) {
    var qHi = watFloor(hi / 10);
    var remHi = hi - qHi * 10;
    var numLo = remHi * 4294967296.0 + lo;
    var qLo = watFloor(numLo / 10);
    var rem = numLo - qLo * 10;
    digits.push(String(rem));
    hi = qHi;
    lo = qLo;
  }
  return digits.reverse().join('');
}

function encodeSLEB128Pair(pair) {
  var lo = pair.lo | 0;
  var hi = pair.hi | 0;
  var bytes = [];
  var more = true;
  while (more) {
    var b = lo & 0x7f;
    var nextLo = ((lo >>> 7) | ((hi & 0x7f) << 25)) | 0;
    var nextHi = (hi >> 7) | 0;
    lo = nextLo;
    hi = nextHi;
    var signBitSet = (b & 0x40) ? 1 : 0;
    if ((lo === 0 && hi === 0 && signBitSet === 0) ||
        (lo === -1 && hi === -1 && signBitSet !== 0)) {
      more = false;
    } else {
      b |= 0x80;
    }
    bytes.push(b);
  }
  return bufFrom(bytes);
}

function encodeSLEB128(value) {
  return encodeSLEB128Pair(i64FromNumber(value));
}

// ============================================================================
// SECTION / TYPE ENCODING HELPERS
// ============================================================================

function encodeUTF8(s) { return encodeUTF8Bytes(s); }
function encodeVecU8(buf) { return bufConcat([encodeULEB128(buf.length), buf]); }
function encodeSection(id, content) {
  return bufConcat([bufFrom([id]), encodeULEB128(content.length), content]);
}

// ============================================================================
// VALUE TYPE CODES
// ============================================================================

function lookupValTypeCode(op) {
  if (op === "i32") return 0x7f;
  if (op === "i64") return 0x7e;
  if (op === "f32") return 0x7d;
  if (op === "f64") return 0x7c;
  if (op === "v128") return 0x7b;
  if (op === "funcref") return 0x70;
  if (op === "externref") return 0x6f;
  if (op === "exnref") return 0x69;
    return -1;
}

function lookupPackedTypeCode(op) {
  if (op === "i8") return 0x78;
  if (op === "i16") return 0x77;
    return -1;
}

function lookupHeapTypeCode(op) {
  if (op === "func") return 0x70;
  if (op === "extern") return 0x6f;
  if (op === "exn") return 0x69;
  if (op === "any") return 0x6e;
  if (op === "eq") return 0x6d;
  if (op === "i31") return 0x6c;
  if (op === "struct") return 0x6b;
  if (op === "array") return 0x6a;
  if (op === "none") return 0x71;
  if (op === "nofunc") return 0x73;
  if (op === "noexn") return 0x74;
  if (op === "noextern") return 0x72;
  if (op === "funcref") return 0x70;
  if (op === "externref") return 0x6f;
  if (op === "exnref") return 0x69;
    return -1;
}

// ============================================================================
// OPCODE TABLES
// ============================================================================

function lookupOpcode(op) {
  if (op === "unreachable") return 0x00;
  if (op === "nop") return 0x01;
  if (op === "block") return 0x02;
  if (op === "loop") return 0x03;
  if (op === "if") return 0x04;
  if (op === "else") return 0x05;
  if (op === "end") return 0x0b;
  if (op === "br") return 0x0c;
  if (op === "br_if") return 0x0d;
  if (op === "br_table") return 0x0e;
  if (op === "return") return 0x0f;
  if (op === "call") return 0x10;
  if (op === "call_indirect") return 0x11;
  if (op === "return_call") return 0x12;
  if (op === "return_call_indirect") return 0x13;
  if (op === "call_ref") return 0x14;
  if (op === "return_call_ref") return 0x15;
  if (op === "throw") return 0x08;
  if (op === "throw_ref") return 0x0a;
  if (op === "rethrow") return 0x09;
  if (op === "try") return 0x06;
  if (op === "catch") return 0x07;
  if (op === "catch_all") return 0x19;
  if (op === "br_on_null") return 0xd5;
  if (op === "br_on_non_null") return 0xd6;
  if (op === "ref.null") return 0xd0;
  if (op === "ref.is_null") return 0xd1;
  if (op === "ref.func") return 0xd2;
  if (op === "ref.as_non_null") return 0xd4;
  if (op === "ref.eq") return 0xd3;
  if (op === "drop") return 0x1a;
  if (op === "select") return 0x1b;
  if (op === "local.get") return 0x20;
  if (op === "local.set") return 0x21;
  if (op === "local.tee") return 0x22;
  if (op === "global.get") return 0x23;
  if (op === "global.set") return 0x24;
  if (op === "table.get") return 0x25;
  if (op === "table.set") return 0x26;
  if (op === "i32.load") return 0x28;
  if (op === "i64.load") return 0x29;
  if (op === "f32.load") return 0x2a;
  if (op === "f64.load") return 0x2b;
  if (op === "i32.load8_s") return 0x2c;
  if (op === "i32.load8_u") return 0x2d;
  if (op === "i32.load16_s") return 0x2e;
  if (op === "i32.load16_u") return 0x2f;
  if (op === "i64.load8_s") return 0x30;
  if (op === "i64.load8_u") return 0x31;
  if (op === "i64.load16_s") return 0x32;
  if (op === "i64.load16_u") return 0x33;
  if (op === "i64.load32_s") return 0x34;
  if (op === "i64.load32_u") return 0x35;
  if (op === "i32.store") return 0x36;
  if (op === "i64.store") return 0x37;
  if (op === "f32.store") return 0x38;
  if (op === "f64.store") return 0x39;
  if (op === "i32.store8") return 0x3a;
  if (op === "i32.store16") return 0x3b;
  if (op === "i64.store8") return 0x3c;
  if (op === "i64.store16") return 0x3d;
  if (op === "i64.store32") return 0x3e;
  if (op === "memory.size") return 0x3f;
  if (op === "memory.grow") return 0x40;
  if (op === "i32.const") return 0x41;
  if (op === "i64.const") return 0x42;
  if (op === "f32.const") return 0x43;
  if (op === "f64.const") return 0x44;
  if (op === "i32.eqz") return 0x45;
  if (op === "i32.eq") return 0x46;
  if (op === "i32.ne") return 0x47;
  if (op === "i32.lt_s") return 0x48;
  if (op === "i32.lt_u") return 0x49;
  if (op === "i32.gt_s") return 0x4a;
  if (op === "i32.gt_u") return 0x4b;
  if (op === "i32.le_s") return 0x4c;
  if (op === "i32.le_u") return 0x4d;
  if (op === "i32.ge_s") return 0x4e;
  if (op === "i32.ge_u") return 0x4f;
  if (op === "i64.eqz") return 0x50;
  if (op === "i64.eq") return 0x51;
  if (op === "i64.ne") return 0x52;
  if (op === "i64.lt_s") return 0x53;
  if (op === "i64.lt_u") return 0x54;
  if (op === "i64.gt_s") return 0x55;
  if (op === "i64.gt_u") return 0x56;
  if (op === "i64.le_s") return 0x57;
  if (op === "i64.le_u") return 0x58;
  if (op === "i64.ge_s") return 0x59;
  if (op === "i64.ge_u") return 0x5a;
  if (op === "f32.eq") return 0x5b;
  if (op === "f32.ne") return 0x5c;
  if (op === "f32.lt") return 0x5d;
  if (op === "f32.gt") return 0x5e;
  if (op === "f32.le") return 0x5f;
  if (op === "f32.ge") return 0x60;
  if (op === "f64.eq") return 0x61;
  if (op === "f64.ne") return 0x62;
  if (op === "f64.lt") return 0x63;
  if (op === "f64.gt") return 0x64;
  if (op === "f64.le") return 0x65;
  if (op === "f64.ge") return 0x66;
  if (op === "i32.clz") return 0x67;
  if (op === "i32.ctz") return 0x68;
  if (op === "i32.popcnt") return 0x69;
  if (op === "i32.add") return 0x6a;
  if (op === "i32.sub") return 0x6b;
  if (op === "i32.mul") return 0x6c;
  if (op === "i32.div_s") return 0x6d;
  if (op === "i32.div_u") return 0x6e;
  if (op === "i32.rem_s") return 0x6f;
  if (op === "i32.rem_u") return 0x70;
  if (op === "i32.and") return 0x71;
  if (op === "i32.or") return 0x72;
  if (op === "i32.xor") return 0x73;
  if (op === "i32.shl") return 0x74;
  if (op === "i32.shr_s") return 0x75;
  if (op === "i32.shr_u") return 0x76;
  if (op === "i32.rotl") return 0x77;
  if (op === "i32.rotr") return 0x78;
  if (op === "i64.clz") return 0x79;
  if (op === "i64.ctz") return 0x7a;
  if (op === "i64.popcnt") return 0x7b;
  if (op === "i64.add") return 0x7c;
  if (op === "i64.sub") return 0x7d;
  if (op === "i64.mul") return 0x7e;
  if (op === "i64.div_s") return 0x7f;
  if (op === "i64.div_u") return 0x80;
  if (op === "i64.rem_s") return 0x81;
  if (op === "i64.rem_u") return 0x82;
  if (op === "i64.and") return 0x83;
  if (op === "i64.or") return 0x84;
  if (op === "i64.xor") return 0x85;
  if (op === "i64.shl") return 0x86;
  if (op === "i64.shr_s") return 0x87;
  if (op === "i64.shr_u") return 0x88;
  if (op === "i64.rotl") return 0x89;
  if (op === "i64.rotr") return 0x8a;
  if (op === "f32.abs") return 0x8b;
  if (op === "f32.neg") return 0x8c;
  if (op === "f32.ceil") return 0x8d;
  if (op === "f32.floor") return 0x8e;
  if (op === "f32.trunc") return 0x8f;
  if (op === "f32.nearest") return 0x90;
  if (op === "f32.sqrt") return 0x91;
  if (op === "f32.add") return 0x92;
  if (op === "f32.sub") return 0x93;
  if (op === "f32.mul") return 0x94;
  if (op === "f32.div") return 0x95;
  if (op === "f32.min") return 0x96;
  if (op === "f32.max") return 0x97;
  if (op === "f32.copysign") return 0x98;
  if (op === "f64.abs") return 0x99;
  if (op === "f64.neg") return 0x9a;
  if (op === "f64.ceil") return 0x9b;
  if (op === "f64.floor") return 0x9c;
  if (op === "f64.trunc") return 0x9d;
  if (op === "f64.nearest") return 0x9e;
  if (op === "f64.sqrt") return 0x9f;
  if (op === "f64.add") return 0xa0;
  if (op === "f64.sub") return 0xa1;
  if (op === "f64.mul") return 0xa2;
  if (op === "f64.div") return 0xa3;
  if (op === "f64.min") return 0xa4;
  if (op === "f64.max") return 0xa5;
  if (op === "f64.copysign") return 0xa6;
  if (op === "i32.wrap_i64") return 0xa7;
  if (op === "i32.trunc_f32_s") return 0xa8;
  if (op === "i32.trunc_f32_u") return 0xa9;
  if (op === "i32.trunc_f64_s") return 0xaa;
  if (op === "i32.trunc_f64_u") return 0xab;
  if (op === "i64.extend_i32_s") return 0xac;
  if (op === "i64.extend_i32_u") return 0xad;
  if (op === "i64.trunc_f32_s") return 0xae;
  if (op === "i64.trunc_f32_u") return 0xaf;
  if (op === "i64.trunc_f64_s") return 0xb0;
  if (op === "i64.trunc_f64_u") return 0xb1;
  if (op === "f32.convert_i32_s") return 0xb2;
  if (op === "f32.convert_i32_u") return 0xb3;
  if (op === "f32.convert_i64_s") return 0xb4;
  if (op === "f32.convert_i64_u") return 0xb5;
  if (op === "f32.demote_f64") return 0xb6;
  if (op === "f64.convert_i32_s") return 0xb7;
  if (op === "f64.convert_i32_u") return 0xb8;
  if (op === "f64.convert_i64_s") return 0xb9;
  if (op === "f64.convert_i64_u") return 0xba;
  if (op === "f64.promote_f32") return 0xbb;
  if (op === "i32.reinterpret_f32") return 0xbc;
  if (op === "i64.reinterpret_f64") return 0xbd;
  if (op === "f32.reinterpret_i32") return 0xbe;
  if (op === "f64.reinterpret_i64") return 0xbf;
  if (op === "i32.extend8_s") return 0xc0;
  if (op === "i32.extend16_s") return 0xc1;
  if (op === "i64.extend8_s") return 0xc2;
  if (op === "i64.extend16_s") return 0xc3;
  if (op === "i64.extend32_s") return 0xc4;
    return -1;
}

// 0xFC prefix (bulk memory, sat truncation, misc table ops)
function lookupOpcodeFC(op) {
  if (op === "i32.trunc_sat_f32_s") return 0;
  if (op === "i32.trunc_sat_f32_u") return 1;
  if (op === "i32.trunc_sat_f64_s") return 2;
  if (op === "i32.trunc_sat_f64_u") return 3;
  if (op === "i64.trunc_sat_f32_s") return 4;
  if (op === "i64.trunc_sat_f32_u") return 5;
  if (op === "i64.trunc_sat_f64_s") return 6;
  if (op === "i64.trunc_sat_f64_u") return 7;
  if (op === "memory.init") return 8;
  if (op === "data.drop") return 9;
  if (op === "memory.copy") return 10;
  if (op === "memory.fill") return 11;
  if (op === "table.init") return 12;
  if (op === "elem.drop") return 13;
  if (op === "table.copy") return 14;
  if (op === "table.grow") return 15;
  if (op === "table.size") return 16;
  if (op === "table.fill") return 17;
    return -1;
}

// 0xFB prefix (GC)
function lookupOpcodeFB(op) {
  if (op === "struct.new") return 0x00;
  if (op === "struct.new_default") return 0x01;
  if (op === "struct.get") return 0x02;
  if (op === "struct.get_s") return 0x03;
  if (op === "struct.get_u") return 0x04;
  if (op === "struct.set") return 0x05;
  if (op === "array.new") return 0x06;
  if (op === "array.new_default") return 0x07;
  if (op === "array.new_fixed") return 0x08;
  if (op === "array.new_data") return 0x09;
  if (op === "array.new_elem") return 0x0a;
  if (op === "array.get") return 0x0b;
  if (op === "array.get_s") return 0x0c;
  if (op === "array.get_u") return 0x0d;
  if (op === "array.set") return 0x0e;
  if (op === "array.len") return 0x0f;
  if (op === "array.fill") return 0x10;
  if (op === "array.copy") return 0x11;
  if (op === "array.init_data") return 0x12;
  if (op === "array.init_elem") return 0x13;
  if (op === "ref.test") return 0x14;
  if (op === "ref.cast") return 0x16;
  if (op === "br_on_cast") return 0x18;
  if (op === "br_on_cast_fail") return 0x19;
  if (op === "any.convert_extern") return 0x1a;
  if (op === "extern.convert_any") return 0x1b;
  if (op === "ref.i31") return 0x1c;
  if (op === "i31.get_s") return 0x1d;
  if (op === "i31.get_u") return 0x1e;
    return -1;
}

// 0xFD prefix (SIMD)
function lookupOpcodeFD(op) {
  if (op === "v128.load") return 0;
  if (op === "v128.load8x8_s") return 1;
  if (op === "v128.load8x8_u") return 2;
  if (op === "v128.load16x4_s") return 3;
  if (op === "v128.load16x4_u") return 4;
  if (op === "v128.load32x2_s") return 5;
  if (op === "v128.load32x2_u") return 6;
  if (op === "v128.load8_splat") return 7;
  if (op === "v128.load16_splat") return 8;
  if (op === "v128.load32_splat") return 9;
  if (op === "v128.load64_splat") return 10;
  if (op === "v128.store") return 11;
  if (op === "v128.const") return 12;
  if (op === "i8x16.shuffle") return 13;
  if (op === "i8x16.swizzle") return 14;
  if (op === "i8x16.splat") return 15;
  if (op === "i16x8.splat") return 16;
  if (op === "i32x4.splat") return 17;
  if (op === "i64x2.splat") return 18;
  if (op === "f32x4.splat") return 19;
  if (op === "f64x2.splat") return 20;
  if (op === "i8x16.extract_lane_s") return 21;
  if (op === "i8x16.extract_lane_u") return 22;
  if (op === "i8x16.replace_lane") return 23;
  if (op === "i16x8.extract_lane_s") return 24;
  if (op === "i16x8.extract_lane_u") return 25;
  if (op === "i16x8.replace_lane") return 26;
  if (op === "i32x4.extract_lane") return 27;
  if (op === "i32x4.replace_lane") return 28;
  if (op === "i64x2.extract_lane") return 29;
  if (op === "i64x2.replace_lane") return 30;
  if (op === "f32x4.extract_lane") return 31;
  if (op === "f32x4.replace_lane") return 32;
  if (op === "f64x2.extract_lane") return 33;
  if (op === "f64x2.replace_lane") return 34;
  if (op === "i8x16.eq") return 35;
  if (op === "i8x16.ne") return 36;
  if (op === "i8x16.lt_s") return 37;
  if (op === "i8x16.lt_u") return 38;
  if (op === "i8x16.gt_s") return 39;
  if (op === "i8x16.gt_u") return 40;
  if (op === "i8x16.le_s") return 41;
  if (op === "i8x16.le_u") return 42;
  if (op === "i8x16.ge_s") return 43;
  if (op === "i8x16.ge_u") return 44;
  if (op === "i16x8.eq") return 45;
  if (op === "i16x8.ne") return 46;
  if (op === "i16x8.lt_s") return 47;
  if (op === "i16x8.lt_u") return 48;
  if (op === "i16x8.gt_s") return 49;
  if (op === "i16x8.gt_u") return 50;
  if (op === "i16x8.le_s") return 51;
  if (op === "i16x8.le_u") return 52;
  if (op === "i16x8.ge_s") return 53;
  if (op === "i16x8.ge_u") return 54;
  if (op === "i32x4.eq") return 55;
  if (op === "i32x4.ne") return 56;
  if (op === "i32x4.lt_s") return 57;
  if (op === "i32x4.lt_u") return 58;
  if (op === "i32x4.gt_s") return 59;
  if (op === "i32x4.gt_u") return 60;
  if (op === "i32x4.le_s") return 61;
  if (op === "i32x4.le_u") return 62;
  if (op === "i32x4.ge_s") return 63;
  if (op === "i32x4.ge_u") return 64;
  if (op === "i64x2.eq") return 214;
  if (op === "i64x2.ne") return 215;
  if (op === "i64x2.lt_s") return 216;
  if (op === "i64x2.gt_s") return 217;
  if (op === "i64x2.le_s") return 218;
  if (op === "i64x2.ge_s") return 219;
  if (op === "f32x4.eq") return 65;
  if (op === "f32x4.ne") return 66;
  if (op === "f32x4.lt") return 67;
  if (op === "f32x4.gt") return 68;
  if (op === "f32x4.le") return 69;
  if (op === "f32x4.ge") return 70;
  if (op === "f64x2.eq") return 71;
  if (op === "f64x2.ne") return 72;
  if (op === "f64x2.lt") return 73;
  if (op === "f64x2.gt") return 74;
  if (op === "f64x2.le") return 75;
  if (op === "f64x2.ge") return 76;
  if (op === "v128.not") return 77;
  if (op === "v128.and") return 78;
  if (op === "v128.andnot") return 79;
  if (op === "v128.or") return 80;
  if (op === "v128.xor") return 81;
  if (op === "v128.bitselect") return 82;
  if (op === "v128.any_true") return 83;
  if (op === "v128.load8_lane") return 84;
  if (op === "v128.load16_lane") return 85;
  if (op === "v128.load32_lane") return 86;
  if (op === "v128.load64_lane") return 87;
  if (op === "v128.store8_lane") return 88;
  if (op === "v128.store16_lane") return 89;
  if (op === "v128.store32_lane") return 90;
  if (op === "v128.store64_lane") return 91;
  if (op === "v128.load32_zero") return 92;
  if (op === "v128.load64_zero") return 93;
  if (op === "f32x4.demote_f64x2_zero") return 94;
  if (op === "f64x2.promote_low_f32x4") return 95;
  if (op === "i8x16.abs") return 96;
  if (op === "i8x16.neg") return 97;
  if (op === "i8x16.popcnt") return 98;
  if (op === "i8x16.all_true") return 99;
  if (op === "i8x16.bitmask") return 100;
  if (op === "i8x16.narrow_i16x8_s") return 101;
  if (op === "i8x16.narrow_i16x8_u") return 102;
  if (op === "f32x4.ceil") return 103;
  if (op === "f32x4.floor") return 104;
  if (op === "f32x4.trunc") return 105;
  if (op === "f32x4.nearest") return 106;
  if (op === "i8x16.shl") return 107;
  if (op === "i8x16.shr_s") return 108;
  if (op === "i8x16.shr_u") return 109;
  if (op === "i8x16.add") return 110;
  if (op === "i8x16.add_sat_s") return 111;
  if (op === "i8x16.add_sat_u") return 112;
  if (op === "i8x16.sub") return 113;
  if (op === "i8x16.sub_sat_s") return 114;
  if (op === "i8x16.sub_sat_u") return 115;
  if (op === "f64x2.ceil") return 116;
  if (op === "f64x2.floor") return 117;
  if (op === "i8x16.min_s") return 118;
  if (op === "i8x16.min_u") return 119;
  if (op === "i8x16.max_s") return 120;
  if (op === "i8x16.max_u") return 121;
  if (op === "f64x2.trunc") return 122;
  if (op === "i8x16.avgr_u") return 123;
  if (op === "i16x8.extadd_pairwise_i8x16_s") return 124;
  if (op === "i16x8.extadd_pairwise_i8x16_u") return 125;
  if (op === "i32x4.extadd_pairwise_i16x8_s") return 126;
  if (op === "i32x4.extadd_pairwise_i16x8_u") return 127;
  if (op === "i16x8.abs") return 128;
  if (op === "i16x8.neg") return 129;
  if (op === "i16x8.q15mulr_sat_s") return 130;
  if (op === "i16x8.all_true") return 131;
  if (op === "i16x8.bitmask") return 132;
  if (op === "i16x8.narrow_i32x4_s") return 133;
  if (op === "i16x8.narrow_i32x4_u") return 134;
  if (op === "i16x8.extend_low_i8x16_s") return 135;
  if (op === "i16x8.extend_high_i8x16_s") return 136;
  if (op === "i16x8.extend_low_i8x16_u") return 137;
  if (op === "i16x8.extend_high_i8x16_u") return 138;
  if (op === "i16x8.shl") return 139;
  if (op === "i16x8.shr_s") return 140;
  if (op === "i16x8.shr_u") return 141;
  if (op === "i16x8.add") return 142;
  if (op === "i16x8.add_sat_s") return 143;
  if (op === "i16x8.add_sat_u") return 144;
  if (op === "i16x8.sub") return 145;
  if (op === "i16x8.sub_sat_s") return 146;
  if (op === "i16x8.sub_sat_u") return 147;
  if (op === "f64x2.nearest") return 148;
  if (op === "i16x8.mul") return 149;
  if (op === "i16x8.min_s") return 150;
  if (op === "i16x8.min_u") return 151;
  if (op === "i16x8.max_s") return 152;
  if (op === "i16x8.max_u") return 153;
  if (op === "i16x8.avgr_u") return 155;
  if (op === "i16x8.extmul_low_i8x16_s") return 156;
  if (op === "i16x8.extmul_high_i8x16_s") return 157;
  if (op === "i16x8.extmul_low_i8x16_u") return 158;
  if (op === "i16x8.extmul_high_i8x16_u") return 159;
  if (op === "i32x4.abs") return 160;
  if (op === "i32x4.neg") return 161;
  if (op === "i32x4.all_true") return 163;
  if (op === "i32x4.bitmask") return 164;
  if (op === "i32x4.extend_low_i16x8_s") return 167;
  if (op === "i32x4.extend_high_i16x8_s") return 168;
  if (op === "i32x4.extend_low_i16x8_u") return 169;
  if (op === "i32x4.extend_high_i16x8_u") return 170;
  if (op === "i32x4.shl") return 171;
  if (op === "i32x4.shr_s") return 172;
  if (op === "i32x4.shr_u") return 173;
  if (op === "i32x4.add") return 174;
  if (op === "i32x4.sub") return 177;
  if (op === "i32x4.mul") return 181;
  if (op === "i32x4.min_s") return 182;
  if (op === "i32x4.min_u") return 183;
  if (op === "i32x4.max_s") return 184;
  if (op === "i32x4.max_u") return 185;
  if (op === "i32x4.dot_i16x8_s") return 186;
  if (op === "i32x4.extmul_low_i16x8_s") return 188;
  if (op === "i32x4.extmul_high_i16x8_s") return 189;
  if (op === "i32x4.extmul_low_i16x8_u") return 190;
  if (op === "i32x4.extmul_high_i16x8_u") return 191;
  if (op === "i64x2.abs") return 192;
  if (op === "i64x2.neg") return 193;
  if (op === "i64x2.all_true") return 195;
  if (op === "i64x2.bitmask") return 196;
  if (op === "i64x2.extend_low_i32x4_s") return 199;
  if (op === "i64x2.extend_high_i32x4_s") return 200;
  if (op === "i64x2.extend_low_i32x4_u") return 201;
  if (op === "i64x2.extend_high_i32x4_u") return 202;
  if (op === "i64x2.shl") return 203;
  if (op === "i64x2.shr_s") return 204;
  if (op === "i64x2.shr_u") return 205;
  if (op === "i64x2.add") return 206;
  if (op === "i64x2.sub") return 209;
  if (op === "i64x2.mul") return 213;
  if (op === "i64x2.extmul_low_i32x4_s") return 220;
  if (op === "i64x2.extmul_high_i32x4_s") return 221;
  if (op === "i64x2.extmul_low_i32x4_u") return 222;
  if (op === "i64x2.extmul_high_i32x4_u") return 223;
  if (op === "f32x4.abs") return 224;
  if (op === "f32x4.neg") return 225;
  if (op === "f32x4.sqrt") return 227;
  if (op === "f32x4.add") return 228;
  if (op === "f32x4.sub") return 229;
  if (op === "f32x4.mul") return 230;
  if (op === "f32x4.div") return 231;
  if (op === "f32x4.min") return 232;
  if (op === "f32x4.max") return 233;
  if (op === "f32x4.pmin") return 234;
  if (op === "f32x4.pmax") return 235;
  if (op === "f64x2.abs") return 236;
  if (op === "f64x2.neg") return 237;
  if (op === "f64x2.sqrt") return 239;
  if (op === "f64x2.add") return 240;
  if (op === "f64x2.sub") return 241;
  if (op === "f64x2.mul") return 242;
  if (op === "f64x2.div") return 243;
  if (op === "f64x2.min") return 244;
  if (op === "f64x2.max") return 245;
  if (op === "f64x2.pmin") return 246;
  if (op === "f64x2.pmax") return 247;
  if (op === "i32x4.trunc_sat_f32x4_s") return 248;
  if (op === "i32x4.trunc_sat_f32x4_u") return 249;
  if (op === "f32x4.convert_i32x4_s") return 250;
  if (op === "f32x4.convert_i32x4_u") return 251;
  if (op === "i32x4.trunc_sat_f64x2_s_zero") return 252;
  if (op === "i32x4.trunc_sat_f64x2_u_zero") return 253;
  if (op === "f64x2.convert_low_i32x4_s") return 254;
  if (op === "f64x2.convert_low_i32x4_u") return 255;
    return -1;
}

// ============================================================================
// TREE HELPERS — walk the concrete parse tree from the adapter
// ============================================================================

function tChildren(node) { return (node && node.children) || []; }

function tChild(node, t0, t1, t2, t3) {
  var list = tChildren(node);
  for (var i = 0; i < list.length; i++) {
    var ty = list[i].type;
    if (ty === t0 || (t1 !== undefined && ty === t1) || (t2 !== undefined && ty === t2) || (t3 !== undefined && ty === t3)) {
      return list[i];
    }
  }
  return undefined;
}

function tChildrenOfType(node, t0, t1, t2, t3) {
  var list = tChildren(node);
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var ty = list[i].type;
    if (ty === t0 || (t1 !== undefined && ty === t1) || (t2 !== undefined && ty === t2) || (t3 !== undefined && ty === t3)) {
      out.push(list[i]);
    }
  }
  return out;
}

function tAllTerminals(node) {
  const result = [];
  function walk(n) {
    if (n.text !== undefined) { result.push(n); return; }
    for (const c of tChildren(n)) walk(c);
  }
  walk(node);
  return result;
}

function tFindFirst(node, type) {
  if (!node) return null;
  if (node.type === type) return node;
  for (const c of tChildren(node)) {
    const found = tFindFirst(c, type);
    if (found) return found;
  }
  return null;
}

function tFindAll(node, type, out = []) {
  if (!node) return out;
  if (node.type === type) out.push(node);
  for (const c of tChildren(node)) tFindAll(c, type, out);
  return out;
}

function tNameOf(node) {
  const idNode = tChild(node, 'id');
  if (!idNode) return null;
  const t = tChildren(idNode).find(c => c.text && c.text.startsWith('$'));
  return t ? t.text : null;
}

function tResolveIdxNode(node, idMap) {
  if (!node) return 0;
  const terms = tAllTerminals(node);
  const idTerm = terms.find(t => t.text && t.text.startsWith('$'));
  if (idTerm && idMap && idMap.has(idTerm.text)) return idMap.get(idTerm.text);
  const natTerm = terms.find(t => t.type === 'nat' || (t.text && /^\d+$/.test(t.text)));
  if (natTerm) return watParseInt(natTerm.text, 10);
  return 0;
}

function parseNum(text) {
  if (!text) return 0;
  text = text.trim().replace(/_/g, '');
  if (text.startsWith('+')) text = text.slice(1);
  if (text === 'inf') return 1.0 / 0.0;
  if (text === '-inf') return -1.0 / 0.0;
  if (text.startsWith('nan') || text.startsWith('-nan') || text.startsWith('+nan')) return 0.0 / 0.0;
  if (text.startsWith('0x') || text.startsWith('0X')) return watParseInt(text, 16);
  if (text.includes('.') || text.toLowerCase().includes('e')) return parseFloat(text);
  return watParseInt(text, 10) || 0;
}

function parseI64Pair(text) {
  if (!text) return { lo: 0, hi: 0 };
  var s = text.trim().replace(/_/g, '');
  var neg = false;
  if (s[0] === '-') {
    neg = true;
    s = s.slice(1);
  } else if (s[0] === '+') {
    s = s.slice(1);
  }
  var base = 10;
  if (s.startsWith('0x') || s.startsWith('0X')) {
    base = 16;
    s = s.slice(2);
  }
  var pair = { lo: 0, hi: 0 };
  for (var i = 0; i < s.length; i++) {
    var d = watParseInt(s[i], base);
    if (!Number.isNaN(d)) pair = i64MulAdd(pair, base, d);
  }
  return neg ? i64Neg(pair) : pair;
}

// ============================================================================
// MODULE CONTEXT — builds index spaces from parse tree
// ============================================================================

function createModuleContext(tree) {
  return {
    tree: tree,
    rawFuncWats: null,
    // Flattened subtype index space used by typeidx references.
    types: [],
    // Concrete rectype entries as they appear in the type section.
    typeEntries: [],
    funcs: [],
    tables: [],
    mems: [],
    globals: [],
    tags: [],
    exports: [],
    imports: [],
    elems: [],
    datas: [],
    start: null,
    funcDefs: [],
    globalDefs: [],
    typeIds: new Map(),
    funcIds: new Map(),
    tableIds: new Map(),
    memIds: new Map(),
    globalIds: new Map(),
    tagIds: new Map(),
    elemIds: new Map(),
    dataIds: new Map()
  };
}

// ============================================================================
// PASS 1 — build symbol tables
// ============================================================================

function buildSymbolTables(ctx) {
  const moduleNode = tFindFirst(ctx.tree, 'module');
  if (!moduleNode) throw new Error('No module node in parse tree');
  const moduleFields = tChildrenOfType(moduleNode, 'moduleField');

  let typeIndex = 0;
  for (const mf of moduleFields) {
    const inner = tChildren(mf)[0];
    if (!inner) continue;
    const defs = inner.type === 'recDef' ? tChildrenOfType(inner, 'typeDef') :
      inner.type === 'typeDef' ? [inner] : [];
    for (const def of defs) {
      const name = tNameOf(def);
      if (name) ctx.typeIds.set(name, typeIndex);
      const rectype = tChild(def, 'rectype');
      typeIndex += rectype && tFindFirst(rectype, 'TOKEN_rec') ?
        tChildrenOfType(rectype, 'subtype').length : 1;
    }
  }

  // Pass 1: explicit type definitions establish canonical typeidx numbering.
  // This keeps `(type N)` references stable even when imports use inline
  // signatures before the explicit type declarations in source order.
  for (const mf of moduleFields) {
    const inner = tChildren(mf)[0];
    if (!inner) continue;
    if (inner.type === 'typeDef') processTypeDef(ctx, inner);
    if (inner.type === 'recDef') {
      const start = ctx.types.length;
      const entryStart = ctx.typeEntries.length;
      for (const def of tChildrenOfType(inner, 'typeDef')) processTypeDef(ctx, def);
      const entries = ctx.typeEntries.splice(entryStart);
      if (entries.some(e => e.kind !== 'single')) throw new Error('Nested recursive type groups are not supported');
      ctx.typeEntries.push({ kind: 'rec', subtypes: ctx.types.slice(start) });
    }
  }

  // Pass 2: all remaining module fields.
  for (const mf of moduleFields) {
    const inner = tChildren(mf)[0];
    if (!inner) continue;
    if (inner.type === 'typeDef' || inner.type === 'recDef') continue;
    if (inner.type === 'importDef') processImportDef(ctx, inner);
    else if (inner.type === 'funcDef') processFuncDef(ctx, inner);
    else if (inner.type === 'globalDef') processGlobalDef(ctx, inner);
    else if (inner.type === 'memDef') processMemDef(ctx, inner);
    else if (inner.type === 'tableDef') processTableDef(ctx, inner);
    else if (inner.type === 'tagDef') processTagDef(ctx, inner);
    else if (inner.type === 'exportDef') processExportDef(ctx, inner);
    else if (inner.type === 'elemDef') {
      const ei = ctx.elems.length;
      const ename = tNameOf(inner);
      if (ename) ctx.elemIds.set(ename, ei);
      ctx.elems.push(inner);
    }
    else if (inner.type === 'dataDef') {
      const di = ctx.datas.length;
      const dname = tNameOf(inner);
      if (dname) ctx.dataIds.set(dname, di);
      ctx.datas.push(inner);
    }
    else if (inner.type === 'startDef') processStartDef(ctx, inner);
  }
}

function parseValueType(vtNode) {
  const terms = tAllTerminals(vtNode);
  if (terms.some(t => t.text === 'ref')) return terms.map(t => t.text).join(' ');
  for (const t of terms) {
    if (lookupValTypeCode(t.text) !== -1) return t.text;
  }
  throw new Error(`Unknown value type ${terms.map(t => t.text).join(' ')}`);
}

function encodeValueType(type, ctx) {
  if (lookupValTypeCode(type) !== -1) return bufFrom([lookupValTypeCode(type)]);
  const match = type.match(/^\(\s*ref\s+(null\s+)?([^\s()]+)\s*\)$/);
  if (!match) throw new Error(`Unknown value type ${type}`);
  return bufConcat([bufFrom([match[1] ? 0x63 : 0x64]), encodeHeapType(match[2], ctx)]);
}

function encodeHeapType(heap, ctx) {
  if (lookupHeapTypeCode(heap) !== -1) return bufFrom([lookupHeapTypeCode(heap)]);
  const index = heap.startsWith('$') ? ctx.typeIds.get(heap) : /^\d+$/.test(heap) ? Number(heap) : undefined;
  if (!Number.isInteger(index) || index < 0 || index > 0xffffffff) throw new Error(`Unknown heap type ${heap}`);
  return encodeSLEB33Index(index);
}

function parseFuncTypeSig(funcTypeNode) {
  if (!funcTypeNode) return { kind: 'func', params: [], results: [] };
  const params = [];
  const results = [];
  for (const pd of tChildrenOfType(funcTypeNode, 'paramDecl')) {
    for (const vt of tChildrenOfType(pd, 'valueType')) params.push(parseValueType(vt));
  }
  for (const rd of tChildrenOfType(funcTypeNode, 'resultDecl')) {
    for (const vt of tChildrenOfType(rd, 'valueType')) results.push(parseValueType(vt));
  }
  return { kind: 'func', params, results };
}

function parseStorageType(stNode) {
  const pt = tFindFirst(stNode, 'packType');
  if (pt) {
    const terms = tAllTerminals(pt).map(t => t.text);
    if (terms.includes('i8')) return { kind: 'packed', code: lookupPackedTypeCode('i8') };
    if (terms.includes('i16')) return { kind: 'packed', code: lookupPackedTypeCode('i16') };
  }
  const vt = tFindFirst(stNode, 'valueType');
  if (vt) return { kind: 'val', value: parseValueType(vt) };
  throw new Error('Missing field storage type');
}

function parseFieldType(fieldDeclNode) {
  const st = tFindFirst(fieldDeclNode, 'storagetype');
  const storage = parseStorageType(st);
  const mut = !!tFindFirst(fieldDeclNode, 'TOKEN_mut');
  return { storage, mutable: mut };
}

function parseCompTypeDesc(compTypeNode) {
  const ft = tChild(compTypeNode, 'funcType');
  if (ft) return parseFuncTypeSig(ft);

  const st = tChild(compTypeNode, 'structType');
  if (st) {
    const fields = tChildrenOfType(st, 'fieldDecl').map(parseFieldType);
    return { kind: 'struct', fields };
  }

  const at = tChild(compTypeNode, 'arrayType');
  if (at) {
    const fd = tChild(at, 'fieldDecl') || tChild(at, 'fieldType');
    const field = parseFieldType(fd);
    return { kind: 'array', field };
  }

  return { kind: 'func', params: [], results: [] };
}

function parseSubtypeDesc(ctx, subtypeNode) {
  const hasSub = !!tFindFirst(subtypeNode, 'TOKEN_sub');
  const hasFinal = !!tFindFirst(subtypeNode, 'TOKEN_final');
  // Plain `(type (func ...))` parses through `subtype -> comptype` without
  // an explicit `sub` keyword and should use the compact final encoding.
  const isFinal = hasSub ? hasFinal : true;
  const supertypes = tChildrenOfType(subtypeNode, 'supertype').map((st) => {
    const index = tFindFirst(st, 'typeidx');
    if (!index) throw new Error('Supertype requires a type index');
    const name = tAllTerminals(index).find(t => t.text.startsWith('$'));
    if (name && !ctx.typeIds.has(name.text)) throw new Error(`Unknown supertype ${name.text}`);
    return tResolveIdxNode(index, ctx.typeIds);
  });
  const comp = tChild(subtypeNode, 'comptype');
  const desc = comp ? parseCompTypeDesc(comp) : { kind: 'func', params: [], results: [] };
  desc.subtype = { isFinal, supertypes };
  return desc;
}

function parseRectypeDesc(ctx, rectypeNode) {
  if (!rectypeNode) {
    const fallback = { kind: 'func', params: [], results: [] };
    return { entry: { kind: 'single', subtype: fallback }, flat: [fallback] };
  }

  const hasRec = !!tFindFirst(rectypeNode, 'TOKEN_rec');
  const subtypes = tChildrenOfType(rectypeNode, 'subtype').map(st => parseSubtypeDesc(ctx, st));

  if (hasRec && subtypes.length > 0) {
    return {
      entry: { kind: 'rec', subtypes },
      flat: subtypes,
    };
  }

  if (subtypes.length > 0) {
    return {
      entry: { kind: 'single', subtype: subtypes[0] },
      flat: [subtypes[0]],
    };
  }

  const compTypes = tChildrenOfType(rectypeNode, 'comptype').map(parseCompTypeDesc);
  if (compTypes.length > 0) {
    return {
      entry: { kind: 'single', subtype: compTypes[0] },
      flat: [compTypes[0]],
    };
  }

  const fallback = parseCompTypeDesc(rectypeNode);
  return { entry: { kind: 'single', subtype: fallback }, flat: [fallback] };
}

function addSingleTypeEntry(ctx, subtypeDesc) {
  ctx.types.push(subtypeDesc);
  ctx.typeEntries.push({ kind: 'single', subtype: subtypeDesc });
}

function sigArraysEqual(a, b) {
  const arrA = a || [];
  const arrB = b || [];
  if (arrA.length !== arrB.length) return false;
  for (let i = 0; i < arrA.length; i++) {
    if (arrA[i] !== arrB[i]) return false;
  }
  return true;
}

function findOrAddFuncType(ctx, sig) {
  if (!sig || sig.kind !== 'func') sig = { kind: 'func', params: [], results: [] };
  for (let i = 0; i < ctx.types.length; i++) {
    const t = ctx.types[i];
    if (t && t.kind === 'func') {
      if (sigArraysEqual(t.params, sig.params) && sigArraysEqual(t.results, sig.results)) {
        return i;
      }
    }
  }
  const newIdx = ctx.types.length;
  addSingleTypeEntry(ctx, sig);
  return newIdx;
}

function resolveTypeUse(ctx, tuNode) {
  if (!tuNode) return findOrAddFuncType(ctx, { kind: 'func', params: [], results: [] });
  // Explicit (type $id/idx)
  const tidxNode = tChild(tuNode, 'typeidx');
  if (tidxNode) {
    return tResolveIdxNode(tidxNode, ctx.typeIds);
  }
  // Inline params/results
  const sig = parseFuncTypeSig(tuNode);
  return findOrAddFuncType(ctx, sig);
}

function processTypeDef(ctx, node) {
  const firstIdx = ctx.types.length;
  const name = tNameOf(node);
  if (name) ctx.typeIds.set(name, firstIdx);

  const rectype = tChild(node, 'rectype');
  if (rectype) {
    const parsed = parseRectypeDesc(ctx, rectype);
    ctx.typeEntries.push(parsed.entry);
    for (const st of parsed.flat) ctx.types.push(st);
    return;
  }

  // Fallback for parsers that expose funcType directly.
  const funcType = tFindFirst(node, 'funcType');
  addSingleTypeEntry(ctx, parseFuncTypeSig(funcType));
}

function processImportDef(ctx, node) {
  const strTerms = tChildren(node).filter(c => c.type === 'string');
  const modName = decodeUTF8(decodeString(strTerms[0].text), 'import module');
  const fieldName = decodeUTF8(decodeString(strTerms[1].text), 'import name');
  const descNode = tChild(node, 'importDesc');
  if (!descNode) return;
  const kind = tAllTerminals(descNode).map(t => t.text)
    .find(text => ['func', 'table', 'memory', 'global', 'tag'].includes(text));
  const importedId = tNameOf(descNode) || tNameOf(node);

  if (kind === 'func') {
    const idx = ctx.funcs.length;
    if (importedId) ctx.funcIds.set(importedId, idx);
    const typeIdx = resolveTypeUse(ctx, tChild(descNode, 'typeuse'));
    ctx.funcs.push({ typeIdx, imported: true });
    ctx.imports.push({ module: modName, name: fieldName, kind: 'func', idx: typeIdx });
  } else if (kind === 'table') {
    const idx = ctx.tables.length;
    if (importedId) ctx.tableIds.set(importedId, idx);
    ctx.tables.push({ imported: true, node: descNode });
    ctx.imports.push({ module: modName, name: fieldName, kind: 'table', node: descNode });
  } else if (kind === 'memory') {
    const idx = ctx.mems.length;
    if (importedId) ctx.memIds.set(importedId, idx);
    ctx.mems.push({ imported: true, node: descNode });
    ctx.imports.push({ module: modName, name: fieldName, kind: 'memory', node: descNode });
  } else if (kind === 'global') {
    const idx = ctx.globals.length;
    if (importedId) ctx.globalIds.set(importedId, idx);
    ctx.globals.push({ imported: true });
    ctx.imports.push({ module: modName, name: fieldName, kind: 'global', node: descNode });
  } else if (kind === 'tag') {
    const idx = ctx.tags.length;
    if (importedId) ctx.tagIds.set(importedId, idx);
    ctx.tags.push({ imported: true });
    const typeIdx = resolveTypeUse(ctx, tFindFirst(descNode, 'typeuse'));
    ctx.imports.push({ module: modName, name: fieldName, kind: 'tag', idx: typeIdx });
  }
}

function processInlineExports(ctx, node, kind, idx) {
  for (const ie of tChildrenOfType(node, 'inlineExport')) {
    const strTerm = tChildren(ie).find(c => c.type === 'string');
    if (strTerm) {
      const name = decodeUTF8(decodeString(strTerm.text), 'export name');
      ctx.exports.push({ name, kind, idx });
    }
  }
}

function processFuncDef(ctx, node) {
  const idx = ctx.funcs.length;
  const name = tNameOf(node);
  if (name) ctx.funcIds.set(name, idx);
  processInlineExports(ctx, node, 0, idx);
  const typeIdx = resolveTypeUse(ctx, tChild(node, 'typeuse'));
  ctx.funcs.push({ typeIdx, imported: false });
  ctx.funcDefs.push(node);
}

function processGlobalDef(ctx, node) {
  const idx = ctx.globals.length;
  const name = tNameOf(node);
  if (name) ctx.globalIds.set(name, idx);
  processInlineExports(ctx, node, 3, idx);
  const gtNode = tChild(node, 'globalType');
  const mutable = gtNode ? !!tFindFirst(gtNode, 'TOKEN_mut') : false;
  const vt = tFindFirst(gtNode, 'valueType');
  ctx.globals.push({ type: vt ? parseValueType(vt) : 'i32', mutable, imported: false });
  ctx.globalDefs.push(node);
}

function processMemDef(ctx, node) {
  const idx = ctx.mems.length;
  const name = tNameOf(node);
  if (name) ctx.memIds.set(name, idx);
  processInlineExports(ctx, node, 2, idx);
  ctx.mems.push({ imported: false, node });
}

function processTableDef(ctx, node) {
  const idx = ctx.tables.length;
  const name = tNameOf(node);
  if (name) ctx.tableIds.set(name, idx);
  processInlineExports(ctx, node, 1, idx);
  ctx.tables.push({ imported: false, node });
}

function processTagDef(ctx, node) {
  const idx = ctx.tags.length;
  const name = tNameOf(node);
  if (name) ctx.tagIds.set(name, idx);
  processInlineExports(ctx, node, 4, idx);
  const typeIdx = resolveTypeUse(ctx, tFindFirst(node, 'typeuse'));
  ctx.tags.push({ imported: false, typeIdx });
}

function processExportDef(ctx, node) {
  const strTerms = tChildren(node).filter(c => c.type === 'string');
  const name = decodeUTF8(decodeString(strTerms[0].text), 'export name');
  const descNode = tChild(node, 'exportDesc');
  if (!descNode) return;
  const kwds = tAllTerminals(descNode).map(t => t.text);
  const idxNode = tFindFirst(descNode, 'index');
  const idN = idxNode ? tChild(idxNode, 'id') : null;
  if (idN) {
    const t = tChildren(idN).find(c => c.text && c.text.startsWith('$'));
    if (t) { ctx.exports.push({ name, idName: t.text }); return; }
  }
  let idx = 0;
  if (idxNode) {
    const natN = tFindFirst(idxNode, 'nat');
    idx = natN ? watParseInt(natN.text, 10) : 0;
  }
  const kind = kwds.includes('func') ? 0 : kwds.includes('table') ? 1
    : kwds.includes('memory') ? 2 : kwds.includes('global') ? 3
    : kwds.includes('tag') ? 4 : 0;
  ctx.exports.push({ name, kind, idx });
}

function processStartDef(ctx, node) {
  const terms = tAllTerminals(node);
  const idTerm = terms.find(t => t.text && t.text.startsWith('$'));
  if (idTerm) { ctx.start = { idName: idTerm.text }; return; }
  const natTerm = terms.find(t => t.type === 'nat' || (t.text && /^\d+$/.test(t.text)));
  ctx.start = { idx: natTerm ? watParseInt(natTerm.text, 10) : 0 };
}

function resolveExportsAndStart(ctx) {
  for (const exp of ctx.exports) {
    if (!exp.idName) continue;
    const n = exp.idName;
    if (ctx.funcIds.has(n)) { exp.kind = 0; exp.idx = ctx.funcIds.get(n); }
    else if (ctx.tableIds.has(n)) { exp.kind = 1; exp.idx = ctx.tableIds.get(n); }
    else if (ctx.memIds.has(n)) { exp.kind = 2; exp.idx = ctx.memIds.get(n); }
    else if (ctx.globalIds.has(n)) { exp.kind = 3; exp.idx = ctx.globalIds.get(n); }
    else if (ctx.tagIds.has(n)) { exp.kind = 4; exp.idx = ctx.tagIds.get(n); }
    else { exp.kind = 0; exp.idx = 0; }
  }
  if (ctx.start && ctx.start.idName) {
    ctx.start.idx = ctx.funcIds.get(ctx.start.idName) || 0;
  }
}

// ============================================================================
// PASS 2 — emit WASM sections
// ============================================================================

function genTypeSection(ctx) {
  const entries = (ctx.typeEntries && ctx.typeEntries.length > 0)
    ? ctx.typeEntries
    : ctx.types.map(t => ({ kind: 'single', subtype: t }));
  if (!entries.length) return null;

  function emitStorage(storage) {
    return storage.kind === 'packed' ? bufFrom([storage.code]) : encodeValueType(storage.value, ctx);
  }

  function emitCompType(desc) {
    if (!desc || desc.kind === 'func') {
      const params = desc && desc.params ? desc.params : [];
      const results = desc && desc.results ? desc.results : [];
      return bufConcat([
        bufFrom([0x60]),
        encodeULEB128(params.length),
        ...params.map(p => encodeValueType(p, ctx)),
        encodeULEB128(results.length),
        ...results.map(r => encodeValueType(r, ctx)),
      ]);
    }

    if (desc.kind === 'struct') {
      const fields = desc.fields || [];
      const structParts = [bufFrom([0x5f]), encodeULEB128(fields.length)];
      for (const f of fields) {
        structParts.push(emitStorage(f.storage), bufFrom([f.mutable ? 1 : 0]));
      }
      return bufConcat(structParts);
    }

    if (desc.kind === 'array') {
      const f = desc.field;
      return bufConcat([bufFrom([0x5e]), emitStorage(f.storage), bufFrom([f.mutable ? 1 : 0])]);
    }

    throw new Error(`Unknown composite type ${desc.kind}`);
  }

  function emitSubtype(desc) {
    const st = desc && desc.subtype ? desc.subtype : { isFinal: true, supertypes: [] };
    const sups = Array.isArray(st.supertypes) ? st.supertypes : [];
    const isFinal = st.isFinal !== false;
    const comp = emitCompType(desc);

    // Binary shorthand: subtype without supertypes that is final can be encoded as comptype.
    if (isFinal && sups.length === 0) return comp;

    const lead = bufFrom([isFinal ? 0x4f : 0x50]);
    const supVec = bufConcat([encodeULEB128(sups.length), ...sups.map(x => encodeULEB128(x))]);
    return bufConcat([lead, supVec, comp]);
  }

  const bufs = [encodeULEB128(entries.length)];
  for (const e of entries) {
    if (e.kind === 'rec') {
      const subs = e.subtypes || [];
      bufs.push(bufFrom([0x4e]));
      bufs.push(encodeULEB128(subs.length));
      for (const st of subs) bufs.push(emitSubtype(st));
      continue;
    }
    bufs.push(emitSubtype(e.subtype));
  }

  return encodeSection(0x01, bufConcat(bufs));
}

function emitTableType(node, ctx) {
  const rt = tFindFirst(node, 'reftype');
  const limBuf = emitLimits(tFindFirst(node, 'limits'));
  return bufConcat([encodeValueType(parseValueType(rt), ctx), limBuf]);
}

function emitMemType(node) {
  const limits = emitLimits(tFindFirst(node, 'limits'));
  const terms = tAllTerminals(tFindFirst(node, 'limits')).filter(t => t.type === 'nat');
  if (terms.some(t => Number(t.text) > 65536)) throw new Error('Memory32 limits exceed 65536 pages');
  return limits;
}

function emitGlobalTypeBuf(node, ctx) {
  const gtNode = tChild(node, 'globalType') || node;
  const mut = !!tFindFirst(gtNode, 'TOKEN_mut');
  const vt = tFindFirst(gtNode, 'valueType');
  return bufConcat([encodeValueType(parseValueType(vt), ctx), bufFrom([mut ? 0x01 : 0x00])]);
}

function emitLimits(limNode) {
  if (!limNode) return bufConcat([bufFrom([0x00]), encodeULEB128(0)]);
  const nats = tAllTerminals(limNode).filter(t => t.type === 'nat' && /^\d/.test(t.text));
  const min = nats[0] ? watParseInt(nats[0].text, 10) : 0;
  const max = nats[1] ? watParseInt(nats[1].text, 10) : null;
  if (![min, ...(max === null ? [] : [max])].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)) {
    throw new Error('Invalid memory32/table32 limits');
  }
  if (max !== null && max < min) throw new Error('Invalid limits: maximum is below minimum');
  if (max !== null) return bufConcat([bufFrom([0x01]), encodeULEB128(min), encodeULEB128(max)]);
  return bufConcat([bufFrom([0x00]), encodeULEB128(min)]);
}

function genImportSection(ctx) {
  if (!ctx.imports.length) return null;
  const bufs = [encodeULEB128(ctx.imports.length)];
  for (const imp of ctx.imports) {
    bufs.push(encodeVecU8(encodeUTF8(imp.module)));
    bufs.push(encodeVecU8(encodeUTF8(imp.name)));
    if (imp.kind === 'func') {
      bufs.push(bufFrom([0x00]));
      bufs.push(encodeULEB128(imp.idx));
    } else if (imp.kind === 'table') {
      bufs.push(bufFrom([0x01]));
      bufs.push(emitTableType(imp.node, ctx));
    } else if (imp.kind === 'memory') {
      bufs.push(bufFrom([0x02]));
      bufs.push(emitMemType(imp.node));
    } else if (imp.kind === 'global') {
      bufs.push(bufFrom([0x03]));
      bufs.push(emitGlobalTypeBuf(imp.node, ctx));
    } else if (imp.kind === 'tag') {
      bufs.push(bufFrom([0x04, 0x00]));
      bufs.push(encodeULEB128(imp.idx || 0));
    }
  }
  return encodeSection(0x02, bufConcat(bufs));
}

function genFunctionSection(ctx) {
  const defs = ctx.funcs.filter(f => !f.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const f of defs) bufs.push(encodeULEB128(f.typeIdx));
  return encodeSection(0x03, bufConcat(bufs));
}

function genTableSection(ctx) {
  const defs = ctx.tables.filter(t => !t.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const t of defs) bufs.push(emitTableType(t.node, ctx));
  return encodeSection(0x04, bufConcat(bufs));
}

function genMemorySection(ctx) {
  const defs = ctx.mems.filter(m => !m.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const m of defs) bufs.push(emitMemType(m.node));
  return encodeSection(0x05, bufConcat(bufs));
}

function genGlobalSection(ctx) {
  if (!ctx.globalDefs.length) return null;
  const bufs = [encodeULEB128(ctx.globalDefs.length)];
  for (let i = 0; i < ctx.globalDefs.length; i++) {
    const gd = ctx.globalDefs[i];
    bufs.push(emitGlobalTypeBuf(gd, ctx));
    const exprNode = tChild(gd, 'expr');
    bufs.push(emitExprBuf(exprNode, ctx, null));
    bufs.push(bufFrom([0x0b]));
  }
  return encodeSection(0x06, bufConcat(bufs));
}

function genExportSection(ctx) {
  if (!ctx.exports.length) return null;
  const bufs = [encodeULEB128(ctx.exports.length)];
  for (const exp of ctx.exports) {
    bufs.push(encodeVecU8(encodeUTF8(exp.name)));
    bufs.push(bufFrom([exp.kind || 0]));
    bufs.push(encodeULEB128(exp.idx || 0));
  }
  return encodeSection(0x07, bufConcat(bufs));
}

function genStartSection(ctx) {
  if (!ctx.start) return null;
  return encodeSection(0x08, encodeULEB128(ctx.start.idx || 0));
}

function genTagSection(ctx) {
  const defs = ctx.tags.filter(t => !t.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const tag of defs) {
    // exception tag type: attribute byte(0) + type index
    bufs.push(bufFrom([0x00]));
    bufs.push(encodeULEB128(tag.typeIdx || 0));
  }
  return encodeSection(0x0d, bufConcat(bufs));
}

function emitElemTypeByte(node, ctx) {
  const rt = tFindFirst(node, 'reftype') || node;
  return encodeValueType(parseValueType(rt), ctx);
}

function genElementSection(ctx) {
  if (!ctx.elems.length) return null;
  const bufs = [encodeULEB128(ctx.elems.length)];
  for (const elem of ctx.elems) {
    const elemList = tChild(elem, 'elemList') || elem;
    const allTerms = tAllTerminals(elem).map(t => t.text);
    const isFuncForm = tAllTerminals(elemList)[0].text === 'func';
    const hasDeclare = allTerms.includes('declare');
    const tableUse = tChild(elem, 'tableUse');
    const hasTableUse = !!tableUse;
    const tableIdx = hasTableUse ? tResolveIdxNode(tFindFirst(tableUse, 'tableidx'), ctx.tableIds) : 0;
    const offsetNode = tChild(elem, 'offset');
    const hasOffset = !!offsetNode;

    if (isFuncForm) {
      // flags for funcidx element segments: 0(active0),1(passive),2(active tableidx),3(declare)
      if (hasDeclare) {
        bufs.push(bufFrom([0x03, 0x00]));
      } else if (hasTableUse) {
        bufs.push(bufFrom([0x02]));
        bufs.push(encodeULEB128(tableIdx));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(bufFrom([0x0b, 0x00]));
      } else if (hasOffset) {
        bufs.push(bufFrom([0x00]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      } else {
        bufs.push(bufFrom([0x01, 0x00]));
      }

      const funcIdxNodes = tChildrenOfType(elemList, 'funcidx');
      bufs.push(encodeULEB128(funcIdxNodes.length));
      for (const fi of funcIdxNodes) bufs.push(encodeULEB128(tResolveIdxNode(fi, ctx.funcIds)));
    } else {
      // flags for expr element segments: 4(active0),5(passive),6(active tableidx),7(declare)
      const refType = emitElemTypeByte(elemList, ctx);
      const implicitFuncRef = refType.length === 1 && refType[0] === 0x70;
      if (hasDeclare) {
        bufs.push(bufFrom([0x07]));
      } else if (hasTableUse) {
        bufs.push(bufFrom([0x06]));
        bufs.push(encodeULEB128(tableIdx));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      } else if (hasOffset && implicitFuncRef) {
        bufs.push(bufFrom([0x04]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      } else if (hasOffset) {
        bufs.push(bufFrom([0x06, 0x00]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      } else {
        bufs.push(bufFrom([0x05]));
      }

      if (hasDeclare || hasTableUse || !hasOffset || !implicitFuncRef) {
        bufs.push(refType);
      }
      const exprs = tChildrenOfType(elemList, 'elemExpr');
      bufs.push(encodeULEB128(exprs.length));
      for (const ex of exprs) {
        const expr = tChild(ex, 'expr');
        bufs.push(expr ? emitExprBuf(expr, ctx, null) : emitInstrBuf(tChild(ex, 'instr'), ctx, null));
        bufs.push(bufFrom([0x0b]));
      }
    }
  }
  return encodeSection(0x09, bufConcat(bufs));
}

function usesDataIndexOps(ctx) {
  return ctx.funcDefs.some(fd => tAllTerminals(fd).some(t =>
    t.text === 'memory.init' || t.text === 'data.drop' ||
    t.text === 'array.new_data' || t.text === 'array.init_data'));
}

function genDataCountSection(ctx) {
  if (!ctx.datas.length) return null;
  if (!usesDataIndexOps(ctx)) return null;
  return encodeSection(0x0c, encodeULEB128(ctx.datas.length));
}

function genCodeSection(ctx) {
  if (!ctx.funcDefs.length) return null;
  const bodies = ctx.funcDefs.map((fd, i) => {
    if (ctx.rawFuncWats && ctx.rawFuncWats[i]) {
      const wrappedFuncWat = '(module ' + ctx.rawFuncWats[i] + ')';
      const fParser = new WATParser(wrappedFuncWat);
      const fTree = fParser.parse();
      const mod = tFindFirst(fTree, 'module');
      const mfs = mod ? tChildrenOfType(mod, 'moduleField') : [];
      const fNode = mfs[0] ? tChild(mfs[0], 'funcDef') : null;
      if (!fNode) throw new Error(`Failed to parse streamed funcDef #${i}`);
      ctx.rawFuncWats[i] = null;
      return emitFuncBody(fNode, ctx, i);
    }
    return emitFuncBody(fd, ctx, i);
  });
  const bufs = [encodeULEB128(bodies.length)];
  for (const body of bodies) { bufs.push(encodeULEB128(body.length)); bufs.push(body); }
  return encodeSection(0x0a, bufConcat(bufs));
}

function buildLocalCtx(ctx, funcNode, defIndex) {
  // figure out how many imports precede so we find the right func entry
  const importedCount = ctx.funcs.filter(f => f.imported).length;
  const funcEntry = ctx.funcs[importedCount + defIndex] || { typeIdx: 0 };
  const sig = ctx.types[funcEntry.typeIdx] || { params: [], results: [] };

  const localMap = new Map();
  let slot = 0;

  const tu = tChild(funcNode, 'typeuse');
  const paramDecls = tu ? tChildrenOfType(tu, 'paramDecl') : [];
  if (paramDecls.length > 0) {
    for (const pd of paramDecls) {
      const name = tNameOf(pd);
      const vtNodes = tChildrenOfType(pd, 'valueType');
      if (vtNodes.length > 0) {
        for (const vt of vtNodes) { if (name) localMap.set(name, slot); slot++; }
      } else {
        // (param $name type) form — one param
        if (name) localMap.set(name, slot);
        slot++;
      }
    }
  } else {
    slot = sig.params.length;
  }

  const localTypes = [];
  for (const ld of tChildrenOfType(funcNode, 'localDecl')) {
    const name = tNameOf(ld);
    const vtNodes = tChildrenOfType(ld, 'valueType');
    if (vtNodes.length > 0) {
      for (const vt of vtNodes) {
        if (name) localMap.set(name, slot);
        localTypes.push(parseValueType(vt)); slot++;
      }
    } else {
      const typeTerms = tAllTerminals(ld).filter(t => lookupValTypeCode(t.text) !== -1);
      for (const tt of typeTerms) { if (name) localMap.set(name, slot); localTypes.push(tt.text); slot++; }
    }
  }
  return { localMap, localTypes, paramCount: sig.params.length, labelStack: [] };
}

function emitFuncBody(funcNode, ctx, defIndex) {
  const localCtx = buildLocalCtx(ctx, funcNode, defIndex);
  const lts = localCtx.localTypes;
  // group runs of same type
  const groups = [];
  let i = 0;
  while (i < lts.length) {
    let j = i;
    while (j < lts.length && lts[j] === lts[i]) j++;
    groups.push({ count: j - i, type: lts[i] });
    i = j;
  }
  const localParts = [encodeULEB128(groups.length)];
  for (const g of groups) {
    localParts.push(encodeULEB128(g.count), encodeValueType(g.type, ctx));
  }
  const localBuf = bufConcat(localParts);
  const exprNode = tChild(funcNode, 'expr');
  const instrBuf = emitExprBuf(exprNode, ctx, localCtx);
  return bufConcat([localBuf, instrBuf, bufFrom([0x0b])]);
}

function genDataSection(ctx) {
  if (!ctx.datas.length) return null;
  const bufs = [encodeULEB128(ctx.datas.length)];
  for (const dd of ctx.datas) {
    const hasOffset = !!tChild(dd, 'offset');
    const hasMemUse = !!tChild(dd, 'memUse');
    if (hasOffset || hasMemUse) {
      const memIdx = hasMemUse
        ? tResolveIdxNode(tFindFirst(tChild(dd, 'memUse'), 'memidx'), ctx.memIds) : 0;
      if (memIdx === 0) {
        bufs.push(bufFrom([0x00]));
        const offsNode = tChild(dd, 'offset');
        bufs.push(emitExprBuf(tChild(offsNode, 'expr') || offsNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      } else {
        bufs.push(bufFrom([0x02]));
        bufs.push(encodeULEB128(memIdx));
        const offsNode = tChild(dd, 'offset');
        bufs.push(emitExprBuf(tChild(offsNode, 'expr') || offsNode, ctx, null));
        bufs.push(bufFrom([0x0b]));
      }
    } else {
      bufs.push(bufFrom([0x01])); // passive
    }
    // datastring: concatenation of string literals
    const dsNode = tChild(dd, 'datastring');
    const strTerms = (dsNode ? tChildren(dsNode) : tChildren(dd))
      .filter(c => c.type === 'string' || (c.text && c.text.startsWith('"')));
    const bytes = bufConcat(strTerms.map(s => decodeString(s.text)));
    bufs.push(encodeULEB128(bytes.length));
    bufs.push(bytes);
  }
  return encodeSection(0x0b, bufConcat(bufs));
}

// ============================================================================
// INSTRUCTION EMISSION
// ============================================================================

function emitExprBuf(exprNode, ctx, localCtx) {
  if (!exprNode) return bufAlloc(0);
  const parts = [];
  for (const instr of tChildrenOfType(exprNode, 'instr')) {
    parts.push(emitInstrBuf(instr, ctx, localCtx));
  }
  return bufConcat(parts);
}

function emitInstrBuf(instrNode, ctx, localCtx) {
  const inner = tChildren(instrNode)[0];
  if (!inner) return bufAlloc(0);
  if (inner.type === 'foldedInstr') return emitFolded(inner, ctx, localCtx);
  if (inner.type === 'seqInstr') return emitSeq(inner, ctx, localCtx);
  return bufAlloc(0);
}

function getOpName(node) {
  const terms = tAllTerminals(node);
  const first = terms.find(t => t.text && t.text !== '(' && t.text !== ')' &&
    t.text !== 'module' && !/^TOKEN_/.test(t.type));
  return first ? first.text : null;
}

function emitFolded(node, ctx, localCtx) {
  // (op nested-instrs...)  where nested instrs are evaluated before op
  const op = getOpName(node);
  const head = tChildren(node).find(c => c.text && c.text !== '(' && c.text !== ')');
  const ctl = head && (head.text === 'block' || head.text === 'loop' || head.text === 'if' || head.text === 'try' || head.text === 'try_table')
    ? head.text
    : null;
  if (ctl === 'block') return emitBlockLike(0x02, node, ctx, localCtx);
  if (ctl === 'loop') return emitBlockLike(0x03, node, ctx, localCtx);
  if (ctl === 'if') return emitIf(node, ctx, localCtx);
  if (ctl === 'try') return emitTry(node, ctx, localCtx);
  if (ctl === 'try_table') return emitTryTable(node, ctx, localCtx);
  const parts = [];
  for (const si of tChildrenOfType(node, 'instr')) parts.push(emitInstrBuf(si, ctx, localCtx));
  const nb = tChild(node, 'nonBlockInstr');
  if (nb) parts.push(emitNonBlock(nb, ctx, localCtx));
  if (!op && !nb && parts.length === 0) return bufAlloc(0);
  return bufConcat(parts);
}

function emitSeq(node, ctx, localCtx) {
  const op = getOpName(node);
  const head = tChildren(node).find(c => c.text && c.text !== '(' && c.text !== ')');
  const ctl = head && (head.text === 'block' || head.text === 'loop' || head.text === 'if' || head.text === 'try' || head.text === 'try_table')
    ? head.text
    : null;
  if (ctl === 'block') return emitBlockLike(0x02, node, ctx, localCtx);
  if (ctl === 'loop') return emitBlockLike(0x03, node, ctx, localCtx);
  if (ctl === 'if') return emitIf(node, ctx, localCtx);
  if (ctl === 'try') return emitTry(node, ctx, localCtx);
  if (ctl === 'try_table') return emitTryTable(node, ctx, localCtx);
  const nb = tChild(node, 'nonBlockInstr');
  if (nb) return emitNonBlock(nb, ctx, localCtx);
  if (!op) return bufAlloc(0);
  return bufAlloc(0);
}

function emitTry(node, ctx, localCtx) {
  const bt = tChild(node, 'blockType');
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));
  const parts = [bufFrom([0x06]), emitBlockType(bt, ctx)];
  for (const i of tChildrenOfType(node, 'instr')) {
    parts.push(emitInstrBuf(i, ctx, nestedCtx));
  }
  for (const cc of tChildrenOfType(node, 'legacyCatchClause')) {
    const firstTerm = tAllTerminals(cc)[0];
    if (firstTerm && firstTerm.text === 'catch_all') {
      parts.push(bufFrom([0x19]));
    } else {
      parts.push(bufFrom([0x07]));
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(cc, 'tagidx'), ctx.tagIds)));
    }
    for (const i of tChildrenOfType(cc, 'instr')) {
      parts.push(emitInstrBuf(i, ctx, nestedCtx));
    }
  }
  parts.push(bufFrom([0x0b]));
  return bufConcat(parts);
}

function emitTryTable(node, ctx, localCtx) {
  // Exception handling try_table encoding:
  // 0x1f blocktype vec(catch) instr* end
  const bt = tChild(node, 'blockType');
  const catches = tChildrenOfType(node, 'catchClause');
  const bodyInstr = tChildrenOfType(node, 'instr');
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));

  const parts = [bufFrom([0x1f]), emitBlockType(bt, ctx), encodeULEB128(catches.length)];

  for (const cc of catches) {
    const terms = tAllTerminals(cc).map(t => t.text);
    const isCatchRef = terms.includes('catch_ref');
    const isCatchAll = terms.includes('catch_all');
    const isCatchAllRef = terms.includes('catch_all_ref');

    if (isCatchAllRef) {
      parts.push(bufFrom([0x03]));
      parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
      continue;
    }
    if (isCatchAll) {
      parts.push(bufFrom([0x02]));
      parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
      continue;
    }

    parts.push(bufFrom([isCatchRef ? 0x01 : 0x00]));
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(cc, 'tagidx'), ctx.tagIds)));
    parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
  }

  for (const instr of bodyInstr) parts.push(emitInstrBuf(instr, ctx, nestedCtx));
  parts.push(bufFrom([0x0b]));
  return bufConcat(parts);
}

function emitBlockType(btNode, ctx) {
  if (!btNode) return bufFrom([0x40]);
  const tu = tChild(btNode, 'typeuse');
  if (tu) {
    const hasExplicitType = !!tChild(tu, 'typeidx');
    const paramDecls = tChildrenOfType(tu, 'paramDecl');
    const resultVts = [];
    for (const rd of tChildrenOfType(tu, 'resultDecl')) {
      for (const vt of tChildrenOfType(rd, 'valueType')) resultVts.push(vt);
    }
    if (hasExplicitType || paramDecls.length > 0 || resultVts.length > 1) {
      return encodeSLEB33Index(resolveTypeUse(ctx, tu));
    }
    if (resultVts.length === 1) {
      return encodeValueType(parseValueType(resultVts[0]), ctx);
    }
    return bufFrom([0x40]);
  }
  const rd = tChild(btNode, 'resultDecl') || tChild(btNode, 'resultTypes');
  if (rd) {
    const vts = tChildrenOfType(rd, 'valueType');
    if (vts.length > 1) return encodeSLEB33Index(findOrAddFuncType(ctx, { kind: 'func', params: [], results: vts.map(parseValueType) }));
    if (vts.length === 1) return encodeValueType(parseValueType(vts[0]), ctx);
  }
  const vt = tFindFirst(btNode, 'valueType');
  if (vt) return encodeValueType(parseValueType(vt), ctx);
  return bufFrom([0x40]);
}

function emitBlockLike(opcode, node, ctx, localCtx) {
  const bt = tChild(node, 'blockType');
  const parts = [bufFrom([opcode]), emitBlockType(bt, ctx)];
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));
  for (const i of tChildrenOfType(node, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
  parts.push(bufFrom([0x0b]));
  return bufConcat(parts);
}

function emitIf(node, ctx, localCtx) {
  const bt = tChild(node, 'blockType');
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));
  const direct = tChildren(node);

  // Folded if form: (if (result ..) (cond...) (then ...) (else ...))
  // Condition instructions must be emitted BEFORE opcode 0x04.
  let thenPos = -1;
  for (let i = 0; i < direct.length; i++) {
    if (direct[i] && direct[i].text === 'then') { thenPos = i; break; }
  }
  if (thenPos !== -1) {
    const parts = [];
    for (let i = 0; i < thenPos; i++) {
      const child = direct[i];
      if (child && child.type === 'instr') {
        parts.push(emitInstrBuf(child, ctx, nestedCtx));
      }
    }

    parts.push(bufFrom([0x04]), emitBlockType(bt, ctx));

    let hasElse = false;
    for (let j = (thenPos + 1) | 0; j < direct.length; j++) {
      const child = direct[j];
      if (!child) continue;
      if (child.text === 'else') {
        parts.push(bufFrom([0x05]));
        hasElse = true;
        continue;
      }
      if (child.type === 'instr') {
        parts.push(emitInstrBuf(child, ctx, nestedCtx));
      }
    }

    // If folded form has no else marker, keep binary as if-without-else.
    if (!hasElse) {
      // no-op
    }

    parts.push(bufFrom([0x0b]));
    return bufConcat(parts);
  }

  const parts = [bufFrom([0x04]), emitBlockType(bt, ctx)];
  const thenNode = tChildrenOfType(node, 'ifThen', 'thenBlock')[0];
  const elseNode = tChildrenOfType(node, 'ifElse', 'elseBlock')[0];
  if (thenNode) {
    for (const i of tChildrenOfType(thenNode, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
    if (elseNode) {
      parts.push(bufFrom([0x05]));
      for (const i of tChildrenOfType(elseNode, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
    }
  } else {
    // Flat sequential form: children contain TOKEN_else directly between instr nodes.
    const direct = tChildren(node);
    let foundElse = false;
    for (const child of direct) {
      if (child.text === 'else' && !foundElse) {
        parts.push(bufFrom([0x05]));
        foundElse = true;
        continue;
      }
      if (child.type === 'instr') {
        parts.push(emitInstrBuf(child, ctx, nestedCtx));
      }
    }
  }
  parts.push(bufFrom([0x0b]));
  return bufConcat(parts);
}

function emitMemarg(node, ctx, op) {
  const ma = tFindFirst(node, 'memarg');
  const terms = ma ? tAllTerminals(ma).map(t => t.text) : [];
  let offsetAt = -1;
  let alignAt = -1;
  for (let i = 0; i < terms.length; i++) {
    if (terms[i] === 'offset=' && offsetAt === -1) offsetAt = i;
    if (terms[i] === 'align=' && alignAt === -1) alignAt = i;
  }
  const offset = offsetAt < 0 ? 0 : Number(terms[offsetAt + 1]);
  const align = alignAt < 0 ? naturalAlignment(op) : watLog2(Number(terms[alignAt + 1]));
  if (watFloor(offset) !== offset || offset < 0 || offset > 4294967295.0) throw new Error(`Invalid ${op} memory32 offset ${offset}`);
  if (watFloor(align) !== align || align < 0 || align > naturalAlignment(op)) throw new Error(`Invalid ${op} alignment`);
  const memoryIndex = resolveMemoryIndex(tFindFirst(node, 'memidx'), ctx);
  const memParts = [
    encodeULEB128(align | (memoryIndex ? 0x40 : 0)),
    encodeULEB128(offset)
  ];
  if (memoryIndex) memParts.splice(1, 0, encodeULEB128(memoryIndex));
  return bufConcat(memParts);
}

function resolveMemoryIndex(indexNode, ctx) {
  const memoryIndex = tResolveIdxNode(indexNode, ctx.memIds);
  if (indexNode) {
    const id = tAllTerminals(indexNode).find(t => t.text.startsWith('$'));
    if (id && !ctx.memIds.has(id.text)) throw new Error(`Unknown memory ${id.text}`);
  }
  if (!Number.isInteger(memoryIndex) || memoryIndex < 0 || memoryIndex > 0xffffffff) throw new Error(`Invalid memory index ${memoryIndex}`);
  return memoryIndex;
}

function emitHeapType(node, ctx) {
  const terms = tAllTerminals(node).map(t => t.text);
  const heap = terms.find(t => lookupHeapTypeCode(t) !== -1 || /^\d+$/.test(t) || t.startsWith('$'));
  if (heap === undefined) throw new Error(`Unknown heap type ${terms.join(' ')}`);
  return encodeHeapType(heap, ctx);
}

function encodeSLEB33Index(index) {
  const bytes = [];
  let remaining = watTrunc(index);
  do {
    const byte = remaining & 0x7f;
    remaining = watFloor(remaining / 128);
    const signBitSet = (byte & 0x40) ? 1 : 0;
    const more = remaining !== 0 || signBitSet !== 0;
    bytes.push(byte | (more ? 0x80 : 0));
    if (!more) break;
  } while (true);
  return bufFrom(bytes);
}

function resolveLocal(node, localCtx) {
  if (!localCtx) return 0;
  const terms = tAllTerminals(node);
  const idTerm = terms.find(t => t.text && t.text.startsWith('$'));
  if (idTerm && localCtx.localMap.has(idTerm.text)) return localCtx.localMap.get(idTerm.text);
  const natTerm = terms.find(t => t.type === 'nat' || (t.text && /^\d+$/.test(t.text)));
  if (natTerm) return watParseInt(natTerm.text, 10);
  return 0;
}

function withPushedLabel(localCtx, labelName) {
  const base = localCtx || { localMap: new Map(), localTypes: [], paramCount: 0, labelStack: [] };
  return {
    localMap: base.localMap,
    localTypes: base.localTypes,
    paramCount: base.paramCount,
    labelStack: [labelName || null].concat(base.labelStack || [])
  };
}

function resolveLabelIdx(node, localCtx) {
  if (!node) return 0;
  const terms = tAllTerminals(node);
  const idTerm = terms.find(t => t.text && t.text.startsWith('$'));
  if (idTerm && localCtx && Array.isArray(localCtx.labelStack)) {
    for (let i = 0; i < localCtx.labelStack.length; i++) {
      if (localCtx.labelStack[i] === idTerm.text) return i;
    }
  }
  const natTerm = terms.find(t => t.type === 'nat' || (t.text && /^\d+$/.test(t.text)));
  if (natTerm) return watParseInt(natTerm.text, 10);
  return 0;
}

function getIdMap(indexType, ctx) {
  var map = {
    typeidx: ctx.typeIds,
    funcidx: ctx.funcIds,
    tableidx: ctx.tableIds,
    memidx: ctx.memIds,
    globalidx: ctx.globalIds,
    tagidx: ctx.tagIds,
    elemidx: ctx.elemIds,
    dataidx: ctx.dataIds
  };
  return map[indexType] || new Map();
}

function isMemLoadStore(op) {
  return /^[ifd](32|64)\.(load|store)/.test(op) || op === 'v128.load' || op === 'v128.store';
}

function emitNonBlock(node, ctx, localCtx) {
  const terms = tAllTerminals(node);
  const opTerm = terms.find(t => t.type === 'dottedName' || lookupOpcode(t.text) !== -1
    || lookupOpcodeFB(t.text) !== -1 || lookupOpcodeFC(t.text) !== -1
    || lookupOpcodeFD(t.text) !== -1);
  const op = opTerm ? opTerm.text : (terms[0] ? terms[0].text : null);
  if (!op) return bufAlloc(0);

  const parts = [];

  // GC (0xFB)
  if (lookupOpcodeFB(op) !== -1) {
    parts.push(bufFrom([0xfb]), encodeULEB128(lookupOpcodeFB(op)));
    if (op === 'ref.test' || op === 'ref.cast') {
      const rt = tChild(node, 'reftype');
      const nullable = rt && tAllTerminals(rt).some(t => ['null', 'funcref', 'externref', 'exnref'].includes(t.text));
      parts[1] = encodeULEB128(lookupOpcodeFB(op) + (nullable ? 1 : 0));
      parts.push(emitHeapType(rt || node, ctx));
    } else if (op === 'br_on_cast' || op === 'br_on_cast_fail') {
      const labelIdx = resolveLabelIdx(tFindFirst(node, 'labelidx'), localCtx);
      const rts = tChildrenOfType(node, 'reftype');
      const nullable = rt => rt && tAllTerminals(rt).some(t => ['null', 'funcref', 'externref', 'exnref'].includes(t.text));
      const flags = (nullable(rts[0]) ? 1 : 0) | (nullable(rts[1]) ? 2 : 0);
      parts.push(bufFrom([flags]));
      parts.push(encodeULEB128(labelIdx));
      if (rts.length !== 2) throw new Error(`${op} requires two reference types`);
      parts.push(emitHeapType(rts[0], ctx), emitHeapType(rts[1], ctx));
    } else if (op === 'struct.get' || op === 'struct.get_s' || op === 'struct.get_u' || op === 'struct.set') {
      const ti = tFindFirst(node, 'typeidx'); const fi = tFindFirst(node, 'fieldidx');
      parts.push(encodeULEB128(tResolveIdxNode(ti, ctx.typeIds)));
      parts.push(encodeULEB128(tResolveIdxNode(fi, new Map())));
    } else if (op === 'struct.new' || op === 'struct.new_default' || op === 'array.new' || op === 'array.new_default') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
    } else if (op === 'array.new_fixed') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
      const natT = terms.find(t => t.type === 'nat'); parts.push(encodeULEB128(natT ? watParseInt(natT.text, 10) : 0));
    } else if (op === 'array.new_data' || op === 'array.init_data') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'dataidx'), ctx.dataIds)));
    } else if (op === 'array.new_elem' || op === 'array.init_elem') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'elemidx'), ctx.elemIds)));
    } else if (op === 'array.get' || op === 'array.get_s' || op === 'array.get_u' || op === 'array.set' || op === 'array.fill') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
    } else if (op === 'array.copy') {
      const tis = tChildrenOfType(node, 'typeidx');
      parts.push(encodeULEB128(tResolveIdxNode(tis[0], ctx.typeIds)));
      parts.push(encodeULEB128(tResolveIdxNode(tis[1], ctx.typeIds)));
    }
    return bufConcat(parts);
  }

  // SIMD (0xFD)
  if (lookupOpcodeFD(op) !== -1) {
    parts.push(bufFrom([0xfd]), encodeULEB128(lookupOpcodeFD(op)));
    if (op === 'v128.const') {
      const constant = tFindFirst(node, 'simdConst');
      const laneTerms = tAllTerminals(constant);
      const shape = laneTerms[0].text;
      const width = Number(shape.match(/^[if](8|16|32|64)x/)[1]);
      const lanes = tChildrenOfType(constant, 'floatValue', 'signedNat');
      if (lanes.length !== 128 / width) throw new Error(`Invalid ${shape} lane count`);
      const bytes = lanes.map(lane => {
        const text = tAllTerminals(lane).map(term => term.text).join('');
        if (shape[0] === 'f') return encodeWatFloat(text, width);
        const pair = parseI64Pair(text);
        if (width < 64) {
          const val32 = pair.lo | 0;
          const minVal = -(1 << (width - 1));
          const maxVal = watPow(2, width);
          const u32H = (val32 >>> 16) & 0xffff;
          const u32L = val32 & 0xffff;
          var u32 = 0.0;
          u32 = u32H * 65536.0 + u32L;
          if ((text.trim()[0] === '-' && val32 < minVal) || (text.trim()[0] !== '-' && (pair.hi !== 0 || u32 >= maxVal))) {
            throw new Error(`Invalid ${shape} lane ${text}`);
          }
        }
        const laneBytes = bufAlloc(width / 8);
        let lo = pair.lo | 0;
        let hi = pair.hi | 0;
        for (let i = 0; i < laneBytes.length; i++) {
          if (i < 4) {
            laneBytes[i] = lo & 0xff;
            lo = lo >>> 8;
          } else {
            laneBytes[i] = hi & 0xff;
            hi = hi >>> 8;
          }
        }
        return laneBytes;
      });
      parts.push(bufConcat(bytes));
    } else if (op === 'i8x16.shuffle') {
      const natTerms = terms.filter(t => t.type === 'nat');
      for (let li = 0; li < 16; li++) parts.push(bufFrom([natTerms[li] ? watParseInt(natTerms[li].text, 10) & 0xff : 0]));
    } else {
      if (op.startsWith('v128.load') || op.startsWith('v128.store')) parts.push(emitMemarg(node, ctx, op));
      // lane index (for extract_lane / replace_lane / load*_lane / store*_lane)
      const laneOps = ['extract_lane', 'replace_lane', 'load8_lane', 'load16_lane', 'load32_lane',
                       'load64_lane', 'store8_lane', 'store16_lane', 'store32_lane', 'store64_lane'];
      if (laneOps.some(s => op.includes(s))) {
        const laneNode = tFindFirst(node, 'laneidx');
        const laneT = laneNode && tAllTerminals(laneNode).find(t => t.type === 'nat');
        if (!laneT) throw new Error(`${op} requires a lane index`);
        const lane = Number(laneT.text);
        const bits = op.match(/(?:load|store)(8|16|32|64)_lane/);
        const laneWidthStr = bits ? bits[1] : op.match(/^[if](8|16|32|64)x/)[1];
        const laneCount = 128 / Number(laneWidthStr);
        if (!Number.isInteger(lane) || lane < 0 || lane >= laneCount) throw new Error(`Invalid ${op} lane ${lane}`);
        parts.push(bufFrom([lane]));
      }
    }
    return bufConcat(parts);
  }

  // Misc (0xFC)
  if (lookupOpcodeFC(op) !== -1) {
    parts.push(bufFrom([0xfc]), encodeULEB128(lookupOpcodeFC(op)));
    if (op === 'memory.init') {
      // Parser maps `memory.init a b` operands as memidx then dataidx.
      // Binary encoding for 0xFC/8 is dataidx then memidx.
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'dataidx'), ctx.dataIds)));
      parts.push(encodeULEB128(resolveMemoryIndex(tFindFirst(node, 'memidx'), ctx)));
    } else if (op === 'data.drop') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'dataidx'), ctx.dataIds)));
    } else if (op === 'memory.copy') {
      const ms = tChildrenOfType(node, 'memidx');
      parts.push(encodeULEB128(resolveMemoryIndex(ms[0], ctx)));
      parts.push(encodeULEB128(resolveMemoryIndex(ms[1], ctx)));
    } else if (op === 'memory.fill') {
      parts.push(encodeULEB128(resolveMemoryIndex(tFindFirst(node, 'memidx'), ctx)));
    } else if (op === 'table.init') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'elemidx'), ctx.elemIds)));
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'tableidx'), ctx.tableIds)));
    } else if (op === 'elem.drop') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'elemidx'), ctx.elemIds)));
    } else if (op === 'table.copy') {
      const ts = tChildrenOfType(node, 'tableidx');
      parts.push(encodeULEB128(tResolveIdxNode(ts[0], ctx.tableIds)));
      parts.push(encodeULEB128(tResolveIdxNode(ts[1], ctx.tableIds)));
    } else if (op === 'table.grow' || op === 'table.size' || op === 'table.fill') {
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'tableidx'), ctx.tableIds)));
    }
    return bufConcat(parts);
  }

  // Single-byte opcodes
  const opcode = lookupOpcode(op);
  if (opcode === -1) return bufAlloc(0); // unknown — skip
  parts.push(bufFrom([opcode]));

  if (op === 'i32.const') {
    const t = terms.find(t => t.text && /^-?\d/.test(t.text));
    parts.push(encodeSLEB128(t ? (parseI64Pair(t.text).lo | 0) : 0));
  } else if (op === 'i64.const') {
    const t = terms.find(t => t.text && /^-?\d/.test(t.text));
    parts.push(encodeSLEB128Pair(t ? parseI64Pair(t.text) : { lo: 0, hi: 0 }));
  } else if (op === 'f32.const') {
    const value = tFindFirst(node, 'floatValue');
    parts.push(encodeWatFloat(value && tAllTerminals(value).map(t => t.text).join(''), 32));
  } else if (op === 'f64.const') {
    const value = tFindFirst(node, 'floatValue');
    parts.push(encodeWatFloat(value && tAllTerminals(value).map(t => t.text).join(''), 64));
  } else if (op === 'local.get' || op === 'local.set' || op === 'local.tee') {
    parts.push(encodeULEB128(resolveLocal(node, localCtx)));
  } else if (op === 'global.get' || op === 'global.set') {
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'index') || tFindFirst(node, 'globalidx'), ctx.globalIds)));
  } else if (op === 'table.get' || op === 'table.set') {
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'tableidx'), ctx.tableIds)));
  } else if (op === 'call') {
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'funcidx') || tFindFirst(node, 'index'), ctx.funcIds)));
  } else if (op === 'return_call') {
    parts[0] = bufFrom([0x12]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'funcidx') || tFindFirst(node, 'index'), ctx.funcIds)));
  } else if (op === 'call_ref') {
    parts[0] = bufFrom([0x14]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
  } else if (op === 'return_call_ref') {
    parts[0] = bufFrom([0x15]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
  } else if (op === 'call_indirect') {
    const tu = tFindFirst(node, 'typeuse');
    const tbl = tFindFirst(node, 'tableidx');
    parts.push(encodeULEB128(resolveTypeUse(ctx, tu)));
    parts.push(encodeULEB128(tResolveIdxNode(tbl, ctx.tableIds)));
  } else if (op === 'return_call_indirect') {
    parts[0] = bufFrom([0x13]);
    const tu = tFindFirst(node, 'typeuse');
    const tbl = tFindFirst(node, 'tableidx');
    parts.push(encodeULEB128(resolveTypeUse(ctx, tu)));
    parts.push(encodeULEB128(tResolveIdxNode(tbl, ctx.tableIds)));
  } else if (op === 'br' || op === 'br_if' || op === 'br_on_null' || op === 'br_on_non_null') {
    parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(node, 'labelidx') || tFindFirst(node, 'index'), localCtx)));
  } else if (op === 'br_table') {
    const labels = tChildrenOfType(node, 'labelidx');
    if (labels.length > 0) {
      parts.push(encodeULEB128(labels.length - 1));
      for (const l of labels) parts.push(encodeULEB128(resolveLabelIdx(l, localCtx)));
    } else {
      // fallback: raw nat values
      const natTerms = terms.filter(t => t.type === 'nat');
      parts.push(encodeULEB128(natTerms.length > 0 ? natTerms.length - 1 : 0));
      for (const n of natTerms) parts.push(encodeULEB128(watParseInt(n.text, 10)));
    }
  } else if (op === 'throw') {
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'tagidx'), ctx.tagIds)));
  } else if (op === 'rethrow') {
    parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(node, 'labelidx') || tFindFirst(node, 'index'), localCtx)));
  } else if (op === 'ref.null') {
    parts.push(emitHeapType(tChild(node, 'heaptype') || node, ctx));
  } else if (op === 'ref.func') {
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'funcidx') || tFindFirst(node, 'index'), ctx.funcIds)));
  } else if (op === 'select') {
    const rt = tFindFirst(node, 'resultTypes') || tFindFirst(node, 'resultDecl');
    if (rt) {
      parts[0] = bufFrom([0x1c]);
      const vts = tChildrenOfType(rt, 'valueType');
      parts.push(encodeULEB128(vts.length));
      for (const vt of vts) parts.push(encodeValueType(parseValueType(vt), ctx));
    }
  } else if (op === 'memory.size' || op === 'memory.grow') {
    parts.push(encodeULEB128(resolveMemoryIndex(tFindFirst(node, 'memidx'), ctx)));
  } else if (isMemLoadStore(op)) {
    parts.push(emitMemarg(node, ctx, op));
  }
  // Simple opcodes (no immediates) are already handled by pushing just the opcode byte

  return bufConcat(parts);
}

function normalizeBulkTableShorthands(sourceWat) {
  // Conservative normalization for common shorthand forms before parser input.
  // This only rewrites forms that are closed right away with ')' to avoid
  // changing explicit or ambiguous argument lists.
  let out = sourceWat;
  out = out.replace(/\btable\.copy(?=\s*\))/g, 'table.copy 0 0');
  out = out.replace(/\btable\.init\s+([^()\s]+)(?=\s*\))/g, 'table.init $1 0');
  out = out.replace(/\bmemory\.init(?=\s*\))/g, 'memory.init 0 0');
  out = out.replace(/\bdata\.drop(?=\s*\))/g, 'data.drop 0');
  // call_indirect / return_call_indirect with no typeuse: inject (type 0) so parser accepts.
  out = out.replace(/(^|[\s(])(call_indirect|return_call_indirect)(?=\s*\))/gm, '$1$2 (type 0)');
  return out;
}

function normalizeSignedConstImmediates(sourceWat) {
  let out = String(sourceWat || '');

  // Accept signed integer literals in i32.const while keeping exact i32 bits.
  const i32Parts = [];
  let i32Pos = 0 | 0;
  while (i32Pos < out.length) {
    const sub = out.slice(i32Pos);
    const m = sub.match(/\bi32\.const\s+-(\d+)\b/);
    if (!m) {
      if (i32Pos === 0) break;
      i32Parts.push(sub);
      break;
    }
    const idx = m.index | 0;
    if (idx > 0) i32Parts.push(sub.slice(0, idx));
    const w32 = (-(watParseInt(m[1], 10) | 0)) | 0;
    var u32Num = 0.0;
    if (w32 < 0) {
      var wH = (w32 >>> 16) & 0xffff;
      var wL = w32 & 0xffff;
      u32Num = wH * 65536.0 + wL;
    } else {
      u32Num = w32 + 0.0;
    }
    const u32Str = String(u32Num);
    i32Parts.push(`i32.const ${u32Str}`);
    i32Pos = (i32Pos + idx + m[0].length) | 0;
  }
  if (i32Parts.length > 0) out = i32Parts.join('');

  // Accept signed integer literals in i64.const while keeping exact i64 bits.
  const i64Parts = [];
  let i64Pos = 0 | 0;
  while (i64Pos < out.length) {
    const sub = out.slice(i64Pos);
    const m = sub.match(/\bi64\.const\s+-(\d+)\b/);
    if (!m) {
      if (i64Pos === 0) break;
      i64Parts.push(sub);
      break;
    }
    const idx = m.index | 0;
    if (idx > 0) i64Parts.push(sub.slice(0, idx));
    const negStr = '-' + String(m[1]);
    const wrapped = parseI64Pair(negStr);
    i64Parts.push(`i64.const ${i64ToDecString(wrapped)}`);
    i64Pos = (i64Pos + idx + m[0].length) | 0;
  }
  if (i64Parts.length > 0) out = i64Parts.join('');

  return out;
}

function normalizeWatCode(source) {
  const src = String(source || '');
  const parts = [];
  const srcLen = src.length | 0;
  let start = 0 | 0;
  let offset = 0 | 0;
  while (offset < srcLen) {
    const qPos = src.indexOf('"', offset) | 0;
    const lcPos = src.indexOf(';;', offset) | 0;
    const bcPos = src.indexOf('(;', offset) | 0;
    let nextPos = srcLen;
    let kind = 0 | 0;
    if (qPos >= 0 && qPos < nextPos) { nextPos = qPos; kind = 1 | 0; }
    if (lcPos >= 0 && lcPos < nextPos) { nextPos = lcPos; kind = 2 | 0; }
    if (bcPos >= 0 && bcPos < nextPos) { nextPos = bcPos; kind = 3 | 0; }
    if (kind === 0) break;
    offset = nextPos;
    if (offset > start) {
      parts.push(normalizeSignedConstImmediates(normalizeBulkTableShorthands(src.slice(start, offset))));
    }
    const protectedStart = offset;
    if (kind === 1) {
      offset = (offset + 1) | 0;
      let closed = false;
      while (offset < srcLen) {
        const ch = src.charCodeAt(offset) | 0;
        if (ch === 92) offset = (offset + 2) | 0;
        else if (ch === 34) { offset = (offset + 1) | 0; closed = true; break; }
        else offset = (offset + 1) | 0;
      }
      if (!closed) throw new Error(`Unterminated WAT string at offset ${protectedStart}`);
    } else if (kind === 2) {
      const nlPos = src.indexOf('\n', offset) | 0;
      const crPos = src.indexOf('\r', offset) | 0;
      let endPos = srcLen;
      if (nlPos >= 0 && nlPos < endPos) endPos = nlPos;
      if (crPos >= 0 && crPos < endPos) endPos = crPos;
      offset = endPos;
    } else {
      let depth = 1 | 0;
      offset = (offset + 2) | 0;
      while (offset < srcLen && depth > 0) {
        const openNext = src.indexOf('(;', offset) | 0;
        const closeNext = src.indexOf(';)', offset) | 0;
        if (closeNext < 0) { offset = srcLen; break; }
        if (openNext >= 0 && openNext < closeNext) { depth = (depth + 1) | 0; offset = (openNext + 2) | 0; }
        else { depth = (depth - 1) | 0; offset = (closeNext + 2) | 0; }
      }
    }
    const protectedText = src.slice(protectedStart, offset);
    parts.push(kind === 1 ? quoteWatBytes(decodeString(protectedText)) : protectedText);
    start = offset;
  }
  if (start < srcLen) {
    parts.push(normalizeSignedConstImmediates(normalizeBulkTableShorthands(src.slice(start))));
  }
  return parts.join('');
}

// ============================================================================
// MAIN ASSEMBLER
// ============================================================================

function splitModuleFunctionsForStreaming(wat) {
  const skipWsAndComments = (s, pos) => {
    while (pos < s.length) {
      const ch = s[pos];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { pos++; continue; }
      if (s.startsWith(';;', pos)) {
        while (pos < s.length && s[pos] !== '\n' && s[pos] !== '\r') pos++;
        continue;
      }
      if (s.startsWith('(;', pos)) {
        let d = 1; pos += 2;
        while (pos < s.length && d > 0) {
          if (s.startsWith('(;', pos)) { d++; pos += 2; }
          else if (s.startsWith(';)', pos)) { d--; pos += 2; }
          else pos++;
        }
        continue;
      }
      break;
    }
    return pos;
  };
  const scanSExprEnd = (s, start) => {
    let d = 0;
    let i = start;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') {
        i++;
        while (i < s.length) {
          if (s[i] === '\\') i += 2;
          else if (s[i] === '"') { i++; break; }
          else i++;
        }
        continue;
      }
      if (s.startsWith(';;', i)) {
        while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++;
        continue;
      }
      if (s.startsWith('(;', i)) {
        let cd = 1; i += 2;
        while (i < s.length && cd > 0) {
          if (s.startsWith('(;', i)) { cd++; i += 2; }
          else if (s.startsWith(';)', i)) { cd--; i += 2; }
          else i++;
        }
        continue;
      }
      if (ch === '(') d++;
      else if (ch === ')') {
        d--;
        if (d === 0) return i + 1;
      }
      i++;
    }
    return s.length;
  };
  const extractFuncHeaderStub = (funcWat) => {
    let p = skipWsAndComments(funcWat, 1);
    while (p < funcWat.length && !/[\s()]/.test(funcWat[p])) p++; // skip "func"
    p = skipWsAndComments(funcWat, p);
    if (funcWat[p] === '$') {
      while (p < funcWat.length && !/[\s()]/.test(funcWat[p])) p++;
      p = skipWsAndComments(funcWat, p);
    }
    let headerEnd = p;
    while (p < funcWat.length && funcWat[p] === '(') {
      const kwStart = skipWsAndComments(funcWat, p + 1);
      let kwEnd = kwStart;
      while (kwEnd < funcWat.length && !/[\s()]/.test(funcWat[kwEnd])) kwEnd++;
      const kw = funcWat.slice(kwStart, kwEnd);
      if (kw === 'import') return null; // inline import has no body
      if (kw === 'export' || kw === 'type' || kw === 'param' || kw === 'result') {
        const exprEnd = scanSExprEnd(funcWat, p);
        headerEnd = exprEnd;
        p = skipWsAndComments(funcWat, exprEnd);
        continue;
      }
      break;
    }
    return funcWat.slice(0, headerEnd) + ')';
  };

  const out = [];
  const rawFuncWats = [];
  let last = 0;
  let i = skipWsAndComments(wat, 0);
  if (wat[i] !== '(') return null;
  let depth = 0;
  while (i < wat.length) {
    const ch = wat[i];
    if (ch === '"') {
      i++;
      while (i < wat.length) {
        if (wat[i] === '\\') i += 2;
        else if (wat[i] === '"') { i++; break; }
        else i++;
      }
      continue;
    }
    if (wat.startsWith(';;', i)) {
      while (i < wat.length && wat[i] !== '\n' && wat[i] !== '\r') i++;
      continue;
    }
    if (wat.startsWith('(;', i)) {
      let cd = 1; i += 2;
      while (i < wat.length && cd > 0) {
        if (wat.startsWith('(;', i)) { cd++; i += 2; }
        else if (wat.startsWith(';)', i)) { cd--; i += 2; }
        else i++;
      }
      continue;
    }
    if (ch === '(') {
      if (depth === 1) {
        const kwStart = skipWsAndComments(wat, i + 1);
        if (wat.startsWith('func', kwStart) && /[\s($]/.test(wat[kwStart + 4] || '')) {
          const funcEnd = scanSExprEnd(wat, i);
          const funcWat = wat.slice(i, funcEnd);
          const stub = extractFuncHeaderStub(funcWat);
          if (stub) {
            out.push(wat.slice(last, i));
            out.push(stub);
            rawFuncWats.push(funcWat);
            last = funcEnd;
            i = funcEnd;
            continue;
          }
        }
      }
      depth++;
    } else if (ch === ')') {
      depth--;
    }
    i++;
  }
  out.push(wat.slice(last));
  return { skeletonWat: out.join(''), rawFuncWats };
}

class WatAssembler {
  assemble(sourceWat) {
    const normalizedWat = normalizeWatCode(sourceWat);
    let tree;
    let rawFuncWats = null;
    if (normalizedWat.length > 500000) {
      const split = splitModuleFunctionsForStreaming(normalizedWat);
      if (split && split.rawFuncWats.length > 0) {
        const splitParser = new WATParser(split.skeletonWat);
        tree = splitParser.parse();
        rawFuncWats = split.rawFuncWats;
      } else {
        const fullParser = new WATParser(normalizedWat);
        tree = fullParser.parse();
      }
    } else {
      const fullParser = new WATParser(normalizedWat);
      tree = fullParser.parse();
    }
    const ctx = createModuleContext(tree);
    ctx.rawFuncWats = rawFuncWats;
    buildSymbolTables(ctx);
    resolveExportsAndStart(ctx);
    const codeSection = genCodeSection(ctx);
    const rawSections = [
      bufFrom([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]),
      genTypeSection(ctx),
      genImportSection(ctx),
      genFunctionSection(ctx),
      genTableSection(ctx),
      genMemorySection(ctx),
      genTagSection(ctx),
      genGlobalSection(ctx),
      genExportSection(ctx),
      genStartSection(ctx),
      genElementSection(ctx),
      genDataCountSection(ctx),
      codeSection,
      genDataSection(ctx)
    ];
    const sections = [];
    for (let i = 0; i < rawSections.length; i++) {
      if (rawSections[i]) sections.push(rawSections[i]);
    }
    return bufConcat(sections);
  }
}


function assembleWat(source) { var assembler = new WatAssembler(); return assembler.assemble(String(source)); }
