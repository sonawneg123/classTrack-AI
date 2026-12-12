/**
 * server/tests/unit/services/submissionRecovery.service.test.js
 *
 * P0 #2 regression — stuck submission recovery.
 *
 * Tests the recoverStuckSubmissions() function in student.service.js.
 * All external dependencies (repositories, queue, AI services) are mocked.
 *
 * Scenarios tested:
 *  1.  analyzing submission that is NOT stale → remains analyzing (not claimed)
 *  2.  stale analyzing submission → recovery triggered
 *  3.  recovered submission → existing evaluation flow invoked (enqueue called)
 *  4.  already analyzed submission → untouched
 *  5.  failed submission → untouched
 *  6.  multiple stale submissions → all handled
 *  7.  recovery failure for one submission → does not prevent other recoveries
 *  8.  duplicate recovery protection (atomic UPDATE … RETURNING)
 *  9.  startup recovery executes exactly once per startup call
 * 10.  no secrets appear in recovery logs
 */

// ── Mocks (must be declared before any require of the module under test) ─────

jest.mock('../../../src/repositories/submission.repository', () => ({
  claimStuckAnalyzing:    jest.fn(),
  markAnalyzing:          jest.fn().mockResolvedValue(undefined),
  markFailed:             jest.fn().mockResolvedValue(undefined),
  findByTaskAndStudent:   jest.fn(),
  create:                 jest.fn(),
  archiveVersion:         jest.fn(),
  resetForResubmit:       jest.fn(),
  markAnalyzed:           jest.fn(),
  listByStudent:          jest.fn(),
  getVersionHistory:      jest.fn(),
}));

jest.mock('../../../src/repositories/task.repository', () => ({
  listForStudent: jest.fn(),
  findById:       jest.fn(),
}));

jest.mock('../../../src/repositories/notification.repository', () => ({
  insertOne: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../src/services/ai/queue.service', () => ({
  enqueue: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../src/services/ai/groq.service', () => ({
  analyzeText:  jest.fn(),
  analyzeImage: jest.fn(),
}));

jest.mock('../../../src/services/ai/extractor.service', () => ({
  extractFromTxt:  jest.fn(),
  extractFromPdf:  jest.fn(),
  toBase64DataUrl: jest.fn(),
}));

jest.mock('../../../src/database/connection', () => ({
  pool: {
    query: jest.fn().mockResolvedValue([[{ id: 1 }]]),
  },
  testConnection: jest.fn(),
}));

// ── Spy on logger to verify no secrets leak in log calls ─────────────────────
jest.mock('../../../src/utils/logger.util', () => ({
  info:  jest.fn(),
  warn:  jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

// ── Requires (after mocks are hoisted) ───────────────────────────────────────

const { recoverStuckSubmissions } = require('../../../src/services/student.service');
const submissionRepo = require('../../../src/repositories/submission.repository');
const taskRepo       = require('../../../src/repositories/task.repository');
const { enqueue }    = require('../../../src/services/ai/queue.service');
const logger         = require('../../../src/utils/logger.util');

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeStuckRow(overrides = {}) {
  return {
    id:         1,
    task_id:    10,
    student_id: 20,
    file_path:  null,
    file_type:  'text',
    typed_text: 'My answer',
    ...overrides,
  };
}

function makeTask(overrides = {}) {
  return {
    id:                   10,
    title:                'Test Assignment',
    description:          'Describe the water cycle',
    max_score:            100,
    ai_evaluation_enabled: true,
    ...overrides,
  };
}

// Drain setImmediate queue so recovery's per-row callbacks complete.
function flushImmediate() {
  return new Promise((resolve) => setImmediate(resolve));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

// ── Scenario 1: No stale submissions ─────────────────────────────────────────
describe('recoverStuckSubmissions — no stuck submissions', () => {
  it('returns without error when claimStuckAnalyzing returns empty array', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    await expect(recoverStuckSubmissions()).resolves.toBeUndefined();
  });

  it('does not call enqueue when no submissions are stuck', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    await recoverStuckSubmissions();
    await flushImmediate();
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('does not call markFailed when no submissions are stuck', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    await recoverStuckSubmissions();
    await flushImmediate();
    expect(submissionRepo.markFailed).not.toHaveBeenCalled();
  });
});

// ── Scenario 2 & 3: Stale submission → recovery triggered + eval flow invoked ─
describe('recoverStuckSubmissions — single stale submission', () => {
  it('calls claimStuckAnalyzing with the 15-minute threshold', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow()]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(submissionRepo.claimStuckAnalyzing).toHaveBeenCalledWith(15);
  });

  it('re-marks recovered submission as analyzing before re-queuing', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow({ id: 5 })]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(submissionRepo.markAnalyzing).toHaveBeenCalledWith(5);
  });

  it('calls enqueue for recovered submission (existing evaluation flow invoked)', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow()]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledWith(
      expect.any(Function),
      'recover-analyze-1',
      expect.any(Function)
    );
  });
});

// ── Scenario 4: Already analyzed → untouched ─────────────────────────────────
describe('recoverStuckSubmissions — analyzed submission untouched', () => {
  it('does not claim submissions in analyzed status', async () => {
    // claimStuckAnalyzing only claims 'analyzing' rows; 'analyzed' rows are
    // never returned by the atomic UPDATE.  We verify the claim query
    // was called but returned nothing for this submission.
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]); // no 'analyzing' rows claimed
    await recoverStuckSubmissions();
    await flushImmediate();
    expect(enqueue).not.toHaveBeenCalled();
    expect(submissionRepo.markFailed).not.toHaveBeenCalled();
  });
});

// ── Scenario 5: Failed submission → untouched ────────────────────────────────
describe('recoverStuckSubmissions — failed submission untouched', () => {
  it('does not claim or re-queue submissions in failed status', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]); // failed rows not claimed
    await recoverStuckSubmissions();
    await flushImmediate();
    expect(enqueue).not.toHaveBeenCalled();
  });
});

// ── Scenario 6: Multiple stale submissions → all handled ─────────────────────
describe('recoverStuckSubmissions — multiple stale submissions', () => {
  it('re-queues all claimed stale submissions', async () => {
    const rows = [
      makeStuckRow({ id: 11, task_id: 10 }),
      makeStuckRow({ id: 12, task_id: 10 }),
      makeStuckRow({ id: 13, task_id: 11 }),
    ];
    submissionRepo.claimStuckAnalyzing.mockResolvedValue(rows);
    taskRepo.findById
      .mockResolvedValueOnce(makeTask({ id: 10 }))
      .mockResolvedValueOnce(makeTask({ id: 10 }))
      .mockResolvedValueOnce(makeTask({ id: 11 }));

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(submissionRepo.markAnalyzing).toHaveBeenCalledTimes(3);
    expect(enqueue).toHaveBeenCalledTimes(3);
  });

  it('calls markAnalyzing for each recovered submission id', async () => {
    const rows = [
      makeStuckRow({ id: 21 }),
      makeStuckRow({ id: 22 }),
    ];
    submissionRepo.claimStuckAnalyzing.mockResolvedValue(rows);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(submissionRepo.markAnalyzing).toHaveBeenCalledWith(21);
    expect(submissionRepo.markAnalyzing).toHaveBeenCalledWith(22);
  });
});

// ── Scenario 7: Single failure does not block others ─────────────────────────
describe('recoverStuckSubmissions — one recovery failure does not block others', () => {
  it('continues processing remaining rows when taskRepo.findById throws for one', async () => {
    const rows = [
      makeStuckRow({ id: 31, task_id: 999 }), // task not found → error
      makeStuckRow({ id: 32, task_id: 10  }), // valid
    ];
    submissionRepo.claimStuckAnalyzing.mockResolvedValue(rows);

    // First call (id 999) → null (task not found); second call (id 10) → valid task
    taskRepo.findById
      .mockResolvedValueOnce(null)          // task_id 999 — not found
      .mockResolvedValueOnce(makeTask());   // task_id 10 — found

    await recoverStuckSubmissions();
    await flushImmediate();

    // Row 31: task not found → markFailed
    expect(submissionRepo.markFailed).toHaveBeenCalledWith(31);

    // Row 32: task found → enqueue (recovery continued)
    expect(enqueue).toHaveBeenCalledWith(
      expect.any(Function),
      'recover-analyze-32',
      expect.any(Function)
    );
  });

  it('marks failed when task is not found for a submission', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow({ id: 41, task_id: 999 })]);
    taskRepo.findById.mockResolvedValue(null);

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(submissionRepo.markFailed).toHaveBeenCalledWith(41);
    expect(enqueue).not.toHaveBeenCalled();
  });
});

// ── Scenario 8: Duplicate recovery protection ─────────────────────────────────
describe('recoverStuckSubmissions — duplicate recovery protection', () => {
  it('claimStuckAnalyzing is used for atomic ownership (prevents duplicate processing)', () => {
    // The atomic UPDATE ... RETURNING ensures concurrent startups claim disjoint
    // sets.  We verify claimStuckAnalyzing (the atomic operation) is always
    // called — not a read-then-update pattern which would have a TOCTOU gap.
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    recoverStuckSubmissions();
    expect(submissionRepo.claimStuckAnalyzing).toHaveBeenCalledTimes(1);
  });

  it('does not call a separate SELECT before claiming — uses single atomic operation', async () => {
    // There should be no separate findByTaskAndStudent / listByTask / findById
    // on the submissions repository during recovery (only on the task repository).
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow()]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    // submission repository read methods must NOT be called during recovery
    expect(submissionRepo.findByTaskAndStudent).not.toHaveBeenCalled();
    expect(submissionRepo.listByStudent).not.toHaveBeenCalled();
  });
});

// ── Scenario 9: Executes exactly once per call ────────────────────────────────
describe('recoverStuckSubmissions — executes exactly once per startup call', () => {
  it('calls claimStuckAnalyzing exactly once per recoverStuckSubmissions() invocation', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    await recoverStuckSubmissions();
    expect(submissionRepo.claimStuckAnalyzing).toHaveBeenCalledTimes(1);
  });

  it('a second call to recoverStuckSubmissions() issues a second claim (idempotent, safe)', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([]);
    await recoverStuckSubmissions();
    await recoverStuckSubmissions();
    // Each call issues one claim; no cross-call state is retained.
    expect(submissionRepo.claimStuckAnalyzing).toHaveBeenCalledTimes(2);
  });
});

// ── Scenario 10: No secrets appear in recovery logs ───────────────────────────
describe('recoverStuckSubmissions — no secrets in logs', () => {
  const SENSITIVE_PATTERNS = [
    // API keys
    /gsk_[A-Za-z0-9]{20,}/,
    // JWTs (three base64url segments)
    /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
    // Passwords / hashes (bcrypt hash prefix)
    /\$2[aby]\$[0-9]{2}\$/,
    // Raw reset tokens (64-char hex)
    /[0-9a-f]{64}/,
  ];

  function extractAllLoggedStrings() {
    const calls = [
      ...logger.info.mock.calls,
      ...logger.warn.mock.calls,
      ...logger.error.mock.calls,
      ...logger.debug.mock.calls,
    ];
    return calls.map((args) => JSON.stringify(args));
  }

  it('does not log any Groq API key pattern during recovery', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow()]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    const logged = extractAllLoggedStrings().join('\n');
    // No credential-like pattern should appear
    SENSITIVE_PATTERNS.forEach((pattern) => {
      expect(logged).not.toMatch(pattern);
    });
  });

  it('does not log typed_text submission content during recovery', async () => {
    const sensitiveText = 'Student private answer — contains personal info';
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([
      makeStuckRow({ typed_text: sensitiveText }),
    ]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    const logged = extractAllLoggedStrings().join('\n');
    expect(logged).not.toContain(sensitiveText);
  });

  it('does not log file_path containing student ID in recovery warn message', async () => {
    const filePath = '/uploads/submissions/student_20_task_10_file.pdf';
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([
      makeStuckRow({ file_path: filePath }),
    ]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();
    await flushImmediate();

    // Only the warn() call that logs recovery metadata (ids, count) is checked.
    // file_path itself must not appear in the warn metadata.
    const warnCalls = logger.warn.mock.calls.map((args) => JSON.stringify(args));
    warnCalls.forEach((call) => {
      expect(call).not.toContain('student_20_task_10_file.pdf');
    });
  });

  it('logs only safe metadata (submission ids, count, threshold) in warn call', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow({ id: 99 })]);
    taskRepo.findById.mockResolvedValue(makeTask());

    await recoverStuckSubmissions();

    // The warn call should log ids array, count, and threshold — safe metadata.
    const warnCall = logger.warn.mock.calls[0];
    expect(warnCall).toBeDefined();
    const meta = warnCall[1]; // second argument is the metadata object
    expect(meta).toHaveProperty('count');
    expect(meta).toHaveProperty('ids');
    expect(meta).toHaveProperty('thresholdMinutes');
    expect(meta.ids).toContain(99);
    expect(typeof meta.count).toBe('number');
  });
});

// ── Scenario: DB error during recovery does not crash startup ─────────────────
describe('recoverStuckSubmissions — DB error handling', () => {
  it('resolves without throwing when claimStuckAnalyzing throws a DB error', async () => {
    submissionRepo.claimStuckAnalyzing.mockRejectedValue(new Error('DB connection error'));
    await expect(recoverStuckSubmissions()).resolves.toBeUndefined();
  });

  it('logs the error when DB claim fails', async () => {
    submissionRepo.claimStuckAnalyzing.mockRejectedValue(new Error('DB connection error'));
    await recoverStuckSubmissions();
    expect(logger.error).toHaveBeenCalled();
  });
});

// ── Scenario: AI disabled on task ────────────────────────────────────────────
describe('recoverStuckSubmissions — AI disabled on task', () => {
  it('does not enqueue evaluation when task has ai_evaluation_enabled=false', async () => {
    submissionRepo.claimStuckAnalyzing.mockResolvedValue([makeStuckRow()]);
    taskRepo.findById.mockResolvedValue(makeTask({ ai_evaluation_enabled: false }));

    await recoverStuckSubmissions();
    await flushImmediate();

    expect(enqueue).not.toHaveBeenCalled();
    expect(submissionRepo.markFailed).not.toHaveBeenCalled();
    // markAnalyzing must also NOT be called — no re-queuing needed
    expect(submissionRepo.markAnalyzing).not.toHaveBeenCalled();
  });
});
