'use strict';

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
  return typeof Buffer !== 'undefined' ? Buffer.from(bytes) : Uint8Array.from(bytes);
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
        bytes.push(parseInt(text.slice(i + 1, i + 3), 16));
        i += 3;
      } else if (escape === 'u') {
        const match = text.slice(i).match(/^\\u\{([0-9a-fA-F](?:_?[0-9a-fA-F])*)\}/);
        if (!match) throw new Error(`Invalid WAT Unicode escape at string offset ${i}`);
        const value = Number.parseInt(match[1].replace(/_/g, ''), 16);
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

module.exports = { decodeUTF8, quoteWatBytes, quoteWatName, decodeWatString };
