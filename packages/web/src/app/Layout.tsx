import { useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useData } from "../data/DataContext";
import { paths } from "./paths";
import s from "./Layout.module.css";

export function Layout() {
  const { status, catalog, manifest, naming, setNaming, notesError } = useData();
  const [q, setQ] = useState("");
  const nav = useNavigate();

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(paths.search(q.trim()));
  };

  return (
    <div className={s.shell}>
      <header className={s.head}>
        <Link to={paths.home()} className={s.brand}>
          DoW IV <span>Explorer</span>
        </Link>
        <nav className={s.nav}>
          {catalog?.factions().map((f) => (
            <NavLink key={f.key} to={paths.faction(f.key)} className={({ isActive }) => (isActive ? s.active : "")} data-faction={f.key}>
              {f.name}
            </NavLink>
          ))}
          <NavLink to={paths.names()} className={({ isActive }) => (isActive ? s.active : "")}>
            Names
          </NavLink>
        </nav>
        <form className={s.search} onSubmit={onSearch} role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, ids, notes" aria-label="Search" />
        </form>
        <label className={s.naming} title="Show a rename box next to every name">
          <input type="checkbox" checked={naming} onChange={(e) => setNaming(e.target.checked)} />
          Naming mode
        </label>
      </header>

      {notesError && (
        <div className={s.banner} role="alert">
          Your names couldn't be loaded: {notesError} The game data still shows; edits won't save until this is fixed.
        </div>
      )}

      <main className={s.main}>
        {status.state === "loading" && <p className="muted">Loading game data…</p>}
        {status.state === "error" && (
          <div className={s.problem}>
            <h1>No game data yet</h1>
            <p>{status.message}</p>
            <p>
              Run <code>pnpm data:import</code> with your normalized folder, then reload. The deploy runbook in the README
              has the exact command.
            </p>
          </div>
        )}
        {status.state === "ready" && <Outlet />}
      </main>

      {manifest && (
        <footer className={s.foot}>
          Game build {manifest.build}
          {manifest.version ? ` (${manifest.version.split(" ")[0]})` : ""} · data from your own install · names and notes
          are yours
        </footer>
      )}
    </div>
  );
}
