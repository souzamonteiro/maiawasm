#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function usage() {
  console.log(`Usage: wasm-link.js <module1.wasm> [module2.wasm ...] [options]

Wrapper around assembler/wasm-linker.js.

Examples:
  wasm-link.js app.wasm math.wasm --strict
  wasm-link.js app.wasm math.wasm -o linked-loader.js -e app`);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '-h' || args[0] === '--help') {
    usage();
    process.exit(0);
  }
  if (args.length < 1) {
    usage();
    process.exit(1);
  }

  const repoRoot = path.resolve(__dirname, '..');
  const linkerJs = path.join(repoRoot, 'assembler', 'wasm-linker.js');
  if (!fs.existsSync(linkerJs)) {
    console.error(`Error: linker not found at ${linkerJs}`);
    process.exit(1);
  }

  execFileSync(process.execPath, [linkerJs, ...args], { stdio: 'inherit' });
}

main();
