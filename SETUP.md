# セットアップ手順

leave-manager-2026 と同じ手順なので、慣れていればすぐです。

---

## ステップ1: Supabaseにテーブル作成

1. ブラウザで以下を開く:
   https://supabase.com/dashboard/project/xgnbjbbeypdyqmjgpztq/sql/new

2. `supabase/migrations/001_init.sql` の中身を全部コピーして貼り付け

3. 右上の「Run」をクリック

4. エラーが出ないことを確認

成功すると、`furusato_settings` と `furusato_items` の2テーブルが作成される。

---

## ステップ2: GitHubリポジトリ作成

1. https://github.com/new を開く
2. Repository name: `furusato-tracker-2026`
3. Public でも Private でも可（Public でもデータは Supabase 側にあるので問題ない）
4. 「Create repository」

---

## ステップ3: コードをpush

このプロジェクトのディレクトリで:

```bash
cd furusato-tracker-2026
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/satomimaki/furusato-tracker-2026.git
git push -u origin main
```

---

## ステップ4: GitHub Secrets を設定

ビルド時に Supabase の接続情報を埋め込むため、Secrets を設定。

1. https://github.com/satomimaki/furusato-tracker-2026/settings/secrets/actions を開く

2. 「New repository secret」を2回押して、以下を登録:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://xgnbjbbeypdyqmjgpztq.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | (anon keyを貼り付け) |

   anon keyの取得先:
   https://supabase.com/dashboard/project/xgnbjbbeypdyqmjgpztq/settings/api
   の `Project API keys` → `anon` `public` の方をコピー
   （`service_role` は絶対に使わない）

---

## ステップ5: GitHub Pages を有効化

1. https://github.com/satomimaki/furusato-tracker-2026/settings/pages を開く

2. `Source` を「GitHub Actions」に設定

---

## ステップ6: デプロイ確認

1. https://github.com/satomimaki/furusato-tracker-2026/actions を開く

2. ワークフローが緑の✓になるまで待つ（2〜3分）

3. 緑になったら、以下のURLを開く:
   https://satomimaki.github.io/furusato-tracker-2026/

ふるさと納税管理画面が表示されればOK。

---

## ローカルでの動作確認(任意)

push する前にローカルで動かしたい場合:

```bash
npm install
cp .env.example .env
# .env の VITE_SUPABASE_ANON_KEY を実際の値に書き換える
npm run dev
```

ブラウザで http://localhost:5173/furusato-tracker-2026/ にアクセス。

---

## トラブルシューティング

### GitHub Actions が失敗する

- Secrets が正しく設定されているか確認
- ログを開いて、`npm ci` か `npm run build` のどこで失敗しているか確認

### 画面が表示されるが、データが保存されない

- ブラウザのコンソールを開いて、Supabase関連のエラーを確認
- SQLが正しく実行されたか Supabase ダッシュボードで確認:
  https://supabase.com/dashboard/project/xgnbjbbeypdyqmjgpztq/editor
  → `furusato_settings` と `furusato_items` テーブルが見えるはず

### 404 が出る

- vite.config.js の `base` が `/furusato-tracker-2026/` になっているか
- リポジトリ名と一致しているか確認

---

## iPhoneで使う

URLをSafariで開き、共有メニューから「ホーム画面に追加」。
アイコン化されてアプリのように使える。
