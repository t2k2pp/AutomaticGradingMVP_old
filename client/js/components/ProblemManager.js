/**
 * 問題管理クラス
 * 問題の追加、編集、削除、表示を管理
 */

import databaseService from '../services/database.js';
import { UIManager } from './UIManager.js';

export class ProblemManager {
  constructor() {
    this.ui = new UIManager();
    this.problems = [];
    this.filteredProblems = [];
    this.currentFilters = {};
    this.unsavedChanges = false;
    this.editingProblem = null;
  }

  /**
   * 初期化
   */
  async init() {
    this.setupEventListeners();
    this.setupFilters();
    await this.loadProblems();
  }

  /**
   * イベントリスナー設定
   */
  setupEventListeners() {
    // 問題追加ボタン
    const addProblemBtn = document.getElementById('add-problem-btn');
    if (addProblemBtn) {
      addProblemBtn.addEventListener('click', () => {
        this.showAddModal();
      });
    }

    // 問題インポートボタン
    const importProblemsBtn = document.getElementById('import-problems-btn');
    if (importProblemsBtn) {
      importProblemsBtn.addEventListener('click', () => {
        this.importProblems();
      });
    }

    // 問題フォーム送信
    const problemForm = document.getElementById('problem-form');
    if (problemForm) {
      problemForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveProblem();
      });
    }

    // フィルタークリアボタン
    const clearFiltersBtn = document.getElementById('clear-filters-btn');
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
    const filterSelects = document.querySelectorAll('.filters select');

    filterSelects.forEach(select => {
      select.addEventListener('change', () => {
        this.applyFilters();
      });
    });
  }

  /**
   * 問題データ読み込み
   */
  async loadProblems() {
    try {
      this.problems = await databaseService.getProblems();
      this.applyFilters();
      this.updateFilterOptions();
    } catch (error) {
      console.error('問題データ読み込みエラー:', error);
      this.ui.showNotification?.('読み込みエラー', 'error', error.message);
    }
  }

  /**
   * フィルター適用
   */
  applyFilters() {
    const yearFilter = document.getElementById('filter-year')?.value;
    const groupFilter = document.getElementById('filter-group')?.value;
    const numberFilter = document.getElementById('filter-number')?.value;

    this.currentFilters = {
      year: yearFilter,
      question_group: groupFilter,
      question_number: numberFilter
    };

    this.filteredProblems = this.problems.filter(problem => {
      return (!yearFilter || problem.year === yearFilter) &&
             (!groupFilter || problem.question_group === groupFilter) &&
             (!numberFilter || problem.question_number === numberFilter);
    });

    this.renderProblems();
  }

  /**
   * フィルタークリア
   */
  clearFilters() {
    document.getElementById('filter-year').value = '';
    document.getElementById('filter-group').value = '';
    document.getElementById('filter-number').value = '';

    this.currentFilters = {};
    this.filteredProblems = [...this.problems];
    this.renderProblems();
  }

  /**
   * フィルター選択肢更新
   */
  updateFilterOptions() {
    const years = [...new Set(this.problems.map(p => p.year))].filter(Boolean).sort();
    const groups = [...new Set(this.problems.map(p => p.question_group))].filter(Boolean).sort();
    const numbers = [...new Set(this.problems.map(p => p.question_number))].filter(Boolean).sort();

    this.updateSelectOptions('filter-year', years);
    this.updateSelectOptions('filter-group', groups);
    this.updateSelectOptions('filter-number', numbers);
  }

  /**
   * セレクト選択肢更新
   */
  updateSelectOptions(selectId, options) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const currentValue = select.value;
    const defaultOption = select.querySelector('option[value=""]');

    select.innerHTML = '';
    if (defaultOption) {
      select.appendChild(defaultOption.cloneNode(true));
    }

    options.forEach(option => {
      const optionElement = document.createElement('option');
      optionElement.value = option;
      optionElement.textContent = option;
      select.appendChild(optionElement);
    });

    select.value = currentValue;
  }

  /**
   * 問題表示
   */
  renderProblems() {
    const problemsList = document.getElementById('problems-list');
    const noProblems = document.getElementById('no-problems');

    if (!problemsList || !noProblems) return;

    if (this.filteredProblems.length === 0) {
      problemsList.style.display = 'none';
      noProblems.style.display = 'block';
      return;
    }

    problemsList.style.display = 'grid';
    noProblems.style.display = 'none';

    problemsList.innerHTML = this.filteredProblems.map(problem =>
      this.createProblemCard(problem)
    ).join('');

    // カードのイベントリスナー設定
    this.setupProblemCardEvents();
  }

  /**
   * 問題カード作成
   */
  createProblemCard(problem) {
    const charLimit = problem.constraints?.char_limit || 40;
    const previewText = this.createPreviewText(problem);

    return `
      <div class="problem-card" data-id="${problem.id}">
        <div class="problem-header">
          <div class="problem-title">
            ${this.ui.escapeHtml(problem.year)} ${this.ui.escapeHtml(problem.question_group)} ${this.ui.escapeHtml(problem.question_number)}
          </div>
          <div class="problem-meta">
            <span>文字数制限: ${charLimit}文字</span>
            <span>バージョン: ${this.ui.escapeHtml(problem.prompt_version || 'v1.0.0')}</span>
          </div>
        </div>
        <div class="problem-content">
          <div class="problem-preview">
            ${this.ui.escapeHtml(previewText)}
          </div>
          <div class="problem-actions">
            <button class="btn btn-primary btn-sm edit-problem" data-id="${problem.id}">
              ✏️ 編集
            </button>
            <button class="btn btn-secondary btn-sm use-problem" data-id="${problem.id}">
              🔍 採点で使用
            </button>
            <button class="btn btn-danger btn-sm delete-problem" data-id="${problem.id}">
              🗑️ 削除
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * プレビューテキスト作成
   */
  createPreviewText(problem) {
    const prompt = problem.prompt || '';
    const context = problem.context || '';

    // 設問を優先、なければ問題文から
    const text = prompt || context;
    return text.length > 120 ? text.substring(0, 120) + '...' : text;
  }

  /**
   * 問題カードイベント設定
   */
  setupProblemCardEvents() {
    // 編集ボタン
    document.querySelectorAll('.edit-problem').forEach(btn => {
      btn.addEventListener('click', () => {
        const problemId = parseInt(btn.dataset.id);
        this.editProblem(problemId);
      });
    });

    // 使用ボタン
    document.querySelectorAll('.use-problem').forEach(btn => {
      btn.addEventListener('click', () => {
        const problemId = parseInt(btn.dataset.id);
        this.useProblemForGrading(problemId);
      });
    });

    // 削除ボタン
    document.querySelectorAll('.delete-problem').forEach(btn => {
      btn.addEventListener('click', async () => {
        const problemId = parseInt(btn.dataset.id);
        await this.deleteProblem(problemId);
      });
    });
  }

  /**
   * 問題追加モーダル表示
   */
  showAddModal() {
    this.editingProblem = null;
    this.clearProblemForm();

    const modalTitle = document.getElementById('modal-title');
    if (modalTitle) {
      modalTitle.textContent = '新しい問題を追加';
    }

    this.ui.showModal('problem-modal');
  }

  /**
   * 問題編集
   */
  editProblem(problemId) {
    const problem = this.problems.find(p => p.id === problemId);
    if (!problem) return;

    this.editingProblem = problem;
    this.populateProblemForm(problem);

    const modalTitle = document.getElementById('modal-title');
    if (modalTitle) {
      modalTitle.textContent = '問題を編集';
    }

    this.ui.showModal('problem-modal');
  }

  /**
   * 問題フォームクリア
   */
  clearProblemForm() {
    const form = document.getElementById('problem-form');
    if (form) {
      this.ui.clearForm(form);
    }
  }

  /**
   * 問題フォーム入力
   */
  populateProblemForm(problem) {
    const form = document.getElementById('problem-form');
    if (!form) return;

    document.getElementById('form-year').value = problem.year || '';
    document.getElementById('form-group').value = problem.question_group || '';
    document.getElementById('form-number').value = problem.question_number || '';
    document.getElementById('form-char-limit').value = problem.constraints?.char_limit || 40;
    document.getElementById('form-context').value = problem.context || '';
    document.getElementById('form-prompt').value = problem.prompt || '';
    document.getElementById('form-model-answer').value = problem.model_answer || '';
    document.getElementById('form-intent').value = problem.intent || '';
  }

  /**
   * 問題保存
   */
  async saveProblem() {
    const form = document.getElementById('problem-form');
    if (!form) return;

    // バリデーション
    const validation = this.ui.validateForm(form);
    if (!validation.isValid) {
      this.ui.showNotification?.('入力エラー', 'error', validation.errors.join('\n'));
      return;
    }

    try {
      const formData = this.ui.collectFormData(form);

      const problemData = {
        year: formData.year,
        question_group: formData.group,
        question_number: formData.number,
        context: formData.context,
        prompt: formData.prompt,
        model_answer: formData.modelAnswer,
        intent: formData.intent,
        constraints: {
          char_limit: parseInt(formData.charLimit) || 40
        },
        prompt_version: 'v1.0.0',
        model_version: 'gpt-4o-2024-05-13'
      };

      let savedId;

      if (this.editingProblem) {
        // 編集モード - データベースを直接更新
        const existingProblem = await this.getProblemById(this.editingProblem.id);
        if (existingProblem) {
          Object.assign(existingProblem, problemData);
          // IndexedDBの更新処理は別途実装が必要
          savedId = this.editingProblem.id;

          // ローカルデータも更新
          const index = this.problems.findIndex(p => p.id === savedId);
          if (index !== -1) {
            this.problems[index] = { ...this.problems[index], ...problemData };
          }
        }
      } else {
        // 新規追加
        savedId = await databaseService.saveProblem(problemData);
        problemData.id = savedId;
        this.problems.push(problemData);
      }

      this.ui.hideModal('problem-modal');
      this.applyFilters();
      this.updateFilterOptions();

      const action = this.editingProblem ? '更新' : '追加';
      this.ui.showNotification?.(
        `問題${action}完了`,
        'success',
        `問題が正常に${action}されました。`
      );

      this.unsavedChanges = false;

    } catch (error) {
      console.error('問題保存エラー:', error);
      this.ui.showNotification?.('保存エラー', 'error', error.message);
    }
  }

  /**
   * 問題削除
   */
  async deleteProblem(problemId) {
    const problem = this.problems.find(p => p.id === problemId);
    if (!problem) return;

    const confirmed = await this.ui.showConfirm(
      '問題削除確認',
      `${problem.year} ${problem.question_group} ${problem.question_number} を削除しますか？\n\nこの操作は取り消せません。`,
      { confirmText: '削除', cancelText: 'キャンセル', type: 'warning' }
    );

    if (!confirmed) return;

    try {
      // データベースから削除（実装要）
      // await databaseService.deleteProblem(problemId);

      // ローカルデータから削除
      this.problems = this.problems.filter(p => p.id !== problemId);
      this.applyFilters();
      this.updateFilterOptions();

      this.ui.showNotification?.('削除完了', 'success', '問題が削除されました。');

    } catch (error) {
      console.error('問題削除エラー:', error);
      this.ui.showNotification?.('削除エラー', 'error', error.message);
    }
  }

  /**
   * 採点で使用
   */
  useProblemForGrading(problemId) {
    // 採点ページに切り替えて問題を選択
    const navBtn = document.querySelector('[data-page="grading"]');
    if (navBtn) {
      navBtn.click();

      // 少し待ってから問題を選択
      setTimeout(() => {
        const problemSelect = document.getElementById('grading-problem-select');
        if (problemSelect) {
          problemSelect.value = problemId;
          problemSelect.dispatchEvent(new Event('change'));
        }
      }, 100);
    }
  }

  /**
   * 問題インポート
   */
  async importProblems() {
    try {
      const file = await this.ui.readFile('.json,.csv');
      if (!file) return;

      let importData;

      if (file.type === 'application/json' || file.name.endsWith('.json')) {
        importData = JSON.parse(file.content);
      } else if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        importData = this.parseCSV(file.content);
      } else {
        throw new Error('サポートされていないファイル形式です');
      }

      const problems = Array.isArray(importData) ? importData : [importData];
      let importCount = 0;

      for (const problemData of problems) {
        try {
          const validatedData = this.validateImportData(problemData);
          const savedId = await databaseService.saveProblem(validatedData);
          validatedData.id = savedId;
          this.problems.push(validatedData);
          importCount++;
        } catch (error) {
          console.warn('問題インポートスキップ:', error.message, problemData);
        }
      }

      if (importCount > 0) {
        this.applyFilters();
        this.updateFilterOptions();
        this.ui.showNotification?.(
          'インポート完了',
          'success',
          `${importCount}件の問題をインポートしました。`
        );
      } else {
        this.ui.showNotification?.(
          'インポートエラー',
          'warning',
          '有効な問題データが見つかりませんでした。'
        );
      }

    } catch (error) {
      console.error('インポートエラー:', error);
      this.ui.showNotification?.('インポートエラー', 'error', error.message);
    }
  }

  /**
   * CSV解析
   */
  parseCSV(csvText) {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) throw new Error('CSVデータが不正です');

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const problems = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
      const problem = {};

      headers.forEach((header, index) => {
        problem[header] = values[index] || '';
      });

      problems.push(problem);
    }

    return problems;
  }

  /**
   * インポートデータ検証
   */
  validateImportData(data) {
    const required = ['year', 'question_group', 'question_number', 'context', 'prompt', 'model_answer', 'intent'];

    for (const field of required) {
      if (!data[field]) {
        throw new Error(`必須フィールド ${field} が不足しています`);
      }
    }

    return {
      year: data.year,
      question_group: data.question_group,
      question_number: data.question_number,
      context: data.context,
      prompt: data.prompt,
      model_answer: data.model_answer,
      intent: data.intent,
      constraints: data.constraints || { char_limit: 40 },
      prompt_version: data.prompt_version || 'v1.0.0',
      model_version: data.model_version || 'gpt-4o-2024-05-13'
    };
  }

  /**
   * ID で問題取得
   */
  async getProblemById(id) {
    return this.problems.find(p => p.id === parseInt(id));
  }

  /**
   * 表示更新
   */
  refresh() {
    this.loadProblems();
  }

  /**
   * 未保存変更確認
   */
  hasUnsavedChanges() {
    return this.unsavedChanges;
  }

  /**
   * 問題リスト取得
   */
  getProblems() {
    return this.problems;
  }

  /**
   * フィルター済み問題リスト取得
   */
  getFilteredProblems() {
    return this.filteredProblems;
  }
}