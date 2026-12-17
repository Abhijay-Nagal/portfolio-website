import { useRef, useState, type FormEvent, type ReactNode } from "react";

const ACCESS_KEY = "portfolio-unlocked";

export function PasswordGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(ACCESS_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== "5617") {
      setError(true);
      input.current?.focus();
      input.current?.select();
      return;
    }

    try {
      sessionStorage.setItem(ACCESS_KEY, "true");
    } catch {
      // Access still works when the browser blocks storage.
    }
    setUnlocked(true);
  }

  if (unlocked) return <>{children}</>;

  return (
    <main className="password-screen">
      <form className="password-card" onSubmit={unlock} aria-labelledby="password-title">
        <h1 id="password-title">Welcome in</h1>
        <p>Enter the password to view my website.</p>
        <label htmlFor="site-password">Password</label>
        <input
          ref={input}
          id="site-password"
          name="password"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(false);
          }}
          aria-invalid={error}
          aria-describedby={error ? "password-error" : undefined}
        />
        {error && <p id="password-error" role="alert">Incorrect password. Please try again.</p>}
        <button type="submit">Enter website</button>
      </form>
    </main>
  );
}
