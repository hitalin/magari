-- ログインした端末の IP アドレスとブラウザの種類は、もう残さない。前に残したぶんも消す
UPDATE `session` SET `ip_address` = NULL, `user_agent` = NULL;
