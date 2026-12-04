import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import api from '../api/axios';

export default function Community() {
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const load = async () => {
    const { data } = await api.get('/community/feed');
    setPosts(data.posts);
  };

  useEffect(() => {
    load();
  }, []);

  const post = async () => {
    if (!content.trim()) return toast.error('Write something to share.');
    try {
      await api.post('/community/feed', { content, isAnonymous });
      toast.success('Posted to the community feed!');
      setContent('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not post.');
    }
  };

  const react = async (postId) => {
    await api.post(`/community/feed/${postId}/react`);
    load();
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1">
        <Navbar title="Community" subtitle="A supportive space to share, encourage, and connect." />

        <div className="px-6 md:px-8 pb-10 max-w-2xl">
          <div className="glass-card p-5 mb-6">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share something positive, a win, or a thought..."
              className="input-field h-20 resize-none"
              maxLength={500}
            />
            <div className="flex items-center justify-between mt-3">
              <label className="flex items-center gap-2 text-sm text-slate-500">
                <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
                Post anonymously
              </label>
              <button onClick={post} className="btn-primary text-sm py-2 px-4">
                Share
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {posts.map((p) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-5">
                <p className="text-sm font-semibold text-bloom-600 mb-1">{p.author_name}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300">{p.content}</p>
                <div className="flex items-center justify-between mt-3">
                  <span className="text-xs text-slate-300">{new Date(p.created_at).toLocaleDateString()}</span>
                  <button onClick={() => react(p.id)} className="text-sm flex items-center gap-1 text-slate-400 hover:text-pink-500">
                    ❤️ {p.reactions_count}
                  </button>
                </div>
              </motion.div>
            ))}
            {posts.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No posts yet — be the first to share!</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
