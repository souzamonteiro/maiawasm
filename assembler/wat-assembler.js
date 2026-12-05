/**
 * WAT to WASM Assembler
 * Converts WebAssembly Text format to WASM binary
 */
'use strict';

const WATParser = require('./wat-parser-adapter.js');
const { naturalAlignment } = require('./wasm-memory.js');
const { encodeWatFloat } = require('./wasm-floats.js');
const { decodeUTF8, decodeWatString: decodeString, quoteWatBytes } = require('./wasm-strings.js');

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
  return Buffer.from(bytes);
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
  var p1 = a1 * mul + Math.floor(p0 / 65536);
  var p2 = a2 * mul + Math.floor(p1 / 65536);
  var p3 = a3 * mul + Math.floor(p2 / 65536);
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
    var qHi = Math.floor(hi / 10);
    var remHi = hi - qHi * 10;
    var numLo = remHi * 4294967296.0 + lo;
    var qLo = Math.floor(numLo / 10);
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
  return Buffer.from(bytes);
}

function encodeSLEB128(value) {
  return encodeSLEB128Pair(i64FromNumber(value));
}

// ============================================================================
// SECTION / TYPE ENCODING HELPERS
// ============================================================================

function encodeUTF8(s) { return Buffer.from(s, 'utf8'); }
function encodeVecU8(buf) { return Buffer.concat([encodeULEB128(buf.length), buf]); }
function encodeSection(id, content) {
  return Buffer.concat([Buffer.from([id]), encodeULEB128(content.length), content]);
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
  if (natTerm) return parseInt(natTerm.text, 10);
  return 0;
}

function parseNum(text) {
  if (!text) return 0;
  text = text.trim().replace(/_/g, '');
  if (text.startsWith('+')) text = text.slice(1);
  if (text === 'inf') return 1.0 / 0.0;
  if (text === '-inf') return -1.0 / 0.0;
  if (text.startsWith('nan') || text.startsWith('-nan') || text.startsWith('+nan')) return 0.0 / 0.0;
  if (text.startsWith('0x') || text.startsWith('0X')) return parseInt(text, 16);
  if (text.includes('.') || text.toLowerCase().includes('e')) return parseFloat(text);
  return parseInt(text, 10) || 0;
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
    var d = parseInt(s[i], base);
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
  if (lookupValTypeCode(type) !== -1) return Buffer.from([lookupValTypeCode(type)]);
  const match = type.match(/^\(\s*ref\s+(null\s+)?([^\s()]+)\s*\)$/);
  if (!match) throw new Error(`Unknown value type ${type}`);
  return Buffer.concat([Buffer.from([match[1] ? 0x63 : 0x64]), encodeHeapType(match[2], ctx)]);
}

function encodeHeapType(heap, ctx) {
  if (lookupHeapTypeCode(heap) !== -1) return Buffer.from([lookupHeapTypeCode(heap)]);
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
    idx = natN ? parseInt(natN.text, 10) : 0;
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
  ctx.start = { idx: natTerm ? parseInt(natTerm.text, 10) : 0 };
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
    return storage.kind === 'packed' ? Buffer.from([storage.code]) : encodeValueType(storage.value, ctx);
  }

  function emitCompType(desc) {
    if (!desc || desc.kind === 'func') {
      const params = desc && desc.params ? desc.params : [];
      const results = desc && desc.results ? desc.results : [];
      return Buffer.concat([
        Buffer.from([0x60]),
        encodeULEB128(params.length),
        ...params.map(p => encodeValueType(p, ctx)),
        encodeULEB128(results.length),
        ...results.map(r => encodeValueType(r, ctx)),
      ]);
    }

    if (desc.kind === 'struct') {
      const fields = desc.fields || [];
      const structParts = [Buffer.from([0x5f]), encodeULEB128(fields.length)];
      for (const f of fields) {
        structParts.push(emitStorage(f.storage), Buffer.from([f.mutable ? 1 : 0]));
      }
      return Buffer.concat(structParts);
    }

    if (desc.kind === 'array') {
      const f = desc.field;
      return Buffer.concat([Buffer.from([0x5e]), emitStorage(f.storage), Buffer.from([f.mutable ? 1 : 0])]);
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

    const lead = Buffer.from([isFinal ? 0x4f : 0x50]);
    const supVec = Buffer.concat([encodeULEB128(sups.length), ...sups.map(x => encodeULEB128(x))]);
    return Buffer.concat([lead, supVec, comp]);
  }

  const bufs = [encodeULEB128(entries.length)];
  for (const e of entries) {
    if (e.kind === 'rec') {
      const subs = e.subtypes || [];
      bufs.push(Buffer.from([0x4e]));
      bufs.push(encodeULEB128(subs.length));
      for (const st of subs) bufs.push(emitSubtype(st));
      continue;
    }
    bufs.push(emitSubtype(e.subtype));
  }

  return encodeSection(0x01, Buffer.concat(bufs));
}

function emitTableType(node, ctx) {
  const rt = tFindFirst(node, 'reftype');
  const limBuf = emitLimits(tFindFirst(node, 'limits'));
  return Buffer.concat([encodeValueType(parseValueType(rt), ctx), limBuf]);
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
  return Buffer.concat([encodeValueType(parseValueType(vt), ctx), Buffer.from([mut ? 0x01 : 0x00])]);
}

function emitLimits(limNode) {
  if (!limNode) return Buffer.concat([Buffer.from([0x00]), encodeULEB128(0)]);
  const nats = tAllTerminals(limNode).filter(t => t.type === 'nat' && /^\d/.test(t.text));
  const min = nats[0] ? parseInt(nats[0].text, 10) : 0;
  const max = nats[1] ? parseInt(nats[1].text, 10) : null;
  if (![min, ...(max === null ? [] : [max])].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)) {
    throw new Error('Invalid memory32/table32 limits');
  }
  if (max !== null && max < min) throw new Error('Invalid limits: maximum is below minimum');
  if (max !== null) return Buffer.concat([Buffer.from([0x01]), encodeULEB128(min), encodeULEB128(max)]);
  return Buffer.concat([Buffer.from([0x00]), encodeULEB128(min)]);
}

function genImportSection(ctx) {
  if (!ctx.imports.length) return null;
  const bufs = [encodeULEB128(ctx.imports.length)];
  for (const imp of ctx.imports) {
    bufs.push(encodeVecU8(encodeUTF8(imp.module)));
    bufs.push(encodeVecU8(encodeUTF8(imp.name)));
    if (imp.kind === 'func') {
      bufs.push(Buffer.from([0x00]));
      bufs.push(encodeULEB128(imp.idx));
    } else if (imp.kind === 'table') {
      bufs.push(Buffer.from([0x01]));
      bufs.push(emitTableType(imp.node, ctx));
    } else if (imp.kind === 'memory') {
      bufs.push(Buffer.from([0x02]));
      bufs.push(emitMemType(imp.node));
    } else if (imp.kind === 'global') {
      bufs.push(Buffer.from([0x03]));
      bufs.push(emitGlobalTypeBuf(imp.node, ctx));
    } else if (imp.kind === 'tag') {
      bufs.push(Buffer.from([0x04, 0x00]));
      bufs.push(encodeULEB128(imp.idx || 0));
    }
  }
  return encodeSection(0x02, Buffer.concat(bufs));
}

function genFunctionSection(ctx) {
  const defs = ctx.funcs.filter(f => !f.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const f of defs) bufs.push(encodeULEB128(f.typeIdx));
  return encodeSection(0x03, Buffer.concat(bufs));
}

function genTableSection(ctx) {
  const defs = ctx.tables.filter(t => !t.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const t of defs) bufs.push(emitTableType(t.node, ctx));
  return encodeSection(0x04, Buffer.concat(bufs));
}

function genMemorySection(ctx) {
  const defs = ctx.mems.filter(m => !m.imported);
  if (!defs.length) return null;
  const bufs = [encodeULEB128(defs.length)];
  for (const m of defs) bufs.push(emitMemType(m.node));
  return encodeSection(0x05, Buffer.concat(bufs));
}

function genGlobalSection(ctx) {
  if (!ctx.globalDefs.length) return null;
  const bufs = [encodeULEB128(ctx.globalDefs.length)];
  for (let i = 0; i < ctx.globalDefs.length; i++) {
    const gd = ctx.globalDefs[i];
    bufs.push(emitGlobalTypeBuf(gd, ctx));
    const exprNode = tChild(gd, 'expr');
    bufs.push(emitExprBuf(exprNode, ctx, null));
    bufs.push(Buffer.from([0x0b]));
  }
  return encodeSection(0x06, Buffer.concat(bufs));
}

function genExportSection(ctx) {
  if (!ctx.exports.length) return null;
  const bufs = [encodeULEB128(ctx.exports.length)];
  for (const exp of ctx.exports) {
    bufs.push(encodeVecU8(encodeUTF8(exp.name)));
    bufs.push(Buffer.from([exp.kind || 0]));
    bufs.push(encodeULEB128(exp.idx || 0));
  }
  return encodeSection(0x07, Buffer.concat(bufs));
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
    bufs.push(Buffer.from([0x00]));
    bufs.push(encodeULEB128(tag.typeIdx || 0));
  }
  return encodeSection(0x0d, Buffer.concat(bufs));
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
        bufs.push(Buffer.from([0x03, 0x00]));
      } else if (hasTableUse) {
        bufs.push(Buffer.from([0x02]));
        bufs.push(encodeULEB128(tableIdx));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(Buffer.from([0x0b, 0x00]));
      } else if (hasOffset) {
        bufs.push(Buffer.from([0x00]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      } else {
        bufs.push(Buffer.from([0x01, 0x00]));
      }

      const funcIdxNodes = tChildrenOfType(elemList, 'funcidx');
      bufs.push(encodeULEB128(funcIdxNodes.length));
      for (const fi of funcIdxNodes) bufs.push(encodeULEB128(tResolveIdxNode(fi, ctx.funcIds)));
    } else {
      // flags for expr element segments: 4(active0),5(passive),6(active tableidx),7(declare)
      const refType = emitElemTypeByte(elemList, ctx);
      const implicitFuncRef = refType.length === 1 && refType[0] === 0x70;
      if (hasDeclare) {
        bufs.push(Buffer.from([0x07]));
      } else if (hasTableUse) {
        bufs.push(Buffer.from([0x06]));
        bufs.push(encodeULEB128(tableIdx));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      } else if (hasOffset && implicitFuncRef) {
        bufs.push(Buffer.from([0x04]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      } else if (hasOffset) {
        bufs.push(Buffer.from([0x06, 0x00]));
        bufs.push(emitExprBuf(tChild(offsetNode, 'expr') || offsetNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      } else {
        bufs.push(Buffer.from([0x05]));
      }

      if (hasDeclare || hasTableUse || !hasOffset || !implicitFuncRef) {
        bufs.push(refType);
      }
      const exprs = tChildrenOfType(elemList, 'elemExpr');
      bufs.push(encodeULEB128(exprs.length));
      for (const ex of exprs) {
        const expr = tChild(ex, 'expr');
        bufs.push(expr ? emitExprBuf(expr, ctx, null) : emitInstrBuf(tChild(ex, 'instr'), ctx, null));
        bufs.push(Buffer.from([0x0b]));
      }
    }
  }
  return encodeSection(0x09, Buffer.concat(bufs));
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
  return encodeSection(0x0a, Buffer.concat(bufs));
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
  const localBuf = Buffer.concat(localParts);
  const exprNode = tChild(funcNode, 'expr');
  const instrBuf = emitExprBuf(exprNode, ctx, localCtx);
  return Buffer.concat([localBuf, instrBuf, Buffer.from([0x0b])]);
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
        bufs.push(Buffer.from([0x00]));
        const offsNode = tChild(dd, 'offset');
        bufs.push(emitExprBuf(tChild(offsNode, 'expr') || offsNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      } else {
        bufs.push(Buffer.from([0x02]));
        bufs.push(encodeULEB128(memIdx));
        const offsNode = tChild(dd, 'offset');
        bufs.push(emitExprBuf(tChild(offsNode, 'expr') || offsNode, ctx, null));
        bufs.push(Buffer.from([0x0b]));
      }
    } else {
      bufs.push(Buffer.from([0x01])); // passive
    }
    // datastring: concatenation of string literals
    const dsNode = tChild(dd, 'datastring');
    const strTerms = (dsNode ? tChildren(dsNode) : tChildren(dd))
      .filter(c => c.type === 'string' || (c.text && c.text.startsWith('"')));
    const bytes = Buffer.concat(strTerms.map(s => decodeString(s.text)));
    bufs.push(encodeULEB128(bytes.length));
    bufs.push(bytes);
  }
  return encodeSection(0x0b, Buffer.concat(bufs));
}

// ============================================================================
// INSTRUCTION EMISSION
// ============================================================================

function emitExprBuf(exprNode, ctx, localCtx) {
  if (!exprNode) return Buffer.alloc(0);
  const parts = [];
  for (const instr of tChildrenOfType(exprNode, 'instr')) {
    parts.push(emitInstrBuf(instr, ctx, localCtx));
  }
  return Buffer.concat(parts);
}

function emitInstrBuf(instrNode, ctx, localCtx) {
  const inner = tChildren(instrNode)[0];
  if (!inner) return Buffer.alloc(0);
  if (inner.type === 'foldedInstr') return emitFolded(inner, ctx, localCtx);
  if (inner.type === 'seqInstr') return emitSeq(inner, ctx, localCtx);
  return Buffer.alloc(0);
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
  if (!op && !nb && parts.length === 0) return Buffer.alloc(0);
  return Buffer.concat(parts);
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
  if (!op) return Buffer.alloc(0);
  return Buffer.alloc(0);
}

function emitTry(node, ctx, localCtx) {
  const bt = tChild(node, 'blockType');
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));
  const parts = [Buffer.from([0x06]), emitBlockType(bt, ctx)];
  for (const i of tChildrenOfType(node, 'instr')) {
    parts.push(emitInstrBuf(i, ctx, nestedCtx));
  }
  for (const cc of tChildrenOfType(node, 'legacyCatchClause')) {
    const firstTerm = tAllTerminals(cc)[0];
    if (firstTerm && firstTerm.text === 'catch_all') {
      parts.push(Buffer.from([0x19]));
    } else {
      parts.push(Buffer.from([0x07]));
      parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(cc, 'tagidx'), ctx.tagIds)));
    }
    for (const i of tChildrenOfType(cc, 'instr')) {
      parts.push(emitInstrBuf(i, ctx, nestedCtx));
    }
  }
  parts.push(Buffer.from([0x0b]));
  return Buffer.concat(parts);
}

function emitTryTable(node, ctx, localCtx) {
  // Exception handling try_table encoding:
  // 0x1f blocktype vec(catch) instr* end
  const bt = tChild(node, 'blockType');
  const catches = tChildrenOfType(node, 'catchClause');
  const bodyInstr = tChildrenOfType(node, 'instr');
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));

  const parts = [Buffer.from([0x1f]), emitBlockType(bt, ctx), encodeULEB128(catches.length)];

  for (const cc of catches) {
    const terms = tAllTerminals(cc).map(t => t.text);
    const isCatchRef = terms.includes('catch_ref');
    const isCatchAll = terms.includes('catch_all');
    const isCatchAllRef = terms.includes('catch_all_ref');

    if (isCatchAllRef) {
      parts.push(Buffer.from([0x03]));
      parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
      continue;
    }
    if (isCatchAll) {
      parts.push(Buffer.from([0x02]));
      parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
      continue;
    }

    parts.push(Buffer.from([isCatchRef ? 0x01 : 0x00]));
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(cc, 'tagidx'), ctx.tagIds)));
    parts.push(encodeULEB128(resolveLabelIdx(tFindFirst(cc, 'labelidx'), localCtx)));
  }

  for (const instr of bodyInstr) parts.push(emitInstrBuf(instr, ctx, nestedCtx));
  parts.push(Buffer.from([0x0b]));
  return Buffer.concat(parts);
}

function emitBlockType(btNode, ctx) {
  if (!btNode) return Buffer.from([0x40]);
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
    return Buffer.from([0x40]);
  }
  const rd = tChild(btNode, 'resultDecl') || tChild(btNode, 'resultTypes');
  if (rd) {
    const vts = tChildrenOfType(rd, 'valueType');
    if (vts.length > 1) return encodeSLEB33Index(findOrAddFuncType(ctx, { kind: 'func', params: [], results: vts.map(parseValueType) }));
    if (vts.length === 1) return encodeValueType(parseValueType(vts[0]), ctx);
  }
  const vt = tFindFirst(btNode, 'valueType');
  if (vt) return encodeValueType(parseValueType(vt), ctx);
  return Buffer.from([0x40]);
}

function emitBlockLike(opcode, node, ctx, localCtx) {
  const bt = tChild(node, 'blockType');
  const parts = [Buffer.from([opcode]), emitBlockType(bt, ctx)];
  const nestedCtx = withPushedLabel(localCtx, tNameOf(tChild(node, 'label')));
  for (const i of tChildrenOfType(node, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
  parts.push(Buffer.from([0x0b]));
  return Buffer.concat(parts);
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

    parts.push(Buffer.from([0x04]), emitBlockType(bt, ctx));

    let hasElse = false;
    for (let j = (thenPos + 1) | 0; j < direct.length; j++) {
      const child = direct[j];
      if (!child) continue;
      if (child.text === 'else') {
        parts.push(Buffer.from([0x05]));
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

    parts.push(Buffer.from([0x0b]));
    return Buffer.concat(parts);
  }

  const parts = [Buffer.from([0x04]), emitBlockType(bt, ctx)];
  const thenNode = tChildrenOfType(node, 'ifThen', 'thenBlock')[0];
  const elseNode = tChildrenOfType(node, 'ifElse', 'elseBlock')[0];
  if (thenNode) {
    for (const i of tChildrenOfType(thenNode, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
    if (elseNode) {
      parts.push(Buffer.from([0x05]));
      for (const i of tChildrenOfType(elseNode, 'instr')) parts.push(emitInstrBuf(i, ctx, nestedCtx));
    }
  } else {
    // Flat sequential form: children contain TOKEN_else directly between instr nodes.
    const direct = tChildren(node);
    let foundElse = false;
    for (const child of direct) {
      if (child.text === 'else' && !foundElse) {
        parts.push(Buffer.from([0x05]));
        foundElse = true;
        continue;
      }
      if (child.type === 'instr') {
        parts.push(emitInstrBuf(child, ctx, nestedCtx));
      }
    }
  }
  parts.push(Buffer.from([0x0b]));
  return Buffer.concat(parts);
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
  const align = alignAt < 0 ? naturalAlignment(op) : Math.log2(Number(terms[alignAt + 1]));
  if (Math.floor(offset) !== offset || offset < 0 || offset > 4294967295.0) throw new Error(`Invalid ${op} memory32 offset ${offset}`);
  if (Math.floor(align) !== align || align < 0 || align > naturalAlignment(op)) throw new Error(`Invalid ${op} alignment`);
  const memoryIndex = resolveMemoryIndex(tFindFirst(node, 'memidx'), ctx);
  const memParts = [
    encodeULEB128(align | (memoryIndex ? 0x40 : 0)),
    encodeULEB128(offset)
  ];
  if (memoryIndex) memParts.splice(1, 0, encodeULEB128(memoryIndex));
  return Buffer.concat(memParts);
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
  let remaining = Math.trunc(index);
  do {
    const byte = remaining & 0x7f;
    remaining = Math.floor(remaining / 128);
    const signBitSet = (byte & 0x40) ? 1 : 0;
    const more = remaining !== 0 || signBitSet !== 0;
    bytes.push(byte | (more ? 0x80 : 0));
    if (!more) break;
  } while (true);
  return Buffer.from(bytes);
}

function resolveLocal(node, localCtx) {
  if (!localCtx) return 0;
  const terms = tAllTerminals(node);
  const idTerm = terms.find(t => t.text && t.text.startsWith('$'));
  if (idTerm && localCtx.localMap.has(idTerm.text)) return localCtx.localMap.get(idTerm.text);
  const natTerm = terms.find(t => t.type === 'nat' || (t.text && /^\d+$/.test(t.text)));
  if (natTerm) return parseInt(natTerm.text, 10);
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
  if (natTerm) return parseInt(natTerm.text, 10);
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
  if (!op) return Buffer.alloc(0);

  const parts = [];

  // GC (0xFB)
  if (lookupOpcodeFB(op) !== -1) {
    parts.push(Buffer.from([0xfb]), encodeULEB128(lookupOpcodeFB(op)));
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
      parts.push(Buffer.from([flags]));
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
      const natT = terms.find(t => t.type === 'nat'); parts.push(encodeULEB128(natT ? parseInt(natT.text, 10) : 0));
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
    return Buffer.concat(parts);
  }

  // SIMD (0xFD)
  if (lookupOpcodeFD(op) !== -1) {
    parts.push(Buffer.from([0xfd]), encodeULEB128(lookupOpcodeFD(op)));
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
          const maxVal = Math.pow(2, width);
          const u32H = (val32 >>> 16) & 0xffff;
          const u32L = val32 & 0xffff;
          var u32 = 0.0;
          u32 = u32H * 65536.0 + u32L;
          if ((text.trim()[0] === '-' && val32 < minVal) || (text.trim()[0] !== '-' && (pair.hi !== 0 || u32 >= maxVal))) {
            throw new Error(`Invalid ${shape} lane ${text}`);
          }
        }
        const laneBytes = Buffer.alloc(width / 8);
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
      parts.push(Buffer.concat(bytes));
    } else if (op === 'i8x16.shuffle') {
      const natTerms = terms.filter(t => t.type === 'nat');
      for (let li = 0; li < 16; li++) parts.push(Buffer.from([natTerms[li] ? parseInt(natTerms[li].text, 10) & 0xff : 0]));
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
        parts.push(Buffer.from([lane]));
      }
    }
    return Buffer.concat(parts);
  }

  // Misc (0xFC)
  if (lookupOpcodeFC(op) !== -1) {
    parts.push(Buffer.from([0xfc]), encodeULEB128(lookupOpcodeFC(op)));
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
    return Buffer.concat(parts);
  }

  // Single-byte opcodes
  const opcode = lookupOpcode(op);
  if (opcode === -1) return Buffer.alloc(0); // unknown — skip
  parts.push(Buffer.from([opcode]));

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
    parts[0] = Buffer.from([0x12]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'funcidx') || tFindFirst(node, 'index'), ctx.funcIds)));
  } else if (op === 'call_ref') {
    parts[0] = Buffer.from([0x14]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
  } else if (op === 'return_call_ref') {
    parts[0] = Buffer.from([0x15]);
    parts.push(encodeULEB128(tResolveIdxNode(tFindFirst(node, 'typeidx'), ctx.typeIds)));
  } else if (op === 'call_indirect') {
    const tu = tFindFirst(node, 'typeuse');
    const tbl = tFindFirst(node, 'tableidx');
    parts.push(encodeULEB128(resolveTypeUse(ctx, tu)));
    parts.push(encodeULEB128(tResolveIdxNode(tbl, ctx.tableIds)));
  } else if (op === 'return_call_indirect') {
    parts[0] = Buffer.from([0x13]);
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
      for (const n of natTerms) parts.push(encodeULEB128(parseInt(n.text, 10)));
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
      parts[0] = Buffer.from([0x1c]);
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

  return Buffer.concat(parts);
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
    const w32 = (-(parseInt(m[1], 10) | 0)) | 0;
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
      Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]),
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
    return Buffer.concat(sections);
  }
}

if (require.main === module) {
  const samples = [
    { label: 'simple add',
      wat: `(module
        (func $add (param i32 i32) (result i32)
          local.get 0
          local.get 1
          i32.add)
        (export "add" (func $add)))` },
    { label: 'import + memory + data + global',
      wat: `(module
        (import "env" "log" (func $log (param i32)))
        (memory 1)
        (global $g (mut i32) (i32.const 0))
        (data (i32.const 0) "hello")
        (func $run (result i32)
          i32.const 42
          global.set $g
          global.get $g)
        (export "run" (func $run))
        (export "mem" (memory 0)))` },
    { label: 'block + br_if',
      wat: `(module
        (func $f (param i32) (result i32)
          block $b
            local.get 0
            i32.eqz
            br_if $b
            i32.const 1
            return
          end
          i32.const 0)
        (export "f" (func $f)))` },
  ];
  for (const { label, wat } of samples) {
    try {
      const wasm = new WatAssembler().assemble(wat);
      console.log(`OK [${label}] => ${wasm.length} bytes, magic=${wasm.slice(0,4).toString('hex')}`);
    } catch (e) { console.error(`FAIL [${label}]: ${e.message}`); }
  }
}

module.exports = WatAssembler;
