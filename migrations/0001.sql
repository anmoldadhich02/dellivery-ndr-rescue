CREATE TABLE cases(id TEXT PRIMARY KEY, tenant TEXT NOT NULL, awb TEXT NOT NULL, ndr TEXT NOT NULL, contact TEXT NOT NULL, state TEXT NOT NULL, due INTEGER NOT NULL, updated INTEGER NOT NULL, lease INTEGER DEFAULT 0, UNIQUE(tenant,awb,ndr));
CREATE INDEX due_idx ON cases(due);
CREATE INDEX queue_idx ON cases(tenant,updated DESC);
CREATE TABLE suppress(tenant TEXT,contact TEXT,PRIMARY KEY(tenant,contact));
CREATE TABLE limits(tenant TEXT, stamp INTEGER);
CREATE INDEX quota ON limits(tenant,stamp);
CREATE TABLE cursors(tenant TEXT PRIMARY KEY,page INTEGER);
