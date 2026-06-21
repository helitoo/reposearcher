import chalk from 'chalk';
import { getSetup, saveSetup } from '../core/config.js';

const PROVIDERS = ['openai', 'claude', 'gemini', 'ollama', 'lmstudio', 'deepseek', 'openrouter'];

export function setupCommand(program) {
  program
    .command('setup')
    .description('Configure RepoSearcher settings (model, provider, interview options)')
    .option('--provider <name>', `AI provider (${PROVIDERS.join(', ')})`)
    .option('--model <name>', 'Model name')
    .option('--baseUrl <url>', 'Base URL for API')
    .option('--apiKey <key>', 'API key')
    .option('--temperature <number>', 'Temperature (0-1)', parseFloat)
    .option('--maxTokens <number>', 'Max tokens', parseInt)
    .option('--topP <number>', 'Top P (0-1)', parseFloat)
    .option('--timeout <seconds>', 'Request timeout in seconds', parseInt)
    .option('--itvtime <minutes>', 'Interview time limit in minutes (or "none" for unlimited)')
    .option('--lang <language>', 'Interview language (e.g. English, Vietnamese)')
    .option('--level <level>', 'Candidate level: junior | mid | senior')
    .option('--role <role>', 'Job role (e.g. "Backend Developer")')
    .option('--focus <areas>', 'Focus areas (comma-separated, e.g. "api,database,security")')
    .option('--feedback', 'Enable feedback mode (default)')
    .option('--no-feedback', 'Disable feedback mode')
    .option('--show', 'Show current configuration')
    .action((options) => {
      const current = getSetup();

      if (options.show) {
        console.log('\n' + chalk.cyan.bold('Current RepoSearcher Configuration:'));
        console.log(chalk.gray('─'.repeat(50)));
        const display = { ...current };
        if (display.apiKey) display.apiKey = display.apiKey.slice(0, 8) + '...' + display.apiKey.slice(-4);
        for (const [k, v] of Object.entries(display)) {
          console.log(`  ${chalk.yellow(k.padEnd(15))} ${chalk.white(JSON.stringify(v))}`);
        }
        console.log('');
        return;
      }

      // Build updated config from options
      const updated = { ...current };
      const mappings = [
        'provider', 'model', 'baseUrl', 'apiKey', 'temperature',
        'maxTokens', 'topP', 'timeout', 'itvtime', 'lang', 'level', 'role', 'focus'
      ];

      let changed = false;
      for (const key of mappings) {
        if (options[key] !== undefined) {
          updated[key] = options[key];
          changed = true;
        }
      }

      // Boolean flags
      if (options.feedback === true) { updated.feedback = true; changed = true; }
      if (options.feedback === false) { updated.feedback = false; changed = true; }

      // Validate provider
      if (updated.provider && !PROVIDERS.includes(updated.provider.toLowerCase())) {
        console.log(chalk.red(`Unknown provider: "${updated.provider}"`));
        console.log(chalk.gray(`Supported: ${PROVIDERS.join(', ')}`));
        return;
      }

      if (!changed) {
        console.log(chalk.yellow('No options provided. Use --show to see current config, or --help for options.'));
        return;
      }

      saveSetup(updated);
      console.log(chalk.green('✓ Configuration saved successfully!'));
      console.log(chalk.gray('Run "reposearcher test" to verify connection.'));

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
