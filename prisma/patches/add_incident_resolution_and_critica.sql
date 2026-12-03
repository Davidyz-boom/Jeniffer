ALTER TABLE incidents ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ(6);
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS resolved_by UUID;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS solucion TEXT;

ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_prioridad_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_prioridad_check
  CHECK (prioridad IN ('BAJA', 'MEDIA', 'ALTA', 'CRITICA'));

ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_resolved_by_fkey;
ALTER TABLE incidents ADD CONSTRAINT incidents_resolved_by_fkey
  FOREIGN KEY (resolved_by) REFERENCES users(id)
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE incidents DROP CONSTRAINT IF EXISTS incidents_resolution_consistency_check;
ALTER TABLE incidents ADD CONSTRAINT incidents_resolution_consistency_check
  CHECK (
    (estado = 'RESUELTA' AND resolved_at IS NOT NULL AND resolved_by IS NOT NULL)
    OR (estado IN ('PENDIENTE', 'EN_PROCESO') AND resolved_at IS NULL AND resolved_by IS NULL)
  );
