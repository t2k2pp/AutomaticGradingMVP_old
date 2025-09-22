/**
 * バリデーションユーティリティ
 * 入力値の検証とエラーメッセージ生成
 */

export class ValidationUtils {

  /**
   * 必須フィールドチェック
   */
  static required(value, fieldName = 'フィールド') {
    if (!value || (typeof value === 'string' && value.trim() === '')) {
      return `${fieldName}は必須です`;
    }
    return null;
  }

  /**
   * 文字数制限チェック
   */
  static maxLength(value, maxLength, fieldName = 'フィールド') {
    if (value && value.length > maxLength) {
      return `${fieldName}は${maxLength}文字以内で入力してください（現在${value.length}文字）`;
    }
    return null;
  }

  /**
   * 最小文字数チェック
   */
  static minLength(value, minLength, fieldName = 'フィールド') {
    if (value && value.length < minLength) {
      return `${fieldName}は${minLength}文字以上で入力してください（現在${value.length}文字）`;
    }
    return null;
  }

  /**
   * 数値範囲チェック
   */
  static numberRange(value, min, max, fieldName = 'フィールド') {
    const num = Number(value);
    if (isNaN(num)) {
      return `${fieldName}は数値で入力してください`;
    }
    if (num < min || num > max) {
      return `${fieldName}は${min}以上${max}以下の値を入力してください`;
    }
    return null;
  }

  /**
   * 正の整数チェック
   */
  static positiveInteger(value, fieldName = 'フィールド') {
    const num = Number(value);
    if (isNaN(num) || num <= 0 || !Number.isInteger(num)) {
      return `${fieldName}は正の整数で入力してください`;
    }
    return null;
  }

  /**
   * メールアドレス形式チェック
   */
  static email(value, fieldName = 'メールアドレス') {
    if (!value) return null;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
      return `${fieldName}の形式が正しくありません`;
    }
    return null;
  }

  /**
   * URLフォーマットチェック
   */
  static url(value, fieldName = 'URL') {
    if (!value) return null;

    try {
      new URL(value);
      return null;
    } catch {
      return `${fieldName}の形式が正しくありません`;
    }
  }

  /**
   * 日付フォーマットチェック
   */
  static date(value, fieldName = '日付') {
    if (!value) return null;

    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return `${fieldName}の形式が正しくありません`;
    }
    return null;
  }

  /**
   * 年度フォーマットチェック（和暦）
   */
  static japaneseYear(value, fieldName = '年度') {
    if (!value) return null;

    const yearRegex = /^(令和|平成|昭和)\d{1,2}年度?$/;
    if (!yearRegex.test(value)) {
      return `${fieldName}は「令和○年度」の形式で入力してください`;
    }
    return null;
  }

  /**
   * 問題群フォーマットチェック
   */
  static questionGroup(value, fieldName = '問題群') {
    if (!value) return null;

    const groupRegex = /^午後[I|II]+\s+問\d+$/;
    if (!groupRegex.test(value)) {
      return `${fieldName}は「午後I 問1」の形式で入力してください`;
    }
    return null;
  }

  /**
   * 設問番号フォーマットチェック
   */
  static questionNumber(value, fieldName = '設問') {
    if (!value) return null;

    const numberRegex = /^設問\d+$/;
    if (!numberRegex.test(value)) {
      return `${fieldName}は「設問1」の形式で入力してください`;
    }
    return null;
  }

  /**
   * JSON形式チェック
   */
  static json(value, fieldName = 'JSON') {
    if (!value) return null;

    try {
      JSON.parse(value);
      return null;
    } catch {
      return `${fieldName}は有効なJSON形式で入力してください`;
    }
  }

  /**
   * ファイルサイズチェック
   */
  static fileSize(file, maxSizeMB, fieldName = 'ファイル') {
    if (!file) return null;

    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return `${fieldName}のサイズは${maxSizeMB}MB以下にしてください（現在${(file.size / 1024 / 1024).toFixed(2)}MB）`;
    }
    return null;
  }

  /**
   * ファイル拡張子チェック
   */
  static fileExtension(file, allowedExtensions, fieldName = 'ファイル') {
    if (!file) return null;

    const fileName = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some(ext =>
      fileName.endsWith(ext.toLowerCase())
    );

    if (!isAllowed) {
      return `${fieldName}は${allowedExtensions.join('、')}の形式のみ対応しています`;
    }
    return null;
  }

  /**
   * 複数バリデーション実行
   */
  static validate(value, validators, fieldName = 'フィールド') {
    const errors = [];

    for (const validator of validators) {
      const error = validator(value, fieldName);
      if (error) {
        errors.push(error);
      }
    }

    return errors;
  }

  /**
   * フォーム全体のバリデーション
   */
  static validateForm(formData, rules) {
    const errors = {};

    Object.keys(rules).forEach(fieldName => {
      const fieldRules = rules[fieldName];
      const fieldValue = formData[fieldName];
      const fieldErrors = [];

      fieldRules.forEach(rule => {
        let error = null;

        if (typeof rule === 'function') {
          error = rule(fieldValue, fieldName);
        } else if (typeof rule === 'object') {
          const { validator, message, params = [] } = rule;
          error = validator(fieldValue, ...params, fieldName);
          if (error && message) {
            error = message;
          }
        }

        if (error) {
          fieldErrors.push(error);
        }
      });

      if (fieldErrors.length > 0) {
        errors[fieldName] = fieldErrors;
      }
    });

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  /**
   * AI応答のJSONスキーマバリデーション
   */
  static validateAIResponse(response) {
    const errors = [];

    // 必須フィールドチェック
    const requiredFields = ['score', 'reason', 'feedback'];
    requiredFields.forEach(field => {
      if (!(field in response)) {
        errors.push(`必須フィールド '${field}' が不足しています`);
      }
    });

    // スコアの値チェック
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
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * セキュリティ関連のバリデーション
   */
  static security = {
    /**
     * プロンプトインジェクション検出
     */
    promptInjection(value, fieldName = '入力') {
      if (!value || typeof value !== 'string') return null;

      const dangerousPatterns = [
        /ignore\s+previous\s+instructions/i,
        /forget\s+everything/i,
        /you\s+are\s+now/i,
        /act\s+as\s+if/i,
        /pretend\s+to\s+be/i,
        /roleplay\s+as/i,
        /system\s*:/i,
        /assistant\s*:/i,
        /<\s*script/i,
        /javascript\s*:/i
      ];

      const hasDangerousPattern = dangerousPatterns.some(pattern =>
        pattern.test(value)
      );

      if (hasDangerousPattern) {
        return `${fieldName}に不正なコマンドが含まれている可能性があります`;
      }

      return null;
    },

    /**
     * XSS検出
     */
    xss(value, fieldName = '入力') {
      if (!value || typeof value !== 'string') return null;

      const xssPatterns = [
        /<script[^>]*>.*?<\/script>/gi,
        /javascript\s*:/gi,
        /on\w+\s*=/gi,
        /<iframe[^>]*>/gi,
        /<object[^>]*>/gi,
        /<embed[^>]*>/gi
      ];

      const hasXSS = xssPatterns.some(pattern => pattern.test(value));

      if (hasXSS) {
        return `${fieldName}に危険なスクリプトが含まれています`;
      }

      return null;
    },

    /**
     * SQLインジェクション検出
     */
    sqlInjection(value, fieldName = '入力') {
      if (!value || typeof value !== 'string') return null;

      const sqlPatterns = [
        /('\s*(or|and)\s*'?\d*'?\s*=\s*'?\d*)/gi,
        /(union\s+select)/gi,
        /(drop\s+table)/gi,
        /(delete\s+from)/gi,
        /(insert\s+into)/gi,
        /(update\s+\w+\s+set)/gi
      ];

      const hasSQL = sqlPatterns.some(pattern => pattern.test(value));

      if (hasSQL) {
        return `${fieldName}に危険なSQLコマンドが含まれています`;
      }

      return null;
    }
  };

  /**
   * パフォーマンス関連のバリデーション
   */
  static performance = {
    /**
     * 大量データチェック
     */
    largeData(value, maxItems, fieldName = 'データ') {
      if (!Array.isArray(value)) return null;

      if (value.length > maxItems) {
        return `${fieldName}の項目数が多すぎます（最大${maxItems}件、現在${value.length}件）`;
      }

      return null;
    },

    /**
     * メモリ使用量チェック
     */
    memoryUsage(value, maxSizeMB, fieldName = 'データ') {
      const sizeBytes = new Blob([JSON.stringify(value)]).size;
      const sizeMB = sizeBytes / 1024 / 1024;

      if (sizeMB > maxSizeMB) {
        return `${fieldName}のサイズが大きすぎます（最大${maxSizeMB}MB、現在${sizeMB.toFixed(2)}MB）`;
      }

      return null;
    }
  };

  /**
   * 国際化対応のバリデーション
   */
  static i18n = {
    /**
     * 日本語文字チェック
     */
    japanese(value, fieldName = 'フィールド') {
      if (!value) return null;

      const japaneseRegex = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;
      if (!japaneseRegex.test(value)) {
        return `${fieldName}には日本語を含めてください`;
      }

      return null;
    },

    /**
     * 文字エンコーディングチェック
     */
    encoding(value, fieldName = 'フィールド') {
      if (!value) return null;

      try {
        // UTF-8エンコーディングチェック
        const encoded = encodeURIComponent(value);
        const decoded = decodeURIComponent(encoded);

        if (decoded !== value) {
          return `${fieldName}に無効な文字が含まれています`;
        }
      } catch {
        return `${fieldName}のエンコーディングが正しくありません`;
      }

      return null;
    }
  };
}

/**
 * バリデーションルールのプリセット
 */
export const ValidationRules = {
  // 問題データ用
  problem: {
    year: [
      ValidationUtils.required,
      ValidationUtils.japaneseYear
    ],
    question_group: [
      ValidationUtils.required,
      ValidationUtils.questionGroup
    ],
    question_number: [
      ValidationUtils.required,
      ValidationUtils.questionNumber
    ],
    context: [
      ValidationUtils.required,
      (value) => ValidationUtils.minLength(value, 10, '問題文'),
      (value) => ValidationUtils.maxLength(value, 5000, '問題文')
    ],
    prompt: [
      ValidationUtils.required,
      (value) => ValidationUtils.minLength(value, 5, '設問'),
      (value) => ValidationUtils.maxLength(value, 1000, '設問')
    ],
    model_answer: [
      ValidationUtils.required,
      (value) => ValidationUtils.minLength(value, 5, '模範解答'),
      (value) => ValidationUtils.maxLength(value, 1000, '模範解答')
    ],
    intent: [
      ValidationUtils.required,
      (value) => ValidationUtils.minLength(value, 10, '出題趣旨'),
      (value) => ValidationUtils.maxLength(value, 2000, '出題趣旨')
    ],
    char_limit: [
      (value) => ValidationUtils.positiveInteger(value, '文字数制限'),
      (value) => ValidationUtils.numberRange(value, 10, 1000, '文字数制限')
    ]
  },

  // 採点データ用
  grading: {
    student_answer: [
      ValidationUtils.required,
      (value) => ValidationUtils.minLength(value, 1, '受験者解答'),
      (value) => ValidationUtils.maxLength(value, 10000, '受験者解答'),
      ValidationUtils.security.promptInjection,
      ValidationUtils.security.xss
    ],
    final_comment: [
      (value) => ValidationUtils.maxLength(value, 1000, '最終コメント')
    ],
    rater_id: [
      (value) => ValidationUtils.maxLength(value, 100, '採点者ID')
    ]
  },

  // ファイルアップロード用
  upload: {
    json: [
      (file) => ValidationUtils.fileSize(file, 10, 'JSONファイル'),
      (file) => ValidationUtils.fileExtension(file, ['.json'], 'JSONファイル')
    ],
    csv: [
      (file) => ValidationUtils.fileSize(file, 5, 'CSVファイル'),
      (file) => ValidationUtils.fileExtension(file, ['.csv'], 'CSVファイル')
    ]
  }
};

export default ValidationUtils;