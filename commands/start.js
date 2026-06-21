import chalk from 'chalk';
import ora from 'ora';
import { collectSource } from '../core/analyze/collector.js';
import { generateMetadataAndSummaries } from '../core/analyze/scanner.js';
import { createModel } from '../core/model/connector.js';
import { TUI } from '../core/interview/tui.js';
import { getSetup, getModels } from '../core/config.js';

export function startCommand(program) {
  program
    .command('start <path>')
    .description('Start an interview session for a source code repository')
    .option('--lang <language>', 'Override interview language')
    .option('--level <level>', 'Override candidate level: junior | mid | senior')
    .option('--role <role>', 'Override job role')
    .option('--focus <areas>', 'Override focus areas (comma-separated)')
    .option('--itvtime <minutes>', 'Override interview time limit in minutes')
    .option('--feedback', 'Enable feedback mode')
    .option('--no-feedback', 'Disable feedback mode')
    .action(async (sourcePath, options) => {
      console.log('');
      const setup = getSetup();
      const modelsConfig = getModels();

      // Build overrides from command options
      const overrides = {};
      if (options.lang) overrides.lang = options.lang;
      if (options.level) overrides.level = options.level;
      if (options.role) overrides.role = options.role;
      if (options.focus) overrides.focus = options.focus;
      if (options.itvtime) overrides.itvtime = options.itvtime;
      if (options.feedback === true) overrides.feedback = true;
      if (options.feedback === false) overrides.feedback = false;

      // Step 1: Connect to models
      const modelSpinner = ora('Connecting to AI models...').start();
      let analyzerModel, questionerModel, evaluatorModel;
      try {
        analyzerModel = await createModel(modelsConfig.analyzer);
        await analyzerModel.invoke([{ role: 'user', content: 'Hi' }]);

        questionerModel = await createModel(modelsConfig.questioner);
        await questionerModel.invoke([{ role: 'user', content: 'Hi' }]);

        evaluatorModel = await createModel(modelsConfig.evaluator);
        await evaluatorModel.invoke([{ role: 'user', content: 'Hi' }]);

        modelSpinner.succeed(chalk.green(`Connected to AI models:\n` +
          `  - Analyzer: ${modelsConfig.analyzer.provider} / ${modelsConfig.analyzer.model}\n` +
          `  - Questioner: ${modelsConfig.questioner.provider} / ${modelsConfig.questioner.model}\n` +
          `  - Evaluator: ${modelsConfig.evaluator.provider} / ${modelsConfig.evaluator.model}`
        ));
      } catch (err) {
        modelSpinner.fail(chalk.red('Failed to connect to AI models'));
        console.log(chalk.red(`  ${err.message}`));
        console.log(chalk.yellow('\nRun "reposearcher setModel" to configure your models.'));
        process.exit(1);
      }

      // Step 2: Collect source code
      const collectSpinner = ora('Collecting source code...').start();
      let sourceDir;
      try {
        sourceDir = await collectSource(sourcePath, (msg) => {
          collectSpinner.text = msg;
        });
        collectSpinner.succeed(chalk.green(`Source code ready: ${sourceDir}`));
      } catch (err) {
        collectSpinner.fail(chalk.red('Failed to collect source code'));
        console.log(chalk.red(`  ${err.message}`));
        process.exit(1);
      }

      // Step 3: Analyze source code
      console.log('');
      const analyzeSpinner = ora('Analyzing source code structure...').start();
      let metadata, keyFiles;
      try {
        analyzeSpinner.text = 'Scanning files and detecting technologies...';
        const result = await generateMetadataAndSummaries(sourceDir, analyzerModel);
        metadata = result.metadata;
        keyFiles = result.keyFiles;
        analyzeSpinner.succeed(chalk.green('Analysis complete'));

        // Show what was found
        console.log(chalk.gray(`  📁 Files analyzed: ${metadata.analyzedFiles} / ${metadata.totalFiles}`));
        if (metadata.languages?.length) console.log(chalk.gray(`  💻 Languages: ${metadata.languages.join(', ')}`));
        if (metadata.frameworks?.length) console.log(chalk.gray(`  🔧 Frameworks: ${metadata.frameworks.join(', ')}`));
        if (metadata.architecture?.length) console.log(chalk.gray(`  🏗️  Architecture: ${metadata.architecture.join(', ')}`));
      } catch (err) {
        analyzeSpinner.fail(chalk.red('Analysis failed'));
        console.log(chalk.red(`  ${err.message}`));
        process.exit(1);
      }

      // Step 4: Launch TUI
      console.log('');
      console.log(chalk.cyan('─'.repeat(60)));
      console.log(chalk.cyan.bold('  ✅ Ready to start interview!'));
      console.log(chalk.gray(`  Language: ${overrides.lang || setup.lang}`));
      console.log(chalk.gray(`  Level:    ${overrides.level || setup.level}`));
      console.log(chalk.gray(`  Role:     ${overrides.role || setup.role}`));
      console.log(chalk.gray(`  Time:     ${overrides.itvtime || setup.itvtime === 'none' ? 'Unlimited' : (overrides.itvtime || setup.itvtime) + ' minutes'}`));
      console.log(chalk.gray(`  Feedback: ${(overrides.feedback !== undefined ? overrides.feedback : setup.feedback) ? 'ON' : 'OFF'}`));
      console.log(chalk.cyan('─'.repeat(60)));
      console.log('');

      await new Promise(r => setTimeout(r, 1000));

      const tui = new TUI(metadata, keyFiles, { analyzer: analyzerModel, questioner: questionerModel, evaluator: evaluatorModel }, overrides);
      await tui.run();
    });
}
