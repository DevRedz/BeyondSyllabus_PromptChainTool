export default function Flash({ notice, error }: { notice?: string; error?: string }) {
  return (
    <>
      {error && <p className="alert error" role="alert">{error}</p>}
      {notice && <p className="alert notice" role="status">{notice}</p>}
    </>
  );
}
