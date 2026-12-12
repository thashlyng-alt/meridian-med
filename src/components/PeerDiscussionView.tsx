import React, { useState } from "react";
import { Users, MessageSquare, ThumbsUp, Send, Stethoscope } from "lucide-react";

interface PeerComment {
  id: string;
  author: string;
  role: string;
  text: string;
  timeAgo: string;
}

interface DiscussionPost {
  id: string;
  author: string;
  role: string;
  timeAgo: string;
  title: string;
  caseVignette: string;
  differential: string[];
  upvotes: number;
  comments: PeerComment[];
}

const INITIAL_POSTS: DiscussionPost[] = [
  {
    id: "post_1",
    author: "Dr. Sipho Mthembu",
    role: "Final Year Medical Student",
    timeAgo: "2 hours ago",
    title: "Atypical Chest Pain in 34yo Female with Normal ECG — Next Steps?",
    caseVignette:
      "34-year-old female presents to ED with sharp, non-pleuritic chest pain at rest. Initial ECG shows normal sinus rhythm with no ST-T wave abnormalities. Troponin T is negative at 0 and 3 hours. D-dimer is slightly elevated at 0.65 mg/L.",
    differential: [
      "Pulmonary Embolism",
      "Coronary Artery Spasm (Prinzmetal)",
      "Esophageal Spasm / GERD",
      "Myopericarditis",
    ],
    upvotes: 14,
    comments: [
      {
        id: "c1",
        author: "Dr. L. Naidoo",
        role: "Medical Registrar",
        timeAgo: "1 hour ago",
        text: "Calculate PERC and two-level Wells score first; if low risk and no tachycardia/hypoxia, evaluate esophageal or musculoskeletal triggers before radiating via CTPA.",
      },
    ],
  },
  {
    id: "post_2",
    author: "Aisha Patel",
    role: "Clinical Registrar",
    timeAgo: "Yesterday",
    title: "Management Pearls for Severe Hypertensive Emergency in Pregnancy",
    caseVignette:
      "28-year-old G2P1 at 34 weeks gestation presents with BP 170/110 mmHg, persistent severe frontal headache, and hyperreflexia. Urine dipstick shows 3+ proteinuria.",
    differential: [
      "Preeclampsia with Severe Features",
      "Gestational Hypertension",
      "Chronic Hypertension with Superimposed Preeclampsia",
    ],
    upvotes: 29,
    comments: [
      {
        id: "c2",
        author: "K. Botha",
        role: "OBGYN Intern",
        timeAgo: "18 hours ago",
        text: "Immediate IV magnesium sulfate loading (4 g over 10 min) for seizure prophylaxis plus oral nifedipine or IV labetalol to gently lower BP without crashing uteroplacental perfusion.",
      },
    ],
  },
];

export const PeerDiscussionView: React.FC = () => {
  const [posts, setPosts] = useState<DiscussionPost[]>(INITIAL_POSTS);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const post: DiscussionPost = {
      id: `post_${Date.now()}`,
      author: "You (Clinical Candidate)",
      role: "Medical Student",
      timeAgo: "Just now",
      title: newTitle.trim(),
      caseVignette: newContent.trim(),
      differential: ["Differential under discussion"],
      upvotes: 1,
      comments: [],
    };

    setPosts([post, ...posts]);
    setNewTitle("");
    setNewContent("");
    setIsPosting(false);
  };

  const handleAddComment = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const draft = (replyDrafts[postId] || "").trim();
    if (!draft) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c_${Date.now()}`,
                  author: "You (Clinical Candidate)",
                  role: "Medical Student",
                  timeAgo: "Just now",
                  text: draft,
                },
              ],
            }
          : p
      )
    );
    setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-dim)] pb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
            <Users className="w-3.5 h-3.5" />
            <span>Peer Collaborative Rounds</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            Clinical Peer Case Discussion Board
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Discuss complex ward cases, debate differential diagnoses, and collaborate with peers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPosting(!isPosting)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <Stethoscope className="w-4 h-4" />
          <span>{isPosting ? "Cancel" : "Post Clinical Case"}</span>
        </button>
      </div>

      {/* New Post Form */}
      {isPosting && (
        <form
          onSubmit={handleCreatePost}
          className="rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--bg-surface)] p-6 space-y-4 animate-fadeIn"
        >
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Start a Peer Case Discussion
          </h2>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Case Title / Question
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Atypical chest pain in young adult with normal ECG..."
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Patient Vignette &amp; Clinical Findings
              </label>
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={4}
                placeholder="Describe vitals, lab results, imaging findings, and your clinical dilemma..."
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-dim)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>Publish to Peer Board</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Posts Feed */}
      <div className="space-y-6">
        {posts.map((post) => {
          const isExpanded = Boolean(expandedPostIds[post.id]);
          return (
            <div
              key={post.id}
              className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold flex items-center justify-center text-xs shrink-0">
                    {post.author.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {post.author}
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      {post.role} · {post.timeAgo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPosts((prev) =>
                      prev.map((p) =>
                        p.id === post.id ? { ...p, upvotes: p.upvotes + 1 } : p
                      )
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  <span className="font-mono tabular-nums">{post.upvotes}</span>
                  <span>Upvotes</span>
                </button>
              </div>

              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {post.title}
              </h3>
              <p className="text-[15px] text-[var(--text-primary)] leading-relaxed">
                {post.caseVignette}
              </p>

              <div className="pt-1 text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)] mr-1.5">
                  Differential:
                </span>
                <span>{post.differential.join(" · ")}</span>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-dim)] text-xs text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5 font-medium">
                  <MessageSquare className="w-4 h-4 text-[var(--color-accent)]" />
                  <span className="font-mono tabular-nums">{post.comments.length}</span>
                  <span>
                    Peer {post.comments.length === 1 ? "Response" : "Responses"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPostIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                  }
                  className="text-[var(--color-accent)] font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isExpanded ? "Hide Discussion" : "Join Discussion"}
                </button>
              </div>

              {isExpanded && (
                <div className="pt-3 border-t border-[var(--border-dim)] space-y-3">
                  {post.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-[var(--bg-elevated)] p-3.5 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {c.author} ·{" "}
                          <span className="font-normal text-[var(--text-muted)]">{c.role}</span>
                        </span>
                        <span className="text-[var(--text-muted)]">{c.timeAgo}</span>
                      </div>
                      <p className="text-[var(--text-primary)] leading-relaxed">{c.text}</p>
                    </div>
                  ))}
                  <form onSubmit={(e) => handleAddComment(post.id, e)} className="flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="Contribute clinical reasoning or differential pearl..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Reply
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
