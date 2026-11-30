"use strict";

const { spawnSync } = require("node:child_process");
const files = [
  "app.js",
  "server.js",
  "api/chat.js",
  "api/status.js",
  "lib/ai.js",
];
let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`${file}:\n${result.stderr || result.stdout}`);
  } else {
    process.stdout.write(`✓ ${file}\n`);
  }
}

if (!failed) {
  const smoke = spawnSync(process.execPath, ["scripts/smoke-import.js"], {
    encoding: "utf8",
  });
  process.stdout.write(smoke.stdout || "");
  if (smoke.status !== 0) {
    failed = true;
    process.stderr.write(smoke.stderr || smoke.stdout);
  }
}

if (failed) process.exitCode = 1;
else process.stdout.write("Application checks passed.\n");
