-- ふるさと納税トラッカー 初期スキーマ
-- 既存の Supabase プロジェクト xgnbjbbeypdyqmjgpztq に追加するテーブル

-- 1. 設定テーブル: 年度・人物ごとの上限額
create table if not exists furusato_settings (
  year int not null,
  person_key text not null check (person_key in ('S', 'Y')),
  max_amount int not null default 170000 check (max_amount >= 0),
  primary key (year, person_key)
);

-- 2. 購入記録テーブル
create table if not exists furusato_items (
  id uuid primary key default gen_random_uuid(),
  year int not null,
  person_key text not null check (person_key in ('S', 'Y')),
  purchase_date date,
  item_name text not null,
  amount int not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_furusato_items_year_person on furusato_items(year, person_key);

-- 3. RLSポリシー
-- 注意: 認証なしのpublicアクセス。家族のみが使用する前提で、
-- URLとanon keyを知っている人なら誰でも読み書きできる。
-- セキュリティを強化したい場合は Supabase Auth を別途導入すること。

alter table furusato_settings enable row level security;
alter table furusato_items enable row level security;

-- 既存ポリシーがある場合は再作成（idempotent）
drop policy if exists "open_all_settings" on furusato_settings;
drop policy if exists "open_all_items" on furusato_items;

create policy "open_all_settings" on furusato_settings
  for all using (true) with check (true);

create policy "open_all_items" on furusato_items
  for all using (true) with check (true);
