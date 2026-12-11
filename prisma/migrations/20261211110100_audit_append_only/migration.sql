-- AuditLog append-only (05 §3, 04 aturan audit): UPDATE/DELETE/TRUNCATE ditolak di level DB,
-- jadi riwayat tidak bisa diubah walau lewat kode yang salah atau akses SQL langsung aplikasi.
CREATE OR REPLACE FUNCTION rd_reject_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION rd_reject_mutation();

CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_reject_mutation();
