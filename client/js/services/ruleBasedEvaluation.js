/**
 * ルールベース評価サービス
 * 設計書の前処理要件に基づく実装
 */

class RuleBasedEvaluationService {
  constructor() {
    this.evaluationRules = {
      characterLimitOverflow: {
        threshold: 2.0, // 200%
        score: '△',
        description: '文字数超過（200%以上）'
      },
      copyPasteRate: {
        threshold: 0.6, // 60%
        score: '✕',
        description: '問題文コピペ率が高い（60%以上）'
      }
    };
  }

  /**
   * ルールベース評価を実行
   * @param {string} studentAnswer - 受験者の解答
   * @param {Object} problemData - 問題データ
   * @returns {Object} 評価結果
   */
  evaluate(studentAnswer, problemData) {
    const result = {
      ruleTriggered: false,
      score: null,
      reason: '',
      details: {},
      override: false
    };

    // 1. 文字数超過チェック
    const charLimitResult = this.checkCharacterLimit(studentAnswer, problemData);
    if (charLimitResult.triggered) {
      result.ruleTriggered = true;
      result.score = this.evaluationRules.characterLimitOverflow.score;
      result.reason = charLimitResult.reason;
      result.details.characterLimit = charLimitResult;
      result.override = true;
      return result;
    }

    // 2. コピペ率チェック
    const copyPasteResult = this.checkCopyPasteRate(studentAnswer, problemData);
    if (copyPasteResult.triggered) {
      result.ruleTriggered = true;
      result.score = this.evaluationRules.copyPasteRate.score;
      result.reason = copyPasteResult.reason;
      result.details.copyPaste = copyPasteResult;
      result.override = true;
      return result;
    }

    // 3. その他の形式チェック
    const formatResult = this.checkAnswerFormat(studentAnswer);
    result.details.format = formatResult;

    return result;
  }

  /**
   * 文字数制限チェック
   * @param {string} answer - 解答文
   * @param {Object} problemData - 問題データ
   * @returns {Object} チェック結果
   */
  checkCharacterLimit(answer, problemData) {
    const answerLength = answer.length;
    const charLimit = problemData.constraints?.char_limit || 40; // デフォルト40文字
    const threshold = charLimit * this.evaluationRules.characterLimitOverflow.threshold;

    const result = {
      triggered: false,
      answerLength,
      charLimit,
      threshold,
      exceedRate: 0,
      reason: ''
    };

    if (answerLength > threshold) {
      result.triggered = true;
      result.exceedRate = (answerLength / charLimit).toFixed(2);
      result.reason = `文字数超過: ${answerLength}文字（制限: ${charLimit}文字、${result.exceedRate}倍）`;
    }

    return result;
  }

  /**
   * コピペ率チェック（N-gram重複率計算）
   * @param {string} answer - 解答文
   * @param {Object} problemData - 問題データ
   * @returns {Object} チェック結果
   */
  checkCopyPasteRate(answer, problemData) {
    const result = {
      triggered: false,
      copyRate: 0,
      threshold: this.evaluationRules.copyPasteRate.threshold,
      matchingSegments: [],
      reason: ''
    };

    // 問題文を結合
    const problemText = [
      problemData.context || '',
      problemData.prompt || '',
      problemData.model_answer || ''
    ].join('');

    if (!problemText || !answer) {
      return result;
    }

    // N-gram（3文字）で重複率を計算
    const ngramSize = 3;
    const answerNgrams = this.generateNgrams(answer, ngramSize);
    const problemNgrams = this.generateNgrams(problemText, ngramSize);

    if (answerNgrams.length === 0) {
      return result;
    }

    // 重複するN-gramをカウント
    let matchCount = 0;
    const matchingSegments = [];

    answerNgrams.forEach((ngram, index) => {
      if (problemNgrams.has(ngram)) {
        matchCount++;
        matchingSegments.push({
          text: ngram,
          position: index
        });
      }
    });

    result.copyRate = matchCount / answerNgrams.length;
    result.matchingSegments = matchingSegments;

    if (result.copyRate >= result.threshold) {
      result.triggered = true;
      result.reason = `問題文コピペ率が高い: ${(result.copyRate * 100).toFixed(1)}%（閾値: ${result.threshold * 100}%）`;
    }

    return result;
  }

  /**
   * N-gramを生成
   * @param {string} text - テキスト
   * @param {number} n - N-gramサイズ
   * @returns {Set} N-gramのセット
   */
  generateNgrams(text, n) {
    const ngrams = new Set();
    const cleanText = text.replace(/\s+/g, ''); // 空白文字を除去

    for (let i = 0; i <= cleanText.length - n; i++) {
      ngrams.add(cleanText.substring(i, i + n));
    }

    return ngrams;
  }

  /**
   * 解答形式チェック
   * @param {string} answer - 解答文
   * @returns {Object} チェック結果
   */
  checkAnswerFormat(answer) {
    const result = {
      isEmpty: false,
      isTooShort: false,
      isFragmented: false,
      hasOnlySymbols: false,
      warnings: []
    };

    // 空文字チェック
    if (!answer || answer.trim().length === 0) {
      result.isEmpty = true;
      result.warnings.push('解答が空です');
      return result;
    }

    const trimmedAnswer = answer.trim();

    // 短すぎる解答チェック
    if (trimmedAnswer.length < 5) {
      result.isTooShort = true;
      result.warnings.push('解答が短すぎます（5文字未満）');
    }

    // 文章構成チェック（単語の羅列か）
    const sentences = trimmedAnswer.split(/[。．！？]/).filter(s => s.trim().length > 0);
    const words = trimmedAnswer.split(/[\s、，,\n]/).filter(w => w.trim().length > 0);

    if (sentences.length === 0 && words.length > 3) {
      result.isFragmented = true;
      result.warnings.push('単語の羅列になっている可能性があります');
    }

    // 記号のみチェック
    const symbolOnlyPattern = /^[\s\-\=\*\+\.\,\;\:\!\?\(\)\[\]\{\}]+$/;
    if (symbolOnlyPattern.test(trimmedAnswer)) {
      result.hasOnlySymbols = true;
      result.warnings.push('記号のみの解答です');
    }

    return result;
  }

  /**
   * 評価結果をサマリー形式で取得
   * @param {Object} evaluationResult - 評価結果
   * @returns {Object} サマリー
   */
  getSummary(evaluationResult) {
    const summary = {
      needsAIEvaluation: !evaluationResult.ruleTriggered,
      ruleOverride: evaluationResult.override,
      score: evaluationResult.score,
      reason: evaluationResult.reason,
      warnings: [],
      recommendations: []
    };

    // 形式チェックの警告を追加
    if (evaluationResult.details.format) {
      summary.warnings.push(...evaluationResult.details.format.warnings);
    }

    // 推奨事項の生成
    if (evaluationResult.details.characterLimit?.triggered) {
      summary.recommendations.push('解答の要点を整理し、文字数を調整してください');
    }

    if (evaluationResult.details.copyPaste?.triggered) {
      summary.recommendations.push('自分の考えや分析を追加し、問題文の引用を減らしてください');
    }

    if (evaluationResult.details.format?.isTooShort) {
      summary.recommendations.push('解答をより詳しく記述してください');
    }

    if (evaluationResult.details.format?.isFragmented) {
      summary.recommendations.push('文章として成立するよう、句読点を使って構成を整えてください');
    }

    return summary;
  }

  /**
   * デバッグ情報を出力
   * @param {Object} evaluationResult - 評価結果
   */
  debugOutput(evaluationResult) {
    console.group('🔍 ルールベース評価結果');
    console.log('ルール適用:', evaluationResult.ruleTriggered);
    console.log('スコア:', evaluationResult.score);
    console.log('理由:', evaluationResult.reason);

    if (evaluationResult.details.characterLimit) {
      console.group('📝 文字数チェック');
      const cl = evaluationResult.details.characterLimit;
      console.log(`解答文字数: ${cl.answerLength}`);
      console.log(`制限文字数: ${cl.charLimit}`);
      console.log(`閾値: ${cl.threshold}`);
      console.log(`超過率: ${cl.exceedRate || 'N/A'}`);
      console.groupEnd();
    }

    if (evaluationResult.details.copyPaste) {
      console.group('📋 コピペ率チェック');
      const cp = evaluationResult.details.copyPaste;
      console.log(`コピペ率: ${(cp.copyRate * 100).toFixed(1)}%`);
      console.log(`閾値: ${cp.threshold * 100}%`);
      console.log(`一致セグメント数: ${cp.matchingSegments.length}`);
      console.groupEnd();
    }

    if (evaluationResult.details.format) {
      console.group('📄 形式チェック');
      const fmt = evaluationResult.details.format;
      console.log('空文字:', fmt.isEmpty);
      console.log('短すぎる:', fmt.isTooShort);
      console.log('断片的:', fmt.isFragmented);
      console.log('記号のみ:', fmt.hasOnlySymbols);
      console.log('警告:', fmt.warnings);
      console.groupEnd();
    }

    console.groupEnd();
  }
}

// シングルトンインスタンス
const ruleBasedEvaluationService = new RuleBasedEvaluationService();

export default ruleBasedEvaluationService;