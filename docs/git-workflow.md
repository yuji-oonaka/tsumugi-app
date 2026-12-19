# Git運用自動化指示書（tsumugi プロジェクト・develop起点）

## 1. 起点と前提ルール

- リモートリポジトリ: `git@github.com:yuji-oonaka/tsumugi-app.git`
- ブランチの役割分担:
  - `main`: 安定した基準・リリース／配布用ブランチ。日々の機能実装や実験的変更は直接行わない。
  - `develop`: 開発の起点となる統合ブランチ。新しい機能・修正・設定変更のブランチは原則 `develop` から切り、動作確認済みの変更を `develop` に集約する。
  - 作業ブランチ（`feat/...`, `fix/...`, `chore/...`）: `develop` から作成する個別作業用ブランチ。
- 初期セットアップ（リモートが新規作成直後／空の場合を含む）:
  - ローカルに作業ディレクトリがない場合は、`git clone git@github.com:yuji-oonaka/tsumugi-app.git` で開始する。
  - リモートが空（ブランチ未作成・コミット0件）の場合は、ローカルで初期化・初期コミットを作成し、`git branch -M main` で `main` を立てて `git push -u origin main` を行ったうえで、続けて `git checkout -b develop` および `git push -u origin develop` を実行し、`develop` を開発起点として確立する。
- 実在の家族データ・写真・個人情報・秘密情報はリポジトリに含めない（`samples/` は架空データのみ、`outputs/` は `.gitignore` で除外し Git 管理しない）。

## 2. ブランチ運用ルール（develop起点・機能ごとの自動分離）

- 新しい機能追加・仕様反映・修正・ドキュメント整備を行う際は、必ず最新の `develop` を起点として作業ブランチを作成し、切り替えてから作業する。
  - 命名規則:
    - 機能追加: `feat/<短い英小文字の識別子>`（例: `feat/v5-tree-expand`, `feat/relation-guards`, `feat/json-validation`, `feat/er-lines`, `feat/lock-export`）
    - 不具合修正: `fix/<短い英小文字の識別子>`
    - 設定・ドキュメント・雛形整備: `chore/<短い英小文字の識別子>`
- 複数の無関係な変更を1つのブランチに混ぜない。作業単位が変わる場合は都度 `develop` 起点で新しいブランチを切る。

## 3. コミットとプッシュの自動化手順

1. 作業開始前に `git status` と現在のブランチを確認し、必要に応じて `git checkout develop && git pull origin develop`（リモートに `develop` がある場合）を行ったうえで作業ブランチを作成する。
2. ファイル作成・編集後は、対象ファイルに構文エラーや明らかな不整合がないか確認する。
3. `git status` と `git diff` で変更内容を確認し、意図しないファイルや個人データ・一時ファイルが含まれていないか検証する。
4. 意味のある単位で `git add <対象ファイル>` を行い、Conventional Commits 形式（`feat:`, `fix:`, `chore:`, `docs:`）の明確なコミットメッセージで `git commit` する。
5. 作業ブランチを `git push -u origin <ブランチ名>` でリモートへプッシュする。

## 4. develop・main への反映と安全ガード（自動実行時の制約）

- 作業ブランチの実装・確認が完了したら、`develop` へマージして `git push origin develop` で反映する。
- `main` への反映は、まとまった区切りやリリース・配布のタイミングで行う。原則として `develop` の確認済み内容を `main` へマージして `git push origin main` で反映する（または Pull Request 作成手順を提示する）。
- 次の操作はユーザーからの明示的な指示がない限り、勝手に実行しない:
  - `git push --force` / `--force-with-lease`
  - `git reset --hard` や未コミット変更の破棄
  - リモートブランチの削除や履歴の書き換え
- Git コマンドが認証エラー（SSH鍵・権限・ネットワーク等）やコンフリクトで失敗した場合は、無理にリトライせず、停止した箇所・エラー内容・ユーザーが取るべき対処手順を明示して報告する。

## 5. 作業完了時の報告フォーマット

各タスク・ブランチの作業完了時には、以下を簡潔に報告する:

- 起点としたブランチと使用した作業ブランチ名
- 作成・変更したファイル一覧
- `develop` / `main` への反映状況とリモート（`origin`）へのプッシュ結果
- 実施した確認内容と残課題・注意点
