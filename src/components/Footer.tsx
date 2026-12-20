import React from 'react';
import { Github } from 'lucide-react';
import { Tooltip } from './motion/Tooltip';

export const Footer: React.FC = () => {
  return (
    <footer className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-card bg-[var(--surface-primary)] border border-[var(--border-subtle)] px-3.5 py-2 backdrop-blur-md">
      <Tooltip content="MG Logic Dev" align="right">
        <a
          href="https://github.com/mglogicdev/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="MG Logic Dev Logo"
          className="block transition-transform duration-200 hover:scale-105"
        >
          <img
            src="/MG_LOGO-removebg-preview.png"
            alt="MG Logic Dev"
            className="h-7 w-auto block"
          />
        </a>
      </Tooltip>
      <Tooltip content="GitHub" align="right">
        <a
          href="https://github.com/mglogicdev/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub Repository"
          className="text-[var(--text-muted)] hover:text-[var(--text-bright)] transition-colors"
        >
          <Github className="w-5 h-5" />
        </a>
      </Tooltip>
    </footer>
  );
};
