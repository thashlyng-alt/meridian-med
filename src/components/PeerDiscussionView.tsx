import React, { useState } from "react";
import { Users, MessageSquare, ThumbsUp, Send, ShieldCheck, Stethoscope, Sparkles } from "lucide-react";

interface DiscussionPost {
  id: string;
  author: string;
  role: string;
  timeAgo: string;
  title: string;
  caseVignette: string;
  differential: string[];
  upvotes: number;
  commentsCount: number;
}

const INITIAL_POSTS: DiscussionPost[] = [
  {
    id: "post_1",
    author: "Dr. Sipho Mthembu",
    role: "Final Year Medical Student",
    timeAgo: "2 hours ago",
    title: "Atypical Chest Pain in 34yo Female with Normal ECG - Next Steps?",
    caseVignette: "34-year-old female presents to ED with sharp, non-pleuritic chest pain at rest. Initial ECG shows normal sinus rhythm with no ST-T wave abnormalities. Troponin T is negative at 0 and 3 hours. D-dimer is slightly elevated at 0.65 mg/L.",
    differential: ["Pulmonary Embolism", "Coronary Artery Spasm (Prinzmetal)", "Esophageal Spasm / GERD", "Myopericarditis"],
    upvotes: 14,
    commentsCount: 6
  },
  {
    id: "post_2",
    author: "Aisha Patel",
    role: "Clinical Registrar",
    timeAgo: "Yesterday",
    title: "Management Pearls for Severe Hypertensive Emergency in Pregnancy",
    caseVignette: "28-year-old G2P1 at 34 weeks gestation presents with BP 170/110 mmHg, persistent severe frontal headache, and hyperreflexia. Urine dipstick shows 3+ proteinuria.",
    differential: ["Preeclampsia with Severe Features", "Gestational Hypertension", "Chronic Hypertension with Superimposed Preeclampsia"],
    upvotes: 29,
    commentsCount: 12
  }
];

export const PeerDiscussionView: React.FC = () => {
  const [posts, setPosts] = useState<DiscussionPost[]>(INITIAL_POSTS);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const post: DiscussionPost = {
      id: `post_${Date.now()}`,
      author: "You (Clinical Candidate)",
      role: "Medical Student",
      timeAgo: "Just now",
      title: newTitle,
      caseVignette: newContent,
      differential: ["Differential under discussion by peers..."],
      upvotes: 1,
      commentsCount: 0
    };

    setPosts([post, ...posts]);
    setNewTitle("");
    setNewContent("");
    setIsPosting(false);
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Peer Collaborative Rounds</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Clinical Peer Case Discussion Board</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Discuss complex ward cases, debate differential diagnoses, and collaborate with medical peers.</p>
        </div>
        <button
          type="button"
          onClick={() => setIsPosting(!isPosting)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white font-medium shadow-sm hover:opacity-95 transition cursor-pointer"
        >
          <Stethoscope className="w-4 h-4" />
          <span>{isPosting ? "Cancel" : "Post Clinical Case"}</span>
        </button>
      </div>

      {/* New Post Form */}
      {isPosting && (
        <form onSubmit={handleCreatePost} className="rounded-2xl border border-[var(--color-accent)]/30 bg-[var(--surface-color)] p-6 shadow-md space-y-4 animate-fadeIn">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Start a Peer Case Discussion</h2>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">Case Title / Question</label>
              <input
                type="text"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g. Atypical chest pain in young adult with normal ECG..."
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">Patient Vignette & Clinical Findings</label>
              <textarea
                value={newContent}
                onChange={e => setNewContent(e.target.value)}
                rows={4}
                placeholder="Describe vitals, lab results, imaging findings, and your clinical dilemma..."
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white font-medium shadow-sm hover:opacity-95 transition cursor-pointer"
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
        {posts.map(post => (
          <div key={post.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-color)] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-bold flex items-center justify-center text-sm">
                  {post.author.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">{post.author}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">{post.role} • {post.timeAgo}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPosts(posts.map(p => p.id === post.id ? { ...p, upvotes: p.upvotes + 1 } : p));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--color-accent)] transition cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  <span>{post.upvotes} Upvotes</span>
                </button>
              </div>
            </div>

            <h3 className="text-base font-bold text-[var(--text-primary)]">{post.title}</h3>
            <p className="text-sm text-[var(--text-primary)] font-serif leading-relaxed">{post.caseVignette}</p>

            <div className="space-y-2 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Differential Diagnoses Discussed:</div>
              <div className="flex flex-wrap gap-2">
                {post.differential.map((diff, i) => (
                  <span key={i} className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-hover)] border border-[var(--border-color)] text-[var(--text-primary)]">
                    {diff}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 font-medium">
                <MessageSquare className="w-4 h-4 text-[var(--color-accent)]" />
                <span>{post.commentsCount} Peer Responses</span>
              </span>
              <button type="button" className="text-[var(--color-accent)] font-semibold hover:underline cursor-pointer">
                Join Discussion &rarr;
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
