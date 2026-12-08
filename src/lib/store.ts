import fs from "node:fs";
import path from "node:path";
import type { ScanReport } from "@/lib/engine/types";
import type { InitSqlJs, SqlDatabase, SqlJsStatic } from "@/lib/sql-types";

export type ArchiveKind = "mongodb" | "sqlite" | "memory";

export type Archive = {
  kind: ArchiveKind;
  durable: boolean;
  list(): Promise<ScanReport[]>;
  get(id: string): Promise<ScanReport | null>;
  save(report: ScanReport): Promise<void>;
  remove(id: string): Promise<void>;
};

const globalStore = globalThis as typeof globalThis & {
  __codeSentinel?: Promise<Archive>;
};

export function getArchive(): Promise<Archive> {
  if (!globalStore.__codeSentinel) {
    globalStore.__codeSentinel = openArchive();
  }
  return globalStore.__codeSentinel;
}

async function openArchive(): Promise<Archive> {
  const mongo = await tryMongo();
  if (mongo) return mongo;

  const localFile = path.join(process.cwd(), "data", "codesentinel.sqlite");
  const local = await trySqlite(localFile, true);
  if (local) return local;

  const tempFile = path.join(process.env.TMPDIR || "/tmp", "codesentinel.sqlite");
  const temp = await trySqlite(tempFile, false);
  if (temp) return temp;

  return memoryArchive();
}

async function tryMongo(): Promise<Archive | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  try {
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DB?.trim() || "codesentinel")
      .collection<ScanReport>("scans");
    await collection.createIndex({ scannedAt: -1 });
    return {
      kind: "mongodb",
      durable: true,
      async list() {
        const docs = await collection.find({}, { projection: { _id: 0 } }).sort({ scannedAt: -1 }).limit(300).toArray();
        return docs as ScanReport[];
      },
      async get(id) {
        const doc = await collection.findOne({ id }, { projection: { _id: 0 } });
        return (doc as ScanReport | null) ?? null;
      },
      async save(report) {
        await collection.replaceOne({ id: report.id }, report, { upsert: true });
      },
      async remove(id) {
        await collection.deleteOne({ id });
      },
    };
  } catch {
    console.warn("MongoDB could not be reached. CodeSentinel is using the local archive.");
    return null;
  }
}

async function trySqlite(filePath: string, durable: boolean): Promise<Archive | null> {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const probe = path.join(path.dirname(filePath), ".write-probe");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return await openSqliteAt(filePath, durable);
  } catch {
    return null;
  }
}

export async function openSqliteAt(filePath: string, durable = true): Promise<Archive> {
  const SQL = await loadSql();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = openDatabase(SQL, filePath);
  db.run(`CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    scanned_at TEXT NOT NULL,
    report_json TEXT NOT NULL
  )`);
  persist(db, filePath);

  return {
    kind: "sqlite",
    durable,
    async list() {
      return readAll(db);
    },
    async get(id) {
      const statement = db.prepare(`SELECT report_json FROM scans WHERE id = ?`);
      statement.bind([id]);
      let report: ScanReport | null = null;
      if (statement.step()) {
        const row = statement.getAsObject();
        if (typeof row.report_json === "string") report = JSON.parse(row.report_json) as ScanReport;
      }
      statement.free();
      return report;
    },
    async save(report) {
      db.run(`INSERT OR REPLACE INTO scans (id, scanned_at, report_json) VALUES (?, ?, ?)`, [
        report.id,
        report.scannedAt,
        JSON.stringify(report),
      ]);
      persist(db, filePath);
    },
    async remove(id) {
      db.run(`DELETE FROM scans WHERE id = ?`, [id]);
      persist(db, filePath);
    },
  };
}

function memoryArchive(): Archive {
  const rows = new Map<string, ScanReport>();
  return {
    kind: "memory",
    durable: false,
    async list() {
      return [...rows.values()].sort((a, b) => (a.scannedAt < b.scannedAt ? 1 : -1));
    },
    async get(id) {
      return rows.get(id) ?? null;
    },
    async save(report) {
      rows.set(report.id, report);
    },
    async remove(id) {
      rows.delete(id);
    },
  };
}

async function loadSql(): Promise<SqlJsStatic> {
  const mod = (await import("sql.js/dist/sql-wasm-inline.js")) as { default?: InitSqlJs } & InitSqlJs;
  const init = typeof mod.default === "function" ? mod.default : mod;
  return init();
}

function openDatabase(SQL: SqlJsStatic, filePath: string): SqlDatabase {
  if (!fs.existsSync(filePath)) return new SQL.Database();
  try {
    return new SQL.Database(fs.readFileSync(filePath));
  } catch {
    fs.renameSync(filePath, `${filePath}.broken`);
    return new SQL.Database();
  }
}

function persist(db: SqlDatabase, filePath: string) {
  const exported = db.export();
  const temp = `${filePath}.tmp`;
  fs.writeFileSync(temp, Buffer.from(exported));
  fs.renameSync(temp, filePath);
}

function readAll(db: SqlDatabase): ScanReport[] {
  const statement = db.prepare(`SELECT report_json FROM scans ORDER BY scanned_at DESC LIMIT 300`);
  const reports: ScanReport[] = [];
  while (statement.step()) {
    const row = statement.getAsObject();
    if (typeof row.report_json === "string") reports.push(JSON.parse(row.report_json) as ScanReport);
  }
  statement.free();
  return reports;
}
