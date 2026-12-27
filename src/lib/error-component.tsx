import type { ErrorComponentProps } from "@tanstack/react-router";

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main className="oops">
      <h1>Hit a crater</h1>
      <p>{error instanceof Error && error.message ? error.message : "Something went wrong. Try again."}</p>
      <button className="b pri" onClick={() => window.location.reload()}>Try again</button>
    </main>
  );
}

export function NotFound() {
  return (
    <main className="oops">
      <h1>Nothing out here</h1>
      <p>That page isn't on this moon.</p>
      <a className="b pri" href="/">Back home</a>
    </main>
  );
}
