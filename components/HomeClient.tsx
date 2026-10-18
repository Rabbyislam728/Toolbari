'use client';

import React, { useState, useEffect } from 'react';
import { WorkbenchHero } from '@/components/workbench/WorkbenchHero';
import { CommandPalette } from '@/components/workbench/CommandPalette';
import { ToolBentoGrid } from '@/components/workbench/ToolBentoGrid';
import { TrustDiagram } from '@/components/workbench/TrustDiagram';
import { HomeSupportBanner } from '@/components/workbench/HomeSupportBanner';
import { tools } from '@/config/tools';

export function HomeClient() {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Listen for custom open event (e.g. from hero button or shortcut)
  useEffect(() => {
    const handleOpen = () => setIsCommandPaletteOpen(true);
    window.addEventListener('open-command-palette', handleOpen);
    return () => window.removeEventListener('open-command-palette', handleOpen);
  }, []);

  const totalToolCount = tools.filter((t) => t.status === 'active').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      {/* ─── 1. HERO SECTION ─────────────────────────────────── */}
      <WorkbenchHero
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        totalTools={totalToolCount}
      />

      {/* ─── 2. TOOL BENTO GRID & CATEGORY SWITCHER ─────────── */}
      <ToolBentoGrid
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {/* ─── 3. TRUST & ZERO-KNOWLEDGE ARCHITECTURE ─────────── */}
      <TrustDiagram />

      {/* ─── 4. CREATOR & WORKBENCH SUPPORT ─────────────────── */}
      <HomeSupportBanner />

      {/* ─── 5. COMMAND PALETTE MODAL ───────────────────────── */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </div>
  );
}
