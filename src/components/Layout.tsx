import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useGameEngine } from "../game/useGameEngine.ts";
import { useSource } from "../navigation/useSource.ts";
import { ThemeToggle } from "./ThemeToggle.tsx";

export function Layout() {
  const { pathname } = useLocation();
  const { search } = useSource();
  const previous = useRef(pathname);

  useGameEngine(pathname === "/");

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.querySelector("h1")?.focus();
  }, [pathname]);

  return (
    <div className="layout">
      <header className="head">
        <nav aria-label="Разделы" className="sections">
          <NavLink to={{ pathname: "/", search }} end>
            Игра
          </NavLink>
          <NavLink to={{ pathname: "/words", search }}>Словарь</NavLink>
        </nav>
        <ThemeToggle />
      </header>
      <main id="app">
        <Outlet />
      </main>
    </div>
  );
}
