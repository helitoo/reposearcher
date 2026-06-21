import chalk from "chalk";
import ora from "ora";
import { createModel, testConnection } from "../core/model/connector.js";
import { getSetup } from "../core/config.js";

export function testCommand(program) {
  program
    .command("test")
    .description("Test connection to the configured AI model")
    .action(async () => {
      const setup = getSetup();

      console.log(chalk.cyan("\nTesting connection..."));
      console.log(chalk.gray(`  Provider: ${setup.provider}`));
      console.log(chalk.gray(`  Model:    ${setup.model}`));
      if (setup.baseUrl)
        console.log(chalk.gray(`  Base URL: ${setup.baseUrl}`));
      console.log("");

      const spinner = ora("Connecting to model...").start();

      try {
        const model = await createModel();
        spinner.text = "Sending test message...";
        const response = await testConnection(model);
        spinner.succeed(chalk.green("Connection successful!"));
        console.log(chalk.gray(`  Response: ${response}`));
      } catch (err) {
        spinner.fail(chalk.red("Connection failed"));
        console.log(chalk.red(`  Error: ${err.message}`));
        console.log(chalk.yellow("\nTips:"));
        console.log(
          chalk.gray(
            "  • Check your API key: reposearcher setup --apiKey <key>",
          ),
        );
        console.log(
          chalk.gray(
            "  • Check your provider: reposearcher setup --provider <name>",
          ),
        );
        console.log(
          chalk.gray(
            "  • Check your model name: reposearcher setup --model <name>",
          ),
        );
        console.log(
          chalk.gray("  • For local models, ensure server is running"),
        );
      }
    });
}
