import { readFileSync, existsSync } from 'fs';
import chalk from 'chalk';
import { getSystemPrompt, saveSystemPrompt, getSpFilePath } from '../core/config.js';

export function spCommand(program) {
  program
    .command('sp')
    .description('Manage the system prompt used for interviews')
    .option('--show', 'Display current system prompt')
    .option('--set <text>', 'Set system prompt to given text')
    .option('--from <path>', 'Import system prompt from a file path')
    .action((options) => {
      if (options.show) {
        const sp = getSystemPrompt();
        console.log('\n' + chalk.cyan.bold('Current System Prompt:'));
        console.log(chalk.gray('─'.repeat(60)));
        console.log(chalk.white(sp));
        console.log(chalk.gray('─'.repeat(60)));
        console.log(chalk.gray(`\nFile: ${getSpFilePath()}`));
        return;
      }

      if (options.from) {
        if (!existsSync(options.from)) {
          console.log(chalk.red(`File not found: ${options.from}`));
          return;
        }
        const content = readFileSync(options.from, 'utf-8');
        saveSystemPrompt(content);
        console.log(chalk.green(`✓ System prompt imported from: ${options.from}`));
        console.log(chalk.gray(`  Characters: ${content.length}`));
        return;
      }

      if (options.set) {
        saveSystemPrompt(options.set);
        console.log(chalk.green('✓ System prompt updated'));
        return;
      }

      // No option → show help
      console.log(chalk.cyan('\nSystem Prompt Management'));
      console.log(chalk.gray('─'.repeat(40)));
      console.log(chalk.yellow('  --show        ') + 'Display current system prompt');
      console.log(chalk.yellow('  --set <text>  ') + 'Set system prompt to text');
      console.log(chalk.yellow('  --from <path> ') + 'Import from a .md or .txt file');
      console.log('');
      console.log(chalk.gray(`Current file: ${getSpFilePath()}`));
    });
}
