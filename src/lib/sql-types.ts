export type SqlValue = string | number | null | Uint8Array;

export type SqlStatement = {
  bind(values?: SqlValue[]): boolean;
  step(): boolean;
  getAsObject(): Record<string, SqlValue>;
  free(): boolean;
};

export type SqlDatabase = {
  run(sql: string, params?: SqlValue[]): SqlDatabase;
  prepare(sql: string): SqlStatement;
  export(): Uint8Array;
  close(): void;
};

export type SqlJsStatic = {
  Database: new (data?: ArrayLike<number> | null) => SqlDatabase;
};

export type InitSqlJs = () => Promise<SqlJsStatic>;
