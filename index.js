#!/usr/bin/env ts-node
"use strict";
/**
 * Deterministic, dependency-free codebase dumper / CLI.
 *
 * USAGE:
 *   # Dump entire codebase (excluding node_modules, dist, .git, etc)
 *   node tools/dist/dumpCodebase.js
 *
 *   # Dump one or more specific files
 *   node tools/dist/dumpCodebase.js src/schema/core.ts
 *   node tools/dist/dumpCodebase.js src/schema/core.ts src/schema/tools.ts
 *
 * Recursively walks the project directory and prints the *full contents*
 * of every file (or the explicitly requested files), with clear file headers,
 * excluding by default:
 *
 *   - node_modules/
 *   - dist/
 *   - .git/
 *   - package-lock.json
 *   - .DS_Store
 *
 * Each line of each file is prefixed with a stable, 1-based line number:
 *
 *   "    1 | actual code here"
 *
 * NOTE: Line numbers are *not* part of the real files. Any editing tools
 * should treat them purely as an addressing scheme.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path = __importStar(require("path"));
const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
]);
const EXCLUDE_FILES = new Set([
    "package-lock.json",
    ".DS_Store",
]);
async function walk(dir) {
    const entries = await fs_1.promises.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (EXCLUDE_DIRS.has(entry.name))
                continue;
            const sub = await walk(full);
            files.push(...sub);
        }
        else if (entry.isFile()) {
            if (EXCLUDE_FILES.has(entry.name))
                continue;
            files.push(full);
        }
    }
    return files;
}
function printFileWithLineNumbers(relPath, content) {
    console.log(`===== FILE: ${relPath} =====`);
    // Split on both LF and CRLF, but don't care about preserving exact newline
    // here; this is just for display + stable 1-based addressing.
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const lineNo = (i + 1).toString().padStart(6, " ");
        console.log(`${lineNo} | ${lines[i]}`);
    }
    console.log(""); // Blank line between files
}
async function getFilesFromCliOrWholeRepo() {
    const cliArgs = process.argv.slice(2);
    // No args: dump the whole codebase (current behavior)
    if (cliArgs.length === 0) {
        console.log(`Dumping entire codebase from: ${ROOT}\n`);
        const files = await walk(ROOT);
        files.sort((a, b) => a.localeCompare(b));
        return files;
    }
    // Args present: treat each as a file path (relative or absolute)
    const resolvedFiles = [];
    for (const arg of cliArgs) {
        const full = path.resolve(ROOT, arg);
        let stat;
        try {
            stat = await fs_1.promises.stat(full);
        }
        catch {
            console.error(`WARN: Skipping missing path: ${arg}`);
            continue;
        }
        if (stat.isDirectory()) {
            console.error(`WARN: Skipping directory arg (expects file): ${arg}`);
            continue;
        }
        if (!stat.isFile()) {
            console.error(`WARN: Skipping non-file path: ${arg}`);
            continue;
        }
        resolvedFiles.push(full);
    }
    // Stable ordering
    resolvedFiles.sort((a, b) => a.localeCompare(b));
    console.log(`Dumping ${resolvedFiles.length} file(s) from: ${ROOT}\n`);
    return resolvedFiles;
}
async function main() {
    const files = await getFilesFromCliOrWholeRepo();
    for (const file of files) {
        const rel = path.relative(ROOT, file);
        const content = await fs_1.promises.readFile(file, "utf8");
        printFileWithLineNumbers(rel, content);
    }
    console.log("\n--- DONE ---\n");
}
main().catch((err) => {
    console.error("FATAL ERROR:", err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map