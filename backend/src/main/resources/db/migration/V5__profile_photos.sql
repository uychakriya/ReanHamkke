-- Profile photos: the storage key of each user's avatar (the file lives in object storage, not in the database).
ALTER TABLE user_profiles ADD COLUMN avatar_key VARCHAR(512);
