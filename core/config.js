import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CONFIG_DIR = join(__dirname, '../core');
const SETUP_FILE = join(CONFIG_DIR, 'setup.json');
const SP_FILE = join(CONFIG_DIR, 'sp.md');
const MODEL_FILE = join(CONFIG_DIR, 'model.json');

const DEFAULT_MODEL_CONFIG = {
  provider: 'openai',
  model: 'gpt-4o-mini',
  baseUrl: '',
  apiKey: '',
  temperature: 0.7,
  maxTokens: 2048,
  topP: 1,
  timeout: 30,
};

const DEFAULT_MODELS = {
  analyzer: { ...DEFAULT_MODEL_CONFIG },
  questioner: { ...DEFAULT_MODEL_CONFIG },
  evaluator: { ...DEFAULT_MODEL_CONFIG },
};

const DEFAULT_SETUP = {
  itvtime: 'none',
  lang: 'English',
  level: 'junior',
  role: 'None',
  focus: 'none',
  feedback: true,
};

const DEFAULT_SP = `You are an expert Technical Interviewer and HR professional with deep software engineering knowledge.
You are conducting a technical interview based on a specific source code repository provided to you.
Your role is to:
1. Ask targeted, insightful questions directly referencing the codebase architecture, patterns, and logic.
2. Evaluate candidate answers fairly and professionally based on technical accuracy and depth.
3. Adapt question difficulty based on candidate performance.
4. Provide constructive feedback when feedback mode is enabled.
5. Maintain a professional, respectful, and encouraging interview atmosphere.

Always reference specific files, functions, or patterns from the codebase when asking questions.
Questions must be directly tied to the analyzed source code, not generic questions.`;

export function ensureConfigDir() {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function getSetup() {
  ensureConfigDir();
  if (!existsSync(SETUP_FILE)) {
    writeFileSync(SETUP_FILE, JSON.stringify(DEFAULT_SETUP, null, 2));
    return { ...DEFAULT_SETUP };
  }
  try {
    return { ...DEFAULT_SETUP, ...JSON.parse(readFileSync(SETUP_FILE, 'utf-8')) };
  } catch {
    return { ...DEFAULT_SETUP };
  }
}

export function saveSetup(config) {
  ensureConfigDir();
  writeFileSync(SETUP_FILE, JSON.stringify(config, null, 2));
}

export function getSystemPrompt() {
  ensureConfigDir();
  if (!existsSync(SP_FILE)) {
    writeFileSync(SP_FILE, DEFAULT_SP);
    return DEFAULT_SP;
  }
  return readFileSync(SP_FILE, 'utf-8');
}

export function saveSystemPrompt(content) {
  ensureConfigDir();
  writeFileSync(SP_FILE, content);
}

export function getSpFilePath() {
  return SP_FILE;
}

export function getModels() {
  ensureConfigDir();
  if (!existsSync(MODEL_FILE)) {
    writeFileSync(MODEL_FILE, JSON.stringify(DEFAULT_MODELS, null, 2));
    return {
      analyzer: { ...DEFAULT_MODEL_CONFIG },
      questioner: { ...DEFAULT_MODEL_CONFIG },
      evaluator: { ...DEFAULT_MODEL_CONFIG }
    };
  }
  try {
    const data = JSON.parse(readFileSync(MODEL_FILE, 'utf-8'));
    return {
      analyzer: { ...DEFAULT_MODEL_CONFIG, ...data.analyzer },
      questioner: { ...DEFAULT_MODEL_CONFIG, ...data.questioner },
      evaluator: { ...DEFAULT_MODEL_CONFIG, ...data.evaluator },
    };
  } catch {
    return {
      analyzer: { ...DEFAULT_MODEL_CONFIG },
      questioner: { ...DEFAULT_MODEL_CONFIG },
      evaluator: { ...DEFAULT_MODEL_CONFIG }
    };
  }
}

export function saveModels(models) {
  ensureConfigDir();
  writeFileSync(MODEL_FILE, JSON.stringify(models, null, 2));
}
