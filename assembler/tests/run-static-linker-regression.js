#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '../..');
const LINKER = path.join(REPO_ROOT, 'assembler', 'wasm-linker.js');
const ASSEMBLER = path.join(REPO_ROOT, 'assembler', 'wat-assembler.js');
const STATIC_FIXTURES_DIR = path.join(REPO_ROOT, 'assembler', 'tests', 'fixtures', 'static-linker');

function assembleFixture(WatAssembler, inputWat, outputWasm) {
  const source = fs.readFileSync(inputWat, 'utf8')
    .split('\n')
    .map((line) => line.replace(/;;.*$/, ''))
    .join('\n')
    .trim();
  const wasm = new WatAssembler().assemble(source);
  fs.writeFileSync(outputWasm, Buffer.from(wasm));
}

function runCase(label, linkerArgs) {
  console.log(`[RUN] ${label}`);
  execFileSync(process.execPath, [LINKER, ...linkerArgs], { stdio: 'inherit' });
  console.log('');
}

async function assertExportResult(wasmFile, exportName, expected) {
  const bytes = fs.readFileSync(wasmFile);
  const { instance } = await WebAssembly.instantiate(bytes, {});
  if (typeof instance.exports[exportName] !== 'function') {
    throw new Error(`Missing function export: ${exportName}`);
  }
  const actual = Number(instance.exports[exportName]());
  if (actual !== expected) {
    throw new Error(`Unexpected result for ${exportName}: expected ${expected}, got ${actual}`);
  }
}

async function main() {
  if (!fs.existsSync(LINKER)) {
    throw new Error(`linker not found at ${LINKER}`);
  }
  if (!fs.existsSync(ASSEMBLER)) {
    throw new Error(`assembler not found at ${ASSEMBLER}`);
  }
  if (!fs.existsSync(STATIC_FIXTURES_DIR)) {
    throw new Error(`static-linker fixtures not found at ${STATIC_FIXTURES_DIR}`);
  }

  const WatAssembler = require(ASSEMBLER);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maiawasm-static-linker-'));

  try {
    console.log('=== Static linker regression ===');
    console.log(`repo: ${REPO_ROOT}`);
    console.log('');

    runCase('single: local memory', [
      path.join(REPO_ROOT, 'assembler', 'tests', 'expected', '04-memory.wasm'),
      '--static', '-w', path.join(tmpDir, 'verify_local_memory_single.wasm')
    ]);

    runCase('single: local table', [
      path.join(REPO_ROOT, 'assembler', 'tests', 'expected', '05-table.wasm'),
      '--static', '-w', path.join(tmpDir, 'verify_local_table_single.wasm')
    ]);

    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'mem_lib.wat'), path.join(tmpDir, 'mem_lib.wasm'));
    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'mem_app2.wat'), path.join(tmpDir, 'mem_app2.wasm'));
    runCase('multi: memory resolution', [
      path.join(tmpDir, 'mem_app2.wasm'),
      path.join(tmpDir, 'mem_lib.wasm'),
      '--static', '-w', path.join(tmpDir, 'verify_mem_linked2.wasm'),
      '-e', 'mem_app2'
    ]);
    await assertExportResult(path.join(tmpDir, 'verify_mem_linked2.wasm'), 'mem_app2', 65);

    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'table_lib.wat'), path.join(tmpDir, 'table_lib.wasm'));
    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'table_elem_app.wat'), path.join(tmpDir, 'table_elem_app.wasm'));
    runCase('multi: table/elem resolution', [
      path.join(tmpDir, 'table_elem_app.wasm'),
      path.join(tmpDir, 'table_lib.wasm'),
      '--static', '-w', path.join(tmpDir, 'verify_table_linked2.wasm'),
      '-e', 'table_elem_app'
    ]);
    await assertExportResult(path.join(tmpDir, 'verify_table_linked2.wasm'), 'table_elem_app', 42);

    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'global_lib.wat'), path.join(tmpDir, 'global_lib.wasm'));
    assembleFixture(WatAssembler, path.join(STATIC_FIXTURES_DIR, 'global_app2.wat'), path.join(tmpDir, 'global_app2.wasm'));
    runCase('multi: global resolution', [
      path.join(tmpDir, 'global_app2.wasm'),
      path.join(tmpDir, 'global_lib.wasm'),
      '--static', '-w', path.join(tmpDir, 'verify_global_linked2.wasm'),
      '-e', 'global_app2'
    ]);
    await assertExportResult(path.join(tmpDir, 'verify_global_linked2.wasm'), 'global_app2', 7);

    console.log('[RUN] comprehensive static & dynamic linker suite');
    execFileSync(process.execPath, [path.join(REPO_ROOT, 'assembler', 'tests', 'test-linker-comprehensive.js')], {
      stdio: 'inherit'
    });
    console.log('');
    console.log('Static linker regression finished.');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
