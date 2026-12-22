CREATE TABLE `search_texts` (
	`id` integer PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`message_id` text,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `search_texts_item_id_idx` ON `search_texts` (`item_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `search_texts_message_id_idx` ON `search_texts` (`message_id`);
--> statement-breakpoint
CREATE VIRTUAL TABLE `search_texts_fts` USING fts5(body, content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 2');
--> statement-breakpoint
CREATE TRIGGER `search_texts_delete` AFTER DELETE ON `search_texts` BEGIN
	DELETE FROM search_texts_fts WHERE rowid = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER `messages_search_insert` AFTER INSERT ON `messages` WHEN new.role IN ('user', 'assistant') BEGIN
	INSERT INTO search_texts(item_id, message_id) VALUES (new.item_id, new.id);
	INSERT INTO search_texts_fts(rowid, body) SELECT id, replace(replace((SELECT group_concat(text, char(10) ORDER BY part, node) AS body FROM (SELECT p.key AS part, 0 AS node, json_extract(p.value, '$.text') AS text FROM json_each(new.parts) p WHERE json_extract(p.value, '$.type') = 'text' UNION ALL SELECT p.key, n.id, n.atom FROM json_each(new.parts) p, json_tree(p.value, '$.data') n WHERE json_extract(p.value, '$.type') = 'data-tiptap' AND n.key IN ('text', 'label') AND n.type = 'text')), 'ł', 'l'), 'Ł', 'L') FROM search_texts WHERE message_id = new.id;
END;
--> statement-breakpoint
CREATE TRIGGER `messages_search_update` AFTER UPDATE OF `parts`, `item_id`, `role` ON `messages` WHEN new.role IN ('user', 'assistant') AND (new.parts IS NOT old.parts OR new.item_id <> old.item_id) BEGIN
	DELETE FROM search_texts WHERE message_id = new.id;
	INSERT INTO search_texts(item_id, message_id) VALUES (new.item_id, new.id);
	INSERT INTO search_texts_fts(rowid, body) SELECT id, replace(replace((SELECT group_concat(text, char(10) ORDER BY part, node) AS body FROM (SELECT p.key AS part, 0 AS node, json_extract(p.value, '$.text') AS text FROM json_each(new.parts) p WHERE json_extract(p.value, '$.type') = 'text' UNION ALL SELECT p.key, n.id, n.atom FROM json_each(new.parts) p, json_tree(p.value, '$.data') n WHERE json_extract(p.value, '$.type') = 'data-tiptap' AND n.key IN ('text', 'label') AND n.type = 'text')), 'ł', 'l'), 'Ł', 'L') FROM search_texts WHERE message_id = new.id;
END;
--> statement-breakpoint
CREATE TRIGGER `items_search_insert` AFTER INSERT ON `items` WHEN new.type = 'markdown' BEGIN
	INSERT INTO search_texts(item_id) VALUES (new.id);
	INSERT INTO search_texts_fts(rowid, body) SELECT id, replace(replace(json_extract(new.data, '$.markdown'), 'ł', 'l'), 'Ł', 'L') FROM search_texts WHERE item_id = new.id AND message_id IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER `items_search_update` AFTER UPDATE OF `data` ON `items` WHEN new.type = 'markdown' AND new.data IS NOT old.data BEGIN
	DELETE FROM search_texts WHERE item_id = new.id AND message_id IS NULL;
	INSERT INTO search_texts(item_id) VALUES (new.id);
	INSERT INTO search_texts_fts(rowid, body) SELECT id, replace(replace(json_extract(new.data, '$.markdown'), 'ł', 'l'), 'Ł', 'L') FROM search_texts WHERE item_id = new.id AND message_id IS NULL;
END;
--> statement-breakpoint
INSERT INTO search_texts(item_id, message_id) SELECT item_id, message_id FROM (SELECT item_id, id AS message_id, created_at AS at FROM messages WHERE role IN ('user', 'assistant') AND json_valid(parts) UNION ALL SELECT id, NULL, updated_at FROM items WHERE type = 'markdown' AND json_valid(data)) ORDER BY at;
--> statement-breakpoint
INSERT INTO search_texts_fts(rowid, body) SELECT s.id, replace(replace(CASE WHEN s.message_id IS NULL THEN (SELECT json_extract(i.data, '$.markdown') FROM items i WHERE i.id = s.item_id) ELSE (SELECT (SELECT group_concat(text, char(10) ORDER BY part, node) AS body FROM (SELECT p.key AS part, 0 AS node, json_extract(p.value, '$.text') AS text FROM json_each(m.parts) p WHERE json_extract(p.value, '$.type') = 'text' UNION ALL SELECT p.key, n.id, n.atom FROM json_each(m.parts) p, json_tree(p.value, '$.data') n WHERE json_extract(p.value, '$.type') = 'data-tiptap' AND n.key IN ('text', 'label') AND n.type = 'text')) FROM messages m WHERE m.id = s.message_id) END, 'ł', 'l'), 'Ł', 'L') FROM search_texts s ORDER BY s.id;
