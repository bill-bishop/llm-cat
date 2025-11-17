#!/usr/bin/env ts-node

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

import { promises as fs } from "fs";
import * as path from "path";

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

async function walk(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files: string[] = [];

    for (const entry of entries) {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            if (EXCLUDE_DIRS.has(entry.name)) continue;
            const sub = await walk(full);
            files.push(...sub);
        } else if (entry.isFile()) {
            if (EXCLUDE_FILES.has(entry.name)) continue;
            files.push(full);
        }
    }
    return files;
}

function printFileWithLineNumbers(relPath: string, content: string) {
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

async function getFilesFromCliOrWholeRepo(): Promise<string[]> {
    const cliArgs = process.argv.slice(2);

    // No args: dump the whole codebase (current behavior)
    if (cliArgs.length === 0) {
        console.log(`Dumping entire codebase from: ${ROOT}\n`);
        const files = await walk(ROOT);
        files.sort((a, b) => a.localeCompare(b));
        return files;
    }

    // Args present: treat each as a file path (relative or absolute)
    const resolvedFiles: string[] = [];

    for (const arg of cliArgs) {
        const full = path.resolve(ROOT, arg);
        let stat;
        try {
            stat = await fs.stat(full);
        } catch {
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
        const content = await fs.readFile(file, "utf8");
        printFileWithLineNumbers(rel, content);
    }

    console.log("\n--- DONE ---\n");
}

main().catch((err) => {
    console.error("FATAL ERROR:", err);
    process.exit(1);
});
