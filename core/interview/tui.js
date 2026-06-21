import readline from "readline";
import chalk from "chalk";
import ora from "ora";
import { InterviewEngine, DIFFICULTY } from "../interview/engine.js";
import { generateReport } from "../interview/reporter.js";

const DIFF_COLOR = {
  [DIFFICULTY.EASY]: chalk.green,
  [DIFFICULTY.MEDIUM]: chalk.yellow,
  [DIFFICULTY.HARD]: chalk.red,
};

const GRADE_COLOR = (g) => {
  if (g >= 8) return chalk.green;
  if (g >= 6) return chalk.yellow;
  if (g >= 4) return chalk.yellow;
  return chalk.red;
};

export class TUI {
  constructor(metadata, keyFiles, models, setupOverride = {}) {
    this.engine = new InterviewEngine(
      metadata,
      keyFiles,
      models,
      setupOverride,
    );
    this.rl = null;
    this.isRunning = false;
    this.setup = this.engine.setup;
  }

  _createRL() {
    return readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
  }

  _prompt(question) {
    return new Promise((resolve) => {
      this.rl.question(question, resolve);
    });
  }

  _printDivider(char = "─", width = 70) {
    console.log(chalk.gray(char.repeat(width)));
  }

  _printHeader() {
    console.clear();
    this._printDivider("═");
    console.log(
      chalk.cyan.bold("  🎯 REPOSEARCHER — Technical Interview Session"),
    );
    this._printDivider("═");
    const stats = this.engine.getOverallStats();
    const elapsed = this.engine.getElapsedMinutes();
    const diffColor = DIFF_COLOR[this.engine.currentDifficulty] || chalk.white;

    console.log(
      chalk.gray(`  Questions: ${stats.totalQuestions}`) +
        chalk.gray("  │  ") +
        chalk.gray(
          `Avg Score: ${stats.avgGrade > 0 ? stats.avgGrade + "/10" : "—"}`,
        ) +
        chalk.gray("  │  ") +
        `Difficulty: ${diffColor(this.engine.currentDifficulty)}` +
        chalk.gray("  │  ") +
        chalk.gray(`Elapsed: ${elapsed}m`),
    );
    this._printDivider();
    console.log(
      chalk.gray("  Commands: /skip  /next  /end  /help  Ctrl+C to quit\n"),
    );
  }

  _printHelp() {
    console.log("\n" + chalk.cyan.bold("Available Commands:"));
    console.log(
      chalk.yellow("  /skip") + " — Skip current question (score: 0)",
    );
    console.log(
      chalk.yellow("  /next") +
        " — Move to next question (in feedback mode, after feedback)",
    );
    console.log(
      chalk.yellow("  /end ") + " — End interview and generate report",
    );
    console.log(chalk.yellow("  /help") + " — Show this help");
    console.log(chalk.yellow("  Ctrl+C") + " — Quit immediately (no report)\n");
  }

  _printQuestion(q, number) {
    const diffColor = DIFF_COLOR[this.engine.currentDifficulty] || chalk.white;
    console.log(
      `\n${chalk.cyan.bold(`Question #${number}`)} ${chalk.gray("|")} ${chalk.magenta(q.category)} ${chalk.gray("|")} ${diffColor(this.engine.currentDifficulty)}`,
    );
    if (q.codeReference) {
      console.log(chalk.gray(`📁 Code reference: ${q.codeReference}`));
    }
    this._printDivider("·");
    console.log(chalk.white("\n" + q.question + "\n"));
    this._printDivider("·");
  }

  _printEvaluation(evaluation, finalGrade) {
    const gradeColor = GRADE_COLOR(finalGrade);

    console.log("\n" + chalk.cyan.bold("📊 Evaluation\n"));

    // Score table
    const scores = evaluation.scores || {};
    const rows = [
      ["Accuracy", scores.accuracy, 40],
      ["Understanding", scores.understanding, 25],
      ["Reasoning", scores.reasoning, 15],
      ["Communication", scores.communication, 15],
      ["Professionalism", scores.professionalism, 5],
    ];

    for (const [label, score, max] of rows) {
      const bar = this._makeBar(score, max, 20);
      console.log(
        `  ${chalk.gray(label.padEnd(16))} ${bar} ${String(score ?? 0).padStart(2)}/${max}`,
      );
    }

    console.log("");
    console.log(
      `  ${chalk.bold("Final Grade:")} ${gradeColor.bold(finalGrade + "/10")}`,
    );
    this._printDivider("·");
    console.log("\n" + chalk.cyan("💬 Feedback:"));
    console.log(chalk.white(evaluation.feedback));

    if (evaluation.strengths?.length > 0) {
      console.log("\n" + chalk.green("✅ Strengths:"));
      evaluation.strengths.forEach((s) => console.log(chalk.green("  • ") + s));
    }

    if (evaluation.improvements?.length > 0) {
      console.log("\n" + chalk.yellow("💡 Areas to improve:"));
      evaluation.improvements.forEach((i) =>
        console.log(chalk.yellow("  • ") + i),
      );
    }

    if (evaluation.modelAnswer) {
      console.log("\n" + chalk.gray("📝 Key points:"));
      console.log(chalk.gray(evaluation.modelAnswer));
    }
    console.log("");
  }

  _makeBar(value, max, width) {
    const filled = Math.round(((value ?? 0) / max) * width);
    const empty = width - filled;
    const pct = (value ?? 0) / max;
    let color = chalk.green;
    if (pct < 0.4) color = chalk.red;
    else if (pct < 0.7) color = chalk.yellow;
    return (
      color("█".repeat(Math.max(0, filled))) +
      chalk.gray("░".repeat(Math.max(0, empty)))
    );
  }

  async _endInterview() {
    this.isRunning = false;
    console.log("\n" + chalk.cyan.bold("📋 Generating interview report..."));

    const stats = this.engine.getOverallStats();
    const { path, filename } = await generateReport(this.engine);

    this._printDivider("═");
    console.log(chalk.cyan.bold("\n🏁 Interview Complete!\n"));
    console.log(
      `  Overall Score:    ${GRADE_COLOR(stats.avgGrade).bold(stats.avgGrade + "/10")}`,
    );
    console.log(
      `  Questions Done:   ${stats.answeredQuestions} answered, ${stats.skipped} skipped`,
    );
    console.log(
      `  Duration:         ${this.engine.getElapsedMinutes()} minutes`,
    );
    console.log(`\n  📄 Report saved: ${chalk.cyan(filename)}`);
    console.log(chalk.gray(`  Full path: ${path}`));
    this._printDivider("═");
  }

  async run() {
    this.rl = this._createRL();
    this.isRunning = true;

    // Handle Ctrl+C
    this.rl.on("SIGINT", () => {
      console.log(
        "\n\n" + chalk.yellow("Interview terminated. No report generated."),
      );
      process.exit(0);
    });

    this._printHeader();

    console.log(chalk.cyan.bold("🚀 Starting interview...\n"));
    console.log(
      chalk.gray(
        `Repository: ${this.engine.metadata.languages?.join(", ")} | ${this.engine.metadata.frameworks?.join(", ")}`,
      ),
    );
    console.log(
      chalk.gray(
        `Feedback mode: ${this.setup.feedback ? "ON" : "OFF"} | Level: ${this.setup.level} | Lang: ${this.setup.lang}\n`,
      ),
    );

    let questionNumber = 1;

    while (this.isRunning) {
      // Check time limit
      if (this.engine.isTimeUp()) {
        console.log(
          "\n" +
            chalk.yellow(
              `⏰ Time limit (${this.setup.itvtime} minutes) reached!`,
            ),
        );
        await this._endInterview();
        break;
      }

      this._printHeader();

      // Generate question
      let question;
      let hasPrintedHeader = false;
      const diffColor =
        DIFF_COLOR[this.engine.currentDifficulty] || chalk.white;

      process.stdout.write(chalk.gray("⏳ Generating question..."));

      try {
        question = await this.engine.generateQuestion(null, (chunkInfo) => {
          if (
            !hasPrintedHeader &&
            (chunkInfo.category || chunkInfo.newQuestionText)
          ) {
            hasPrintedHeader = true;
            // Clear the "Generating question..." line
            process.stdout.write("\r" + " ".repeat(40) + "\r");

            const cat = chunkInfo.category || "Technical";
            console.log(
              `\n${chalk.cyan.bold(`Question #${questionNumber}`)} ${chalk.gray("|")} ${chalk.magenta(cat)} ${chalk.gray("|")} ${diffColor(this.engine.currentDifficulty)}`,
            );
            if (chunkInfo.codeReference) {
              console.log(
                chalk.gray(`📁 Code reference: ${chunkInfo.codeReference}`),
              );
            }
            this._printDivider("·");
            process.stdout.write(chalk.white("\n")); // Start of question text block
          }

          if (hasPrintedHeader && chunkInfo.newQuestionText) {
            process.stdout.write(chalk.white(chunkInfo.newQuestionText));
          }
        });

        if (!hasPrintedHeader) {
          // Fallback if streaming failed or didn't trigger header
          process.stdout.write("\r" + " ".repeat(40) + "\r");
          this._printQuestion(question, questionNumber);
        } else {
          // We already printed the header and streamed the question. Just print a newline and ending divider.
          process.stdout.write("\n\n");
          this._printDivider("·");
        }
      } catch (err) {
        process.stdout.write("\r" + " ".repeat(40) + "\r");
        console.log(chalk.red("Error generating question: " + err.message));
        break;
      }

      // Get answer
      const answer = await this._prompt(
        chalk.cyan("Your answer") + chalk.gray(" (or /skip, /end, /help): "),
      );

      if (answer.trim() === "/help") {
        this._printHelp();
        await this._prompt(chalk.gray("Press Enter to continue..."));
        continue; // re-ask the same question
      }

      if (answer.trim() === "/end") {
        await this._endInterview();
        break;
      }

      if (answer.trim() === "/skip") {
        this.engine.recordSkip();
        console.log(chalk.yellow("\n⏭️  Question skipped (0 points)\n"));
        questionNumber++;
        await this._sleep(800);
        continue;
      }

      if (!answer.trim()) continue;

      // Evaluate answer
      this.rl.pause();

      const evalSpinner = ora({
        text: chalk.gray("Evaluating answer..."),
        spinner: "dots",
        color: "cyan",
      }).start();

      let evaluation;
      try {
        evaluation = await this.engine.evaluateAnswer(answer);
        evalSpinner.stop();
      } catch (err) {
        evalSpinner.stop();
        console.log(chalk.red("Error evaluating: " + err.message));
        this.engine.recordQuestion(answer, {
          grade: 0,
          scores: {},
          feedback: "Evaluation failed",
          totalScore: 0,
        });
        questionNumber++;
        continue;
      }

      this.rl.resume();

      this._printEvaluation(evaluation, evaluation.grade);

      let finalGrade = evaluation.grade;
      const rebuttalHistory = [];

      // Feedback / rebuttal loop
      if (this.setup.feedback) {
        let inRebuttalLoop = true;
        while (inRebuttalLoop) {
          const rebuttalInput = await this._prompt(
            chalk.gray("Rebut or elaborate? ") +
              chalk.cyan("(type your rebuttal") +
              chalk.gray(", or /next to continue): "),
          );

          if (rebuttalInput.trim() === "/next" || rebuttalInput.trim() === "") {
            inRebuttalLoop = false;
          } else if (rebuttalInput.trim() === "/end") {
            this.engine.recordQuestion(answer, evaluation, rebuttalHistory);
            this.engine.updateDifficulty(finalGrade);
            await this._endInterview();
            this.isRunning = false;
            inRebuttalLoop = false;
            break;
          } else {
            const rebuttalSpinner = ora({
              text: chalk.gray("Evaluating rebuttal..."),
              spinner: "dots",
              color: "cyan",
            }).start();
            try {
              const rebuttalResult = await this.engine.evaluateRebuttal(
                rebuttalInput,
                { ...evaluation, grade: finalGrade },
              );
              rebuttalSpinner.stop();

              rebuttalHistory.push({
                rebuttal: rebuttalInput,
                ...rebuttalResult,
              });

              if (rebuttalResult.newGrade > finalGrade) {
                const diff = rebuttalResult.newGrade - finalGrade;
                console.log(
                  "\n" +
                    chalk.green(
                      `✨ Score updated: ${finalGrade}/10 → ${rebuttalResult.newGrade}/10 (+${diff})`,
                    ),
                );
              } else {
                console.log(
                  "\n" + chalk.gray(`Score remains: ${finalGrade}/10`),
                );
              }

              console.log(chalk.white(rebuttalResult.feedback) + "\n");
              finalGrade = Math.max(finalGrade, rebuttalResult.newGrade);
            } catch (err) {
              rebuttalSpinner.stop();
              console.log(
                chalk.red("Rebuttal evaluation failed: " + err.message),
              );
              inRebuttalLoop = false;
            }
          }
        }
      }

      if (!this.isRunning) break;

      // Record and adapt
      this.engine.recordQuestion(answer, evaluation, rebuttalHistory);
      const newDiff = this.engine.updateDifficulty(finalGrade);
      if (newDiff) {
        const diffColor = DIFF_COLOR[newDiff] || chalk.white;
        console.log(
          "\n" + diffColor(`🎯 Difficulty adjusted to: ${newDiff}`) + "\n",
        );
        await this._sleep(1500);
      }

      questionNumber++;
    }

    this.rl.close();
  }

  _sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
