'use strict';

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

module.exports = { naturalAlignment };
