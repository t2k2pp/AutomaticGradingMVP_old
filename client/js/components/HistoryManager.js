/**
 * 履歴管理クラス
 * 採点履歴の表示、フィルタリング、エクスポート機能を管理
 */

import databaseService from '../services/database.js';
import { UIManager } from './UIManager.js';

export class HistoryManager {
  constructor() {
    this.ui = new UIManager();
    this.histories = [];
    this.filteredHistories = [];
    this.problems = [];
    this.currentFilters = {};
    this.statistics = null;
  }

  /**
   * 初期化
   */
  async init() {
    this.setupEventListeners();
    await this.loadData();
  }

  /**
   * イベントリスナー設定
   */
  setupEventListeners() {
    // エクスポートボタン
    const exportCsvBtn = document.getElementById('export-csv-btn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        this.exportData('csv');
      });
    }

    const exportJsonBtn = document.getElementById('export-json-btn');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        this.exportData('json');
      });
    }

    // 履歴削除ボタン
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener('click', () => {
        this.clearHistory();
      });
    }

    // フィルター
    this.setupFilters();

    // フィルタークリア
    const clearFiltersBtn = document.getElementById('clear-history-filters-btn');
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', () => {
        this.clearFilters();
      });
    }
  }

  /**
   * フィルター設定
   */
  setupFilters() {
    const filterSelects = document.querySelectorAll('#history-page .filters select');

    filterSelects.forEach(select => {
      select.addEventListener('change', () => {
        this.applyFilters();
      });
    });
  }

  /**
   * データ読み込み
   */
  async loadData() {
    try {
      this.showLoading('履歴データを読み込み中...');

      // 並行してデータ取得
      const [histories, problems, stats] = await Promise.all([
        databaseService.getHistories(),
        databaseService.getProblems(),
        databaseService.getStatistics()
      ]);

      this.histories = histories;
      this.problems = problems;
      this.statistics = stats;

      this.applyFilters();
      this.updateStatistics();

      this.hideLoading();

    } catch (error) {
      console.error('履歴データ読み込みエラー:', error);
      this.hideLoading();
      window.app?.notifications?.error('読み込みエラー', error.message);
    }
  }

  /**
   * フィルター適用
   */
  applyFilters() {
    const scoreFilter = document.getElementById('history-filter-score')?.value;
    const finalFilter = document.getElementById('history-filter-final')?.value;
    const ruleFilter = document.getElementById('history-filter-rule')?.value;

    this.currentFilters = {
      ai_score: scoreFilter,
      final_score: finalFilter,
      rule_override: ruleFilter
    };

    this.filteredHistories = this.histories.filter(history => {
      return (!scoreFilter || history.ai_score === scoreFilter) &&
             (!finalFilter || history.final_score === finalFilter) &&
             (!ruleFilter || String(history.rule_override) === ruleFilter);
    });

    this.renderHistories();
  }

  /**
   * フィルタークリア
   */
  clearFilters() {
    document.getElementById('history-filter-score').value = '';
    document.getElementById('history-filter-final').value = '';
    document.getElementById('history-filter-rule').value = '';

    this.currentFilters = {};
    this.filteredHistories = [...this.histories];
    this.renderHistories();
  }

  /**
   * 統計情報更新
   */
  updateStatistics() {
    const statsContainer = document.getElementById('history-stats');
    if (!statsContainer) return;

    const stats = this.statistics;

    const statsCards = [
      {
        label: '総採点数',
        value: stats.total_count,
        icon: '📊'
      },
      {
        label: 'AI一致率',
        value: `${stats.ai_agreement}%`,
        icon: '🤖'
      },
      {
        label: '〇評価',
        value: stats.score_distribution['〇'] || 0,
        icon: '✅'
      },
      {
        label: '△評価',
        value: stats.score_distribution['△'] || 0,
        icon: '⚠️'
      },
      {
        label: '✕評価',
        value: stats.score_distribution['✕'] || 0,
        icon: '❌'
      },
      {
        label: 'ルール適用',
        value: stats.rule_override_count,
        icon: '📋'
      },
      {
        label: 'JSON エラー',
        value: stats.json_error_count,
        icon: '🔧'
      },
      {
        label: '平均応答時間',
        value: `${stats.average_latency}ms`,
        icon: '⏱️'
      }
    ];

    statsContainer.innerHTML = statsCards.map(stat => `
      <div class="stat-card">
        <div class="stat-icon">${stat.icon}</div>
        <div class="stat-value">${stat.value}</div>
        <div class="stat-label">${stat.label}</div>
      </div>
    `).join('');
  }

  /**
   * 履歴表示
   */
  renderHistories() {
    const historyList = document.getElementById('history-list');
    if (!historyList) return;

    if (this.filteredHistories.length === 0) {
      historyList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📊</div>
          <h3>履歴が見つかりません</h3>
          <p>フィルターを調整するか、採点を実行してください。</p>
        </div>
      `;
      return;
    }

    // 日付順（新しい順）でソート
    const sortedHistories = [...this.filteredHistories].sort((a, b) =>
      new Date(b.timestamp) - new Date(a.timestamp)
    );

    historyList.innerHTML = sortedHistories.map(history =>
      this.createHistoryItem(history)
    ).join('');

    // 履歴アイテムのイベントリスナー設定
    this.setupHistoryItemEvents();
  }

  /**
   * 履歴アイテム作成
   */
  createHistoryItem(history) {
    const problem = this.problems.find(p => p.id === history.problem_id);
    const problemTitle = problem
      ? `${problem.year} ${problem.question_group} ${problem.question_number}`
      : `問題ID: ${history.problem_id}`;

    const timestamp = new Date(history.timestamp).toLocaleString('ja-JP');

    // AI評価と最終評価の一致/不一致
    const isAgreement = history.ai_score === history.final_score;
    const agreementClass = isAgreement ? 'agreement' : 'disagreement';
    const agreementIcon = isAgreement ? '✅' : '⚠️';

    // ルール適用の表示
    const ruleIcon = history.rule_override ? '📋' : '';
    const jsonIcon = !history.json_valid ? '🔧' : '';

    return `
      <div class="history-item" data-id="${history.id}">
        <div class="history-header">
          <div class="history-title">
            <strong>${this.ui.escapeHtml(problemTitle)}</strong>
          </div>
          <div class="history-meta">
            <span>${timestamp}</span>
            ${history.rater_id ? `<span>採点者: ${this.ui.escapeHtml(history.rater_id)}</span>` : ''}
            <span>応答時間: ${history.latency_ms}ms</span>
          </div>
          <div class="history-scores">
            <div class="score-comparison ${agreementClass}">
              <span class="score-label">AI:</span>
              <span class="score ${this.getScoreClass(history.ai_score)}">${history.ai_score || '-'}</span>
              <span class="agreement-icon">${agreementIcon}</span>
              <span class="score-label">最終:</span>
              <span class="score ${this.getScoreClass(history.final_score)}">${history.final_score}</span>
            </div>
            <div class="history-flags">
              ${ruleIcon} ${jsonIcon}
            </div>
          </div>
        </div>
        <div class="history-content" style="display: none;">
          <div class="history-sections">
            <div class="history-section">
              <h4>受験者解答</h4>
              <div class="history-answer">
                <div class="answer-text" data-full-text="${this.ui.escapeHtml(history.student_answer)}">
                  ${this.truncateText(history.student_answer, 200)}
                </div>
                ${history.student_answer.length > 200 ? '<button class="expand-btn">全文表示</button>' : ''}
              </div>
            </div>

            ${history.ai_reason ? `
              <div class="history-section">
                <h4>AI評価理由</h4>
                <div class="ai-reason">${this.ui.escapeHtml(history.ai_reason)}</div>
              </div>
            ` : ''}

            ${history.ai_feedback && (history.ai_feedback.positive_points?.length > 0 || history.ai_feedback.negative_points?.length > 0) ? `
              <div class="history-section">
                <h4>AI フィードバック</h4>
                <div class="feedback-grid">
                  <div class="feedback-positive">
                    <strong>良い点:</strong>
                    <ul>
                      ${(history.ai_feedback.positive_points || []).map(point =>
                        `<li>${this.ui.escapeHtml(point)}</li>`
                      ).join('')}
                    </ul>
                  </div>
                  <div class="feedback-negative">
                    <strong>改善点:</strong>
                    <ul>
                      ${(history.ai_feedback.negative_points || []).map(point =>
                        `<li>${this.ui.escapeHtml(point)}</li>`
                      ).join('')}
                    </ul>
                  </div>
                </div>
              </div>
            ` : ''}

            ${history.final_comment ? `
              <div class="history-section">
                <h4>最終コメント</h4>
                <div class="final-comment">${this.ui.escapeHtml(history.final_comment)}</div>
              </div>
            ` : ''}

            <div class="history-section">
              <h4>メタデータ</h4>
              <div class="metadata-grid">
                <div class="metadata-item">
                  <label>ルール適用:</label>
                  <span>${history.rule_override ? 'あり' : 'なし'}</span>
                </div>
                <div class="metadata-item">
                  <label>JSON 有効:</label>
                  <span>${history.json_valid ? 'はい' : 'いいえ'}</span>
                </div>
                <div class="metadata-item">
                  <label>トークン使用:</label>
                  <span>${history.token_usage?.total || 0}</span>
                </div>
                <div class="metadata-item">
                  <label>数値スコア:</label>
                  <span>${history.score_numeric}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="history-actions">
            <button class="btn btn-sm btn-secondary copy-history" data-id="${history.id}">
              📋 コピー
            </button>
            <button class="btn btn-sm btn-secondary regrade-history" data-id="${history.id}">
              🔄 再採点
            </button>
            <button class="btn btn-sm btn-danger delete-history" data-id="${history.id}">
              🗑️ 削除
            </button>
          </div>
        </div>
        <button class="history-toggle" data-id="${history.id}">
          <span class="toggle-text">詳細表示</span>
          <span class="toggle-icon">▼</span>
        </button>
      </div>
    `;
  }

  /**
   * 履歴アイテムイベント設定
   */
  setupHistoryItemEvents() {
    // 詳細表示切り替え
    document.querySelectorAll('.history-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const historyId = btn.dataset.id;
        this.toggleHistoryDetails(historyId);
      });
    });

    // 全文表示ボタン
    document.querySelectorAll('.expand-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const answerElement = e.target.previousElementSibling;
        const fullText = answerElement.dataset.fullText;

        answerElement.textContent = fullText;
        e.target.style.display = 'none';
      });
    });

    // アクションボタン
    document.querySelectorAll('.copy-history').forEach(btn => {
      btn.addEventListener('click', () => {
        const historyId = parseInt(btn.dataset.id);
        this.copyHistory(historyId);
      });
    });

    document.querySelectorAll('.regrade-history').forEach(btn => {
      btn.addEventListener('click', () => {
        const historyId = parseInt(btn.dataset.id);
        this.regradeHistory(historyId);
      });
    });

    document.querySelectorAll('.delete-history').forEach(btn => {
      btn.addEventListener('click', () => {
        const historyId = parseInt(btn.dataset.id);
        this.deleteHistory(historyId);
      });
    });
  }

  /**
   * 履歴詳細表示切り替え
   */
  toggleHistoryDetails(historyId) {
    const historyItem = document.querySelector(`[data-id="${historyId}"]`);
    if (!historyItem) return;

    const content = historyItem.querySelector('.history-content');
    const toggleBtn = historyItem.querySelector('.history-toggle');
    const toggleText = toggleBtn.querySelector('.toggle-text');
    const toggleIcon = toggleBtn.querySelector('.toggle-icon');

    if (content.style.display === 'none') {
      content.style.display = 'block';
      toggleText.textContent = '詳細非表示';
      toggleIcon.textContent = '▲';
    } else {
      content.style.display = 'none';
      toggleText.textContent = '詳細表示';
      toggleIcon.textContent = '▼';
    }
  }

  /**
   * 履歴コピー
   */
  async copyHistory(historyId) {
    const history = this.histories.find(h => h.id === historyId);
    if (!history) return;

    const problem = this.problems.find(p => p.id === history.problem_id);

    const copyData = {
      problem: problem ? {
        title: `${problem.year} ${problem.question_group} ${problem.question_number}`,
        context: problem.context,
        prompt: problem.prompt,
        model_answer: problem.model_answer,
        intent: problem.intent
      } : null,
      student_answer: history.student_answer,
      ai_evaluation: {
        score: history.ai_score,
        reason: history.ai_reason,
        feedback: history.ai_feedback
      },
      final_evaluation: {
        score: history.final_score,
        comment: history.final_comment
      },
      metadata: {
        timestamp: history.timestamp,
        rater_id: history.rater_id,
        rule_override: history.rule_override,
        latency_ms: history.latency_ms,
        token_usage: history.token_usage
      }
    };

    try {
      const success = await this.ui.copyToClipboard(JSON.stringify(copyData, null, 2));

      if (success) {
        window.app?.notifications?.success('コピー完了', '履歴データをクリップボードにコピーしました');
      } else {
        window.app?.notifications?.error('コピー失敗', 'クリップボードにアクセスできませんでした');
      }

    } catch (error) {
      console.error('履歴コピーエラー:', error);
      window.app?.notifications?.error('コピーエラー', error.message);
    }
  }

  /**
   * 再採点
   */
  regradeHistory(historyId) {
    const history = this.histories.find(h => h.id === historyId);
    if (!history) return;

    // 採点ページに移動して解答を設定
    const navBtn = document.querySelector('[data-page="grading"]');
    if (navBtn) {
      navBtn.click();

      setTimeout(() => {
        // 問題選択
        const problemSelect = document.getElementById('grading-problem-select');
        if (problemSelect) {
          problemSelect.value = history.problem_id;
          problemSelect.dispatchEvent(new Event('change'));
        }

        // 解答設定
        setTimeout(() => {
          const studentAnswer = document.getElementById('student-answer');
          if (studentAnswer) {
            studentAnswer.value = history.student_answer;
            studentAnswer.dispatchEvent(new Event('input'));
          }

          const raterIdInput = document.getElementById('rater-id');
          if (raterIdInput) {
            raterIdInput.value = history.rater_id || '';
          }
        }, 200);
      }, 100);
    }
  }

  /**
   * 履歴削除
   */
  async deleteHistory(historyId) {
    const confirmed = await this.ui.showConfirm(
      '履歴削除確認',
      'この採点履歴を削除しますか？\n\nこの操作は取り消せません。',
      { confirmText: '削除', cancelText: 'キャンセル', type: 'warning' }
    );

    if (!confirmed) return;

    try {
      // データベースから削除（実装要）
      // await databaseService.deleteHistory(historyId);

      // ローカルデータから削除
      this.histories = this.histories.filter(h => h.id !== historyId);
      this.applyFilters();

      // 統計更新
      this.statistics = await databaseService.getStatistics();
      this.updateStatistics();

      window.app?.notifications?.success('削除完了', '履歴が削除されました');

    } catch (error) {
      console.error('履歴削除エラー:', error);
      window.app?.notifications?.error('削除エラー', error.message);
    }
  }

  /**
   * 全履歴削除
   */
  async clearHistory() {
    const confirmed = await this.ui.showConfirm(
      '全履歴削除確認',
      '全ての採点履歴を削除しますか？\n\nこの操作は取り消せません。',
      { confirmText: '全削除', cancelText: 'キャンセル', type: 'warning' }
    );

    if (!confirmed) return;

    try {
      await databaseService.clearDatabase();

      this.histories = [];
      this.filteredHistories = [];
      this.statistics = {
        total_count: 0,
        ai_agreement: 0,
        score_distribution: { '〇': 0, '△': 0, '✕': 0 },
        rule_override_count: 0,
        json_error_count: 0,
        average_latency: 0
      };

      this.renderHistories();
      this.updateStatistics();

      window.app?.notifications?.success('削除完了', '全ての履歴が削除されました');

    } catch (error) {
      console.error('全履歴削除エラー:', error);
      window.app?.notifications?.error('削除エラー', error.message);
    }
  }

  /**
   * データエクスポート
   */
  async exportData(format) {
    try {
      const anonymizeConfirmed = await this.ui.showConfirm(
        'エクスポート設定',
        '個人情報を匿名化してエクスポートしますか？',
        { confirmText: '匿名化する', cancelText: 'そのまま' }
      );

      this.showLoading(`${format.toUpperCase()}データを生成中...`);

      const exportData = await databaseService.exportData(format, anonymizeConfirmed);

      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `ipa_pm_grading_history_${timestamp}.${format}`;

      const mimeType = format === 'csv' ? 'text/csv' : 'application/json';
      this.ui.downloadFile(exportData, filename, mimeType);

      this.hideLoading();

      window.app?.notifications?.success(
        'エクスポート完了',
        `履歴データを ${filename} として保存しました`
      );

    } catch (error) {
      console.error('エクスポートエラー:', error);
      this.hideLoading();
      window.app?.notifications?.error('エクスポートエラー', error.message);
    }
  }

  /**
   * テキスト切り詰め
   */
  truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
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
   * ローディング表示
   */
  showLoading(message) {
    if (window.app?.showLoading) {
      window.app.showLoading(message);
    }
  }

  /**
   * ローディング非表示
   */
  hideLoading() {
    if (window.app?.hideLoading) {
      window.app.hideLoading();
    }
  }

  /**
   * 表示更新
   */
  async refresh() {
    await this.loadData();
  }

  /**
   * 履歴データ取得
   */
  getHistories() {
    return this.histories;
  }

  /**
   * フィルター済み履歴データ取得
   */
  getFilteredHistories() {
    return this.filteredHistories;
  }

  /**
   * 統計情報取得
   */
  getStatistics() {
    return this.statistics;
  }
}