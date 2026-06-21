import { getModels } from '../config.js';

export async function createModel(overrideConfig = {}) {
  let baseConfig = {};
  if (!overrideConfig.provider && !overrideConfig.model) {
    baseConfig = getModels().analyzer;
  }
  const config = { ...baseConfig, ...overrideConfig };
  const provider = config.provider?.toLowerCase();

  const baseOptions = {
    temperature: config.temperature ?? 0.7,
    maxTokens: config.maxTokens ?? 2048,
    topP: config.topP ?? 1,
    timeout: (config.timeout ?? 30) * 1000,
  };

  try {
    switch (provider) {
      case 'openai': {
        const { ChatOpenAI } = await import('@langchain/openai');
        return new ChatOpenAI({
          model: config.model || 'gpt-4o-mini',
          apiKey: config.apiKey || process.env.OPENAI_API_KEY,
          configuration: config.baseUrl ? { baseURL: config.baseUrl } : undefined,
          ...baseOptions,
        });
      }
      case 'claude':
      case 'anthropic': {
        const { ChatAnthropic } = await import('@langchain/anthropic');
        return new ChatAnthropic({
          model: config.model || 'claude-3-5-haiku-20241022',
          apiKey: config.apiKey || process.env.ANTHROPIC_API_KEY,
          ...baseOptions,
        });
      }
      case 'gemini':
      case 'google': {
        const { ChatGoogleGenerativeAI } = await import('@langchain/google-genai');
        return new ChatGoogleGenerativeAI({
          model: config.model || 'gemini-1.5-flash',
          apiKey: config.apiKey || process.env.GOOGLE_API_KEY,
          ...baseOptions,
        });
      }
      case 'ollama': {
        const { ChatOllama } = await import('@langchain/ollama');
        return new ChatOllama({
          model: config.model || 'llama3.2',
          baseUrl: config.baseUrl || 'http://localhost:11434',
          ...baseOptions,
        });
      }
      case 'lmstudio': {
        const { ChatOpenAI } = await import('@langchain/openai');
        return new ChatOpenAI({
          model: config.model || 'local-model',
          apiKey: config.apiKey || 'lm-studio',
          configuration: { baseURL: config.baseUrl || 'http://localhost:1234/v1' },
          ...baseOptions,
        });
      }
      case 'deepseek': {
        const { ChatOpenAI } = await import('@langchain/openai');
        return new ChatOpenAI({
          model: config.model || 'deepseek-chat',
          apiKey: config.apiKey || process.env.DEEPSEEK_API_KEY,
          configuration: { baseURL: config.baseUrl || 'https://api.deepseek.com/v1' },
          ...baseOptions,
        });
      }
      case 'openrouter': {
        const { ChatOpenAI } = await import('@langchain/openai');
        return new ChatOpenAI({
          model: config.model || 'openai/gpt-4o-mini',
          apiKey: config.apiKey || process.env.OPENROUTER_API_KEY,
          configuration: { baseURL: 'https://openrouter.ai/api/v1' },
          ...baseOptions,
        });
      }
      default:
        throw new Error(`Unknown provider: "${provider}". Supported: openai, claude, gemini, ollama, lmstudio, deepseek, openrouter`);
    }
  } catch (err) {
    if (err.message.includes('Unknown provider')) throw err;
    throw new Error(`Failed to initialize ${provider} model: ${err.message}`);
  }
}

export async function testConnection(model) {
  const response = await model.invoke([
    { role: 'user', content: 'Reply with exactly: "Connection OK"' }
  ]);
  return response.content;
}
