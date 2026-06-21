import { getSetup, getSystemPrompt } from "../config.js";

export const QUESTION_CATEGORIES = [
  "Understanding",
  "Architecture",
  "Bug Hunting",
  "Refactoring",
  "Performance",
  "Security",
  "Scenario",
  "System Design",
];

export const DIFFICULTY = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };

export const SCORING_CRITERIA = {
  accuracy: { label: "Accuracy", maxScore: 40 },
  understanding: { label: "Understanding", maxScore: 25 },
  reasoning: { label: "Reasoning", maxScore: 15 },
  communication: { label: "Communication", maxScore: 15 },
  professionalism: { label: "Professionalism", maxScore: 5 },
};

class JsonStreamParser {
  constructor() {
    this.accumulated = "";
    this.printedQuestionCharsCount = 0;
    this.category = null;
    this.codeReference = null;
  }

  feed(chunk) {
    this.accumulated += chunk;

    // Try to extract category
    if (!this.category) {
      this.category = this._extractStringField("category");
    }

    // Try to extract codeReference
    if (!this.codeReference) {
      this.codeReference = this._extractStringField("codeReference");
    }

    // Return newly available characters for 'question'
    const questionVal = this._extractStringField("question");
    let newText = "";
    if (questionVal) {
      if (questionVal.length > this.printedQuestionCharsCount) {
        newText = questionVal.slice(this.printedQuestionCharsCount);
        this.printedQuestionCharsCount = questionVal.length;
      }
    }
    return {
      category: this.category,
      codeReference: this.codeReference,
      newQuestionText: newText,
    };
  }

  _extractStringField(fieldName) {
    // Look for "fieldName" in accumulated
    const fieldIndex = this.accumulated.indexOf(`"${fieldName}"`);
    if (fieldIndex === -1) return null;

    // Find colon after field name
    const colonIndex = this.accumulated.indexOf(":", fieldIndex + fieldName.length + 2);
    if (colonIndex === -1) return null;

    // Find first quote after colon
    const startQuoteIndex = this.accumulated.indexOf('"', colonIndex + 1);
    if (startQuoteIndex === -1) return null;

    // Find closing quote, respecting backslash escaping
    let endQuoteIndex = -1;
    for (let i = startQuoteIndex + 1; i < this.accumulated.length; i++) {
      if (this.accumulated[i] === '"') {
        // Count backslashes preceding the quote
        let backslashCount = 0;
        let j = i - 1;
        while (j >= startQuoteIndex && this.accumulated[j] === "\\") {
          backslashCount++;
          j--;
        }
        if (backslashCount % 2 === 0) {
          endQuoteIndex = i;
          break;
        }
      }
    }

    if (endQuoteIndex === -1) {
      // The field value is still streaming. Return whatever we have so far
      let partial = this.accumulated.slice(startQuoteIndex + 1);
      if (partial.endsWith("\\")) {
        partial = partial.slice(0, -1);
      }
      return this._unescapeJsonString(partial);
    }

    const value = this.accumulated.slice(startQuoteIndex + 1, endQuoteIndex);
    return this._unescapeJsonString(value);
  }

  _unescapeJsonString(str) {
    return str
      .replace(/\\"/g, '"')
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\r")
      .replace(/\\t/g, "\t")
      .replace(/\\\\/g, "\\");
  }
}

export class InterviewEngine {
  constructor(metadata, keyFiles, models, setupOverride = {}) {
    this.metadata = metadata;
    this.keyFiles = keyFiles;
    this.models = models;
    this.setup = { ...getSetup(), ...setupOverride };
    this.systemPrompt = getSystemPrompt();

    // Interview state
    this.history = []; // { question, answer, feedback, scores, category, difficulty, rebuttalHistory }
    this.currentDifficulty = this._initDifficulty();
    this.consecutiveHigh = 0;
    this.consecutiveLow = 0;
    this.currentQuestion = null;
    this.currentCategory = null;
    this.startTime = Date.now();
    this.conversationHistory = []; // LangChain message history
  }

  _initDifficulty() {
    const level = this.setup.level?.toLowerCase();
    if (level === "senior") return DIFFICULTY.MEDIUM;
    if (level === "mid" || level === "middle") return DIFFICULTY.MEDIUM;
    return DIFFICULTY.EASY;
  }

  _buildKnowledgeBase() {
    const { metadata } = this;
    const s = metadata.summaries;
    const fileTree = metadata.fileTree?.slice(0, 50).join("\n") || "";

    return `=== CODEBASE KNOWLEDGE BASE ===

Languages: ${metadata.languages?.join(", ")}
Frameworks: ${metadata.frameworks?.join(", ")}
Packages: ${metadata.packages?.join(", ")}
Database: ${metadata.database?.join(", ")}
Architecture Patterns: ${metadata.architecture?.join(", ")}
Entrypoints: ${metadata.entrypoints?.join(", ")}

Architecture Summary:
${s.architectureSummary}

Business Logic:
${s.businessLogicSummary}

API Layer:
${s.apiSummary}

Database Layer:
${s.databaseSummary}

Key Components: ${s.keyComponents?.join(", ")}
Technical Challenges: ${s.technicalChallenges?.join(", ")}
Code Quality: ${s.codeQualityObservations}
Interview Focus Areas: ${s.interviewFocusAreas?.join(", ")}

File Tree (sample):
${fileTree}`;
  }

  _buildSystemMessage() {
    const setup = this.setup;
    const kb = this._buildKnowledgeBase();

    return `${this.systemPrompt}

${kb}

=== INTERVIEW CONFIGURATION ===
Language: ${setup.lang}
Candidate Level Target: ${setup.level}
Role: ${setup.role !== "None" ? setup.role : "General Software Engineer"}
Focus Areas: ${setup.focus !== "none" ? setup.focus : "All areas"}
Feedback Mode: ${setup.feedback ? "Enabled" : "Disabled"}
Current Difficulty: ${this.currentDifficulty}

IMPORTANT RULES:
1. Always respond in ${setup.lang}.
2. Reference specific files, functions, or patterns from the codebase when asking questions.
3. Never ask questions unrelated to this specific codebase.
4. Keep questions focused on actual code that exists in the repository.`;
  }

  async generateQuestion(forceCategory = null, onChunk = null) {
    const categoryHint =
      forceCategory ||
      (this.setup.focus !== "none"
        ? this.setup.focus
            .split(",")
            .map((s) => s.trim())
            .join(" or ")
        : QUESTION_CATEGORIES[
            Math.floor(Math.random() * QUESTION_CATEGORIES.length)
          ]);

    const askedCategories = this.history.map((h) => h.category);

    const prompt = `Generate a ${this.currentDifficulty} technical interview question.
Question category: ${categoryHint}
Previously asked categories: ${askedCategories.join(", ") || "none yet"}
Questions asked so far: ${this.history.length}

Requirements:
- Difficulty: ${this.currentDifficulty}
- Must reference a SPECIFIC part of this codebase (specific file, function, class, pattern, or component)
- Be clear and specific, not vague
- Appropriate for ${this.setup.level} level candidate
${this.setup.role !== "None" ? `- Relevant to ${this.setup.role} role` : ""}

Respond with ONLY this JSON (no markdown):
{
  "category": "one of: Understanding|Architecture|Bug Hunting|Refactoring|Performance|Security|Scenario|System Design",
  "codeReference": "specific file/function/component being referenced",
  "question": "the interview question text",
  "expectedKeyPoints": ["key point 1", "key point 2", "key point 3"]
}`;

    // Initialize conversation if first question
    if (this.conversationHistory.length === 0) {
      this.conversationHistory = [
        { role: "system", content: this._buildSystemMessage() },
      ];
    }

    this.conversationHistory.push({ role: "user", content: prompt });

    let text = "";
    if (onChunk) {
      const stream = await this.models.questioner.stream(this.conversationHistory);
      const parser = new JsonStreamParser();
      for await (const chunk of stream) {
        const chunkText = chunk.content || "";
        text += chunkText;
        const parsed = parser.feed(chunkText);
        onChunk({
          category: parsed.category,
          codeReference: parsed.codeReference,
          newQuestionText: parsed.newQuestionText,
          text: text
        });
      }
    } else {
      const response = await this.models.questioner.invoke(this.conversationHistory);
      text = response.content;
    }

    this.conversationHistory.push({ role: "assistant", content: text });

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch[0]);
      this.currentQuestion = parsed;
      this.currentCategory = parsed.category;
      return parsed;
    } catch {
      // Fallback
      this.currentQuestion = {
        category: categoryHint,
        question: text,
        codeReference: "",
        expectedKeyPoints: [],
      };
      this.currentCategory = categoryHint;
      return this.currentQuestion;
    }
  }

  async evaluateAnswer(answer) {
    const q = this.currentQuestion;

    const prompt = `The candidate answered the following interview question. Evaluate their response.

Question: ${q.question}
Code Reference: ${q.codeReference}
Expected Key Points: ${q.expectedKeyPoints?.join("; ")}

Candidate's Answer:
"${answer}"

Evaluate based on these criteria (scores must sum correctly):
- Accuracy (max 40): Technical correctness about the actual codebase
- Understanding (max 25): Depth of insight into business logic and code structure
- Reasoning (max 15): Logic and problem-solving approach
- Communication (max 15): Clarity and coherence of explanation
- Professionalism (max 5): On-topic, professional tone

Respond with ONLY this JSON (no markdown):
{
  "scores": {
    "accuracy": <0-40>,
    "understanding": <0-25>,
    "reasoning": <0-15>,
    "communication": <0-15>,
    "professionalism": <0-5>
  },
  "totalScore": <0-100>,
  "grade": <0-10 scale>,
  "feedback": "constructive feedback paragraph",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement area 1", "improvement area 2"],
  "modelAnswer": "brief model answer highlighting key points"
}`;

    this.conversationHistory.push({ role: "user", content: prompt });
    const response = await this.models.evaluator.invoke(this.conversationHistory);
    const text = response.content;
    this.conversationHistory.push({ role: "assistant", content: text });

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const evaluation = JSON.parse(jsonMatch[0]);
      // Normalize grade to 0-10
      if (!evaluation.grade) {
        evaluation.grade = Math.round(evaluation.totalScore / 10);
      }
      return evaluation;
    } catch {
      return {
        scores: {
          accuracy: 20,
          understanding: 15,
          reasoning: 8,
          communication: 8,
          professionalism: 3,
        },
        totalScore: 54,
        grade: 5,
        feedback: text,
        strengths: [],
        improvements: [],
        modelAnswer: "",
      };
    }
  }

  async evaluateRebuttal(rebuttal, previousEvaluation) {
    const prompt = `The candidate is rebutting/elaborating on their previous answer.

Original Question: ${this.currentQuestion.question}
Previous answer grade: ${previousEvaluation.grade}/10
Previous feedback: ${previousEvaluation.feedback}

Candidate's rebuttal/elaboration:
"${rebuttal}"

Evaluate if the rebuttal improves their score. Consider:
- Does it add valid technical insights?
- Does it correct previous mistakes?
- Is the argumentation sound?

Respond with ONLY this JSON:
{
  "newGrade": <0-10, can be same or higher than previous>,
  "scoreDelta": <change from previous grade, can be 0 or positive>,
  "feedback": "brief feedback on the rebuttal",
  "accepted": <true if rebuttal raised the score>
}`;

    this.conversationHistory.push({ role: "user", content: prompt });
    const response = await this.models.evaluator.invoke(this.conversationHistory);
    const text = response.content;
    this.conversationHistory.push({ role: "assistant", content: text });

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      return JSON.parse(jsonMatch[0]);
    } catch {
      return {
        newGrade: previousEvaluation.grade,
        scoreDelta: 0,
        feedback: text,
        accepted: false,
      };
    }
  }

  updateDifficulty(grade) {
    const isHigh = grade >= 7;
    const isLow = grade <= 4;

    if (isHigh) {
      this.consecutiveHigh++;
      this.consecutiveLow = 0;
    } else if (isLow) {
      this.consecutiveLow++;
      this.consecutiveHigh = 0;
    } else {
      this.consecutiveHigh = 0;
      this.consecutiveLow = 0;
    }

    const prev = this.currentDifficulty;

    if (
      this.currentDifficulty === DIFFICULTY.EASY &&
      this.consecutiveHigh >= 3
    ) {
      this.currentDifficulty = DIFFICULTY.MEDIUM;
      this.consecutiveHigh = 0;
    } else if (
      this.currentDifficulty === DIFFICULTY.MEDIUM &&
      this.consecutiveHigh >= 3
    ) {
      this.currentDifficulty = DIFFICULTY.HARD;
      this.consecutiveHigh = 0;
    } else if (
      this.currentDifficulty === DIFFICULTY.HARD &&
      this.consecutiveLow >= 2
    ) {
      this.currentDifficulty = DIFFICULTY.MEDIUM;
      this.consecutiveLow = 0;
    } else if (
      this.currentDifficulty === DIFFICULTY.MEDIUM &&
      this.consecutiveLow >= 2
    ) {
      this.currentDifficulty = DIFFICULTY.EASY;
      this.consecutiveLow = 0;
    }

    return this.currentDifficulty !== prev ? this.currentDifficulty : null;
  }

  recordQuestion(answer, evaluation, rebuttalHistory = []) {
    const finalGrade =
      rebuttalHistory.length > 0
        ? rebuttalHistory[rebuttalHistory.length - 1].newGrade
        : evaluation.grade;

    this.history.push({
      questionNumber: this.history.length + 1,
      category: this.currentCategory,
      difficulty: this.currentQuestion?.difficulty || this.currentDifficulty,
      question: this.currentQuestion?.question || "",
      codeReference: this.currentQuestion?.codeReference || "",
      answer,
      evaluation,
      rebuttalHistory,
      finalGrade,
      skipped: false,
    });

    return finalGrade;
  }

  recordSkip() {
    this.history.push({
      questionNumber: this.history.length + 1,
      category: this.currentCategory,
      difficulty: this.currentDifficulty,
      question: this.currentQuestion?.question || "",
      codeReference: this.currentQuestion?.codeReference || "",
      answer: "[SKIPPED]",
      evaluation: null,
      rebuttalHistory: [],
      finalGrade: 0,
      skipped: true,
    });
  }

  isTimeUp() {
    if (this.setup.itvtime === "none" || !this.setup.itvtime) return false;
    const minutes = parseInt(this.setup.itvtime);
    if (isNaN(minutes)) return false;
    return Date.now() - this.startTime >= minutes * 60 * 1000;
  }

  getElapsedMinutes() {
    return Math.round((Date.now() - this.startTime) / 60000);
  }

  getOverallStats() {
    const answered = this.history.filter((h) => !h.skipped);
    if (answered.length === 0)
      return { avgGrade: 0, totalQuestions: 0, answeredQuestions: 0 };

    const avgGrade =
      answered.reduce((sum, h) => sum + h.finalGrade, 0) / answered.length;
    return {
      avgGrade: Math.round(avgGrade * 10) / 10,
      totalQuestions: this.history.length,
      answeredQuestions: answered.length,
      skipped: this.history.filter((h) => h.skipped).length,
    };
  }
}
