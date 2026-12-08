"use client";

import { useMemo, useState } from "react";
import { CATEGORY_LABEL, MITRE_LABEL, RULES } from "@/lib/engine/rules";
import type { Category } from "@/lib/engine/types";

export function RulesView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");

  const categories = useMemo(() => {
    const present = new Set(RULES.map((rule) => rule.category));
    return [...present];
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return RULES.filter((rule) => {
      if (category !== "all" && rule.category !== category) return false;
      if (!needle) return true;
      const haystack = [rule.id, rule.title, rule.description, rule.indicator, rule.mitre ?? "", CATEGORY_LABEL[rule.category]]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    }).sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  }, [query, category]);

  return (
    <>
      <p className="kicker">Catalog</p>
      <h1>What the engine looks for</h1>
      <p className="lead">
        {RULES.length} indicators. Each one has a weight. A single weak hit rarely changes the verdict. Weights are hand-set for this
        project, not learned from a malware collection.
      </p>
      <div className="row" style={{ marginTop: 18 }}>
        <input
          type="search"
          placeholder="Search rules, indicators, or technique IDs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search rules"
          style={{ maxWidth: 420 }}
        />
      </div>
      <div className="filters" style={{ marginTop: 12 }}>
        <button type="button" className={category === "all" ? "on" : undefined} onClick={() => setCategory("all")}>
          All · {RULES.length}
        </button>
        {categories.map((item) => (
          <button key={item} type="button" className={category === item ? "on" : undefined} onClick={() => setCategory(item)}>
            {CATEGORY_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="catalog" style={{ marginTop: 8 }}>
        {visible.map((rule) => (
          <article key={rule.id} className="rule">
            <div>
              <span className={`pill pill-${rule.severity}`}>{rule.severity}</span>
              <div className="weights" style={{ marginTop: 8 }}>
                +{rule.weight}
              </div>
            </div>
            <div>
              <h3>{rule.title}</h3>
              <p>{rule.description}</p>
              <p className="sub">
                <code>{rule.indicator}</code>
                {rule.mitre ? ` · ${rule.mitre} ${MITRE_LABEL[rule.mitre] ?? ""}` : ""}
              </p>
            </div>
            <code>{rule.id}</code>
          </article>
        ))}
        {visible.length === 0 ? <p className="empty">No rules match that search.</p> : null}
      </div>
    </>
  );
}
