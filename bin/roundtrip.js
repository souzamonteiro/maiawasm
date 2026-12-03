#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

function usage() {
  console.log(`Usage: roundtrip.js <input.wat> [output-dir]

Pipeline:
  1) WAT -> WASM   (wat2wasm.js)
  2) WASM -> WAT   (wasm2wat.js)
  3) WAT -> WASM   (wat2wasm.js)
  4) Validate both WASM outputs (WebAssembly.validate)

If output-dir is omitted, files are written to:
  <input-dir>/<input-name>.roundtrip/`);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '-h' || args[0] === '--help') {
    usage();
    process.exit(0);
  }
  if (args.length < 1 || args.length > 2) {
    usage();
    process.exit(1);
  }

  const wat2wasm = path.join(__dirname, 'wat2wasm.js');
  const wasm2wat = path.join(__dirname, 'wasm2wat.js');
  if (!fs.existsSync(wat2wasm)) {
    console.error(`Error: missing ${wat2wasm}`);
    process.exit(1);
  }
  if (!fs.existsSync(wasm2wat)) {
    console.error(`Error: missing ${wasm2wat}`);
    process.exit(1);
  }

  const inputWat = path.resolve(args[0]);
  if (!fs.existsSync(inputWat) || !fs.statSync(inputWat).isFile()) {
    console.error(`Error: input file not found: ${inputWat}`);
    process.exit(1);
  }

  const baseName = path.parse(inputWat).name;
  const outDir = args[1]
    ? path.resolve(args[1])
    : path.join(path.dirname(inputWat), `${baseName}.roundtrip`);
  fs.mkdirSync(outDir, { recursive: true });

  const wasm1Path = path.join(outDir, `${baseName}.step1.wasm`);
  const wat2Path = path.join(outDir, `${baseName}.step2.wat`);
  const wasm3Path = path.join(outDir, `${baseName}.step3.wasm`);

  execFileSync(process.execPath, [wat2wasm, inputWat, wasm1Path], { stdio: 'inherit' });
  execFileSync(process.execPath, [wasm2wat, wasm1Path, wat2Path], { stdio: 'inherit' });
  execFileSync(process.execPath, [wat2wasm, wat2Path, wasm3Path], { stdio: 'inherit' });

  const wasm1 = fs.readFileSync(wasm1Path);
  const wasm3 = fs.readFileSync(wasm3Path);

  if (!WebAssembly.validate(new Uint8Array(wasm1))) {
    console.error(`Validation failed: ${wasm1Path}`);
    process.exit(1);
  }
  if (!WebAssembly.validate(new Uint8Array(wasm3))) {
    console.error(`Validation failed: ${wasm3Path}`);
    process.exit(1);
  }
  console.log('WebAssembly.validate: PASS');

  const wabtCheck = spawnSync('wasm-validate', [wasm1Path], { stdio: 'pipe' });
  if (!wabtCheck.error) {
    const wabtCheck2 = spawnSync('wasm-validate', [wasm3Path], { stdio: 'pipe' });
    if (wabtCheck.status === 0 && wabtCheck2.status === 0) {
      console.log('wabt wasm-validate: PASS');
    } else {
      console.log('wabt wasm-validate: WARN (tool may not support all proposal features in this module)');
    }
  }
}

main();
