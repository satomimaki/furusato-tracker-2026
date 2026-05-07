# ふるさと納税トラッカー (furusato-tracker-2026)

leave-manager-2026 と同じ構成で作られた、ふるさと納税の使用額管理アプリ。

- React + Vite + Tailwind CSS
- Supabase (プロジェクト `xgnbjbbeypdyqmjgpztq` に相乗り)
- GitHub Pages にデプロイ

## 機能

- 年度ごとの管理（年は追加可能）
- S / Y の2人分を別々に管理
- 各人ごとに上限額を編集可能（万円単位入力）
- 購入記録の追加: 日付・品目・金額
- 使用済み合計と残額を自動計算

## セットアップ

`SETUP.md` を参照してください。

## ローカル開発

```bash
npm install
cp .env.example .env  # その後 .env を編集して anon key を入れる
npm run dev
```

## デプロイ

`main` ブランチに push すると GitHub Actions が自動でビルド・デプロイします。

公開URL: `https://satomimaki.github.io/furusato-tracker-2026/`
