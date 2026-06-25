/**
 * Stack detection for impeccable-backend. Reads whatever manifests exist at the
 * project root and reports the language, web framework, data layer, and database
 * it can infer. The point is to load the right stack reference and to stop the
 * model from guessing wrong (writing Express middleware into a Nest project, or
 * Prisma calls into a repo that uses raw pg).
 *
 * Output (JSON to stdout):
 *   {
 *     root: string,
 *     languages: string[],          // ["typescript"], ["go"], ["python", "typescript"] for polyglot
 *     frameworks: string[],         // ["nestjs"], ["fastapi"], ["gin"]
 *     dataLayers: string[],         // ["prisma"], ["sqlalchemy"], ["gorm", "sqlx"]
 *     databases: string[],          // best-effort from deps / docker-compose / env files
 *     manifests: string[],          // which files were read
 *     stackKey: string | null,      // reference/stacks/<stackKey>.md to load, or null
 *     evidence: Record<string,string[]>, // what matched, for transparency
 *   }
 *
 * Detection is signal-based, not exhaustive. When nothing matches, stackKey is
 * null and the caller falls back to the universal laws in SKILL.md.
 */

import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function read(rel) {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf-8');
  } catch {
    return null;
  }
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

const languages = new Set();
const frameworks = new Set();
const dataLayers = new Set();
const databases = new Set();
const manifests = [];
const evidence = {};

function note(bucket, value, why) {
  bucket.add(value);
  (evidence[value] ??= []).push(why);
}

// --- Node / TypeScript -----------------------------------------------------
const pkgRaw = read('package.json');
if (pkgRaw) {
  manifests.push('package.json');
  let pkg = {};
  try { pkg = JSON.parse(pkgRaw); } catch {}
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name) => Object.prototype.hasOwnProperty.call(deps, name);

  if (has('typescript') || exists('tsconfig.json')) note(languages, 'typescript', 'tsconfig/typescript dep');
  else note(languages, 'javascript', 'package.json without typescript');

  if (has('@nestjs/core')) note(frameworks, 'nestjs', '@nestjs/core');
  if (has('fastify')) note(frameworks, 'fastify', 'fastify dep');
  if (has('express')) note(frameworks, 'express', 'express dep');
  if (has('koa')) note(frameworks, 'koa', 'koa dep');
  if (has('@hapi/hapi') || has('hapi')) note(frameworks, 'hapi', 'hapi dep');
  if (has('hono')) note(frameworks, 'hono', 'hono dep');

  if (has('@prisma/client') || has('prisma')) note(dataLayers, 'prisma', 'prisma dep');
  if (has('typeorm')) note(dataLayers, 'typeorm', 'typeorm dep');
  if (has('sequelize')) note(dataLayers, 'sequelize', 'sequelize dep');
  if (has('drizzle-orm')) note(dataLayers, 'drizzle', 'drizzle-orm dep');
  if (has('knex')) note(dataLayers, 'knex', 'knex dep');
  if (has('mongoose')) note(dataLayers, 'mongoose', 'mongoose dep');
  if (has('pg') || has('postgres')) { note(dataLayers, 'raw-sql', 'pg/postgres driver'); note(databases, 'postgres', 'pg driver'); }
  if (has('mysql2') || has('mysql')) note(databases, 'mysql', 'mysql driver');
  if (has('node-firebird') || has('node-firebird-driver-native')) note(databases, 'firebird', 'firebird driver');
  if (has('redis') || has('ioredis')) note(databases, 'redis', 'redis client');
  if (has('mongodb')) note(databases, 'mongodb', 'mongodb driver');
}

// --- Go --------------------------------------------------------------------
const goMod = read('go.mod');
if (goMod) {
  manifests.push('go.mod');
  note(languages, 'go', 'go.mod');
  if (goMod.includes('gin-gonic/gin')) note(frameworks, 'gin', 'gin import');
  if (goMod.includes('labstack/echo')) note(frameworks, 'echo', 'echo import');
  if (goMod.includes('gofiber/fiber')) note(frameworks, 'fiber', 'fiber import');
  if (goMod.includes('go-chi/chi')) note(frameworks, 'chi', 'chi import');
  if (goMod.includes('gorm.io/gorm')) note(dataLayers, 'gorm', 'gorm import');
  if (goMod.includes('jmoiron/sqlx')) note(dataLayers, 'sqlx', 'sqlx import');
  if (goMod.includes('jackc/pgx')) { note(dataLayers, 'pgx', 'pgx import'); note(databases, 'postgres', 'pgx'); }
  if (goMod.includes('uptrace/bun')) note(dataLayers, 'bun', 'bun import');
}

// --- Python ----------------------------------------------------------------
const pyproject = read('pyproject.toml');
const requirements = read('requirements.txt');
const pyBlob = `${pyproject ?? ''}\n${requirements ?? ''}`;
if (pyproject) manifests.push('pyproject.toml');
if (requirements) manifests.push('requirements.txt');
if (pyproject || requirements || exists('manage.py')) {
  note(languages, 'python', 'python manifest');
  if (/fastapi/i.test(pyBlob)) note(frameworks, 'fastapi', 'fastapi dep');
  if (/django/i.test(pyBlob) || exists('manage.py')) note(frameworks, 'django', 'django dep/manage.py');
  if (/\bflask\b/i.test(pyBlob)) note(frameworks, 'flask', 'flask dep');
  if (/litestar/i.test(pyBlob)) note(frameworks, 'litestar', 'litestar dep');
  if (/sqlalchemy/i.test(pyBlob)) note(dataLayers, 'sqlalchemy', 'sqlalchemy dep');
  if (/tortoise-orm/i.test(pyBlob)) note(dataLayers, 'tortoise', 'tortoise dep');
  if (/psycopg/i.test(pyBlob)) note(databases, 'postgres', 'psycopg');
}

// --- Rust ------------------------------------------------------------------
const cargo = read('Cargo.toml');
if (cargo) {
  manifests.push('Cargo.toml');
  note(languages, 'rust', 'Cargo.toml');
  if (/\baxum\b/.test(cargo)) note(frameworks, 'axum', 'axum dep');
  if (/actix-web/.test(cargo)) note(frameworks, 'actix', 'actix dep');
  if (/\brocket\b/.test(cargo)) note(frameworks, 'rocket', 'rocket dep');
  if (/\bsqlx\b/.test(cargo)) note(dataLayers, 'sqlx', 'sqlx dep');
  if (/\bdiesel\b/.test(cargo)) note(dataLayers, 'diesel', 'diesel dep');
  if (/sea-orm/.test(cargo)) note(dataLayers, 'sea-orm', 'sea-orm dep');
}

// --- JVM -------------------------------------------------------------------
const pom = read('pom.xml');
const gradle = read('build.gradle') ?? read('build.gradle.kts');
const jvmBlob = `${pom ?? ''}\n${gradle ?? ''}`;
if (pom) manifests.push('pom.xml');
if (gradle) manifests.push('build.gradle');
if (pom || gradle) {
  if (/kotlin/i.test(jvmBlob)) note(languages, 'kotlin', 'kotlin in build');
  else note(languages, 'java', 'maven/gradle');
  if (/spring-boot/i.test(jvmBlob)) note(frameworks, 'spring-boot', 'spring-boot dep');
  if (/spring-data-jpa|hibernate/i.test(jvmBlob)) note(dataLayers, 'jpa', 'jpa/hibernate dep');
}

// --- Ruby / PHP ------------------------------------------------------------
const gemfile = read('Gemfile');
if (gemfile) {
  manifests.push('Gemfile');
  note(languages, 'ruby', 'Gemfile');
  if (/\brails\b/.test(gemfile)) { note(frameworks, 'rails', 'rails gem'); note(dataLayers, 'activerecord', 'rails'); }
  if (/sinatra/.test(gemfile)) note(frameworks, 'sinatra', 'sinatra gem');
}
const composer = read('composer.json');
if (composer) {
  manifests.push('composer.json');
  note(languages, 'php', 'composer.json');
  if (/laravel\/framework/.test(composer)) { note(frameworks, 'laravel', 'laravel dep'); note(dataLayers, 'eloquent', 'laravel'); }
  if (/symfony\//.test(composer)) note(frameworks, 'symfony', 'symfony dep');
}

// --- Database hints from infra files ---------------------------------------
const compose = read('docker-compose.yml') ?? read('docker-compose.yaml') ?? read('compose.yaml');
if (compose) {
  if (/postgres/i.test(compose)) note(databases, 'postgres', 'docker-compose');
  if (/mysql|mariadb/i.test(compose)) note(databases, 'mysql', 'docker-compose');
  if (/redis/i.test(compose)) note(databases, 'redis', 'docker-compose');
  if (/mongo/i.test(compose)) note(databases, 'mongodb', 'docker-compose');
}
if (exists('prisma/schema.prisma')) {
  const schema = read('prisma/schema.prisma') ?? '';
  const provider = /provider\s*=\s*"(\w+)"/.exec(schema)?.[1];
  if (provider && provider !== 'prisma') note(databases, provider.replace('postgresql', 'postgres'), 'prisma datasource');
}

// --- Pick the stack reference key ------------------------------------------
const fw = [...frameworks];
const langs = [...languages];
let stackKey = null;
if (fw.includes('nestjs')) stackKey = 'node-nestjs';
else if (fw.includes('fastify') || fw.includes('express') || fw.includes('koa') || fw.includes('hono')) stackKey = 'node-express';
else if (fw.includes('fastapi') || fw.includes('litestar')) stackKey = 'python-fastapi';
else if (fw.includes('django') || fw.includes('flask')) stackKey = 'python-django';
else if (langs.includes('go')) stackKey = 'go';
else if (fw.includes('spring-boot')) stackKey = 'jvm-spring';

const result = {
  root,
  languages: langs,
  frameworks: fw,
  dataLayers: [...dataLayers],
  databases: [...databases],
  manifests,
  stackKey,
  evidence,
};

console.log(JSON.stringify(result, null, 2));
