/**
 * IndexedDBデータベース管理サービス
 * 設計書のデータモデルに基づく実装
 */

const DB_NAME = 'IPA_PM_Grading_System';
const DB_VERSION = 1;

class DatabaseService {
  constructor() {
    this.db = null;
    this.isInitialized = false;
  }

  /**
   * データベースを初期化
   */
  async init() {
    if (this.isInitialized) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        reject(new Error(`データベースの初期化に失敗しました: ${request.error}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        this.isInitialized = true;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        this.createStores(db);
      };
    });
  }

  /**
   * オブジェクトストアを作成
   */
  createStores(db) {
    // problems ストア
    if (!db.objectStoreNames.contains('problems')) {
      const problemsStore = db.createObjectStore('problems', {
        keyPath: 'id',
        autoIncrement: true
      });

      // インデックス作成
      problemsStore.createIndex('year', 'year', { unique: false });
      problemsStore.createIndex('question_group', 'question_group', { unique: false });
      problemsStore.createIndex('question_number', 'question_number', { unique: false });
      problemsStore.createIndex('prompt_version', 'prompt_version', { unique: false });
      problemsStore.createIndex('model_version', 'model_version', { unique: false });
    }

    // histories ストア
    if (!db.objectStoreNames.contains('histories')) {
      const historiesStore = db.createObjectStore('histories', {
        keyPath: 'id',
        autoIncrement: true
      });

      // インデックス作成
      historiesStore.createIndex('problem_id', 'problem_id', { unique: false });
      historiesStore.createIndex('ai_score', 'ai_score', { unique: false });
      historiesStore.createIndex('final_score', 'final_score', { unique: false });
      historiesStore.createIndex('rule_override', 'rule_override', { unique: false });
      historiesStore.createIndex('json_valid', 'json_valid', { unique: false });
      historiesStore.createIndex('rater_id', 'rater_id', { unique: false });
      historiesStore.createIndex('timestamp', 'timestamp', { unique: false });
    }
  }

  /**
   * 問題データを保存
   */
  async saveProblem(problemData) {
    await this.init();

    const transaction = this.db.transaction(['problems'], 'readwrite');
    const store = transaction.objectStore('problems');

    // デフォルト値設定
    const problem = {
      year: problemData.year || '',
      question_group: problemData.question_group || '',
      question_number: problemData.question_number || '',
      context: problemData.context || '',
      prompt: problemData.prompt || '',
      model_answer: problemData.model_answer || '',
      intent: problemData.intent || '',
      rubric: problemData.rubric || [],
      prompt_version: problemData.prompt_version || 'v1.0.0',
      model_version: problemData.model_version || 'gpt-4o-2024-05-13',
      constraints: problemData.constraints || {}
    };

    return new Promise((resolve, reject) => {
      const request = store.add(problem);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error(`問題データの保存に失敗しました: ${request.error}`));
      };
    });
  }

  /**
   * 採点履歴を保存
   */
  async saveHistory(historyData) {
    await this.init();

    const transaction = this.db.transaction(['histories'], 'readwrite');
    const store = transaction.objectStore('histories');

    // デフォルト値設定とスコア変換
    const history = {
      problem_id: historyData.problem_id,
      student_answer: historyData.student_answer || '',
      embedding: historyData.embedding || [],
      ai_score: historyData.ai_score || '',
      ai_reason: historyData.ai_reason || '',
      ai_feedback: historyData.ai_feedback || { positive_points: [], negative_points: [] },
      final_score: historyData.final_score || historyData.ai_score || '',
      final_comment: historyData.final_comment || '',
      score_numeric: this.convertScoreToNumeric(historyData.final_score || historyData.ai_score),
      rule_override: historyData.rule_override || false,
      json_valid: historyData.json_valid !== false,
      llm_params: historyData.llm_params || {},
      latency_ms: historyData.latency_ms || 0,
      token_usage: historyData.token_usage || { prompt: 0, completion: 0, total: 0 },
      rater_id: historyData.rater_id || '',
      timestamp: historyData.timestamp || new Date().toISOString()
    };

    return new Promise((resolve, reject) => {
      const request = store.add(history);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error(`履歴データの保存に失敗しました: ${request.error}`));
      };
    });
  }

  /**
   * スコアを数値に変換
   */
  convertScoreToNumeric(score) {
    switch (score) {
      case '〇': return 1;
      case '△': return 0.5;
      case '✕': return 0;
      default: return 0;
    }
  }

  /**
   * 問題データを取得
   */
  async getProblems(filters = {}) {
    await this.init();

    const transaction = this.db.transaction(['problems'], 'readonly');
    const store = transaction.objectStore('problems');

    return new Promise((resolve, reject) => {
      const request = store.getAll();

      request.onsuccess = () => {
        let results = request.result;

        // フィルタリング適用
        if (filters.year) {
          results = results.filter(p => p.year === filters.year);
        }
        if (filters.question_group) {
          results = results.filter(p => p.question_group === filters.question_group);
        }
        if (filters.question_number) {
          results = results.filter(p => p.question_number === filters.question_number);
        }

        resolve(results);
      };

      request.onerror = () => {
        reject(new Error(`問題データの取得に失敗しました: ${request.error}`));
      };
    });
  }

  /**
   * 履歴データを取得
   */
  async getHistories(filters = {}) {
    await this.init();

    const transaction = this.db.transaction(['histories'], 'readonly');
    const store = transaction.objectStore('histories');

    return new Promise((resolve, reject) => {
      const request = store.getAll();

      request.onsuccess = () => {
        let results = request.result;

        // フィルタリング適用
        if (filters.problem_id) {
          results = results.filter(h => h.problem_id === filters.problem_id);
        }
        if (filters.ai_score) {
          results = results.filter(h => h.ai_score === filters.ai_score);
        }
        if (filters.final_score) {
          results = results.filter(h => h.final_score === filters.final_score);
        }
        if (filters.rule_override !== undefined) {
          results = results.filter(h => h.rule_override === filters.rule_override);
        }
        if (filters.rater_id) {
          results = results.filter(h => h.rater_id === filters.rater_id);
        }

        resolve(results);
      };

      request.onerror = () => {
        reject(new Error(`履歴データの取得に失敗しました: ${request.error}`));
      };
    });
  }

  /**
   * 履歴データを更新
   */
  async updateHistory(id, updateData) {
    await this.init();

    const transaction = this.db.transaction(['histories'], 'readwrite');
    const store = transaction.objectStore('histories');

    return new Promise((resolve, reject) => {
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const history = getRequest.result;
        if (!history) {
          reject(new Error('指定された履歴が見つかりません'));
          return;
        }

        // データ更新
        Object.assign(history, updateData);

        // final_scoreが更新された場合、score_numericも更新
        if (updateData.final_score) {
          history.score_numeric = this.convertScoreToNumeric(updateData.final_score);
        }

        const putRequest = store.put(history);

        putRequest.onsuccess = () => {
          resolve(history);
        };

        putRequest.onerror = () => {
          reject(new Error(`履歴データの更新に失敗しました: ${putRequest.error}`));
        };
      };

      getRequest.onerror = () => {
        reject(new Error(`履歴データの取得に失敗しました: ${getRequest.error}`));
      };
    });
  }

  /**
   * 統計情報を取得
   */
  async getStatistics() {
    const histories = await this.getHistories();

    const stats = {
      total_count: histories.length,
      ai_agreement: 0,
      score_distribution: { '〇': 0, '△': 0, '✕': 0 },
      rule_override_count: 0,
      json_error_count: 0,
      average_latency: 0
    };

    if (histories.length === 0) return stats;

    let totalLatency = 0;
    let agreementCount = 0;

    histories.forEach(h => {
      // スコア分布
      stats.score_distribution[h.final_score] = (stats.score_distribution[h.final_score] || 0) + 1;

      // ルールオーバーライド
      if (h.rule_override) stats.rule_override_count++;

      // JSON エラー
      if (!h.json_valid) stats.json_error_count++;

      // レイテンシ
      totalLatency += h.latency_ms || 0;

      // AI と最終評価の一致度
      if (h.ai_score === h.final_score) agreementCount++;
    });

    stats.ai_agreement = (agreementCount / histories.length * 100).toFixed(1);
    stats.average_latency = Math.round(totalLatency / histories.length);

    return stats;
  }

  /**
   * データをエクスポート
   */
  async exportData(format = 'json', anonymize = false) {
    const problems = await this.getProblems();
    const histories = await this.getHistories();

    let exportData = { problems, histories };

    // 匿名化処理
    if (anonymize) {
      exportData.histories = histories.map(h => ({
        ...h,
        rater_id: 'anonymized',
        student_answer: h.student_answer ? '[匿名化済み]' : ''
      }));
    }

    if (format === 'csv') {
      return this.convertToCSV(exportData.histories);
    } else if (format === 'jsonl') {
      return exportData.histories.map(h => JSON.stringify(h)).join('\n');
    } else {
      return JSON.stringify(exportData, null, 2);
    }
  }

  /**
   * CSV形式に変換
   */
  convertToCSV(data) {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvHeaders = headers.join(',');

    const csvRows = data.map(row => {
      return headers.map(header => {
        const value = row[header];
        if (typeof value === 'object') {
          return `"${JSON.stringify(value).replace(/"/g, '""')}"`;
        }
        return `"${String(value).replace(/"/g, '""')}"`;
      }).join(',');
    });

    return [csvHeaders, ...csvRows].join('\n');
  }

  /**
   * データベースをクリア
   */
  async clearDatabase() {
    await this.init();

    const transaction = this.db.transaction(['problems', 'histories'], 'readwrite');

    return Promise.all([
      new Promise((resolve, reject) => {
        const request = transaction.objectStore('problems').clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
      new Promise((resolve, reject) => {
        const request = transaction.objectStore('histories').clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      })
    ]);
  }
}

// シングルトンインスタンス
const databaseService = new DatabaseService();

export default databaseService;