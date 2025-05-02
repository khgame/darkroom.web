import type { ReactNode } from "react";
export interface FolioItem {
  id: string;
  name: string;
}
export interface FocusRequest {
  action: string;
  serial: number;
}

// Local browsing state only. Actions and resource rules stay with the game engine.
export function PageTurn({
  items,
  selected,
  select,
  label = "选择条目",
}: {
  items: FolioItem[];
  selected: string;
  select: (id: string) => void;
  label?: string;
}) {
  const index = Math.max(
    0,
    items.findIndex((i) => i.id === selected),
  );
  if (!items.length) return null;
  return (
    <div className="page-turn">
      <button
        aria-label="上一页"
        disabled={index === 0}
        onClick={() => select(items[index - 1].id)}
      >
        前页
      </button>
      <label>
        <span>
          {index + 1} / {items.length}
        </span>
        <select
          aria-label={label}
          value={items[index]?.id}
          onChange={(e) => select(e.target.value)}
        >
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
      <button
        aria-label="下一页"
        disabled={index >= items.length - 1}
        onClick={() => select(items[index + 1].id)}
      >
        后页
      </button>
    </div>
  );
}
export function Folio({
  title,
  eyebrow,
  items,
  selected,
  select,
  children,
  tools,
  actions,
}: {
  title: string;
  eyebrow: string;
  items?: FolioItem[];
  selected?: string;
  select?: (id: string) => void;
  children: ReactNode;
  tools?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className={`folio ${actions ? "folio-with-actions" : ""}`}>
      <header className="folio-heading">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        {tools}
      </header>
      <div className="folio-body">{children}</div>
      {actions && <div className="folio-actions">{actions}</div>}
      {items && select && (
        <PageTurn
          items={items}
          selected={selected || ""}
          select={select}
          label={title}
        />
      )}
    </section>
  );
}
