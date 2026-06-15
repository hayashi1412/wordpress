-- パフォーマンス向け複合インデックス（MySQL / xs304623_app）
-- 適用: mysql -h ... -u ... -p xs304623_app < migrations/001_performance_indexes.sql
-- 既存テーブルに対する追加のみ（init_db では複合 INDEX は自動作成されない）

-- いいね一覧: WHERE user_id = ? ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS ix_product_likes_user_created
  ON product_likes (user_id, created_at DESC);

-- いいね集計: WHERE product_id IN (...)
-- product_id 単独 INDEX は既存

-- シェア集計
CREATE INDEX IF NOT EXISTS ix_product_share_product_created
  ON product_share_events (product_id, created_at);

-- フォロー: shop_id / follower_user_id 単独 INDEX は既存

-- DM 最新メッセージ: WHERE conversation_id IN (...) ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS ix_shop_messages_conv_created
  ON shop_messages (conversation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_user_messages_conv_created
  ON user_messages (conversation_id, created_at DESC);

-- 通知未読数: WHERE user_id = ? AND read_at IS NULL
CREATE INDEX IF NOT EXISTS ix_notifications_user_read
  ON notifications (user_id, read_at);

-- 受信トレイ: updated_at ソート
CREATE INDEX IF NOT EXISTS ix_user_conversations_updated
  ON user_conversations (updated_at DESC);

CREATE INDEX IF NOT EXISTS ix_shop_conversations_buyer_updated
  ON shop_conversations (buyer_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS ix_shop_conversations_shop_updated
  ON shop_conversations (shop_id, updated_at DESC);

-- プロフィール
CREATE INDEX IF NOT EXISTS ix_user_profiles_user_id
  ON user_profiles (user_id);
