"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="card login">
      <h1>Something went wrong</h1>
      <p>Check the server logs. A missing environment variable or database migration is the usual cause.</p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
