/**
 * 採点管理クラス
 * 採点プロセス全体を管理（ルールベース評価 → AI採点 → 最終評価）
 */

import databaseService from '../services/database.js';
import ruleBasedEvaluationService from '../services/ruleBasedEvaluation.js';
import aiService from '../services/aiService.js';
import { UIManager } from './UIManager.js';

export class GradingManager {
  constructor() {
    this.ui = new UIManager();
    this.problems = [];
    this.currentProblem = null;
    this.currentEvaluation = null;
    this.unsavedChanges = false;

    // 評価状態
    this.evaluationState = {
      ruleEvaluation: null,
      aiEvaluation: null,
      finalEvaluation: null
    };
  }

  /**
   * 初期化
   */
  async init() {
    await this.loadProblems();
    this.setupEventListeners();
    this.setupCollapsibleSections();
  }

  /**
   * イベントリスナー設定
   */
  setupEventListeners() {
    // 問題選択
    const problemSelect = document.getElementById('grading-problem-select');
    if (problemSelect) {
      problemSelect.addEventListener('change', (e) => {
        this.selectProblem(e.target.value);
      });
    }

    // 解答入力
    const studentAnswer = document.getElementById('student-answer');
    if (studentAnswer) {
      studentAnswer.addEventListener('input', (e) => {
        this.handleAnswerInput(e.target.value);
      });
    }

    // 採点実行ボタン
    const gradeBtn = document.getElementById('grade-answer-btn');
    if (gradeBtn) {
      gradeBtn.addEventListener('click', () => {
        this.executeGrading();
      });
    }

    // 解答クリアボタン
    const clearBtn = document.getElementById('clear-answer-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.clearAnswer();
      });
    }

    // 最終評価スコアボタン
    document.querySelectorAll('.score-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectFinalScore(e.target.dataset.score);
      });
    });

    // 評価保存ボタン
    const saveEvalBtn = document.getElementById('save-evaluation-btn');
    if (saveEvalBtn) {
      saveEvalBtn.addEventListener('click', () => {
        this.saveEvaluation();
      });
    }

    // 評価リセットボタン
    const resetEvalBtn = document.getElementById('reset-evaluation-btn');
    if (resetEvalBtn) {
      resetEvalBtn.addEventListener('click', () => {
        this.resetEvaluation();
      });
    }

    // 採点者ID入力
    const raterIdInput = document.getElementById('rater-id');
    if (raterIdInput) {
      raterIdInput.addEventListener('change', (e) => {
        this.updateRaterInfo(e.target.value);
      });
    }
  }

  /**
   * 折りたたみセクション設定
   */
  setupCollapsibleSections() {
    this.ui.setupCollapsibleSections();
  }

  /**
   * 問題データ読み込み
   */
  async loadProblems() {
    try {
      this.problems = await databaseService.getProblems();
      this.updateProblemSelector();
    } catch (error) {
      console.error('問題データ読み込みエラー:', error);
    }
  }

  /**
   * 問題セレクター更新
   */
  updateProblemSelector() {
    const select = document.getElementById('grading-problem-select');
    if (!select) return;

    select.innerHTML = '<option value="">問題を選択してください</option>';

    this.problems.forEach(problem => {
      const option = document.createElement('option');
      option.value = problem.id;
      option.textContent = `${problem.year} ${problem.question_group} ${problem.question_number}`;
      select.appendChild(option);
    });
  }

  /**
   * 問題選択
   */
  selectProblem(problemId) {
    if (!problemId) {
      this.currentProblem = null;
      this.showNoProblemSelected();
      return;
    }

    const problem = this.problems.find(p => p.id === parseInt(problemId));
    if (!problem) return;

    this.currentProblem = problem;
    this.resetEvaluation();
    this.displayProblemInfo(problem);
    this.showGradingForm();
  }

  /**
   * 問題未選択状態表示
   */
  showNoProblemSelected() {
    this.ui.toggleVisibility('no-problem-selected', true);
    this.ui.toggleVisibility('grading-form', false);
  }

  /**
   * 採点フォーム表示
   */
  showGradingForm() {
    this.ui.toggleVisibility('no-problem-selected', false);
    this.ui.toggleVisibility('grading-form', true);
  }

  /**
   * 問題情報表示
   */
  displayProblemInfo(problem) {
    // 基本情報
    this.ui.setText('problem-title',
      `${problem.year} ${problem.question_group} ${problem.question_number}`);

    const charLimit = problem.constraints?.char_limit || 40;
    this.ui.setText('char-limit', `${charLimit}文字`);

    // 問題詳細
    this.ui.setText('context-content .content-text', problem.context || '');
    this.ui.setText('prompt-content .content-text', problem.prompt || '');
    this.ui.setText('model-answer-content .content-text', problem.model_answer || '');
    this.ui.setText('intent-content .content-text', problem.intent || '');
  }

  /**
   * 解答入力処理
   */
  handleAnswerInput(answer) {
    this.updateCharacterCount(answer);
    this.checkAnswerLength(answer);
    this.enableGradingIfReady();
    this.unsavedChanges = true;

    // リアルタイムルール評価
    if (answer.trim().length > 0 && this.currentProblem) {
      this.performRuleEvaluation(answer);
    } else {
      this.hideRuleEvaluation();
    }
  }

  /**
   * 文字数カウント更新
   */
  updateCharacterCount(answer) {
    const charCount = document.getElementById('char-count');
    if (charCount) {
      charCount.textContent = `${answer.length}文字`;
    }
  }

  /**
   * 文字数制限チェック
   */
  checkAnswerLength(answer) {
    if (!this.currentProblem) return;

    const charLimit = this.currentProblem.constraints?.char_limit || 40;
    const warningElement = document.getElementById('char-limit-warning');

    if (answer.length > charLimit * 1.5) {
      // 150%超過で警告
      warningElement.textContent = `⚠️ 文字数が制限の150%を超えています (${charLimit}文字制限)`;
      warningElement.style.display = 'inline';
    } else if (answer.length > charLimit) {
      // 100%超過で注意
      warningElement.textContent = `⚠️ 文字数制限を超えています (${charLimit}文字制限)`;
      warningElement.style.display = 'inline';
    } else {
      warningElement.style.display = 'none';
    }
  }

  /**
   * 採点ボタン有効化判定
   */
  enableGradingIfReady() {
    const gradeBtn = document.getElementById('grade-answer-btn');
    const studentAnswer = document.getElementById('student-answer');

    if (gradeBtn && studentAnswer) {
      const hasAnswer = studentAnswer.value.trim().length > 0;
      const hasProblem = this.currentProblem !== null;

      gradeBtn.disabled = !(hasAnswer && hasProblem);
    }
  }

  /**
   * ルールベース評価実行
   */
  performRuleEvaluation(answer) {
    if (!this.currentProblem || !answer.trim()) return;

    try {
      const result = ruleBasedEvaluationService.evaluate(answer, this.currentProblem);
      this.evaluationState.ruleEvaluation = result;

      if (result.ruleTriggered) {
        this.displayRuleEvaluation(result);
      } else {
        this.hideRuleEvaluation();
      }

    } catch (error) {
      console.error('ルール評価エラー:', error);
    }
  }

  /**
   * ルール評価結果表示
   */
  displayRuleEvaluation(result) {
    const container = document.getElementById('rule-evaluation');
    const details = document.getElementById('rule-details');

    if (!container || !details) return;

    const summary = ruleBasedEvaluationService.getSummary(result);

    let html = `
      <div class="rule-result">
        <div class="score-display">
          <label>事前評価:</label>
          <span class="score ${this.getScoreClass(result.score)}">${result.score}</span>
        </div>
        <div class="reason-display">
          <label>理由:</label>
          <div class="reason-text">${this.ui.escapeHtml(result.reason)}</div>
        </div>
    `;

    if (summary.warnings.length > 0) {
      html += `
        <div class="warnings">
          <label>警告:</label>
          <ul>
            ${summary.warnings.map(w => `<li>${this.ui.escapeHtml(w)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    if (summary.recommendations.length > 0) {
      html += `
        <div class="recommendations">
          <label>推奨:</label>
          <ul>
            ${summary.recommendations.map(r => `<li>${this.ui.escapeHtml(r)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    html += '</div>';

    details.innerHTML = html;
    container.style.display = 'block';
  }

  /**
   * ルール評価非表示
   */
  hideRuleEvaluation() {
    const container = document.getElementById('rule-evaluation');
    if (container) {
      container.style.display = 'none';
    }
  }

  /**
   * AI採点実行
   */
  async executeGrading() {
    const studentAnswer = document.getElementById('student-answer')?.value?.trim();
    if (!studentAnswer || !this.currentProblem) return;

    const raterInfo = this.getRaterInfo();

    try {
      this.showGradingProgress();

      // ルールベース評価を再実行
      const ruleResult = ruleBasedEvaluationService.evaluate(studentAnswer, this.currentProblem);
      this.evaluationState.ruleEvaluation = ruleResult;

      let aiResult = null;

      // ルールで確定しない場合のみAI採点実行
      if (!ruleResult.ruleTriggered) {
        const progressNotification = window.app?.notifications?.progress(
          'AI採点実行中',
          'AIが解答を評価しています...',
          0
        );

        try {
          progressNotification?.update(30, '解答を分析中...');

          aiResult = await aiService.gradeAnswerWithRetry(
            this.currentProblem,
            studentAnswer,
            { raterInfo }
          );

          progressNotification?.update(100, '評価完了');
          progressNotification?.complete('AI採点が完了しました');

        } catch (aiError) {
          progressNotification?.error('AI採点でエラーが発生しました');
          throw aiError;
        }
      }

      this.evaluationState.aiEvaluation = aiResult;

      // 結果表示
      this.displayEvaluationResults(ruleResult, aiResult);
      this.hideGradingProgress();

    } catch (error) {
      console.error('採点実行エラー:', error);
      this.hideGradingProgress();
      window.app?.notifications?.error('採点エラー', error.message);
    }
  }

  /**
   * 採点進行状況表示
   */
  showGradingProgress() {
    const gradeBtn = document.getElementById('grade-answer-btn');
    if (gradeBtn) {
      gradeBtn.disabled = true;
      gradeBtn.innerHTML = '🤖 採点中...';
    }
  }

  /**
   * 採点進行状況非表示
   */
  hideGradingProgress() {
    const gradeBtn = document.getElementById('grade-answer-btn');
    if (gradeBtn) {
      gradeBtn.disabled = false;
      gradeBtn.innerHTML = '🤖 AI採点を実行';
    }
  }

  /**
   * 評価結果表示
   */
  displayEvaluationResults(ruleResult, aiResult) {
    // AI評価結果表示
    if (aiResult && aiResult.success) {
      this.displayAIEvaluation(aiResult);
    }

    // 最終評価フォーム表示
    this.showFinalEvaluationForm(ruleResult, aiResult);
  }

  /**
   * AI評価結果表示
   */
  displayAIEvaluation(aiResult) {
    const container = document.getElementById('ai-evaluation');
    if (!container) return;

    const response = aiResult.aiResponse;
    const metadata = aiResult.metadata;

    // スコア表示
    const scoreElement = document.getElementById('ai-score');
    if (scoreElement) {
      scoreElement.textContent = response.score;
      scoreElement.className = `score ${this.getScoreClass(response.score)}`;
    }

    // 理由表示
    this.ui.setText('ai-reason', response.reason);

    // フィードバック表示
    this.displayFeedback('positive-points', response.feedback.positive_points);
    this.displayFeedback('negative-points', response.feedback.negative_points);

    // メタデータ表示
    this.ui.setText('response-time', metadata.latency || 0);
    this.ui.setText('token-usage',
      `${metadata.tokenUsage?.total || 0} (入力: ${metadata.tokenUsage?.prompt || 0}, 出力: ${metadata.tokenUsage?.completion || 0})`);

    const validationStatus = document.getElementById('validation-status');
    if (validationStatus) {
      const jsonValid = aiResult.validation?.jsonValid;
      const schemaValid = aiResult.validation?.schemaValid;

      if (jsonValid && schemaValid) {
        validationStatus.textContent = '✅ 正常';
        validationStatus.className = 'metadata-item status-success';
      } else {
        validationStatus.textContent = '⚠️ 要確認';
        validationStatus.className = 'metadata-item status-warning';
      }
    }

    container.style.display = 'block';
  }

  /**
   * フィードバック表示
   */
  displayFeedback(elementId, points) {
    const element = document.getElementById(elementId);
    if (!element) return;

    element.innerHTML = '';

    if (points && points.length > 0) {
      points.forEach(point => {
        const li = document.createElement('li');
        li.textContent = point;
        element.appendChild(li);
      });
    } else {
      const li = document.createElement('li');
      li.textContent = 'なし';
      li.style.opacity = '0.5';
      element.appendChild(li);
    }
  }

  /**
   * 最終評価フォーム表示
   */
  showFinalEvaluationForm(ruleResult, aiResult) {
    const container = document.getElementById('final-evaluation');
    if (!container) return;

    // デフォルト値設定
    let defaultScore = null;

    if (ruleResult.ruleTriggered) {
      defaultScore = ruleResult.score;
    } else if (aiResult && aiResult.success) {
      defaultScore = aiResult.aiResponse.score;
    }

    // スコアボタンの状態リセット
    document.querySelectorAll('.score-btn').forEach(btn => {
      btn.classList.remove('selected');
      if (btn.dataset.score === defaultScore) {
        btn.classList.add('selected');
      }
    });

    this.evaluationState.finalEvaluation = {
      score: defaultScore,
      comment: '',
      isOverride: false
    };

    container.style.display = 'block';
    this.updateSaveButtonState();
  }

  /**
   * 最終評価スコア選択
   */
  selectFinalScore(score) {
    // ボタンの選択状態更新
    document.querySelectorAll('.score-btn').forEach(btn => {
      btn.classList.remove('selected');
      if (btn.dataset.score === score) {
        btn.classList.add('selected');
      }
    });

    // 評価状態更新
    if (this.evaluationState.finalEvaluation) {
      const originalScore = this.getOriginalScore();
      this.evaluationState.finalEvaluation.score = score;
      this.evaluationState.finalEvaluation.isOverride = (score !== originalScore);
    }

    this.updateSaveButtonState();
    this.unsavedChanges = true;
  }

  /**
   * 元の評価スコア取得
   */
  getOriginalScore() {
    if (this.evaluationState.ruleEvaluation?.ruleTriggered) {
      return this.evaluationState.ruleEvaluation.score;
    } else if (this.evaluationState.aiEvaluation?.success) {
      return this.evaluationState.aiEvaluation.aiResponse.score;
    }
    return null;
  }

  /**
   * 保存ボタン状態更新
   */
  updateSaveButtonState() {
    const saveBtn = document.getElementById('save-evaluation-btn');
    const commentInput = document.getElementById('final-comment');

    if (!saveBtn || !this.evaluationState.finalEvaluation) return;

    const hasScore = this.evaluationState.finalEvaluation.score !== null;
    const needsComment = this.evaluationState.finalEvaluation.isOverride;
    const hasComment = commentInput?.value?.trim().length > 0;

    saveBtn.disabled = !hasScore || (needsComment && !hasComment);

    // コメント必須の場合の表示更新
    if (commentInput) {
      const label = document.querySelector('label[for="final-comment"]');
      if (label) {
        if (needsComment) {
          label.style.color = 'var(--danger-color)';
          commentInput.required = true;
        } else {
          label.style.color = '';
          commentInput.required = false;
        }
      }
    }
  }

  /**
   * 評価保存
   */
  async saveEvaluation() {
    if (!this.currentProblem || !this.evaluationState.finalEvaluation) return;

    const studentAnswer = document.getElementById('student-answer')?.value?.trim();
    const finalComment = document.getElementById('final-comment')?.value?.trim();
    const raterInfo = this.getRaterInfo();

    try {
      // 履歴データ構築
      const historyData = {
        problem_id: this.currentProblem.id,
        student_answer: studentAnswer,
        ai_score: this.evaluationState.aiEvaluation?.success
          ? this.evaluationState.aiEvaluation.aiResponse.score
          : '',
        ai_reason: this.evaluationState.aiEvaluation?.success
          ? this.evaluationState.aiEvaluation.aiResponse.reason
          : '',
        ai_feedback: this.evaluationState.aiEvaluation?.success
          ? this.evaluationState.aiEvaluation.aiResponse.feedback
          : { positive_points: [], negative_points: [] },
        final_score: this.evaluationState.finalEvaluation.score,
        final_comment: finalComment,
        rule_override: this.evaluationState.ruleEvaluation?.ruleTriggered || false,
        json_valid: this.evaluationState.aiEvaluation?.validation?.jsonValid !== false,
        llm_params: this.evaluationState.aiEvaluation?.metadata?.model ? {
          model: this.evaluationState.aiEvaluation.metadata.model,
          temperature: 0.1,
          max_tokens: 2000
        } : {},
        latency_ms: this.evaluationState.aiEvaluation?.metadata?.latency || 0,
        token_usage: this.evaluationState.aiEvaluation?.metadata?.tokenUsage || {},
        rater_id: raterInfo || ''
      };

      const savedId = await databaseService.saveHistory(historyData);

      window.app?.notifications?.success(
        '評価保存完了',
        `採点結果が保存されました (ID: ${savedId})`
      );

      this.unsavedChanges = false;
      this.resetForNextEvaluation();

    } catch (error) {
      console.error('評価保存エラー:', error);
      window.app?.notifications?.error('保存エラー', error.message);
    }
  }

  /**
   * 評価リセット
   */
  resetEvaluation() {
    // フォームリセット
    const studentAnswer = document.getElementById('student-answer');
    if (studentAnswer) {
      studentAnswer.value = '';
    }

    const finalComment = document.getElementById('final-comment');
    if (finalComment) {
      finalComment.value = '';
    }

    // 評価状態リセット
    this.evaluationState = {
      ruleEvaluation: null,
      aiEvaluation: null,
      finalEvaluation: null
    };

    // UI非表示
    this.ui.toggleVisibility('rule-evaluation', false);
    this.ui.toggleVisibility('ai-evaluation', false);
    this.ui.toggleVisibility('final-evaluation', false);

    // ボタン状態リセット
    document.querySelectorAll('.score-btn').forEach(btn => {
      btn.classList.remove('selected');
    });

    this.updateCharacterCount('');
    this.enableGradingIfReady();
    this.unsavedChanges = false;
  }

  /**
   * 次の評価用にリセット
   */
  resetForNextEvaluation() {
    this.resetEvaluation();

    // 解答入力フィールドにフォーカス
    const studentAnswer = document.getElementById('student-answer');
    if (studentAnswer) {
      studentAnswer.focus();
    }
  }

  /**
   * 解答クリア
   */
  clearAnswer() {
    if (this.unsavedChanges) {
      const confirmed = window.confirm('未保存の変更があります。解答をクリアしますか？');
      if (!confirmed) return;
    }

    this.resetEvaluation();
  }

  /**
   * 採点者情報取得
   */
  getRaterInfo() {
    const raterIdInput = document.getElementById('rater-id');
    return raterIdInput?.value?.trim() || null;
  }

  /**
   * 採点者情報更新
   */
  updateRaterInfo(raterInfo) {
    // アプリレベルで採点者情報を更新
    if (window.app?.updateRaterInfo) {
      window.app.updateRaterInfo(raterInfo);
    }
  }

  /**
   * スコアCSSクラス取得
   */
  getScoreClass(score) {
    switch (score) {
      case '〇': return 'excellent';
      case '△': return 'good';
      case '✕': return 'poor';
      default: return '';
    }
  }

  /**
   * 表示更新
   */
  async refresh() {
    await this.loadProblems();
    this.enableGradingIfReady();
  }

  /**
   * 未保存変更確認
   */
  hasUnsavedChanges() {
    return this.unsavedChanges;
  }

  /**
   * 現在の評価保存
   */
  async saveCurrentEvaluation() {
    if (this.evaluationState.finalEvaluation && this.unsavedChanges) {
      await this.saveEvaluation();
    }
  }

  /**
   * 採点統計取得
   */
  getGradingStats() {
    return {
      currentProblem: this.currentProblem?.id || null,
      hasUnsavedChanges: this.unsavedChanges,
      evaluationState: this.evaluationState
    };
  }
}