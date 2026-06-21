import chalk from 'chalk';
import { getSetup, saveSetup } from '../core/config.js';


export function setupCommand(program) {
  program
    .command('setup')
    .description('Configure RepoSearcher settings (interview options)')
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
        for (const [k, v] of Object.entries(display)) {
          console.log(`  ${chalk.yellow(k.padEnd(15))} ${chalk.white(JSON.stringify(v))}`);
        }
        console.log('');
        return;
      }

      // Build updated config from options
      const updated = { ...current };
      const mappings = [
        'itvtime', 'lang', 'level', 'role', 'focus'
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

      if (!changed) {
        console.log(chalk.yellow('No options provided. Use --show to see current config, or --help for options.'));
        return;
      }

      saveSetup(updated);
      console.log(chalk.green('✓ Configuration saved successfully!'));

      // Show what changed
      for (const key of mappings) {
        if (options[key] !== undefined) {
          console.log(chalk.gray(`  ${key}: ${options[key]}`));
        }
      }
    });
}
