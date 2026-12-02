#!/usr/bin/env node
/**
 * Builds the complete learner site from an explicit public-file allowlist.
 * Dependencies: Node filesystem/path/util APIs, canonical course files, verified skill ZIP.
 * Consumers: the course's isolated static-host deployment and local release verification.
 * Why: ship all approved lessons and media without raw clips, provider logs, or private build data.
 * Usage: node course/hosting/build-hosted.cjs [--out <directory>] [--json]
 *        node course/hosting/build-hosted.cjs --help
 */
'use strict';
/* eslint @typescript-eslint/no-require-imports: "off" -- Dependency-free Node CLI uses CommonJS. */
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const COURSE = path.resolve(__dirname, '..');
const DEFAULT_OUTPUT = path.join(__dirname, 'dist');
const SKILL_ZIP = path.join(__dirname, 'Idea-to-Build-Skill.zip');
const LESSON_IDS = Array.from({ length: 10 }, (_, index) => String(index + 1).padStart(2, '0'));
const MATERIAL_KEYS = new Set([
  'lessonPlan',
  'lectureScript',
  'exercise',
  'workedExampleAndRubric',
  'presentation',
  'video',
  'captions',
  'transcript',
  'visualRuntime',
  'poster',
  'durationSeconds',
  'sceneCount',
]);
const HOSTED_ACCESS = 'Hosted course; no sign-in required';
const SKILL_DOWNLOAD = 'downloads/Idea-to-Build-Skill.zip';

/** @returns {string[]} The complete approved runtime paths, relative to the course root. */
function runtimeFiles() {
  const files = [
    'index.html',
    'guide.html',
    'assets/course.css',
    'assets/course.js',
    'motion/visuals.js',
    'motion/player.js',
    'motion/approved-opening.js',
    'motion/presentation.css',
    'motion/assets/performer.png',
    'style-preview/preview.css',
  ];
  for (const id of LESSON_IDS) {
    const folder = id === '01' ? 'pilot' : `productions/${id}`;
    files.push(`lessons/${id}.html`);
    for (const name of [
      'presentation.html',
      'presentation-data.js',
      'narration.m4a',
      `lesson-${id}.mp4`,
      'captions.vtt',
      'transcript.md',
      'poster.png',
    ])
      files.push(`${folder}/${name}`);
  }
  return files;
}

/** @param {string} source Source file. @param {string} target Destination. @returns {void} */
function copyFile(source, target) {
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    throw new Error(
      `Missing course source ${source}. Restore this approved file before rebuilding.`,
    );
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

/** @param {string} directory Staging root. @returns {void} Writes learner-only curriculum data. */
function writeCurriculum(directory) {
  const manifest = JSON.parse(fs.readFileSync(path.join(COURSE, 'curriculum.json'), 'utf8'));
  if (!Array.isArray(manifest.lessons) || manifest.lessons.length !== LESSON_IDS.length) {
    throw new Error(
      'curriculum.json must contain ten lessons. Restore the approved course manifest.',
    );
  }
  manifest.lessonDefaults.accessStatus = HOSTED_ACCESS;
  for (const lesson of manifest.lessons) {
    if (!LESSON_IDS.includes(lesson.id) || !lesson.materials || !lesson.status) {
      throw new Error('Invalid lesson in curriculum.json. Restore its ID, materials, and status.');
    }
    lesson.status.access = HOSTED_ACCESS;
    lesson.materials = Object.fromEntries(
      Object.entries(lesson.materials).filter(([key]) => MATERIAL_KEYS.has(key)),
    );
    for (const value of [lesson.source, ...Object.values(lesson.materials)]) {
      if (typeof value !== 'string') continue;
      const target = path.resolve(directory, value.split('#')[0]);
      if (!target.startsWith(directory + path.sep) || !fs.existsSync(target)) {
        throw new Error(
          `Curriculum references unshipped file ${value}. Update the runtime allowlist.`,
        );
      }
    }
  }
  const content = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(path.join(directory, 'curriculum.json'), `${content}\n`);
  fs.writeFileSync(
    path.join(directory, 'curriculum.js'),
    `window.COURSE_CURRICULUM = ${content};\n`,
  );
}

/** @param {string} directory Staging root. @returns {void} Adds the hosted learner entry points. */
function writeHostedPages(directory) {
  const indexPath = path.join(directory, 'index.html');
  const index = fs.readFileSync(indexPath, 'utf8');
  const previewText = 'Course preview: access control and a paywall have not been configured.';
  const guideLink = '<a href="guide.html">Open the original interactive guide ↗</a>';
  if (!index.includes(previewText) || !index.includes(guideLink)) {
    throw new Error('Homepage insertion points changed. Update the hosted-footer transformation.');
  }
  fs.writeFileSync(
    indexPath,
    index
      .replace(
        guideLink,
        `${guideLink}\n      ` +
          `<a href="${SKILL_DOWNLOAD}" download>Download the reusable skill ZIP</a>`,
      )
      .replace(
        previewText,
        'Learn online at your own pace. Download the skill to use the workflow with your coding assistant.',
      ),
  );
  fs.writeFileSync(
    path.join(directory, '404.html'),
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found · From Idea to Build</title></head>
<body><main><h1>That page could not be found.</h1>
<p>Return to the course to choose a lesson.</p><p><a href="/">Open the course</a></p>
</main></body></html>\n`,
  );
  fs.writeFileSync(
    path.join(directory, '_headers'),
    `/*
  X-Content-Type-Options: nosniff

/*.vtt
  Content-Type: text/vtt; charset=utf-8

/${SKILL_DOWNLOAD}
  Content-Type: application/zip
  Content-Disposition: attachment; filename="Idea-to-Build-Skill.zip"
`,
  );
}

/** @param {string} directory Directory to inspect. @returns {{path: string, bytes: number}[]} */
function inventory(directory) {
  const files = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) visit(fullPath);
      else
        files.push({ path: path.relative(directory, fullPath), bytes: fs.statSync(fullPath).size });
    }
  }
  visit(directory);
  return files.sort((left, right) => left.path.localeCompare(right.path));
}

/** @param {string} output Target folder. @returns {void} Prevents replacing source or unrelated files. */
function validateOutput(output) {
  if (
    output === COURSE ||
    COURSE.startsWith(output + path.sep) ||
    (output.startsWith(COURSE + path.sep) && output !== DEFAULT_OUTPUT)
  ) {
    throw new Error(
      'Output would overlap course sources. Use the default dist or a new external folder.',
    );
  }
  if (fs.existsSync(output) && output !== DEFAULT_OUTPUT && fs.readdirSync(output).length > 0) {
    throw new Error(`Output ${output} is not empty. Choose a new empty --out directory.`);
  }
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) {
    throw new Error(`Output ${output} is a symbolic link. Choose a regular output directory.`);
  }
}

/** @param {string} output Target folder. @returns {object} A publishable-file inventory summary. */
function build(output) {
  validateOutput(output);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const staging = fs.mkdtempSync(path.join(path.dirname(output), '.course-hosting-build-'));
  try {
    for (const relative of runtimeFiles())
      copyFile(path.join(COURSE, relative), path.join(staging, relative));
    copyFile(SKILL_ZIP, path.join(staging, SKILL_DOWNLOAD));
    writeCurriculum(staging);
    writeHostedPages(staging);
    const files = inventory(staging);
    const largestFile = files.reduce((largest, file) =>
      file.bytes > largest.bytes ? file : largest,
    );
    if (fs.existsSync(output)) fs.rmSync(output, { recursive: true });
    fs.renameSync(staging, output);
    const mediaSizes = Object.fromEntries(
      files
        .filter((file) => /\.(?:mp4|m4a)$/.test(file.path))
        .map((file) => [`/${file.path.split(path.sep).join('/')}`, file.bytes]),
    );
    fs.writeFileSync(
      path.join(__dirname, 'media-sizes.json'),
      `${JSON.stringify(mediaSizes, null, 2)}\n`,
    );
    return {
      status: 'complete',
      outputDirectory: output,
      fileCount: files.length,
      totalBytes: files.reduce((total, file) => total + file.bytes, 0),
      largestFile,
    };
  } finally {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true });
  }
}

/** @returns {void} Parses CLI arguments, builds the site, and reports actionable failures. */
function main() {
  let options;
  try {
    options = parseArgs({
      options: { help: { type: 'boolean' }, json: { type: 'boolean' }, out: { type: 'string' } },
      allowPositionals: false,
    }).values;
  } catch (error) {
    process.stderr.write(
      `Invalid build-hosted arguments: ${error.message}. Run --help for examples.\n`,
    );
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    process.stdout
      .write(`Build the complete static course, without provider calls or narration changes.
Usage: node course/hosting/build-hosted.cjs [--out <directory>] [--json]
  --out <directory>  New empty folder, or omit to replace course/hosting/dist.
  --json             Print the output path, file count, bytes, and largest asset as JSON.
  --help             Show this help.
Examples:
  node course/hosting/build-hosted.cjs --json
  node course/hosting/build-hosted.cjs --out /tmp/course-public-release --json
`);
    return;
  }
  try {
    const result = build(options.out ? path.resolve(options.out) : DEFAULT_OUTPUT);
    process.stdout.write(
      options.json
        ? `${JSON.stringify(result)}\n`
        : `Built ${result.fileCount} course files (${result.totalBytes} bytes) in ${result.outputDirectory}.\n`,
    );
  } catch (error) {
    process.stderr.write(
      `Hosted course build failed: ${error.message}\nCheck the named source or output and rerun the build.\n`,
    );
    process.exitCode = 1;
  }
}

main();
