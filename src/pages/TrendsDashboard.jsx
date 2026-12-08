  import { useCallback, useEffect, useState } from "react";
  import { useNavigate } from "react-router-dom";
  import { toast } from "sonner";
  import { onAuthStateChanged } from "firebase/auth";
  import { AlertCircle, Copy, PenLine, RefreshCw, Search, TrendingUp } from "lucide-react";
  import { auth } from "../Firebase/auth";

  /* ------------------------------------------------------------------ */
  /* Data                                                                */
  /* ------------------------------------------------------------------ */

  // Uses VITE_CORE_API_URL when set, otherwise the same Worker as Profile.jsx.
  const CORE_API_URL = (
    import.meta.env.VITE_CORE_API_URL || "https://core.illiasmartai.workers.dev"
  ).replace(/\/+$/, "");

  async function fetchTrends({ refresh = false } = {}) {
    const user = auth.currentUser;
    if (!user) throw new Error("Please sign in to view trends.");

    const token = await user.getIdToken();
    const params = new URLSearchParams({ region: "NG" });
    if (refresh) params.set("refresh", "true");

    const response = await fetch(`${CORE_API_URL}/api/trends?${params.toString()}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Unable to fetch trends.");

    return Array.isArray(data.items) ? data.items : [];
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  // Platform only changes the accent colour and the wording of the post prompt:
  // the Worker returns one shared Nigeria trends pool for every platform.
  const PLATFORMS = [
    { id: "twitter", label: "X / Twitter", color: "#38BDF8" },
    { id: "instagram", label: "Instagram", color: "#F472B6" },
    { id: "linkedin", label: "LinkedIn", color: "#60A5FA" },
    { id: "tiktok", label: "TikTok", color: "#FB7185" },
    { id: "facebook", label: "Facebook", color: "#A5B4FC" },
  ];

  const CATEGORY_LABELS = {
    "fashion-beauty": "Fashion & beauty",
    "food-cooking": "Food & cooking",
    "fitness-health": "Fitness & health",
    "tech-startups": "Tech & startups",
    "business-finance": "Business & finance",
    education: "Education",
    travel: "Travel",
    entertainment: "Entertainment",
    lifestyle: "Lifestyle",
    "art-design": "Art & design",
  };

  const SOURCE_LABELS = { youtube: "YouTube", google: "Google Trends", reddit: "Reddit" };

  const BADGE_LABELS = {
    breaking: "Breaking",
    trending: "Trending",
    rising: "Rising",
    stable: "Stable",
    fading: "Fading",
  };

  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

  function parseVolume(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return v;
    const m = String(v).trim().match(/^([\d.,]+)\s*([kmb])?/i);
    if (!m) return null;
    const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] || "").toLowerCase()] || 1;
    const n = parseFloat(m[1].replace(/,/g, "")) * mult;
    return Number.isFinite(n) ? n : null;
  }

  function normalize(raw, i) {
    const title = raw.title || String(raw);
    return {
      id: raw.id || `${i}-${title}`,
      rank: i + 1,
      title,
      category: CATEGORY_LABELS[raw.category] || "",
      volume: parseVolume(raw.volume ?? raw.viewsLabel),
      viewsLabel: raw.viewsLabel || "",
      source: raw.sourcePlatform || "",
      sourceLabel: SOURCE_LABELS[raw.sourcePlatform] || "",
      badge: BADGE_LABELS[raw.badge] || "",
      relativeTime: raw.relativeTime || "",
      url: raw.url || "",
    };
  }

  function timeAgo(ts) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  }

  /* ------------------------------------------------------------------ */
  /* Pieces                                                              */
  /* ------------------------------------------------------------------ */

  function Meta({ trend, className = "" }) {
    const parts = [
      trend.category,
      trend.viewsLabel || (trend.volume != null ? compact.format(trend.volume) : ""),
      trend.sourceLabel,
      trend.relativeTime,
    ].filter(Boolean);

    return parts.length ? <p className={className}>{parts.join(" · ")}</p> : null;
  }

  function FeaturedTrend({ trend, platform, onCreate, onCopy }) {
    return (
      <section
        className="relative overflow-hidden rounded-[28px] p-5 text-white sm:p-8"
        style={{
          background: `linear-gradient(135deg, color-mix(in srgb, ${platform.color} 30%, #241528) 0%, #2A1733 75%)`,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[13px] font-bold text-white/70">Top trend in Nigeria right now</p>
          {trend.badge && (
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
              {trend.badge}
            </span>
          )}
        </div>
        <h2 className="mt-3 max-w-3xl break-words text-[30px] font-black leading-[1.08] tracking-[-1px] sm:text-[48px]">
          {trend.title}
        </h2>
        <Meta trend={trend} className="mt-3 text-sm text-white/65" />

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onCreate(trend)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-extrabold text-[#2A1733] hover:bg-violet-50"
          >
            <PenLine size={16} />
            Write a post about this
          </button>
          <button
            type="button"
            onClick={() => onCopy(trend)}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-[13px] font-bold text-white hover:bg-white/10"
          >
            <Copy size={15} />
            Copy topic
          </button>
        </div>
      </section>
    );
  }

  function TrendRow({ trend, maxVol, onCreate, onCopy }) {
    const pct = trend.volume && maxVol ? Math.max(4, (trend.volume / maxVol) * 100) : 0;
    return (
      <li className="group flex items-center gap-3 px-3 py-3.5 sm:gap-4 sm:px-5">
        <span className="w-7 shrink-0 text-right text-lg font-black tabular-nums text-[#C5BBD2]">
          {trend.rank}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-[14.5px] font-bold leading-snug">{trend.title}</p>
            {trend.badge && (
              <span className="rounded-full bg-[#F3EEFA] px-2 py-0.5 text-[10.5px] font-bold text-[#6D4FA3]">
                {trend.badge}
              </span>
            )}
          </div>
          <Meta trend={trend} className="mt-0.5 truncate text-xs text-[#8F869D]" />
          {pct > 0 && (
            <div className="mt-2 h-1 w-full max-w-xs overflow-hidden rounded-full bg-[#F0ECF5]">
              <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={`Copy ${trend.title}`}
          onClick={() => onCopy(trend)}
          className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl text-[#A49BAF] hover:bg-[#F8F5FC] hover:text-violet-700 sm:grid"
        >
          <Copy size={16} />
        </button>
        <button
          type="button"
          onClick={() => onCreate(trend)}
          aria-label={`Write a post about ${trend.title}`}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#E9E1F3] bg-white px-3 text-[13px] font-bold text-[#4A3D5A] hover:border-[var(--accent)] hover:bg-[#FAF8FD] sm:px-4"
        >
          <PenLine size={15} />
          <span className="hidden sm:inline">Create</span>
        </button>
      </li>
    );
  }

  function Skeleton() {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading trends">
        <div className="h-[220px] animate-pulse rounded-[28px] bg-[#F3EFF8]" />
        <div className="divide-y divide-[#F0ECF5] rounded-[22px] border border-[#EEE9F2]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-5 w-6 animate-pulse rounded bg-[#F0ECF5]" />
              <div className="h-4 flex-1 animate-pulse rounded bg-[#F0ECF5]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  function Notice({ icon: Icon, title, hint, children }) {
    return (
      <div className="flex flex-col items-center rounded-[28px] border border-dashed border-[#DCD2EA] px-6 py-16 text-center">
        <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-violet-50 text-violet-600">
          <Icon size={26} />
        </span>
        <p className="text-lg font-extrabold">{title}</p>
        <p className="mt-1.5 max-w-sm text-sm text-[#8F869D]">{hint}</p>
        {children}
      </div>
    );
  }

  function RetryButton({ onClick, children = "Try again" }) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="mt-5 h-11 rounded-xl bg-[#2A1733] px-5 text-[13px] font-extrabold text-white hover:bg-[#3A2447]"
      >
        {children}
      </button>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Page                                                                */
  /* ------------------------------------------------------------------ */

  export default function TrendsDashboard() {
    const navigate = useNavigate();
    const [platformId, setPlatformId] = useState(PLATFORMS[0].id);
    // One shared result for every platform tab: { items, updatedAt }
    const [entry, setEntry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [, tick] = useState(0);

    const platform = PLATFORMS.find((p) => p.id === platformId);

    // keeps "Updated 3m ago" fresh
    useEffect(() => {
      const t = setInterval(() => tick((n) => n + 1), 30000);
      return () => clearInterval(t);
    }, []);

    useEffect(() => {
      setQuery("");
    }, [platformId]);

    const load = useCallback(async (refresh = false) => {
      setLoading(true);
      setError("");
      try {
        const raw = await fetchTrends({ refresh });
        const items = raw.map((item, index) => normalize(item, index));
        setEntry({ items, updatedAt: Date.now() });
      } catch (e) {
        setError(e?.message || "Couldn't load trends");
      } finally {
        setLoading(false);
      }
    }, []);

    // Load once as soon as Firebase has restored the signed-in user.
    useEffect(() => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          load();
        } else {
          setLoading(false);
          setError("Please sign in to view trends.");
        }
      });
      return unsubscribe;
    }, [load]);

  const items = entry?.items ?? [];

  const q = query.trim().toLowerCase();

  const filtered = q
    ? items.filter((trend) => {
        const searchableText = [
          trend.title,
          trend.category,
          trend.sourceLabel,
          trend.badge,
          trend.relativeTime,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(q);
      })
    : items;

  const featured = !q && filtered.length ? filtered[0] : null;

  const list = featured ? filtered.slice(1) : filtered;

    // Views, searches and upvotes aren't comparable, so scale each bar
    // against the biggest item from the same source.
    const maxBySource = {};
    for (const t of items) {
      maxBySource[t.source] = Math.max(maxBySource[t.source] || 0, t.volume || 0);
    }

    function createFrom(trend) {
      try {
        sessionStorage.setItem(
          "illia_home_prompt",
          `Write a ${platform.label} post about the trending topic "${trend.title}".`
        );
      } catch {
        /* storage blocked */
      }
      navigate("/studio/create");
    }

    function copyTopic(trend) {
      navigator.clipboard
        .writeText(trend.title)
        .then(() => toast.success("Topic copied"))
        .catch(() => toast.error("Couldn't copy the topic"));
    }

    return (
      // pt-16 on phones leaves room for the sidebar's fixed menu button
      <div
        className="min-h-screen w-full bg-white px-3 pb-10 pt-16 text-[#292035] sm:px-6 lg:px-10 lg:pt-8"
        style={{ "--accent": platform.color }}
      >
        <div className="mx-auto w-full max-w-[1000px]">
          {/* Header */}
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="flex items-center gap-3 text-[28px] font-black tracking-[-0.8px] sm:text-[34px]">
                <TrendingUp className="text-violet-600" size={30} />
                Trends
              </h1>
              <p className="mt-1.5 text-sm text-[#8F869D]">
                The top trending topics in Nigeria right now. Pick a platform, then turn a topic into a post.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {entry && <span className="text-xs text-[#A49BAF]">Updated {timeAgo(entry.updatedAt)}</span>}
              <button
                type="button"
                onClick={() => load(true)}
                disabled={loading}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2A1733] px-4 text-[13px] font-extrabold text-white hover:bg-[#3A2447] disabled:opacity-60"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                {loading ? "Loading" : entry ? "Refresh" : "Load trends"}
              </button>
            </div>
          </header>

          {/* Platforms */}
          <div
            className="-mx-3 mb-4 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none]"
            role="tablist"
          >
            <div className="flex w-max gap-2">
              {PLATFORMS.map((p) => {
                const active = p.id === platformId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPlatformId(p.id)}
                    style={{ "--c": p.color }}
                    className={`inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-bold transition ${
                      active
                        ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_16%,white)] text-[#292035]"
                        : "border-[#EEE9F2] bg-white text-[#6E647C] hover:border-[#D9CFE6] hover:text-[#292035]"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-[var(--c)]" />
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search */}
        
  {/* Search */}
  <div className="relative mb-6">
    <div className="relative">
      <Search
        size={18}
        className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A69DB3]"
      />

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
          }
        }}
        placeholder="Search trending topics, hashtags, categories..."
        aria-label="Search trends"
        autoComplete="off"
        className="h-14 w-full rounded-2xl border border-[#EEE9F2] bg-white pl-12 pr-32 text-sm text-[#292035] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-violet-50"
      />

      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-2">
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="grid h-9 w-8 place-items-center text-lg text-[#A69DB3] hover:text-[#292035]"
          >
            ×
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setQuery((current) => current.trim());
          }}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2A1733] px-4 text-xs font-bold text-white transition hover:bg-[#3A2447]"
        >
          <Search size={15} />
          Search
        </button>
      </div>
    </div>

    {/* Live search results */}
    {query.trim() && !loading && (
      <div className="mt-3 rounded-2xl border border-[#EEE9F2] bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A69DB3]">
            Search results
          </p>

          <span className="text-xs font-semibold text-violet-600">
            {filtered.length} found
          </span>
        </div>

        {filtered.length > 0 ? (
          <div className="max-h-72 overflow-y-auto">
            {filtered.slice(0, 8).map((trend) => (
              <button
                key={trend.id}
                type="button"
                onClick={() => setQuery(trend.title)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-[#F8F5FC]"
              >
                <Search size={15} className="shrink-0 text-[#A69DB3]" />

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-[#292035]">
                    {trend.title}
                  </span>

                  <span className="mt-0.5 block text-xs text-[#A69DB3]">
                    {[trend.category, trend.sourceLabel]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>

                <TrendingUp size={15} className="text-violet-500" />
              </button>
            ))}
          </div>
        ) : (
          <p className="px-3 py-5 text-center text-sm text-[#8F869D]">
            No matching trends found.
          </p>
        )}
      </div>
    )}
  </div>
        </div>
      </div>
    );
  }