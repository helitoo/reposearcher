import { readdirSync, readFileSync, statSync, existsSync } from 'fs';
import { join, extname, basename } from 'path';
import { writeFileSync } from 'fs';
import { join as pathJoin, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Language detection by extension
const LANG_MAP = {
  '.ts': 'TypeScript', '.tsx': 'TypeScript',
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript',
  '.py': 'Python',
  '.go': 'Go',
  '.java': 'Java',
  '.cs': 'C#',
  '.cpp': 'C++', '.cc': 'C++', '.cxx': 'C++',
  '.c': 'C',
  '.rs': 'Rust',
  '.rb': 'Ruby',
  '.php': 'PHP',
  '.swift': 'Swift',
  '.kt': 'Kotlin',
  '.scala': 'Scala',
  '.r': 'R',
  '.dart': 'Dart',
  '.lua': 'Lua',
  '.ex': 'Elixir', '.exs': 'Elixir',
  '.hs': 'Haskell',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
};

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.svn', 'dist', 'build', 'out', '.next', '.nuxt',
  '__pycache__', '.pytest_cache', 'venv', '.venv', 'env',
  'vendor', 'target', 'bin', 'obj', '.idea', '.vscode', 'coverage',
  'temp-source-code', '.cache', 'logs',
]);

const IGNORE_EXTENSIONS = new Set([
  '.min.js', '.min.css', '.map', '.lock', '.sum',
]);

export function scanDirectory(rootPath, maxFiles = 500) {
  const files = [];
  const langCount = {};

  function walk(dir, depth = 0) {
    if (depth > 10 || files.length >= maxFiles) return;
    let entries;
    try { entries = readdirSync(dir); } catch { return; }

    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      if (IGNORE_DIRS.has(entry)) continue;

      const fullPath = join(dir, entry);
      let stat;
      try { stat = statSync(fullPath); } catch { continue; }

      if (stat.isDirectory()) {
        walk(fullPath, depth + 1);
      } else if (stat.isFile()) {
        const ext = extname(entry).toLowerCase();
        if (IGNORE_EXTENSIONS.has(ext)) continue;
        if (stat.size > 500 * 1024) continue; // skip files > 500KB

        const lang = LANG_MAP[ext];
        if (lang) {
          langCount[lang] = (langCount[lang] || 0) + 1;
          files.push({
            path: fullPath,
            relativePath: fullPath.replace(rootPath, '').replace(/^[/\\]/, ''),
            ext,
            lang,
            size: stat.size,
          });
        } else {
          // Still track config files etc
          files.push({
            path: fullPath,
            relativePath: fullPath.replace(rootPath, '').replace(/^[/\\]/, ''),
            ext,
            lang: null,
            size: stat.size,
          });
        }
      }
    }
  }

  walk(rootPath);
  return { files, langCount };
}

export function detectLanguagesAndFrameworks(rootPath, files) {
  const languages = [];
  const frameworks = [];
  const packages = [];
  const entrypoints = [];
  const database = [];
  const architecture = [];

  // Languages by count
  const langCount = {};
  for (const f of files) {
    if (f.lang) langCount[f.lang] = (langCount[f.lang] || 0) + 1;
  }
  const sortedLangs = Object.entries(langCount).sort((a, b) => b[1] - a[1]);
  languages.push(...sortedLangs.map(([l]) => l));

  // Parse package.json
  const pkgPath = join(rootPath, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      // Framework detection
      if (deps.next) frameworks.push('Next.js');
      if (deps.react) frameworks.push('React');
      if (deps.vue) frameworks.push('Vue');
      if (deps.svelte) frameworks.push('Svelte');
      if (deps.express) frameworks.push('Express');
      if (deps.fastify) frameworks.push('Fastify');
      if (deps.koa) frameworks.push('Koa');
      if (deps['@nestjs/core']) frameworks.push('NestJS');
      if (deps.nuxt) frameworks.push('Nuxt');
      if (deps.angular) frameworks.push('Angular');
      if (deps.vite) frameworks.push('Vite');

      // DB/ORM
      if (deps.prisma || deps['@prisma/client']) { packages.push('Prisma'); database.push('via Prisma ORM'); }
      if (deps.typeorm) { packages.push('TypeORM'); }
      if (deps.mongoose) { packages.push('Mongoose'); database.push('MongoDB'); }
      if (deps.sequelize) packages.push('Sequelize');
      if (deps.redis || deps.ioredis) { packages.push('Redis'); database.push('Redis'); }
      if (deps.pg) database.push('PostgreSQL');
      if (deps.mysql2 || deps.mysql) database.push('MySQL');
      if (deps.sqlite3 || deps['better-sqlite3']) database.push('SQLite');

      // Other notable packages
      const notablePackages = ['zod', 'joi', 'yup', 'axios', 'graphql', 'apollo-server',
        'trpc', 'socket.io', 'bull', 'bullmq', 'jest', 'vitest', 'playwright',
        'docker', 'kubernetes', 'swagger', 'openapi'];
      for (const p of notablePackages) {
        if (deps[p]) packages.push(p);
      }

      // Entrypoints
      if (pkg.main) entrypoints.push(pkg.main);
      if (pkg.bin) {
        const bins = typeof pkg.bin === 'string' ? [pkg.bin] : Object.values(pkg.bin);
        entrypoints.push(...bins);
      }
    } catch { /* ignore */ }
  }

  // Parse go.mod
  const goModPath = join(rootPath, 'go.mod');
  if (existsSync(goModPath)) {
    try {
      const goMod = readFileSync(goModPath, 'utf-8');
      if (goMod.includes('gin-gonic/gin')) frameworks.push('Gin');
      if (goMod.includes('echo')) frameworks.push('Echo');
      if (goMod.includes('fiber')) frameworks.push('Fiber');
      if (goMod.includes('gorilla/mux')) frameworks.push('Gorilla Mux');
      if (goMod.includes('gorm')) packages.push('GORM');
      if (goMod.includes('go-redis')) { packages.push('go-redis'); database.push('Redis'); }
    } catch { /* ignore */ }
  }

  // Parse requirements.txt / pyproject.toml
  const reqPath = join(rootPath, 'requirements.txt');
  if (existsSync(reqPath)) {
    try {
      const req = readFileSync(reqPath, 'utf-8').toLowerCase();
      if (req.includes('django')) frameworks.push('Django');
      if (req.includes('flask')) frameworks.push('Flask');
      if (req.includes('fastapi')) frameworks.push('FastAPI');
      if (req.includes('sqlalchemy')) packages.push('SQLAlchemy');
      if (req.includes('redis')) { packages.push('redis-py'); database.push('Redis'); }
      if (req.includes('celery')) packages.push('Celery');
    } catch { /* ignore */ }
  }

  // Architecture detection from file structure
  const relPaths = files.map(f => f.relativePath.toLowerCase());
  if (relPaths.some(p => p.includes('/controller') || p.includes('/controllers'))) architecture.push('MVC Pattern');
  if (relPaths.some(p => p.includes('/repository') || p.includes('/repositories'))) architecture.push('Repository Pattern');
  if (relPaths.some(p => p.includes('/service') || p.includes('/services'))) architecture.push('Service Layer');
  if (relPaths.some(p => p.includes('/domain'))) architecture.push('Domain-Driven Design');
  if (relPaths.some(p => p.includes('/usecase') || p.includes('/use-case') || p.includes('/usecases'))) architecture.push('Clean Architecture');
  if (relPaths.some(p => p.includes('/middleware'))) architecture.push('Middleware Pattern');
  if (relPaths.some(p => p.includes('/event') || p.includes('/events'))) architecture.push('Event-Driven');
  if (existsSync(join(rootPath, 'docker-compose.yml')) || existsSync(join(rootPath, 'Dockerfile'))) architecture.push('Containerized');

  // Entrypoints fallback
  const commonEntries = ['src/index.ts', 'src/main.ts', 'src/app.ts', 'index.ts', 'main.ts',
    'src/index.js', 'index.js', 'main.go', 'cmd/main.go', 'app.py', 'main.py', 'manage.py'];
  for (const entry of commonEntries) {
    if (existsSync(join(rootPath, entry)) && !entrypoints.includes(entry)) {
      entrypoints.push(entry);
    }
  }

  return {
    languages: [...new Set(languages)],
    frameworks: [...new Set(frameworks)],
    packages: [...new Set(packages)],
    entrypoints: [...new Set(entrypoints)],
    architecture: [...new Set(architecture)],
    database: [...new Set(database)],
  };
}

export function readKeyFiles(rootPath, files, maxTotalChars = 80000) {
  // Priority: config files, entry points, service/controller/route files
  const priorityPatterns = [
    /package\.json$/, /go\.mod$/, /requirements\.txt$/, /pyproject\.toml$/,
    /dockerfile/i, /docker-compose/i,
    /readme\.md$/i,
    /\/routes?\//i, /route[s]?\.[jt]sx?$/,
    /\/controller[s]?\//i, /controller\.[jt]sx?$/,
    /\/service[s]?\//i, /service\.[jt]sx?$/,
    /\/model[s]?\//i, /model\.[jt]sx?$/,
    /\/schema[s]?\//i, /schema\.[jt]sx?$/,
    /\/middleware[s]?\//i,
    /index\.[jt]sx?$/, /main\.[jt]s$/, /app\.[jt]sx?$/,
    /\.prisma$/, /schema\.graphql$/,
  ];

  const codeExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.java', '.cs', '.rs', '.rb', '.php']);

  // Sort files by priority
  const scored = files.map(f => {
    let score = 0;
    for (const p of priorityPatterns) {
      if (p.test(f.relativePath)) { score += 10; break; }
    }
    if (codeExtensions.has(f.ext)) score += 5;
    if (f.size < 5000) score += 3;
    return { ...f, score };
  });

  scored.sort((a, b) => b.score - a.score);

  let totalChars = 0;
  const result = [];

  for (const f of scored) {
    if (totalChars >= maxTotalChars) break;
    try {
      const content = readFileSync(f.path, 'utf-8');
      const truncated = content.slice(0, 8000); // max 8KB per file
      totalChars += truncated.length;
      result.push({ path: f.relativePath, content: truncated });
    } catch { /* ignore binary files */ }
  }

  return result;
}

export async function generateMetadataAndSummaries(rootPath, model) {
  const { files, langCount } = scanDirectory(rootPath);
  const meta = detectLanguagesAndFrameworks(rootPath, files);
  const keyFiles = readKeyFiles(rootPath, files);

  // Build context string for LLM
  const fileContext = keyFiles.slice(0, 30).map(f =>
    `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 3000)}\n\`\`\``
  ).join('\n\n');

  const analysisPrompt = `You are a senior software architect. Analyze this source code and provide a comprehensive knowledge base for a technical interview.

Project metadata detected:
${JSON.stringify(meta, null, 2)}

Key source files (${keyFiles.length} files sampled from ${files.length} total):
${fileContext}

Provide a detailed analysis in this EXACT JSON format (no markdown, pure JSON):
{
  "architectureSummary": "Detailed description of the overall architecture, patterns used, and design decisions",
  "businessLogicSummary": "What this application does, its core business domain and main features",
  "apiSummary": "Description of API endpoints, REST/GraphQL patterns, authentication, request/response patterns",
  "databaseSummary": "Database schema overview, models, relationships, query patterns",
  "keyComponents": ["list", "of", "most", "important", "components/modules"],
  "technicalChallenges": ["interesting", "technical", "challenges", "or", "patterns", "in", "the", "codebase"],
  "codeQualityObservations": "Notes on code quality, testing, error handling, security practices",
  "interviewFocusAreas": ["specific", "areas", "worth", "exploring", "in", "technical", "interview"]
}`;

  let summaries = {
    architectureSummary: 'Multi-layer application architecture',
    businessLogicSummary: 'Application business logic',
    apiSummary: 'API layer',
    databaseSummary: 'Data persistence layer',
    keyComponents: [],
    technicalChallenges: [],
    codeQualityObservations: '',
    interviewFocusAreas: [],
  };

  try {
    const response = await model.invoke([
      { role: 'user', content: analysisPrompt }
    ]);
    const text = response.content;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      summaries = { ...summaries, ...JSON.parse(jsonMatch[0]) };
    }
  } catch (e) { /* use defaults */ }

  const metadata = {
    ...meta,
    totalFiles: files.length,
    analyzedFiles: keyFiles.length,
    summaries,
    fileTree: files.slice(0, 100).map(f => f.relativePath),
  };

  // Save metadata
  const metaPath = pathJoin(dirname(fileURLToPath(import.meta.url)), '../temp/metadata.json');
  try {
    writeFileSync(metaPath, JSON.stringify(metadata, null, 2));
  } catch { /* ignore */ }

  return { metadata, keyFiles };
}
