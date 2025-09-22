# IPA PM試験 午後記述式 AI一次採点システム MVP

このシステムは、IPA（情報処理推進機構）が主催するプロジェクトマネージャ（PM）試験の午後記述式問題の一次採点業務を、生成AIを活用して支援するMVP（最小実用製品）です。

## 🎯 目的

- **採点の効率化**: AIによる一次採点で人的コストを削減
- **迅速化**: 即座に評価結果を提供
- **標準化**: 統一された評価基準での採点
- **二次採点者の負担軽減**: 人間による最終確認に集中

## 📋 主要機能

### 1. 問題管理
- 問題の追加・編集・削除
- 年度、問題群、設問による分類管理
- CSVやJSONファイルからの一括インポート

### 2. 採点機能
- **ルールベース前処理**
  - 文字数超過チェック（200%以上で△判定）
  - コピペ率チェック（60%以上で✕判定）
- **AI採点**
  - GPT-4oによる評価とフィードバック
  - JSON形式での構造化された応答
  - エラー時の自動リペア機能
- **最終評価**
  - 二次採点者による確認と上書き
  - 理由付きコメント（上書き時は必須）

### 3. 履歴管理
- 全採点履歴の表示・検索・フィルタリング
- 統計情報の表示（一致率、分布など）
- CSV/JSON形式でのエクスポート

### 4. システム管理
- IndexedDBによるローカルデータ管理
- APIプロキシサーバーによる安全なAI API呼び出し
- 監査ログとレート制限

## 🏗️ アーキテクチャ

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   ブラウザ      │    │ APIプロキシ     │    │   AI API        │
│   (クライアント) │◄──►│   サーバー      │◄──►│  (OpenAI)       │
│                 │    │                 │    │                 │
│ - UI/UX         │    │ - APIキー管理   │    │ - GPT-4o        │
│ - IndexedDB     │    │ - レート制限    │    │ - 採点処理      │
│ - ルール評価    │    │ - 監査ログ      │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🚀 セットアップ

### 前提条件
- Node.js 18.0以上
- NPM
- OpenAI APIキー

### インストール

1. リポジトリのクローン
```bash
git clone <repository-url>
cd auto_test_check_MVP_Claude
```

2. 依存関係のインストール
```bash
npm install
```

3. 環境変数の設定
```bash
cp .env.example .env
```

`.env`ファイルを編集してOpenAI APIキーを設定:
```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-2024-05-13
PORT=3001
NODE_ENV=development
```

4. アプリケーションの起動
```bash
npm run dev
```

- クライアント: http://localhost:3000
- APIサーバー: http://localhost:3001

## 📁 プロジェクト構造

```
auto_test_check_MVP_Claude/
├── client/                      # フロントエンド
│   ├── index.html              # メインHTML
│   ├── css/
│   │   └── styles.css          # スタイルシート
│   └── js/
│       ├── app.js              # メインアプリケーション
│       ├── services/           # ビジネスロジック
│       │   ├── database.js     # IndexedDB管理
│       │   ├── aiService.js    # AI API処理
│       │   └── ruleBasedEvaluation.js
│       ├── components/         # UIコンポーネント
│       │   ├── UIManager.js
│       │   ├── ProblemManager.js
│       │   ├── GradingManager.js
│       │   ├── HistoryManager.js
│       │   └── NotificationManager.js
│       └── utils/              # ユーティリティ
│           ├── validation.js
│           └── errorHandler.js
├── server/                      # バックエンド
│   └── server.js               # APIプロキシサーバー
├── package.json
├── vite.config.js
└── README.md
```

## 🎮 使用方法

### 1. 問題の登録
1. 「問題管理」タブを開く
2. 「新しい問題を追加」ボタンをクリック
3. 以下の情報を入力:
   - 年度（例: 令和5年度）
   - 問題群（例: 午後I 問2）
   - 設問（例: 設問1）
   - 問題文・設問・模範解答・出題趣旨
   - 文字数制限

### 2. 採点の実行
1. 「採点」タブを開く
2. 採点したい問題を選択
3. 受験者の解答を入力
4. 「AI採点を実行」ボタンをクリック
5. AI評価結果を確認
6. 必要に応じて最終評価を調整
7. 「評価を保存」ボタンで確定

### 3. 履歴の確認
1. 「履歴」タブを開く
2. 統計情報と履歴一覧を確認
3. フィルターで絞り込み
4. 必要に応じてCSVやJSONでエクスポート

## 🔧 設定

### AIプロンプト設定
- `client/js/services/aiService.js`でプロンプトテンプレートを編集可能
- 評価基準や出力形式をカスタマイズ

### ルールベース評価設定
- `client/js/services/ruleBasedEvaluation.js`で評価ルールを編集可能
- 文字数超過やコピペ率の閾値を調整

### データベース設定
- `client/js/services/database.js`でIndexedDBスキーマを管理
- 新しいフィールドやインデックスを追加可能

## 📊 データモデル

### Problems（問題）
```javascript
{
  id: Number,           // 自動採番
  year: String,         // 年度
  question_group: String, // 問題群
  question_number: String, // 設問番号
  context: String,      // 問題文
  prompt: String,       // 設問
  model_answer: String, // 模範解答
  intent: String,       // 出題趣旨
  rubric: Array,        // 評価観点（将来拡張用）
  prompt_version: String, // プロンプトバージョン
  model_version: String,  // AIモデルバージョン
  constraints: Object   // 制約条件
}
```

### Histories（履歴）
```javascript
{
  id: Number,           // 自動採番
  problem_id: Number,   // 問題ID
  student_answer: String, // 受験者解答
  ai_score: String,     // AI評価（〇/△/✕）
  ai_reason: String,    // AI評価理由
  ai_feedback: Object,  // AIフィードバック
  final_score: String,  // 最終評価
  final_comment: String, // 最終コメント
  score_numeric: Number, // 数値スコア
  rule_override: Boolean, // ルール適用フラグ
  json_valid: Boolean,  // JSON検証フラグ
  llm_params: Object,   // LLMパラメータ
  latency_ms: Number,   // 応答時間
  token_usage: Object,  // トークン使用量
  rater_id: String,     // 採点者ID
  timestamp: String     // タイムスタンプ
}
```

## 🔒 セキュリティ

- **APIキー保護**: サーバー側で環境変数として管理
- **プロンプトインジェクション対策**: 入力値のサニタイズ
- **レート制限**: API呼び出し数の制御
- **監査ログ**: 全操作の記録
- **データ暗号化**: 重要情報の暗号化

## 📈 監視・ログ

### 監査ログ
- API呼び出し履歴
- エラーログ
- パフォーマンスメトリクス
- `server/logs/audit-YYYY-MM-DD.log`に記録

### 統計情報
- 採点件数
- AI一致率
- 平均応答時間
- エラー率

## 🧪 テスト

```bash
# 動作確認
npm run dev

# サーバーヘルスチェック
curl http://localhost:3001/api/health

# 統計情報取得
curl http://localhost:3001/api/stats
```

## 🚀 デプロイ

### 本番環境設定
1. 環境変数を本番用に設定
2. HTTPSの設定
3. CORS設定の調整
4. ログローテーションの設定

### ビルド
```bash
npm run build
```

## 🔮 将来の拡張予定

- **PWA化**: オフライン対応
- **ルーブリック管理UI**: 評価観点の詳細設定
- **解答クラスタリング**: 類似解答のグループ化
- **RAG対応**: 過去採点例の参照
- **マルチモデル対応**: 複数AIモデルでの評価
- **統計ダッシュボード**: 詳細な分析機能

## 📞 サポート

### 問題報告
- GitHub Issues
- エラーログの確認: 設定タブ → システム情報

### 開発者向け
- デバッグモード: URLに`?debug=true`を追加
- ブラウザ開発者ツールでグローバル変数`app`にアクセス可能

## 📄 ライセンス

このプロジェクトは教育・研究目的で開発されたMVPです。

## 🙏 謝辞

- OpenAI GPT-4o API
- IPA公開試験問題
- Web標準技術（IndexedDB, Web APIs）

---

**注意**: このシステムはMVP（最小実用製品）であり、本格的な運用には追加の開発とテストが必要です。