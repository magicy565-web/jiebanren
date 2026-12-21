import React from "react";

// Adapted from Vercel AI Chatbot's components/chat/auth-form.tsx.
// The submit handler remains the existing same-origin Jiebanren session API.
export function AuthForm({ children, onSubmit, mode }) {
  return (
    <form className="vc-auth-form" onSubmit={onSubmit}>
      <label className="vc-auth-field">
        <span className="vc-label">Email</span>
        <input className="vc-input" name="email" type="email" autoComplete="email" autoFocus required placeholder="you@someo.ne" />
      </label>
      <label className="vc-auth-field">
        <span className="vc-label">密码</span>
        <input
          className="vc-input"
          name="password"
          type="password"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          required
          placeholder="••••••••"
        />
      </label>
      {children}
    </form>
  );
}
