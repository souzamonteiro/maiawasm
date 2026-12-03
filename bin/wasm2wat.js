#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

function usage() {
  console.log(`Usage: wasm2wat.js <input.wasm> [output.wat]

Converts WASM to WAT using assembler/wasm-disassembler.js.
If output is omitted, writes alongside input with .wat extension.`);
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

  const repoRoot = path.resolve(__dirname, '..');
  const disassemblerPath = path.join(repoRoot, 'assembler', 'wasm-disassembler.js');
  if (!fs.existsSync(disassemblerPath)) {
    console.error(`Error: disassembler not found at ${disassemblerPath}`);
    process.exit(1);
  }

  const inputWasm = path.resolve(args[0]);
  if (!fs.existsSync(inputWasm) || !fs.statSync(inputWasm).isFile()) {
    console.error(`Error: input file not found: ${inputWasm}`);
    process.exit(1);
  }

  const outputWat = args[1]
    ? path.resolve(args[1])
    : path.join(path.dirname(inputWasm), `${path.parse(inputWasm).name}.wat`);

  fs.mkdirSync(path.dirname(outputWat), { recursive: true });

  const { disassembleWASM } = require(disassemblerPath);
  try {
    const wasm = fs.readFileSync(inputWasm);
    const wat = disassembleWASM(wasm);
    fs.writeFileSync(outputWat, wat, 'utf8');
    console.log(`WAT written to ${outputWat}`);
  } catch (err) {
    console.error(`wasm2wat failed: ${err.message}`);
    process.exit(1);
  }
}

main();
