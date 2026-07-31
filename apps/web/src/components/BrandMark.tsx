export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand-mark" aria-label="Dream Canvas">
      <span className="brand-glyph" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {!compact && (
        <span className="brand-copy">
          <strong>DREAM</strong>
          <small>CANVAS / 01</small>
        </span>
      )}
    </div>
  );
}
