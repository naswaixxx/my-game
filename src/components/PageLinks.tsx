import { Link } from "react-router";

export function PageLinks({ search }: { search: string }) {
  return (
    <nav aria-label="Куда дальше" className="page-links">
      <Link to={{ pathname: "/words", search }}>К словарю</Link>
      <Link to={{ pathname: "/", search }}>К игре</Link>
    </nav>
  );
}
