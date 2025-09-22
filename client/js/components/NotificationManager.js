/**
 * 通知管理クラス
 * トースト通知の表示と管理
 */

export class NotificationManager {
  constructor() {
    this.notifications = new Map();
    this.container = null;
    this.maxNotifications = 5;
    this.defaultDuration = 5000;
    this.init();
  }

  /**
   * 初期化
   */
  init() {
    this.container = document.getElementById('notifications');
    if (!this.container) {
      console.warn('通知コンテナが見つかりません');
    }
  }

  /**
   * 通知を表示
   * @param {string} title - タイトル
   * @param {string} type - タイプ (success, warning, error, info)
   * @param {string} message - メッセージ
   * @param {Object} options - オプション
   */
  show(title, type = 'info', message = '', options = {}) {
    const {
      duration = this.defaultDuration,
      closable = true,
      persistent = false,
      action = null
    } = options;

    const id = this.generateId();
    const notification = this.createNotification(id, title, type, message, {
      duration,
      closable,
      persistent,
      action
    });

    // 既存通知数制限
    this.limitNotifications();

    // コンテナに追加
    if (this.container) {
      this.container.appendChild(notification);
      this.notifications.set(id, notification);

      // アニメーション表示
      requestAnimationFrame(() => {
        notification.classList.add('show');
      });

      // 自動消去タイマー設定
      if (!persistent && duration > 0) {
        setTimeout(() => {
          this.hide(id);
        }, duration);
      }
    }

    return id;
  }

  /**
   * 通知要素を作成
   */
  createNotification(id, title, type, message, options) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.dataset.id = id;

    const iconMap = {
      success: '✅',
      warning: '⚠️',
      error: '❌',
      info: 'ℹ️'
    };

    const icon = iconMap[type] || iconMap.info;

    notification.innerHTML = `
      <div class="notification-header">
        <span class="notification-icon">${icon}</span>
        <span class="notification-title">${this.escapeHtml(title)}</span>
        ${options.closable ? '<button class="notification-close">&times;</button>' : ''}
      </div>
      ${message ? `<div class="notification-message">${this.escapeHtml(message)}</div>` : ''}
      ${options.action ? this.createActionButtons(options.action) : ''}
    `;

    // イベントリスナー設定
    this.setupEventListeners(notification, id, options);

    return notification;
  }

  /**
   * アクションボタンを作成
   */
  createActionButtons(action) {
    if (Array.isArray(action)) {
      const buttons = action.map(btn =>
        `<button class="btn btn-sm notification-action" data-action="${btn.action}">${this.escapeHtml(btn.text)}</button>`
      ).join('');

      return `<div class="notification-actions">${buttons}</div>`;
    } else if (typeof action === 'object') {
      return `
        <div class="notification-actions">
          <button class="btn btn-sm notification-action" data-action="${action.action}">
            ${this.escapeHtml(action.text)}
          </button>
        </div>
      `;
    }

    return '';
  }

  /**
   * イベントリスナー設定
   */
  setupEventListeners(notification, id, options) {
    // 閉じるボタン
    const closeBtn = notification.querySelector('.notification-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.hide(id);
      });
    }

    // アクションボタン
    const actionButtons = notification.querySelectorAll('.notification-action');
    actionButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const actionType = e.target.dataset.action;

        if (options.action) {
          const actions = Array.isArray(options.action) ? options.action : [options.action];
          const actionConfig = actions.find(a => a.action === actionType);

          if (actionConfig && actionConfig.handler) {
            actionConfig.handler(id, actionType);
          }
        }

        // アクション実行後に通知を閉じる
        this.hide(id);
      });
    });

    // ホバー時の一時停止
    notification.addEventListener('mouseenter', () => {
      notification.classList.add('paused');
    });

    notification.addEventListener('mouseleave', () => {
      notification.classList.remove('paused');
    });
  }

  /**
   * 通知を隠す
   */
  hide(id) {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.classList.add('hiding');

      // アニメーション終了後に削除
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
        this.notifications.delete(id);
      }, 300);
    }
  }

  /**
   * 全通知をクリア
   */
  clear() {
    this.notifications.forEach((notification, id) => {
      this.hide(id);
    });
  }

  /**
   * 通知数制限
   */
  limitNotifications() {
    if (this.notifications.size >= this.maxNotifications) {
      const oldestId = this.notifications.keys().next().value;
      this.hide(oldestId);
    }
  }

  /**
   * 成功通知のショートカット
   */
  success(title, message = '', options = {}) {
    return this.show(title, 'success', message, options);
  }

  /**
   * 警告通知のショートカット
   */
  warning(title, message = '', options = {}) {
    return this.show(title, 'warning', message, options);
  }

  /**
   * エラー通知のショートカット
   */
  error(title, message = '', options = {}) {
    return this.show(title, 'error', message, {
      duration: 8000, // エラーは長めに表示
      ...options
    });
  }

  /**
   * 情報通知のショートカット
   */
  info(title, message = '', options = {}) {
    return this.show(title, 'info', message, options);
  }

  /**
   * 進行状況通知
   */
  progress(title, message = '', progress = 0, options = {}) {
    const id = this.generateId();
    const notification = document.createElement('div');
    notification.className = 'notification info progress-notification';
    notification.dataset.id = id;

    notification.innerHTML = `
      <div class="notification-header">
        <span class="notification-icon">⏳</span>
        <span class="notification-title">${this.escapeHtml(title)}</span>
        ${options.closable !== false ? '<button class="notification-close">&times;</button>' : ''}
      </div>
      ${message ? `<div class="notification-message">${this.escapeHtml(message)}</div>` : ''}
      <div class="progress-bar">
        <div class="progress-fill" style="width: ${Math.max(0, Math.min(100, progress))}%"></div>
      </div>
      <div class="progress-text">${Math.round(progress)}%</div>
    `;

    this.setupEventListeners(notification, id, options);

    if (this.container) {
      this.container.appendChild(notification);
      this.notifications.set(id, notification);

      requestAnimationFrame(() => {
        notification.classList.add('show');
      });
    }

    return {
      id,
      update: (newProgress, newMessage) => {
        this.updateProgress(id, newProgress, newMessage);
      },
      complete: (completeMessage) => {
        this.completeProgress(id, completeMessage);
      },
      error: (errorMessage) => {
        this.errorProgress(id, errorMessage);
      }
    };
  }

  /**
   * 進行状況を更新
   */
  updateProgress(id, progress, message) {
    const notification = this.notifications.get(id);
    if (notification) {
      const progressFill = notification.querySelector('.progress-fill');
      const progressText = notification.querySelector('.progress-text');
      const messageElement = notification.querySelector('.notification-message');

      if (progressFill) {
        progressFill.style.width = `${Math.max(0, Math.min(100, progress))}%`;
      }

      if (progressText) {
        progressText.textContent = `${Math.round(progress)}%`;
      }

      if (message && messageElement) {
        messageElement.textContent = message;
      }
    }
  }

  /**
   * 進行状況完了
   */
  completeProgress(id, message) {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.classList.remove('info');
      notification.classList.add('success');

      const icon = notification.querySelector('.notification-icon');
      if (icon) {
        icon.textContent = '✅';
      }

      const messageElement = notification.querySelector('.notification-message');
      if (message && messageElement) {
        messageElement.textContent = message;
      }

      const progressBar = notification.querySelector('.progress-bar');
      const progressText = notification.querySelector('.progress-text');

      if (progressBar) progressBar.style.display = 'none';
      if (progressText) progressText.style.display = 'none';

      // 3秒後に自動削除
      setTimeout(() => {
        this.hide(id);
      }, 3000);
    }
  }

  /**
   * 進行状況エラー
   */
  errorProgress(id, message) {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.classList.remove('info');
      notification.classList.add('error');

      const icon = notification.querySelector('.notification-icon');
      if (icon) {
        icon.textContent = '❌';
      }

      const messageElement = notification.querySelector('.notification-message');
      if (message && messageElement) {
        messageElement.textContent = message;
      }

      const progressBar = notification.querySelector('.progress-bar');
      const progressText = notification.querySelector('.progress-text');

      if (progressBar) progressBar.style.display = 'none';
      if (progressText) progressText.style.display = 'none';
    }
  }

  /**
   * カスタム通知
   */
  custom(content, type = 'info', options = {}) {
    const id = this.generateId();
    const notification = document.createElement('div');
    notification.className = `notification ${type} custom-notification`;
    notification.dataset.id = id;

    if (typeof content === 'string') {
      notification.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      notification.appendChild(content);
    }

    this.setupEventListeners(notification, id, options);

    if (this.container) {
      this.container.appendChild(notification);
      this.notifications.set(id, notification);

      requestAnimationFrame(() => {
        notification.classList.add('show');
      });

      if (!options.persistent && options.duration !== 0) {
        setTimeout(() => {
          this.hide(id);
        }, options.duration || this.defaultDuration);
      }
    }

    return id;
  }

  /**
   * ID生成
   */
  generateId() {
    return `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * HTML エスケープ
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * 設定更新
   */
  updateSettings(settings) {
    if (settings.maxNotifications !== undefined) {
      this.maxNotifications = settings.maxNotifications;
    }

    if (settings.defaultDuration !== undefined) {
      this.defaultDuration = settings.defaultDuration;
    }
  }

  /**
   * 統計情報取得
   */
  getStats() {
    return {
      active: this.notifications.size,
      maxNotifications: this.maxNotifications,
      defaultDuration: this.defaultDuration
    };
  }
}