'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, AlertCircle } from 'lucide-react';

export const AdminLogin: React.FC<{
  subtitle: string;
  onLogin: (password: string) => Promise<void>;
}> = ({ subtitle, onLogin }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          setError('');
          try {
            await onLogin(password);
          } catch (err) {
            setError((err as Error).message);
          }
          setLoading(false);
        }}
        className="w-full max-w-sm flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6"
      >
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
            <Lock className="size-5" />
          </div>
          <div>
            <h1 className="font-black text-xl">Admin</h1>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          autoFocus
          className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none focus:ring-2 focus:ring-primary"
        />
        {error && (
          <p className="flex items-center gap-2 text-sm text-red-400">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </p>
        )}
        <button
          disabled={!password || loading}
          className="h-12 rounded-xl bg-primary text-background-dark font-black disabled:opacity-40"
        >
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </motion.form>
    </div>
  );
};
