#!/usr/bin/env node
import { program } from 'commander';
import { setupCommand } from './commands/setup.js';
import { testCommand } from './commands/test.js';
import { spCommand } from './commands/sp.js';
import { startCommand } from './commands/start.js';
import chalk from 'chalk';
import figlet from 'figlet';

console.log(chalk.cyan(figlet.textSync('RepoSearcher', { font: 'Small' })));
console.log(chalk.gray('  AI-powered source code interviewer\n'));

program
  .name('reposearcher')
  .description('Analyze source code and conduct AI-powered technical interviews')
  .version('1.0.0');

setupCommand(program);
testCommand(program);
spCommand(program);
startCommand(program);

program.parse(process.argv);
