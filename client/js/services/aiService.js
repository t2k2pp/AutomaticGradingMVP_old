/**
 * AI採点サービス
 * 設計書のプロンプト設計とレスポンス検証要件に基づく実装
 */

class AIService {
  constructor() {
    this.apiEndpoint = '/api/grade';
    this.maxRetries = 2;
    this.responseSchema = {
      type: 'object',
      required: ['score', 'reason', 'feedback'],
      properties: {
        score: {
          type: 'string',
          enum: ['〇', '△', '✕']
        },
        reason: {
          type: 'string',
          minLength: 1
        },
        feedback: {
          type: 'object',
          required: ['positive_points', 'negative_points'],
          properties: {
            positive_points: {
              type: 'array',
              items: { type: 'string' }
            },
            negative_points: {
              type: 'array',
              items: { type: 'string' }
            }
          }
        }
      }
    };
  }

  /**
   * AI採点を実行
   * @param {Object} problemData - 問題データ
   * @param {string} studentAnswer - 受験者解答
   * @param {Object} options - オプション
   * @returns {Promise<Object>} 採点結果
   */
  async gradeAnswer(problemData, studentAnswer, options = {}) {
    const startTime = Date.now();

    try {
      // リクエストデータ構築
      const requestData = {
        problemData: {
          id: problemData.id,
          context: problemData.context,
          prompt: problemData.prompt,
          model_answer: problemData.model_answer,
          intent: problemData.intent,
          model_version: problemData.model_version || 'gpt-4o-2024-05-13',
          constraints: problemData.constraints || {}
        },
        studentAnswer: studentAnswer,
        raterInfo: options.raterInfo || {}
      };

      // API呼び出し
      const response = await fetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `API呼び出しエラー: ${response.status}`);
      }

      // レスポンス処理と検証
      const processedResult = await this.processAIResponse(result, startTime);

      return {
        success: true,
        ...processedResult
      };

    } catch (error) {
      console.error('AI採点エラー:', error);

      return {
        success: false,
        error: error.message,
        latency: Date.now() - startTime,
        retryable: this.isRetryableError(error)
      };
    }
  }

  /**
   * AIレスポンスを処理・検証
   * @param {Object} apiResult - API結果
   * @param {number} startTime - 開始時間
   * @returns {Promise<Object>} 処理済み結果
   */
  async processAIResponse(apiResult, startTime) {
    const latency = Date.now() - startTime;

    let aiResponse;
    let jsonValid = false;
    let parsedResponse = null;

    try {
      // JSONパース試行
      aiResponse = apiResult.aiResponse;
      parsedResponse = JSON.parse(aiResponse);
      jsonValid = true;

    } catch (parseError) {
      console.warn('JSON解析失敗、リペア試行:', parseError.message);

      // JSONリペア試行
      const repairedJson = this.repairJSON(aiResponse);
      if (repairedJson) {
        try {
          parsedResponse = JSON.parse(repairedJson);
          jsonValid = true;
          console.info('JSONリペア成功');
        } catch (repairError) {
          console.error('JSONリペア失敗:', repairError.message);
        }
      }
    }

    // スキーマ検証
    let schemaValid = false;
    let validationErrors = [];

    if (jsonValid && parsedResponse) {
      const validation = this.validateResponseSchema(parsedResponse);
      schemaValid = validation.valid;
      validationErrors = validation.errors;
    }

    // デフォルト値設定（検証失敗時）
    if (!jsonValid || !schemaValid) {
      parsedResponse = this.getDefaultResponse(validationErrors);
    }

    return {
      aiResponse: parsedResponse,
      rawResponse: aiResponse,
      validation: {
        jsonValid,
        schemaValid,
        errors: validationErrors
      },
      metadata: {
        ...apiResult.metadata,
        latency,
        needsManualReview: !jsonValid || !schemaValid
      }
    };
  }

  /**
   * JSON修復を試行
   * @param {string} brokenJson - 壊れたJSON文字列
   * @returns {string|null} 修復されたJSON、修復失敗時はnull
   */
  repairJSON(brokenJson) {
    if (!brokenJson || typeof brokenJson !== 'string') {
      return null;
    }

    // 一般的な修復パターン
    let repaired = brokenJson.trim();

    // 1. JSONオブジェクトを探して抽出
    const jsonMatch = repaired.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      repaired = jsonMatch[0];
    }

    // 2. 不正な制御文字を除去
    repaired = repaired.replace(/[\x00-\x1F\x7F]/g, '');

    // 3. 未閉じクォートの修復
    repaired = this.fixUnmatchedQuotes(repaired);

    // 4. 末尾コンマの除去
    repaired = repaired.replace(/,(\s*[}\]])/g, '$1');

    // 5. 未閉じ括弧の修復
    repaired = this.fixUnmatchedBrackets(repaired);

    return repaired;
  }

  /**
   * 不正なクォートを修復
   */
  fixUnmatchedQuotes(str) {
    // 基本的なクォート修復（完全ではないが一般的なケースをカバー）
    let fixed = str;

    // プロパティ名のクォート修復
    fixed = fixed.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

    // 文字列値のクォート修復
    fixed = fixed.replace(/:\s*([^",\[\]{}]+)(\s*[,}\]])/g, (match, value, suffix) => {
      const trimmedValue = value.trim();
      if (trimmedValue === 'true' || trimmedValue === 'false' ||
          trimmedValue === 'null' || /^\d+(\.\d+)?$/.test(trimmedValue)) {
        return `:${trimmedValue}${suffix}`;
      }
      return `:"${trimmedValue}"${suffix}`;
    });

    return fixed;
  }

  /**
   * 未閉じ括弧を修復
   */
  fixUnmatchedBrackets(str) {
    let openBraces = 0;
    let openBrackets = 0;

    for (let i = 0; i < str.length; i++) {
      switch (str[i]) {
        case '{': openBraces++; break;
        case '}': openBraces--; break;
        case '[': openBrackets++; break;
        case ']': openBrackets--; break;
      }
    }

    // 不足している括弧を追加
    let fixed = str;
    while (openBraces > 0) {
      fixed += '}';
      openBraces--;
    }
    while (openBrackets > 0) {
      fixed += ']';
      openBrackets--;
    }

    return fixed;
  }

  /**
   * レスポンススキーマを検証
   * @param {Object} response - レスポンスオブジェクト
   * @returns {Object} 検証結果
   */
  validateResponseSchema(response) {
    const errors = [];

    // 必須フィールドチェック
    const requiredFields = ['score', 'reason', 'feedback'];
    requiredFields.forEach(field => {
      if (!(field in response)) {
        errors.push(`必須フィールド '${field}' が不足しています`);
      }
    });

    // scoreの値チェック
    if (response.score && !['〇', '△', '✕'].includes(response.score)) {
      errors.push(`scoreの値が無効です: ${response.score}`);
    }

    // reasonの型チェック
    if (response.reason && typeof response.reason !== 'string') {
      errors.push('reasonは文字列である必要があります');
    }

    // feedbackの構造チェック
    if (response.feedback) {
      if (typeof response.feedback !== 'object') {
        errors.push('feedbackはオブジェクトである必要があります');
      } else {
        if (!Array.isArray(response.feedback.positive_points)) {
          errors.push('feedback.positive_pointsは配列である必要があります');
        }
        if (!Array.isArray(response.feedback.negative_points)) {
          errors.push('feedback.negative_pointsは配列である必要があります');
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * デフォルトレスポンスを取得（検証失敗時）
   * @param {Array} errors - 検証エラー
   * @returns {Object} デフォルトレスポンス
   */
  getDefaultResponse(errors) {
    return {
      score: '△',
      reason: 'AI応答の解析に失敗したため、二次採点者による確認が必要です。',
      feedback: {
        positive_points: [],
        negative_points: [`システムエラー: ${errors.join(', ')}`]
      }
    };
  }

  /**
   * リトライ可能なエラーかどうかを判定
   * @param {Error} error - エラーオブジェクト
   * @returns {boolean} リトライ可能かどうか
   */
  isRetryableError(error) {
    const retryablePatterns = [
      /timeout/i,
      /network/i,
      /connection/i,
      /rate.?limit/i,
      /502/,
      /503/,
      /504/
    ];

    return retryablePatterns.some(pattern =>
      pattern.test(error.message) || pattern.test(error.toString())
    );
  }

  /**
   * リトライ付きAI採点
   * @param {Object} problemData - 問題データ
   * @param {string} studentAnswer - 受験者解答
   * @param {Object} options - オプション
   * @returns {Promise<Object>} 採点結果
   */
  async gradeAnswerWithRetry(problemData, studentAnswer, options = {}) {
    let lastError;
    let attempts = 0;

    while (attempts <= this.maxRetries) {
      attempts++;

      const result = await this.gradeAnswer(problemData, studentAnswer, {
        ...options,
        attempt: attempts
      });

      if (result.success) {
        return result;
      }

      lastError = result.error;

      if (!result.retryable || attempts > this.maxRetries) {
        break;
      }

      // 指数バックオフでリトライ
      const delay = Math.pow(2, attempts - 1) * 1000;
      console.warn(`AI採点リトライ (${attempts}/${this.maxRetries}): ${delay}ms後`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    return {
      success: false,
      error: lastError,
      attempts,
      finalAttempt: true
    };
  }

  /**
   * バッチ採点
   * @param {Array} gradingTasks - 採点タスクリスト
   * @param {Object} options - オプション
   * @returns {Promise<Array>} 採点結果リスト
   */
  async batchGrade(gradingTasks, options = {}) {
    const { concurrency = 3 } = options;
    const results = [];

    // 並行実行制御
    for (let i = 0; i < gradingTasks.length; i += concurrency) {
      const batch = gradingTasks.slice(i, i + concurrency);

      const batchPromises = batch.map(async (task, index) => {
        try {
          const result = await this.gradeAnswerWithRetry(
            task.problemData,
            task.studentAnswer,
            { ...options, batchIndex: i + index }
          );

          return {
            taskId: task.id,
            ...result
          };

        } catch (error) {
          return {
            taskId: task.id,
            success: false,
            error: error.message
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // バッチ間の待機（レート制限対策）
      if (i + concurrency < gradingTasks.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return results;
  }

  /**
   * 採点統計を取得
   * @param {Array} results - 採点結果リスト
   * @returns {Object} 統計情報
   */
  getGradingStatistics(results) {
    const stats = {
      total: results.length,
      successful: 0,
      failed: 0,
      jsonErrors: 0,
      schemaErrors: 0,
      manualReviewNeeded: 0,
      averageLatency: 0,
      scoreDistribution: { '〇': 0, '△': 0, '✕': 0 }
    };

    let totalLatency = 0;

    results.forEach(result => {
      if (result.success) {
        stats.successful++;

        if (result.validation) {
          if (!result.validation.jsonValid) stats.jsonErrors++;
          if (!result.validation.schemaValid) stats.schemaErrors++;
        }

        if (result.metadata?.needsManualReview) {
          stats.manualReviewNeeded++;
        }

        if (result.aiResponse?.score) {
          stats.scoreDistribution[result.aiResponse.score] =
            (stats.scoreDistribution[result.aiResponse.score] || 0) + 1;
        }

        totalLatency += result.metadata?.latency || 0;

      } else {
        stats.failed++;
      }
    });

    if (stats.successful > 0) {
      stats.averageLatency = Math.round(totalLatency / stats.successful);
    }

    return stats;
  }
}

// シングルトンインスタンス
const aiService = new AIService();

export default aiService;