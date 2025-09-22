/**
 * UI管理クラス
 * モーダル、ローディング、通知などの共通UI要素を管理
 */

export class UIManager {
  constructor() {
    this.modals = new Map();
    this.loadingElement = null;
    this.initializeElements();
  }

  /**
   * UI要素を初期化
   */
  initializeElements() {
    this.loadingElement = document.getElementById('loading');
  }

  /**
   * ローディング表示
   */
  showLoading(message = '処理中...') {
    if (this.loadingElement) {
      const textElement = this.loadingElement.querySelector('p');
      if (textElement) {
        textElement.textContent = message;
      }
      this.loadingElement.classList.add('active');
    }
  }

  /**
   * ローディング非表示
   */
  hideLoading() {
    if (this.loadingElement) {
      this.loadingElement.classList.remove('active');
    }
  }

  /**
   * モーダル表示
   */
  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
      this.modals.set(modalId, modal);

      // フォーカス管理
      const firstInput = modal.querySelector('input, textarea, select, button');
      if (firstInput) {
        firstInput.focus();
      }

      // ESCキーでモーダルを閉じる
      const escHandler = (e) => {
        if (e.key === 'Escape') {
          this.hideModal(modalId);
          document.removeEventListener('keydown', escHandler);
        }
      };
      document.addEventListener('keydown', escHandler);
    }
  }

  /**
   * モーダル非表示
   */
  hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('active');
      this.modals.delete(modalId);
    }
  }

  /**
   * 全モーダル非表示
   */
  hideAllModals() {
    this.modals.forEach((modal, modalId) => {
      this.hideModal(modalId);
    });
  }

  /**
   * 確認ダイアログ表示
   */
  async showConfirm(title, message, options = {}) {
    return new Promise((resolve) => {
      const {
        confirmText = '確認',
        cancelText = 'キャンセル',
        type = 'info'
      } = options;

      // 確認ダイアログHTML生成
      const dialogId = `confirm-${Date.now()}`;
      const dialogHTML = `
        <div id="${dialogId}" class="modal active">
          <div class="modal-content">
            <div class="modal-header">
              <h3>${this.escapeHtml(title)}</h3>
            </div>
            <div class="modal-body">
              <p class="confirm-message ${type}">${this.escapeHtml(message)}</p>
              <div class="form-actions">
                <button type="button" class="btn btn-primary confirm-yes">${this.escapeHtml(confirmText)}</button>
                <button type="button" class="btn btn-outline confirm-no">${this.escapeHtml(cancelText)}</button>
              </div>
            </div>
          </div>
        </div>
      `;

      // DOMに追加
      document.body.insertAdjacentHTML('beforeend', dialogHTML);
      const dialog = document.getElementById(dialogId);

      // イベントリスナー設定
      const yesBtn = dialog.querySelector('.confirm-yes');
      const noBtn = dialog.querySelector('.confirm-no');

      const cleanup = () => {
        dialog.remove();
      };

      yesBtn.addEventListener('click', () => {
        cleanup();
        resolve(true);
      });

      noBtn.addEventListener('click', () => {
        cleanup();
        resolve(false);
      });

      // モーダル外クリックで閉じる
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
          cleanup();
          resolve(false);
        }
      });

      // ESCキーで閉じる
      const escHandler = (e) => {
        if (e.key === 'Escape') {
          cleanup();
          resolve(false);
          document.removeEventListener('keydown', escHandler);
        }
      };
      document.addEventListener('keydown', escHandler);

      // フォーカス設定
      yesBtn.focus();
    });
  }

  /**
   * プロンプトダイアログ表示
   */
  async showPrompt(title, message, defaultValue = '') {
    return new Promise((resolve) => {
      const dialogId = `prompt-${Date.now()}`;
      const dialogHTML = `
        <div id="${dialogId}" class="modal active">
          <div class="modal-content">
            <div class="modal-header">
              <h3>${this.escapeHtml(title)}</h3>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label>${this.escapeHtml(message)}</label>
                <input type="text" class="prompt-input" value="${this.escapeHtml(defaultValue)}">
              </div>
              <div class="form-actions">
                <button type="button" class="btn btn-primary prompt-ok">OK</button>
                <button type="button" class="btn btn-outline prompt-cancel">キャンセル</button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('beforeend', dialogHTML);
      const dialog = document.getElementById(dialogId);
      const input = dialog.querySelector('.prompt-input');
      const okBtn = dialog.querySelector('.prompt-ok');
      const cancelBtn = dialog.querySelector('.prompt-cancel');

      const cleanup = () => {
        dialog.remove();
      };

      const submit = () => {
        const value = input.value.trim();
        cleanup();
        resolve(value || null);
      };

      okBtn.addEventListener('click', submit);
      cancelBtn.addEventListener('click', () => {
        cleanup();
        resolve(null);
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          submit();
        } else if (e.key === 'Escape') {
          cleanup();
          resolve(null);
        }
      });

      // フォーカス設定と全選択
      input.focus();
      input.select();
    });
  }

  /**
   * 折りたたみセクション設定
   */
  setupCollapsibleSections() {
    document.querySelectorAll('.section-header').forEach(header => {
      header.addEventListener('click', () => {
        const targetId = header.dataset.target;
        const content = document.getElementById(targetId);

        if (content) {
          const isExpanded = content.classList.contains('expanded');

          if (isExpanded) {
            content.classList.remove('expanded');
            header.querySelector('.expand-icon').style.transform = 'rotate(0deg)';
          } else {
            content.classList.add('expanded');
            header.querySelector('.expand-icon').style.transform = 'rotate(180deg)';
          }
        }
      });
    });
  }

  /**
   * フォームデータ収集
   */
  collectFormData(formElement) {
    const formData = new FormData(formElement);
    const data = {};

    for (const [key, value] of formData.entries()) {
      data[key] = value;
    }

    // テキストエリアと入力フィールドの値も個別に収集
    const inputs = formElement.querySelectorAll('input, textarea, select');
    inputs.forEach(input => {
      if (input.id) {
        const key = input.id.replace('form-', '').replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
        data[key] = input.value;
      }
    });

    return data;
  }

  /**
   * フォームデータ設定
   */
  setFormData(formElement, data) {
    Object.keys(data).forEach(key => {
      const input = formElement.querySelector(`#form-${this.camelToKebab(key)}`);
      if (input) {
        input.value = data[key] || '';
      }
    });
  }

  /**
   * フォームクリア
   */
  clearForm(formElement) {
    const inputs = formElement.querySelectorAll('input, textarea, select');
    inputs.forEach(input => {
      if (input.type === 'checkbox' || input.type === 'radio') {
        input.checked = false;
      } else {
        input.value = '';
      }
    });
  }

  /**
   * フォームバリデーション
   */
  validateForm(formElement) {
    const errors = [];
    const requiredInputs = formElement.querySelectorAll('[required]');

    requiredInputs.forEach(input => {
      if (!input.value.trim()) {
        const label = formElement.querySelector(`label[for="${input.id}"]`);
        const fieldName = label ? label.textContent.replace('*', '').trim() : input.id;
        errors.push(`${fieldName}は必須項目です`);

        // エラー表示スタイル
        input.style.borderColor = 'var(--danger-color)';
      } else {
        // エラー解除
        input.style.borderColor = '';
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 要素の表示/非表示切り替え
   */
  toggleVisibility(element, visible) {
    if (typeof element === 'string') {
      element = document.getElementById(element);
    }

    if (element) {
      element.style.display = visible ? 'block' : 'none';
    }
  }

  /**
   * 要素のテキスト設定
   */
  setText(element, text) {
    if (typeof element === 'string') {
      element = document.getElementById(element);
    }

    if (element) {
      element.textContent = text;
    }
  }

  /**
   * 要素のHTML設定
   */
  setHTML(element, html) {
    if (typeof element === 'string') {
      element = document.getElementById(element);
    }

    if (element) {
      element.innerHTML = html;
    }
  }

  /**
   * CSSクラスの追加/削除
   */
  toggleClass(element, className, force) {
    if (typeof element === 'string') {
      element = document.getElementById(element);
    }

    if (element) {
      if (force !== undefined) {
        element.classList.toggle(className, force);
      } else {
        element.classList.toggle(className);
      }
    }
  }

  /**
   * スムーズスクロール
   */
  scrollToElement(element, options = {}) {
    if (typeof element === 'string') {
      element = document.getElementById(element);
    }

    if (element) {
      element.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
        ...options
      });
    }
  }

  /**
   * 文字列エスケープ
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * キャメルケースをケバブケースに変換
   */
  camelToKebab(str) {
    return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
  }

  /**
   * ファイルダウンロード
   */
  downloadFile(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  /**
   * ファイル読み込み
   */
  async readFile(acceptedTypes = '*/*') {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = acceptedTypes;

      input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) {
          resolve(null);
          return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          resolve({
            name: file.name,
            type: file.type,
            size: file.size,
            content: e.target.result
          });
        };
        reader.onerror = () => {
          reject(new Error('ファイル読み込みエラー'));
        };

        reader.readAsText(file);
      };

      input.click();
    });
  }

  /**
   * コピー・ツー・クリップボード
   */
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.warn('クリップボード書き込みエラー:', error);

      // フォールバック
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();

      try {
        document.execCommand('copy');
        document.body.removeChild(textArea);
        return true;
      } catch (fallbackError) {
        document.body.removeChild(textArea);
        return false;
      }
    }
  }

  /**
   * デバウンス関数
   */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * スロットル関数
   */
  throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
}