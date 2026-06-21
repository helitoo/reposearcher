import { writeFileSync } from 'fs';
import { join } from 'path';

export async function generateReport(engine, outputDir = process.cwd()) {
  const now = new Date();
  const ts = now.toISOString().replace(/[:.]/g, '-').slice(0, 19).replace('T', '_');
  const filename = `REPOSEARCHER_${ts}.md`;
  const outputPath = join(outputDir, filename);

  const stats = engine.getOverallStats();
  const setup = engine.setup;
  const metadata = engine.metadata;

  // Determine candidate level
  let candidateLevel = 'Junior';
  if (stats.avgGrade >= 8) candidateLevel = 'Senior';
  else if (stats.avgGrade >= 6) candidateLevel = 'Mid-level';
  else if (stats.avgGrade >= 4) candidateLevel = 'Junior';
  else candidateLevel = 'Entry-level';

  // Calculate category performance
  const categoryPerf = {};
  for (const h of engine.history) {
    if (!h.skipped && h.category) {
      if (!categoryPerf[h.category]) categoryPerf[h.category] = { total: 0, count: 0 };
      categoryPerf[h.category].total += h.finalGrade;
      categoryPerf[h.category].count++;
    }
  }

  const strengths = Object.entries(categoryPerf)
    .filter(([, v]) => v.total / v.count >= 7)
    .map(([k]) => k);
  const weaknesses = Object.entries(categoryPerf)
    .filter(([, v]) => v.total / v.count < 5)
    .map(([k]) => k);

  // Build recommended learning path
  const learningPath = buildLearningPath(weaknesses, metadata);

  // Generate report
  const lines = [];

  lines.push(`# REPOSEARCHER Interview Report`);
  lines.push(`\n*Generated: ${now.toLocaleString()}*`);
  lines.push(`\n---\n`);

  // Executive Summary
  lines.push(`## 1. Executive Summary\n`);
  lines.push(`| Field | Value |`);
  lines.push(`|-------|-------|`);
  lines.push(`| **Candidate Level Assessment** | ${candidateLevel} |`);
  lines.push(`| **Overall Score** | **${stats.avgGrade}/10** |`);
  lines.push(`| **Questions Answered** | ${stats.answeredQuestions} / ${stats.totalQuestions} |`);
  lines.push(`| **Questions Skipped** | ${stats.skipped} |`);
  lines.push(`| **Interview Duration** | ${engine.getElapsedMinutes()} minutes |`);
  lines.push(`| **Repository** | ${metadata.languages?.join(', ')} project |`);
  lines.push(`| **Frameworks** | ${metadata.frameworks?.join(', ') || 'N/A'} |`);
  lines.push(`| **Role Assessed** | ${setup.role !== 'None' ? setup.role : 'General Software Engineer'} |`);
  lines.push(`\n`);

  // Category breakdown
  lines.push(`### Category Performance\n`);
  lines.push(`| Category | Avg Score | Questions |`);
  lines.push(`|----------|-----------|-----------|`);
  for (const [cat, perf] of Object.entries(categoryPerf)) {
    const avg = (perf.total / perf.count).toFixed(1);
    const bar = getScoreBar(parseFloat(avg));
    lines.push(`| ${cat} | ${bar} ${avg}/10 | ${perf.count} |`);
  }
  lines.push(`\n`);

  // Strengths & Weaknesses
  lines.push(`## 2. Strengths & Weaknesses\n`);
  lines.push(`### ✅ Strengths`);
  if (strengths.length > 0) {
    for (const s of strengths) {
      const avg = (categoryPerf[s].total / categoryPerf[s].count).toFixed(1);
      lines.push(`- **${s}** (avg: ${avg}/10)`);
    }
  } else {
    lines.push(`- No clear strengths identified (scores below 7 across all categories)`);
  }

  lines.push(`\n### ❌ Areas for Improvement`);
  if (weaknesses.length > 0) {
    for (const w of weaknesses) {
      const avg = (categoryPerf[w].total / categoryPerf[w].count).toFixed(1);
      lines.push(`- **${w}** (avg: ${avg}/10)`);
    }
  } else {
    lines.push(`- Good performance across all assessed categories`);
  }
  lines.push(`\n`);

  // Learning Path
  lines.push(`## 3. Recommended Learning Path\n`);
  if (learningPath.length > 0) {
    for (const item of learningPath) {
      lines.push(`### ${item.topic}`);
      lines.push(item.description);
      if (item.resources?.length > 0) {
        lines.push(`**Resources:**`);
        for (const r of item.resources) lines.push(`- ${r}`);
      }
      lines.push('');
    }
  } else {
    lines.push(`Great performance! Continue deepening knowledge in:\n`);
    lines.push(`- System design and distributed systems`);
    lines.push(`- Advanced performance optimization`);
    lines.push(`- Security best practices`);
  }
  lines.push(`\n`);

  // Detailed Q&A History
  lines.push(`## 4. Detailed Q&A History\n`);

  for (const h of engine.history) {
    lines.push(`---\n`);
    lines.push(`### Q${h.questionNumber}: ${h.category} [${h.difficulty}]\n`);
    lines.push(`**Question:** ${h.question}\n`);
    if (h.codeReference) lines.push(`*Code Reference: ${h.codeReference}*\n`);

    if (h.skipped) {
      lines.push(`**Answer:** *(Skipped — 0 points)*\n`);
      continue;
    }

    lines.push(`**Candidate's Answer:**\n> ${h.answer.replace(/\n/g, '\n> ')}\n`);

    if (h.evaluation) {
      lines.push(`**Score: ${h.finalGrade}/10**\n`);
      lines.push(`| Criterion | Score | Max |`);
      lines.push(`|-----------|-------|-----|`);
      const scores = h.evaluation.scores || {};
      lines.push(`| Accuracy | ${scores.accuracy ?? '-'} | 40 |`);
      lines.push(`| Understanding | ${scores.understanding ?? '-'} | 25 |`);
      lines.push(`| Reasoning | ${scores.reasoning ?? '-'} | 15 |`);
      lines.push(`| Communication | ${scores.communication ?? '-'} | 15 |`);
      lines.push(`| Professionalism | ${scores.professionalism ?? '-'} | 5 |`);
      lines.push(`| **Total** | **${h.evaluation.totalScore ?? '-'}** | **100** |\n`);

      lines.push(`**Feedback:** ${h.evaluation.feedback}\n`);

      if (h.evaluation.modelAnswer) {
        lines.push(`**Model Answer:** ${h.evaluation.modelAnswer}\n`);
      }
    }

    // Rebuttal history
    if (h.rebuttalHistory?.length > 0) {
      lines.push(`**Rebuttal Exchange:**\n`);
      for (let i = 0; i < h.rebuttalHistory.length; i++) {
        const r = h.rebuttalHistory[i];
        lines.push(`*Rebuttal ${i + 1}:* ${r.rebuttal}`);
        lines.push(`*Response:* ${r.feedback} (Score: ${r.newGrade}/10)\n`);
      }
    }
  }

  lines.push(`\n---`);
  lines.push(`\n*Report generated by RepoSearcher v1.0.0*`);

  const content = lines.join('\n');
  writeFileSync(outputPath, content, 'utf-8');
  return { path: outputPath, filename };
}

function getScoreBar(score) {
  if (score >= 8) return '🟢';
  if (score >= 6) return '🟡';
  if (score >= 4) return '🟠';
  return '🔴';
}

function buildLearningPath(weaknesses, metadata) {
  const paths = {
    'Security': {
      topic: '🔐 Security',
      description: 'Focus on application security fundamentals relevant to your stack.',
      resources: [
        'OWASP Top 10 (https://owasp.org/Top10/)',
        'Security patterns for your framework',
        'Authentication and authorization best practices',
      ],
    },
    'Performance': {
      topic: '⚡ Performance Optimization',
      description: 'Learn to identify and resolve performance bottlenecks.',
      resources: [
        'Database query optimization and indexing strategies',
        'Caching patterns (Redis, in-memory)',
        'Profiling tools for your language/runtime',
      ],
    },
    'Architecture': {
      topic: '🏗️ Software Architecture',
      description: 'Deepen understanding of architectural patterns and design decisions.',
      resources: [
        '"Clean Architecture" by Robert C. Martin',
        '"Designing Data-Intensive Applications" by Martin Kleppmann',
        'Domain-Driven Design fundamentals',
      ],
    },
    'System Design': {
      topic: '🌐 System Design',
      description: 'Improve ability to design scalable distributed systems.',
      resources: [
        'System Design Primer (https://github.com/donnemartin/system-design-primer)',
        'Distributed systems concepts: CAP theorem, consistency models',
        'Microservices vs monolith trade-offs',
      ],
    },
    'Bug Hunting': {
      topic: '🐛 Debugging & Code Analysis',
      description: 'Sharpen ability to find bugs and edge cases in code.',
      resources: [
        'Practice code review on open source projects',
        'Learn static analysis tools for your language',
        'Study common bug patterns and anti-patterns',
      ],
    },
    'Refactoring': {
      topic: '♻️ Code Quality & Refactoring',
      description: 'Learn to improve existing code systematically.',
      resources: [
        '"Refactoring" by Martin Fowler',
        'SOLID principles in practice',
        'Code smell identification and remediation',
      ],
    },
    'Understanding': {
      topic: '📖 Code Comprehension',
      description: 'Improve ability to read and understand unfamiliar codebases.',
      resources: [
        'Practice reading open source code in your domain',
        'Study common design patterns',
        'Learn to trace execution flow effectively',
      ],
    },
    'Scenario': {
      topic: '📈 Scalability Thinking',
      description: 'Develop intuition for scaling challenges and solutions.',
      resources: [
        'Study post-mortems from tech companies',
        'Horizontal vs vertical scaling strategies',
        'Load balancing and traffic management',
      ],
    },
  };

  return weaknesses
    .filter(w => paths[w])
    .map(w => paths[w]);
}
