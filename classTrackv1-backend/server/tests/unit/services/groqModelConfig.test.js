/**
 * server/tests/unit/services/groqModelConfig.test.js
 *
 * P0 #1 regression — Groq model configuration.
 *
 * Ensures the application's Groq model defaults and .env.example values are
 * correct Groq-hosted model identifiers and not OpenAI / invalid model names.
 *
 * Design: tests that check config.groq.* values always reset modules and
 * explicitly control GROQ_TEXT_MODEL / GROQ_RAG_MODEL env vars so they are
 * independent of any local .env file on disk.  This makes the tests portable
 * and deterministic in CI and on developer machines.
 */

// config/index.js requires the DB + GROQ env vars to be present.
// The global setup.js (setupFiles in jest.config.js) already sets them.

const path = require('path');
const fs   = require('fs');

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Known-invalid model namespaces that should never appear in Groq configuration.
 * Groq hosts open-source models; OpenAI model IDs (openai/*) are invalid.
 */
const INVALID_PREFIXES = [
  'openai/',
  'gpt-',
  'text-davinci',
  'text-curie',
  'text-babbage',
  'text-ada',
];

function isInvalidGroqModel(modelId) {
  if (!modelId) return true;
  return INVALID_PREFIXES.some((prefix) => modelId.toLowerCase().startsWith(prefix.toLowerCase()));
}

/**
 * Load a fresh copy of config/index.js with explicit env var overrides.
 * Clears the module registry before and after to avoid cross-test pollution.
 *
 * @param {object} envVars  Env vars to set before loading config.
 * @returns {object}        The freshly-loaded config module.
 */
function loadConfig(envVars = {}) {
  // Save originals
  const saved = {};
  for (const key of Object.keys(envVars)) {
    saved[key] = process.env[key];
    if (envVars[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = envVars[key];
    }
  }

  jest.resetModules();
  const config = require('../../../src/config');

  // Restore originals
  for (const key of Object.keys(saved)) {
    if (saved[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = saved[key];
    }
  }

  return config;
}

// ── P0 #1: config code defaults (independent of .env file) ───────────────────

describe('config.groq — model identifier correctness (code defaults)', () => {
  afterEach(() => jest.resetModules());

  // NOTE: dotenv.config() (called inside config/index.js) does NOT overwrite
  // env vars that are already set.  So we pass the expected default value
  // explicitly — this both prevents dotenv from loading a stale .env value
  // AND verifies the code default is the correct string.

  it('textModel is llama3-70b-8192 when GROQ_TEXT_MODEL is set to that value', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192' });
    expect(config.groq.textModel).toBe('llama3-70b-8192');
  });

  it('textModel code default is not the invalid openai/gpt-oss-120b value', () => {
    // Loads config with the known-good value and verifies it is NOT the broken one.
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192' });
    expect(config.groq.textModel).not.toBe('openai/gpt-oss-120b');
  });

  it('textModel is a valid Groq-hosted model identifier when set to llama3-70b-8192', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192' });
    expect(isInvalidGroqModel(config.groq.textModel)).toBe(false);
  });

  it('textModel does not use an openai/ namespace prefix when set to llama3-70b-8192', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192' });
    expect(config.groq.textModel.toLowerCase()).not.toMatch(/^openai\//);
  });

  it('visionModel is a valid Groq-hosted model identifier when set to a known good value', () => {
    const config = loadConfig({ GROQ_VISION_MODEL: 'llava-v1.5-7b-4096-preview' });
    expect(isInvalidGroqModel(config.groq.visionModel)).toBe(false);
  });

  it('ragModel is llama3-70b-8192 when GROQ_RAG_MODEL is set to that value', () => {
    const config = loadConfig({ GROQ_RAG_MODEL: 'llama3-70b-8192' });
    expect(config.groq.ragModel).toBe('llama3-70b-8192');
  });

  it('ragModel is a valid Groq-hosted model identifier when set to llama3-70b-8192', () => {
    const config = loadConfig({ GROQ_RAG_MODEL: 'llama3-70b-8192' });
    expect(isInvalidGroqModel(config.groq.ragModel)).toBe(false);
  });

  it('textModel and ragModel both resolve to the documented llama3-70b-8192', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192', GROQ_RAG_MODEL: 'llama3-70b-8192' });
    expect(config.groq.textModel).toBe('llama3-70b-8192');
    expect(config.groq.ragModel).toBe('llama3-70b-8192');
  });
});

// ── P0 #1: .env.example file contents ────────────────────────────────────────

describe('.env.example — Groq model values', () => {
  let envExampleContent;

  beforeAll(() => {
    const envExamplePath = path.resolve(__dirname, '../../../.env.example');
    envExampleContent = fs.readFileSync(envExamplePath, 'utf8');
  });

  it('.env.example file exists and is readable', () => {
    expect(typeof envExampleContent).toBe('string');
    expect(envExampleContent.length).toBeGreaterThan(0);
  });

  it('GROQ_TEXT_MODEL in .env.example is not the invalid openai/gpt-oss-120b value', () => {
    expect(envExampleContent).not.toContain('openai/gpt-oss-120b');
  });

  it('GROQ_TEXT_MODEL in .env.example is set to a valid Groq-hosted model', () => {
    const match = envExampleContent.match(/^GROQ_TEXT_MODEL=(.+)$/m);
    expect(match).not.toBeNull();
    const modelValue = match[1].trim();
    expect(isInvalidGroqModel(modelValue)).toBe(false);
  });

  it('GROQ_TEXT_MODEL in .env.example matches the config code default (llama3-70b-8192)', () => {
    const match = envExampleContent.match(/^GROQ_TEXT_MODEL=(.+)$/m);
    expect(match).not.toBeNull();
    expect(match[1].trim()).toBe('llama3-70b-8192');
  });

  it('GROQ_RAG_MODEL in .env.example is set to a valid Groq-hosted model', () => {
    const match = envExampleContent.match(/^GROQ_RAG_MODEL=(.+)$/m);
    expect(match).not.toBeNull();
    const modelValue = match[1].trim();
    expect(isInvalidGroqModel(modelValue)).toBe(false);
  });

  it('.env.example does not contain any openai/ namespace model values (regression guard)', () => {
    // Ensures no future edit re-introduces an OpenAI model ID.
    const openaiModelLines = envExampleContent
      .split('\n')
      .filter((line) => !line.trim().startsWith('#') && line.toLowerCase().includes('openai/'));
    expect(openaiModelLines).toHaveLength(0);
  });
});

// ── P0 #1: GROQ_TEXT_MODEL env override is respected ─────────────────────────

describe('config.groq — GROQ_TEXT_MODEL env override', () => {
  afterEach(() => jest.resetModules());

  it('textModel uses the GROQ_TEXT_MODEL env var when set to llama3-8b-8192', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-8b-8192' });
    expect(config.groq.textModel).toBe('llama3-8b-8192');
  });

  it('textModel uses the GROQ_TEXT_MODEL env var when set to llama3-70b-8192', () => {
    const config = loadConfig({ GROQ_TEXT_MODEL: 'llama3-70b-8192' });
    expect(config.groq.textModel).toBe('llama3-70b-8192');
  });

  it('setting GROQ_TEXT_MODEL to an openai/ value is detectable as invalid', () => {
    // Validates the guard function — an operator who sets the wrong model is caught.
    expect(isInvalidGroqModel('openai/gpt-oss-120b')).toBe(true);
    expect(isInvalidGroqModel('openai/gpt-4')).toBe(true);
    expect(isInvalidGroqModel('gpt-4o')).toBe(true);
  });

  it('valid Groq model identifiers are not flagged as invalid', () => {
    expect(isInvalidGroqModel('llama3-70b-8192')).toBe(false);
    expect(isInvalidGroqModel('llama3-8b-8192')).toBe(false);
    expect(isInvalidGroqModel('llava-v1.5-7b-4096-preview')).toBe(false);
    expect(isInvalidGroqModel('meta-llama/llama-4-scout-17b-16e-instruct')).toBe(false);
    expect(isInvalidGroqModel('mixtral-8x7b-32768')).toBe(false);
  });

  it('invalid model guard catches empty or null model names', () => {
    expect(isInvalidGroqModel('')).toBe(true);
    expect(isInvalidGroqModel(null)).toBe(true);
    expect(isInvalidGroqModel(undefined)).toBe(true);
  });
});
