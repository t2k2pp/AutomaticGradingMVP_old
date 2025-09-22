/**
 * エラーハンドリングユーティリティ
 * 統一されたエラー処理とユーザーへの通知
 */

export class ErrorHandler {
  constructor() {
    this.errorLog = [];
    this.maxLogSize = 100;
    this.setupGlobalHandlers();
  }

  /**
   * グローバルエラーハンドラー設定
   */
  setupGlobalHandlers() {
    // JavaScript エラー
    window.addEventListener('error', (event) => {
      this.handleError({
        type: 'javascript',
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error,
        stack: event.error?.stack
      });
    });

    // Promise 拒否
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError({
        type: 'promise',
        message: event.reason?.message || String(event.reason),
        error: event.reason,
        stack: event.reason?.stack
      });
    });

    // リソース読み込みエラー
    window.addEventListener('error', (event) => {
      if (event.target !== window) {
        this.handleError({
          type: 'resource',
          message: `Failed to load resource: ${event.target.src || event.target.href}`,
          element: event.target.tagName,
          source: event.target.src || event.target.href
        });
      }
    }, true);
  }

  /**
   * エラー処理メイン関数
   */
  handleError(errorInfo) {
    const error = this.normalizeError(errorInfo);

    // ログに記録
    this.logError(error);

    // ユーザーに通知（重要度に応じて）
    this.notifyUser(error);

    // 開発環境ではコンソールに詳細出力
    if (this.isDevelopment()) {
      console.group('🚨 Error Details');
      console.error('Type:', error.type);
      console.error('Message:', error.message);
      console.error('Stack:', error.stack);
      console.error('Context:', error.context);
      console.error('Timestamp:', error.timestamp);
      console.groupEnd();
    }

    // 重要なエラーの場合はサーバーに送信
    if (this.isCriticalError(error)) {
      this.reportErrorToServer(error);
    }
  }

  /**
   * エラー情報正規化
   */
  normalizeError(errorInfo) {
    if (errorInfo instanceof Error) {
      return {
        type: 'error',
        message: errorInfo.message,
        stack: errorInfo.stack,
        name: errorInfo.name,
        timestamp: new Date().toISOString(),
        context: this.getContext()
      };
    }

    return {
      type: errorInfo.type || 'unknown',
      message: errorInfo.message || 'Unknown error',
      stack: errorInfo.stack || errorInfo.error?.stack,
      filename: errorInfo.filename,
      lineno: errorInfo.lineno,
      colno: errorInfo.colno,
      element: errorInfo.element,
      source: errorInfo.source,
      timestamp: new Date().toISOString(),
      context: this.getContext()
    };
  }

  /**
   * コンテキスト情報取得
   */
  getContext() {
    return {
      url: window.location.href,
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      timestamp: new Date().toISOString(),
      user: this.getCurrentUser(),
      page: this.getCurrentPage()
    };
  }

  /**
   * 現在のユーザー情報取得
   */
  getCurrentUser() {
    try {
      const raterInfo = localStorage.getItem('ipa_pm_rater_info');
      return raterInfo ? JSON.parse(raterInfo) : null;
    } catch {
      return null;
    }
  }

  /**
   * 現在のページ情報取得
   */
  getCurrentPage() {
    const activePage = document.querySelector('.page.active');
    return activePage ? activePage.id : 'unknown';
  }

  /**
   * エラーログ記録
   */
  logError(error) {
    this.errorLog.unshift(error);

    // ログサイズ制限
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    // ローカルストレージに保存（開発用）
    if (this.isDevelopment()) {
      try {
        const recentErrors = this.errorLog.slice(0, 10);
        localStorage.setItem('ipa_pm_error_log', JSON.stringify(recentErrors));
      } catch {
        // ローカルストレージ容量制限時は無視
      }
    }
  }

  /**
   * ユーザーへの通知
   */
  notifyUser(error) {
    const severity = this.getErrorSeverity(error);
    const userMessage = this.getUserFriendlyMessage(error);

    if (window.app?.notifications) {
      switch (severity) {
        case 'critical':
          window.app.notifications.error(
            'システムエラー',
            userMessage,
            { duration: 0, persistent: true }
          );
          break;
        case 'warning':
          window.app.notifications.warning(
            '警告',
            userMessage,
            { duration: 8000 }
          );
          break;
        case 'info':
          // 情報レベルはログのみ
          break;
      }
    }
  }

  /**
   * エラー重要度判定
   */
  getErrorSeverity(error) {
    // クリティカルエラー
    const criticalPatterns = [
      /database/i,
      /indexeddb/i,
      /network/i,
      /api.*error/i,
      /failed.*to.*fetch/i,
      /unauthorized/i,
      /forbidden/i
    ];

    // 警告レベル
    const warningPatterns = [
      /validation/i,
      /invalid.*input/i,
      /permission.*denied/i,
      /quota.*exceeded/i,
      /timeout/i
    ];

    const message = error.message || '';

    if (criticalPatterns.some(pattern => pattern.test(message))) {
      return 'critical';
    }

    if (warningPatterns.some(pattern => pattern.test(message))) {
      return 'warning';
    }

    return 'info';
  }

  /**
   * ユーザーフレンドリーなメッセージ生成
   */
  getUserFriendlyMessage(error) {
    const message = error.message || '';

    // よくあるエラーのマッピング
    const errorMappings = {
      'Failed to fetch': 'サーバーに接続できません。ネットワーク接続を確認してください。',
      'Network error': 'ネットワークエラーが発生しました。しばらく時間をおいて再試行してください。',
      'Quota exceeded': 'ストレージ容量が不足しています。不要なデータを削除してください。',
      'Permission denied': 'アクセス権限がありません。',
      'Unauthorized': '認証が必要です。',
      'Forbidden': 'アクセスが禁止されています。',
      'Timeout': 'タイムアウトが発生しました。再試行してください。'
    };

    for (const [pattern, friendlyMessage] of Object.entries(errorMappings)) {
      if (message.includes(pattern)) {
        return friendlyMessage;
      }
    }

    // 開発環境では詳細メッセージ、本番環境では汎用メッセージ
    if (this.isDevelopment()) {
      return message;
    } else {
      return '予期しないエラーが発生しました。しばらく時間をおいて再試行してください。';
    }
  }

  /**
   * クリティカルエラー判定
   */
  isCriticalError(error) {
    const criticalTypes = ['database', 'network', 'security'];
    return criticalTypes.includes(error.type) ||
           this.getErrorSeverity(error) === 'critical';
  }

  /**
   * サーバーにエラーレポート送信
   */
  async reportErrorToServer(error) {
    try {
      const reportData = {
        error: {
          type: error.type,
          message: error.message,
          stack: error.stack,
          timestamp: error.timestamp
        },
        context: error.context,
        sessionId: this.getSessionId(),
        version: 'MVP v1.0.0'
      };

      await fetch('/api/error-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(reportData)
      });

    } catch (reportError) {
      console.warn('Failed to report error to server:', reportError);
    }
  }

  /**
   * セッションID取得
   */
  getSessionId() {
    let sessionId = sessionStorage.getItem('ipa_pm_session_id');

    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem('ipa_pm_session_id', sessionId);
    }

    return sessionId;
  }

  /**
   * 開発環境判定
   */
  isDevelopment() {
    return window.location.hostname === 'localhost' ||
           window.location.hostname === '127.0.0.1' ||
           window.location.search.includes('debug=true');
  }

  /**
   * 特定タイプのエラーハンドラー
   */
  static handlers = {
    /**
     * データベースエラー
     */
    database(error, context = {}) {
      return new ErrorHandler().handleError({
        type: 'database',
        message: error.message || 'Database operation failed',
        error,
        context
      });
    },

    /**
     * ネットワークエラー
     */
    network(error, context = {}) {
      return new ErrorHandler().handleError({
        type: 'network',
        message: error.message || 'Network request failed',
        error,
        context
      });
    },

    /**
     * バリデーションエラー
     */
    validation(errors, context = {}) {
      const message = Array.isArray(errors) ? errors.join(', ') : errors;

      return new ErrorHandler().handleError({
        type: 'validation',
        message: `Validation failed: ${message}`,
        context
      });
    },

    /**
     * AI APIエラー
     */
    ai(error, context = {}) {
      return new ErrorHandler().handleError({
        type: 'ai',
        message: error.message || 'AI service error',
        error,
        context
      });
    },

    /**
     * ファイル操作エラー
     */
    file(error, context = {}) {
      return new ErrorHandler().handleError({
        type: 'file',
        message: error.message || 'File operation failed',
        error,
        context
      });
    }
  };

  /**
   * エラーログ取得
   */
  getErrorLog() {
    return [...this.errorLog];
  }

  /**
   * エラーログクリア
   */
  clearErrorLog() {
    this.errorLog = [];
    localStorage.removeItem('ipa_pm_error_log');
  }

  /**
   * エラー統計取得
   */
  getErrorStats() {
    const stats = {
      total: this.errorLog.length,
      byType: {},
      bySeverity: {},
      recent: this.errorLog.slice(0, 5)
    };

    this.errorLog.forEach(error => {
      const type = error.type || 'unknown';
      const severity = this.getErrorSeverity(error);

      stats.byType[type] = (stats.byType[type] || 0) + 1;
      stats.bySeverity[severity] = (stats.bySeverity[severity] || 0) + 1;
    });

    return stats;
  }

  /**
   * エラーログエクスポート
   */
  exportErrorLog() {
    const exportData = {
      timestamp: new Date().toISOString(),
      version: 'MVP v1.0.0',
      context: this.getContext(),
      errors: this.errorLog,
      stats: this.getErrorStats()
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-log-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// グローバルエラーハンドラーインスタンス
const globalErrorHandler = new ErrorHandler();

// コンビニエンス関数をエクスポート
export const handleError = (error, context) => {
  globalErrorHandler.handleError(error, context);
};

export const handleDatabaseError = ErrorHandler.handlers.database;
export const handleNetworkError = ErrorHandler.handlers.network;
export const handleValidationError = ErrorHandler.handlers.validation;
export const handleAIError = ErrorHandler.handlers.ai;
export const handleFileError = ErrorHandler.handlers.file;

export default globalErrorHandler;