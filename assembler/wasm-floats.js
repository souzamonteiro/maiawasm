'use strict';

var BN_BASE = 32768;

function bnTrim(a) {
  while (a.length > 0 && a[a.length - 1] === 0) a.pop();
  return a;
}

function bnFromInt(n) {
  if (!n) return [];
  var out = [];
  var v = Math.floor(n);
  while (v > 0) {
    out.push(v % BN_BASE);
    v = Math.floor(v / BN_BASE);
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
    out.push(sum % BN_BASE);
    carry = Math.floor(sum / BN_BASE);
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
      diff += BN_BASE;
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
    out.push(prod % BN_BASE);
    carry = Math.floor(prod / BN_BASE);
  }
  while (carry > 0) {
    out.push(carry % BN_BASE);
    carry = Math.floor(carry / BN_BASE);
  }
  return bnTrim(out);
}

function bnMul(a, b) {
  if (a.length === 0 || b.length === 0) return [];
  var out = new Array(a.length + b.length);
  for (var k = 0; k < out.length; k++) out[k] = 0;
  for (var i = 0; i < a.length; i++) {
    var carry = 0;
    var ai = a[i];
    for (var j = 0; j < b.length; j++) {
      var prod = out[i + j] + ai * b[j] + carry;
      out[i + j] = prod % BN_BASE;
      carry = Math.floor(prod / BN_BASE);
    }
    if (carry > 0) out[i + b.length] += carry;
  }
  return bnTrim(out);
}

function bnShl(a, bits) {
  if (a.length === 0 || bits <= 0) return a.slice();
  var wordShift = Math.floor(bits / 15);
  var bitShift = bits % 15;
  var out = new Array(wordShift);
  for (var z = 0; z < wordShift; z++) out[z] = 0;
  var carry = 0;
  for (var i = 0; i < a.length; i++) {
    var val = (a[i] << bitShift) | carry;
    out.push(val & (BN_BASE - 1));
    carry = val >> 15;
  }
  if (carry > 0) out.push(carry);
  return bnTrim(out);
}

function bnShr1(a) {
  var out = new Array(a.length);
  var carry = 0;
  for (var i = a.length - 1; i >= 0; i--) {
    var cur = a[i] + carry * BN_BASE;
    out[i] = cur >> 1;
    carry = cur & 1;
  }
  return bnTrim(out);
}

function bnBitLength(a) {
  if (a.length === 0) return 0;
  var top = a[a.length - 1];
  var bits = (a.length - 1) * 15;
  while (top > 0) {
    bits++;
    top >>= 1;
  }
  return bits;
}

function bnGetBit(a, bitIndex) {
  var word = Math.floor(bitIndex / 15);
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
      var word = Math.floor(i / 15);
      var bit = i % 15;
      while (q.length <= word) q.push(0);
      q[word] |= (1 << bit);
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
    e = Math.floor(e / 2);
    if (e > 0) base = bnMul(base, base);
  }
  return result;
}

function bnFromDigits(digits, isHex) {
  var out = [];
  var base = isHex ? 16 : 10;
  for (var i = 0; i < digits.length; i++) {
    var d = parseInt(digits[i], base);
    out = bnMulAddInt(out, base, d);
  }
  return out;
}

function bnToU32Pair(a) {
  var lo = 0;
  var hi = 0;
  for (var bit = 0; bit < 32; bit++) {
    if (bnGetBit(a, bit)) lo = (lo | (1 << bit)) >>> 0;
  }
  for (var bit2 = 0; bit2 < 32; bit2++) {
    if (bnGetBit(a, 32 + bit2)) hi = (hi | (1 << bit2)) >>> 0;
  }
  return [lo >>> 0, hi >>> 0];
}

function u32PairToHex(lo, hi) {
  var hiHex = hi ? hi.toString(16) : '';
  var loHex = (lo >>> 0).toString(16);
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
  var fmt = format(width);
  var fraction = fmt.fraction;
  var exponent = fmt.exponent;
  var bias = fmt.bias;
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
  if (exp === Math.pow(2, exponent) - 1) {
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
  var fmt = format(width);
  var fraction = fmt.fraction;
  var exponent = fmt.exponent;
  var bias = fmt.bias;
  if (typeof text !== 'string') throw new Error('Missing f' + width + ' literal');
  var negative = text[0] === '-';
  var magnitude = /^[+-]/.test(text) ? text.slice(1) : text;
  var lo = 0;
  var hi = 0;

  if (magnitude === 'inf') {
    if (width === 32) lo = 0x7f800000;
    else hi = 0x7ff00000;
  } else if (magnitude === 'nan' || /^nan:0x[0-9a-fA-F]+(?:_[0-9a-fA-F]+)*$/.test(magnitude)) {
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
      lo = (0x7f800000 | pPair[0]) >>> 0;
    } else {
      lo = pPair[0];
      hi = (0x7ff00000 | pPair[1]) >>> 0;
    }
  } else {
    var decimalDigits = '[0-9]+(?:_[0-9]+)*';
    var hexDigits = '[0-9a-fA-F]+(?:_[0-9a-fA-F]+)*';
    var decimal = new RegExp('^(' + decimalDigits + ')(?:\\.(' + decimalDigits + ')?)?(?:[eE]([+-]?' + decimalDigits + '))?$').exec(magnitude);
    var hex = new RegExp('^0x(' + hexDigits + ')(?:\\.(' + hexDigits + ')?)?(?:[pP]([+-]?' + decimalDigits + '))?$').exec(magnitude);
    var match = hex || decimal;
    if (!match) throw new Error('Invalid f' + width + ' literal: ' + text);
    var whole = match[1].replace(/_/g, '');
    var tail = (match[2] || '').replace(/_/g, '');
    var digits = (whole + tail).replace(/^0+/, '');
    var numerator = digits ? bnFromDigits(digits, Boolean(hex)) : [];
    var denominator = [1];
    var power = parseInt((match[3] || '0').replace(/_/g, ''), 10) - tail.length * (hex ? 4 : 1);
    var order = power + digits.length * (hex ? 4 : 1);
    if (!bnIsZero(numerator) && order > (hex ? 1100 : 400)) throw new Error('f' + width + ' literal overflow: ' + text);
    if (order < (hex ? -1200 : -400)) numerator = [];
    if (!bnIsZero(numerator)) {
      var factor = bnPow(hex ? 2 : 10, power < 0 ? -power : power);
      if (power >= 0) numerator = bnMul(numerator, factor);
      else denominator = factor;
    }
    if (!bnIsZero(numerator)) {
      var exp = bnBitLength(numerator) - bnBitLength(denominator);
      if (exp >= 0 ? bnCmp(numerator, bnShl(denominator, exp)) < 0 : bnCmp(bnShl(numerator, -exp), denominator) < 0) {
        exp--;
      }
      var unit = Math.max(exp, 1 - bias) - fraction;
      var rounded = unit >= 0
        ? roundRatio(numerator, bnShl(denominator, unit))
        : roundRatio(bnShl(numerator, -unit), denominator);
      var significand = rounded;
      var encodedExp = Math.max(exp + bias, 1);
      var overflowLim = bnShl([1], fraction + 1);
      if (bnCmp(significand, overflowLim) >= 0) {
        significand = bnShr1(significand);
        encodedExp++;
      }
      if (encodedExp >= Math.pow(2, exponent) - 1) throw new Error('f' + width + ' literal overflow: ' + text);
      var fracLim = bnShl([1], fraction);
      var sigPair = bnToU32Pair(significand);
      if (bnCmp(significand, fracLim) < 0) {
        lo = sigPair[0];
        hi = sigPair[1];
      } else {
        if (width === 32) {
          lo = (((encodedExp & 0xff) << 23) | (sigPair[0] & 0x7fffff)) >>> 0;
        } else {
          lo = sigPair[0];
          hi = (((encodedExp & 0x7ff) << 20) | (sigPair[1] & 0xfffff)) >>> 0;
        }
      }
    }
  }

  if (negative) {
    if (width === 32) lo = (lo | 0x80000000) >>> 0;
    else hi = (hi | 0x80000000) >>> 0;
  }

  var byteCount = width / 8;
  var bytes = typeof Buffer !== 'undefined' ? Buffer.alloc(byteCount) : new Uint8Array(byteCount);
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

module.exports = { quoteWatFloat, encodeWatFloat };
