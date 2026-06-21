import chalk from 'chalk';
import { getModels, saveModels } from '../core/config.js';

const PROVIDERS = ['openai', 'claude', 'gemini', 'ollama', 'lmstudio', 'deepseek', 'openrouter'];

export function modelCommand(program) {
  program
    .command('setModel')
    .description('Configure specific model settings (analyzer, questioner, evaluator)')
    .option('--provider <name>', `AI provider (${PROVIDERS.join(', ')})`)
    .option('--model <name>', 'Model name')
    .option('--baseUrl <url>', 'Base URL for API')
    .option('--apiKey <key>', 'API key')
    .option('--temperature <number>', 'Temperature (0-1)', parseFloat)
    .option('--maxTokens <number>', 'Max tokens', parseInt)
    .option('--topP <number>', 'Top P (0-1)', parseFloat)
    .option('--timeout <seconds>', 'Request timeout in seconds', parseInt)
    .option('--analyzer', 'Configure the analyzer model')
    .option('--questioner', 'Configure the questioner model')
    .option('--evaluator', 'Configure the evaluator model')
    .option('--a', 'Configure all three models')
    .action((options) => {
      // Determine targets
      const targets = [];
      if (options.analyzer) targets.push('analyzer');
      if (options.questioner) targets.push('questioner');
      if (options.evaluator) targets.push('evaluator');
      if (options.a) {
        if (!targets.includes('analyzer')) targets.push('analyzer');
        if (!targets.includes('questioner')) targets.push('questioner');
        if (!targets.includes('evaluator')) targets.push('evaluator');
      }

      if (targets.length === 0) {
        console.log(chalk.red('Please specify at least one model target using: --analyzer, --questioner, --evaluator, or --a'));
        return;
      }

      // Validate provider if passed
      if (options.provider && !PROVIDERS.includes(options.provider.toLowerCase())) {
        console.log(chalk.red(`Unknown provider: "${options.provider}"`));
        console.log(chalk.gray(`Supported: ${PROVIDERS.join(', ')}`));
        return;
      }

      const models = getModels();
      let changed = false;
      const mappings = [
        'provider', 'model', 'baseUrl', 'apiKey', 'temperature',
        'maxTokens', 'topP', 'timeout'
      ];

      // Build config from options
      const updates = {};
      for (const key of mappings) {
        if (options[key] !== undefined) {
          updates[key] = options[key];
          changed = true;
        }
      }

      if (!changed) {
        console.log(chalk.yellow('No settings to update. Use --help to see available options.'));
        return;
      }

      // Update specified targets
      for (const target of targets) {
        models[target] = { ...models[target], ...updates };
      }

      saveModels(models);
      console.log(chalk.green(`✓ Model configuration saved successfully for targets: ${targets.join(', ')}!`));

      // Show what changed
      for (const key of mappings) {
        if (options[key] !== undefined) {
          const val = key === 'apiKey' && options[key]
            ? options[key].slice(0, 8) + '...'
            : options[key];
          console.log(chalk.gray(`  ${key}: ${val}`));
        }
      }
    });
}
