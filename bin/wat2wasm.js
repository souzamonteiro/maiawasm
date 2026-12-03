#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

function usage() {
  console.log(`Usage: wat2wasm.js <input.wat> [output.wasm]

Converts WAT to WASM using assembler/wat-assembler.js.
If output is omitted, writes alongside input with .wasm extension.`);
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
  const assemblerPath = path.join(repoRoot, 'assembler', 'wat-assembler.js');
  if (!fs.existsSync(assemblerPath)) {
    console.error(`Error: assembler not found at ${assemblerPath}`);
    process.exit(1);
  }

  const inputWat = path.resolve(args[0]);
  if (!fs.existsSync(inputWat) || !fs.statSync(inputWat).isFile()) {
    console.error(`Error: input file not found: ${inputWat}`);
    process.exit(1);
  }

  const outputWasm = args[1]
    ? path.resolve(args[1])
    : path.join(path.dirname(inputWat), `${path.parse(inputWat).name}.wasm`);

  fs.mkdirSync(path.dirname(outputWasm), { recursive: true });

  const WatAssembler = require(assemblerPath);
  try {
    const source = fs.readFileSync(inputWat, 'utf8');
    const wasm = new WatAssembler().assemble(source);
    fs.writeFileSync(outputWasm, Buffer.from(wasm));
    console.log(`WASM written to ${outputWasm}`);
  } catch (err) {
    console.error(`wat2wasm failed: ${err.message}`);
    process.exit(1);
  }
}

main();
