import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { storageDirectory } from "../config";
import type { Deployment } from "../chain/client";
import type { Metadata, PassportMetadata } from "../../shared/metadata";
import { updateCatalog } from "./catalog";

type DispatchMetadata = Metadata["dispatches"][number];
export interface NetworkBackup {
  state: string;
  deployment: Deployment;
}
type Row = Record<string, string | number | bigint | Uint8Array | null>;
const idPattern = /^[A-Z0-9][A-Z0-9-]{0,30}$/;

export class ApplicationStorage {
  private readonly db: DatabaseSync;
  private closed = false;
  constructor(directory = storageDirectory) {
    mkdirSync(directory, { recursive: true });
    this.db = new DatabaseSync(resolve(directory, "fueltrace.sqlite"));
    this.db
      .exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS batches (
        id TEXT PRIMARY KEY, metadata TEXT NOT NULL, pdf BLOB NOT NULL, filename TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','registered')), tx_hash TEXT
      );
      CREATE TABLE IF NOT EXISTS dispatches (
        id TEXT PRIMARY KEY, metadata TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','registered')), tx_hash TEXT
      );`);
    this.refreshCatalog();
  }
  private atomic<T>(action: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = action();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private writeBackup(backup: NetworkBackup) {
    this.db
      .prepare(
        "INSERT INTO settings(name,value) VALUES ('network',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value",
      )
      .run(JSON.stringify(backup));
  }
  saveNetwork(backup: NetworkBackup) {
    this.atomic(() => this.writeBackup(backup));
  }
  getNetwork(): NetworkBackup | null {
    const row = this.db
      .prepare("SELECT value FROM settings WHERE name='network'")
      .get();
    if (!row || typeof row.value !== "string") return null;
    const value = JSON.parse(row.value) as NetworkBackup;
    if (
      typeof value.state !== "string" ||
      !/^0x[0-9a-f]+$/i.test(value.state) ||
      !value.deployment
    )
      throw new Error("Повреждена сохранённая локальная сеть.");
    return value;
  }
  private parseBatch(row: Row): PassportMetadata {
    if (typeof row.metadata !== "string" || typeof row.id !== "string")
      throw new Error("Повреждена запись партии.");
    const record = JSON.parse(row.metadata) as PassportMetadata;
    if (
      !idPattern.test(record.batchId) ||
      record.batchId !== row.id ||
      record.pdfPath !== `uploaded/${record.passportId}.pdf` ||
      !idPattern.test(record.passportId) ||
      !/^0x[0-9a-f]{64}$/.test(record.sha256)
    )
      throw new Error("Повреждены реквизиты партии.");
    return record;
  }
  private parseDispatch(row: Row): DispatchMetadata {
    if (typeof row.metadata !== "string" || typeof row.id !== "string")
      throw new Error("Повреждена запись отгрузки.");
    const record = JSON.parse(row.metadata) as DispatchMetadata;
    if (!idPattern.test(record.deliveryId) || record.deliveryId !== row.id)
      throw new Error("Повреждён номер отгрузки.");
    return record;
  }
  refreshCatalog() {
    const batches = this.db
      .prepare("SELECT * FROM batches WHERE state='registered' ORDER BY rowid")
      .all()
      .map((row) => this.parseBatch(row));
    const dispatches = this.db
      .prepare(
        "SELECT * FROM dispatches WHERE state='registered' ORDER BY rowid",
      )
      .all()
      .map((row) => this.parseDispatch(row));
    updateCatalog(batches, dispatches);
  }
  stageBatch(record: PassportMetadata, pdf: Uint8Array, filename: string) {
    this.db
      .prepare(
        "INSERT INTO batches(id,metadata,pdf,filename,state) VALUES (?,?,?,?,'pending')",
      )
      .run(record.batchId, JSON.stringify(record), pdf, filename);
  }
  stageDispatch(record: DispatchMetadata) {
    this.db
      .prepare(
        "INSERT INTO dispatches(id,metadata,state) VALUES (?,?,'pending')",
      )
      .run(record.deliveryId, JSON.stringify(record));
  }
  hasBatch(id: string) {
    return Boolean(this.db.prepare("SELECT 1 FROM batches WHERE id=?").get(id));
  }
  hasDispatch(id: string) {
    return Boolean(
      this.db.prepare("SELECT 1 FROM dispatches WHERE id=?").get(id),
    );
  }
  setTransaction(kind: "batches" | "dispatches", id: string, hash: string) {
    this.db
      .prepare(`UPDATE ${kind} SET tx_hash=? WHERE id=? AND state='pending'`)
      .run(hash, id);
  }
  completeBatch(record: PassportMetadata, hash: string, backup: NetworkBackup) {
    this.atomic(() => {
      this.db
        .prepare(
          "UPDATE batches SET metadata=?,state='registered',tx_hash=? WHERE id=?",
        )
        .run(JSON.stringify(record), hash, record.batchId);
      this.writeBackup(backup);
    });
    this.refreshCatalog();
  }
  completeDispatch(
    record: DispatchMetadata,
    hash: string,
    backup: NetworkBackup,
  ) {
    this.atomic(() => {
      this.db
        .prepare(
          "UPDATE dispatches SET metadata=?,state='registered',tx_hash=? WHERE id=?",
        )
        .run(JSON.stringify(record), hash, record.deliveryId);
      this.writeBackup(backup);
    });
    this.refreshCatalog();
  }
  discardPending(kind: "batches" | "dispatches", id: string) {
    this.db
      .prepare(`DELETE FROM ${kind} WHERE id=? AND state='pending'`)
      .run(id);
  }
  pendingBatches() {
    return this.db
      .prepare("SELECT * FROM batches WHERE state='pending'")
      .all()
      .map((row) => ({
        record: this.parseBatch(row),
        hash: typeof row.tx_hash === "string" ? row.tx_hash : "",
      }));
  }
  pendingDispatches() {
    return this.db
      .prepare("SELECT * FROM dispatches WHERE state='pending'")
      .all()
      .map((row) => ({
        record: this.parseDispatch(row),
        hash: typeof row.tx_hash === "string" ? row.tx_hash : "",
      }));
  }
  readPdf(passportId: string): Buffer | null {
    const row = this.db
      .prepare(
        "SELECT pdf FROM batches WHERE json_extract(metadata,\'$.passportId\')=?",
      )
      .get(passportId);
    return row?.pdf instanceof Uint8Array ? Buffer.from(row.pdf) : null;
  }
  close() {
    if (!this.closed) {
      this.db.close();
      this.closed = true;
    }
  }
}
export const storage = new ApplicationStorage();
