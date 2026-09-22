-- Message attachments (MySQL / manual run)

ALTER TABLE user_messages ADD COLUMN image_url VARCHAR(512) NULL;
ALTER TABLE user_messages ADD COLUMN image_media_id INT NULL;
ALTER TABLE user_messages ADD COLUMN file_url VARCHAR(512) NULL;
ALTER TABLE user_messages ADD COLUMN file_name VARCHAR(255) NULL;
ALTER TABLE user_messages ADD COLUMN file_media_id INT NULL;

ALTER TABLE shop_messages ADD COLUMN image_url VARCHAR(512) NULL;
ALTER TABLE shop_messages ADD COLUMN image_media_id INT NULL;
ALTER TABLE shop_messages ADD COLUMN file_url VARCHAR(512) NULL;
ALTER TABLE shop_messages ADD COLUMN file_name VARCHAR(255) NULL;
ALTER TABLE shop_messages ADD COLUMN file_media_id INT NULL;
