/**
 * IPA PM試験 AI一次採点システム - メインアプリケーション
 */

import databaseService from './services/database.js';
import ruleBasedEvaluationService from './services/ruleBasedEvaluation.js';
import aiService from './services/aiService.js';
import { UIManager } from './components/UIManager.js';
import { ProblemManager } from './components/ProblemManager.js';
import { GradingManager } from './components/GradingManager.js';
import { HistoryManager } from './components/HistoryManager.js';
import { NotificationManager } from './components/NotificationManager.js';

class App {
  constructor() {
    this.ui = new UIManager();
    this.problemManager = new ProblemManager();
    this.gradingManager = new GradingManager();
    this.historyManager = new HistoryManager();
    this.notifications = new NotificationManager();

    this.isInitialized = false;
    this.currentRaterInfo = this.loadRaterInfo();
  }

  /**
   * アプリケーション初期化
   */
  async init() {
    try {
      this.showLoading('システムを初期化しています...');

      // データベース初期化
      await databaseService.init();
      this.updateStatus('database', 'ready', 'DB: 準備完了');

      // サーバー状態確認
      await this.checkServerStatus();

      // UI初期化
      this.initializeUI();

      // コンポーネント初期化
      await this.problemManager.init();
      await this.gradingManager.init();
      await this.historyManager.init();

      // システム情報表示
      this.displaySystemInfo();

      this.isInitialized = true;
      this.hideLoading();

      this.notifications.show('システム初期化完了', 'success',
        'IPA PM試験 AI一次採点システムが正常に起動しました。');

      console.log('🚀 IPA PM試験 AI一次採点システム MVP v1.0.0 起動完了');

    } catch (error) {
      console.error('アプリケーション初期化エラー:', error);
      this.hideLoading();
      this.notifications.show('初期化エラー', 'error',
        `システムの初期化に失敗しました: ${error.message}`);
    }
  }

  /**
   * サーバー状態確認
   */
  async checkServerStatus() {
    try {
      const response = await fetch('/api/health');
      const result = await response.json();

      if (response.ok && result.status === 'ok') {
        this.updateStatus('server', 'ready', `サーバー: オンライン (${result.version || 'v1.0.0'})`);
      } else {
        throw new Error('サーバーが応答しません');
      }

    } catch (error) {
      console.warn('サーバー接続エラー:', error.message);
      this.updateStatus('server', 'error', 'サーバー: オフライン');

      this.notifications.show('サーバー接続エラー', 'warning',
        'AI採点機能を使用するにはサーバーが必要です。');
    }
  }

  /**
   * UI初期化
   */
  initializeUI() {
    // ナビゲーション
    this.setupNavigation();

    // ページ切り替え
    this.setupPageSwitching();

    // モーダル
    this.setupModals();

    // グローバルイベント
    this.setupGlobalEvents();

    // ホットキー
    this.setupHotkeys();
  }

  /**
   * ナビゲーション設定
   */
  setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');

    navButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetPage = btn.dataset.page;
        this.switchPage(targetPage);
      });
    });
  }

  /**
   * ページ切り替え設定
   */
  setupPageSwitching() {
    // デフォルトページ（問題管理）を表示
    this.switchPage('problems');
  }

  /**
   * ページ切り替え
   */
  switchPage(pageName) {
    // ナビゲーションボタンの状態更新
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    const activeNavBtn = document.querySelector(`[data-page="${pageName}"]`);
    if (activeNavBtn) {
      activeNavBtn.classList.add('active');
    }

    // ページの表示切り替え
    document.querySelectorAll('.page').forEach(page => {
      page.classList.remove('active');
    });

    const targetPage = document.getElementById(`${pageName}-page`);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    // ページ固有の処理
    this.handlePageSwitch(pageName);
  }

  /**
   * ページ切り替え時の処理
   */
  handlePageSwitch(pageName) {
    switch (pageName) {
      case 'problems':
        this.problemManager.refresh();
        break;
      case 'grading':
        this.gradingManager.refresh();
        break;
      case 'history':
        this.historyManager.refresh();
        break;
      case 'settings':
        this.refreshSettings();
        break;
    }
  }

  /**
   * モーダル設定
   */
  setupModals() {
    // 問題追加モーダル
    const problemModal = document.getElementById('problem-modal');
    const addProblemBtn = document.getElementById('add-problem-btn');
    const closeModalBtn = document.getElementById('close-modal');
    const cancelModalBtn = document.getElementById('cancel-modal');

    if (addProblemBtn) {
      addProblemBtn.addEventListener('click', () => {
        this.problemManager.showAddModal();
      });
    }

    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', () => {
        this.ui.hideModal('problem-modal');
      });
    }

    if (cancelModalBtn) {
      cancelModalBtn.addEventListener('click', () => {
        this.ui.hideModal('problem-modal');
      });
    }

    // モーダル外クリックで閉じる
    if (problemModal) {
      problemModal.addEventListener('click', (e) => {
        if (e.target === problemModal) {
          this.ui.hideModal('problem-modal');
        }
      });
    }
  }

  /**
   * グローバルイベント設定
   */
  setupGlobalEvents() {
    // ページ離脱時の確認
    window.addEventListener('beforeunload', (e) => {
      if (this.hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    });

    // エラーハンドリング
    window.addEventListener('error', (e) => {
      console.error('グローバルエラー:', e.error);
      this.notifications.show('エラー', 'error',
        `予期しないエラーが発生しました: ${e.error?.message || 'Unknown error'}`);
    });

    // 未処理のPromise拒否
    window.addEventListener('unhandledrejection', (e) => {
      console.error('未処理のPromise拒否:', e.reason);
      this.notifications.show('エラー', 'error',
        `非同期処理でエラーが発生しました: ${e.reason?.message || 'Unknown error'}`);
    });
  }

  /**
   * ホットキー設定
   */
  setupHotkeys() {
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + キー の組み合わせ
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case '1':
            e.preventDefault();
            this.switchPage('problems');
            break;
          case '2':
            e.preventDefault();
            this.switchPage('grading');
            break;
          case '3':
            e.preventDefault();
            this.switchPage('history');
            break;
          case '4':
            e.preventDefault();
            this.switchPage('settings');
            break;
          case 's':
            e.preventDefault();
            this.saveCurrentWork();
            break;
        }
      }

      // Escape キー
      if (e.key === 'Escape') {
        this.ui.hideAllModals();
      }
    });
  }

  /**
   * 未保存変更の確認
   */
  hasUnsavedChanges() {
    return this.gradingManager.hasUnsavedChanges() ||
           this.problemManager.hasUnsavedChanges();
  }

  /**
   * 現在の作業を保存
   */
  async saveCurrentWork() {
    try {
      if (this.gradingManager.hasUnsavedChanges()) {
        await this.gradingManager.saveCurrentEvaluation();
        this.notifications.show('保存完了', 'success', '採点結果を保存しました。');
      }
    } catch (error) {
      console.error('保存エラー:', error);
      this.notifications.show('保存エラー', 'error', error.message);
    }
  }

  /**
   * ステータス更新
   */
  updateStatus(type, status, text) {
    const statusElement = document.getElementById(`${type}-status`);
    if (statusElement) {
      const textElement = statusElement.querySelector('.status-text');
      if (textElement) {
        textElement.textContent = text;
      }

      // ステータスに応じてスタイル変更
      statusElement.className = `status-item status-${status}`;
    }

    // 採点者情報の更新
    if (type === 'rater') {
      this.updateRaterInfo(text);
    }
  }

  /**
   * 採点者情報更新
   */
  updateRaterInfo(raterInfo) {
    this.currentRaterInfo = raterInfo;
    this.saveRaterInfo(raterInfo);

    const raterElement = document.getElementById('rater-info');
    if (raterElement) {
      const textElement = raterElement.querySelector('.status-text');
      if (textElement) {
        textElement.textContent = `採点者: ${raterInfo || '未設定'}`;
      }
    }
  }

  /**
   * 採点者情報の保存
   */
  saveRaterInfo(raterInfo) {
    try {
      localStorage.setItem('ipa_pm_rater_info', JSON.stringify(raterInfo));
    } catch (error) {
      console.warn('採点者情報保存エラー:', error);
    }
  }

  /**
   * 採点者情報の読み込み
   */
  loadRaterInfo() {
    try {
      const saved = localStorage.getItem('ipa_pm_rater_info');
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.warn('採点者情報読み込みエラー:', error);
      return null;
    }
  }

  /**
   * ローディング表示
   */
  showLoading(message = '処理中...') {
    this.ui.showLoading(message);
  }

  /**
   * ローディング非表示
   */
  hideLoading() {
    this.ui.hideLoading();
  }

  /**
   * 設定ページの更新
   */
  async refreshSettings() {
    const serverInfo = document.getElementById('server-info');
    const browserInfo = document.getElementById('browser-info');
    const indexedDBSupport = document.getElementById('indexeddb-support');

    if (browserInfo) {
      browserInfo.textContent = navigator.userAgent;
    }

    if (indexedDBSupport) {
      indexedDBSupport.textContent = 'indexedDB' in window ? '✅ サポート' : '❌ 非サポート';
    }

    if (serverInfo) {
      try {
        const response = await fetch('/api/health');
        const result = await response.json();

        serverInfo.innerHTML = `
          <div class="info-item">
            <label>ステータス:</label>
            <span>${response.ok ? '✅ オンライン' : '❌ オフライン'}</span>
          </div>
          <div class="info-item">
            <label>バージョン:</label>
            <span>${result.version || 'N/A'}</span>
          </div>
          <div class="info-item">
            <label>最終確認:</label>
            <span>${new Date().toLocaleString()}</span>
          </div>
        `;
      } catch (error) {
        serverInfo.innerHTML = `
          <div class="info-item">
            <label>ステータス:</label>
            <span>❌ 接続エラー</span>
          </div>
          <div class="info-item">
            <label>エラー:</label>
            <span>${error.message}</span>
          </div>
        `;
      }
    }
  }

  /**
   * システム情報表示
   */
  displaySystemInfo() {
    console.group('🏛️ IPA PM試験 AI一次採点システム');
    console.log('バージョン: MVP v1.0.0');
    console.log('データベース: IndexedDB');
    console.log('ブラウザ:', navigator.userAgent);
    console.log('IndexedDB サポート:', 'indexedDB' in window ? 'あり' : 'なし');
    console.log('WebGL サポート:', this.checkWebGLSupport() ? 'あり' : 'なし');
    console.log('Service Worker サポート:', 'serviceWorker' in navigator ? 'あり' : 'なし');
    console.groupEnd();
  }

  /**
   * WebGLサポート確認
   */
  checkWebGLSupport() {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (
        canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      ));
    } catch (e) {
      return false;
    }
  }

  /**
   * アプリケーション終了処理
   */
  async cleanup() {
    try {
      // 未保存の作業を保存
      await this.saveCurrentWork();

      // データベース接続終了
      if (databaseService.db) {
        databaseService.db.close();
      }

      console.log('📴 アプリケーション終了処理完了');
    } catch (error) {
      console.error('終了処理エラー:', error);
    }
  }
}

// アプリケーション起動
const app = new App();

// DOM読み込み完了時に初期化
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});

// ページ離脱時の終了処理
window.addEventListener('unload', () => {
  app.cleanup();
});

// グローバルスコープに露出（デバッグ用）
if (process.env.NODE_ENV === 'development') {
  window.app = app;
  window.databaseService = databaseService;
  window.ruleBasedEvaluationService = ruleBasedEvaluationService;
  window.aiService = aiService;
}

export default app;