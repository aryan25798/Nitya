'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';

const THEMES = [
  { id: 'parchment', label: 'Warm Parchment', bg: '#FAF6F0', fg: '#1A1512', accent: '#C83E2B', border: '#B99A62' },
  { id: 'stone', label: 'Temple Stone', bg: '#1A1512', fg: '#F5EFE6', accent: '#D99B26', border: '#B99A62' },
  { id: 'sandhya', label: 'Saffron Sandhya', bg: '#3B1E14', fg: '#FAF6F0', accent: '#E86A17', border: '#D99B26' },
  { id: 'ivory', label: 'Ivory Sandalwood', bg: '#F5EFE6', fg: '#2C231C', accent: '#9A6B22', border: '#C8B69B' },
];

export default function VerseCardsPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [verseText, setVerseText] = useState('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥');
  const [meaning, setMeaning] = useState('You have the right to action alone, never to its fruits.');
  const [attribution, setAttribution] = useState('Bhagavad Gita 2.47 • NityaDham Verified Archive');
  const [themeId, setThemeId] = useState('parchment');
  const [format, setFormat] = useState<'story' | 'square'>('story');

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]!;
  const width = 1080;
  const height = format === 'story' ? 1920 : 1080;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, width, height);

    // Traditional inner double border
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, width - 112, height - 112);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(74, 74, width - 148, height - 148);

    // Top decorative dot
    ctx.fillStyle = theme.accent;
    ctx.font = '600 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ॐ', width / 2, format === 'story' ? 260 : 170);

    // Verse text wrapping
    ctx.fillStyle = theme.fg;
    ctx.font = `500 ${format === 'story' ? 54 : 44}px Georgia, serif`;
    const lines = verseText.split('\n');
    let y = format === 'story' ? height / 2 - lines.length * 48 : height / 2 - 110;
    for (const line of lines) {
      ctx.fillText(line.trim(), width / 2, y, width - 220);
      y += format === 'story' ? 86 : 70;
    }

    // Divider
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 120, y + 10);
    ctx.lineTo(width / 2 + 120, y + 10);
    ctx.stroke();

    // Meaning text wrap
    ctx.fillStyle = theme.fg;
    ctx.font = `italic 400 ${format === 'story' ? 36 : 30}px Georgia, serif`;
    const words = meaning.split(' ');
    let cur = '';
    let my = y + 80;
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > width - 240) {
        ctx.fillText(cur, width / 2, my);
        cur = w;
        my += 52;
      } else {
        cur = test;
      }
    }
    if (cur) ctx.fillText(cur, width / 2, my);

    // Attribution footer
    ctx.fillStyle = theme.accent;
    ctx.font = '500 24px system-ui, sans-serif';
    ctx.fillText(attribution, width / 2, height - 130, width - 200);
  }, [verseText, meaning, attribution, theme, format, width, height]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `nityadham-verse-card-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.share) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'verse-card.png', { type: 'image/png' });
      try {
        await navigator.share({ files: [file], title: attribution, text: meaning });
      } catch {
        // user cancelled share
      }
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Client-Side Studio</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Shareable Verse Card Generator</h1>
        <p className="text-sm text-text-secondary">
          Generate high-resolution PNG cards for WhatsApp Status (1080×1920) or Square posts (1080×1080) with source attribution.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-border-subtle bg-bg-elevated p-5 space-y-4">
          <div>
            <label className="block text-xs text-text-muted mb-1">Verse Text</label>
            <textarea
              rows={3}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm devanagari-text"
            />
          </div>
          <div>
            <label className="block text-xs text-text-muted mb-1">Meaning</label>
            <textarea
              rows={2}
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-text-muted mb-1">Attribution</label>
            <input
              type="text"
              value={attribution}
              onChange={(e) => setAttribution(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  themeId === t.id ? 'border-accent-gold bg-accent-gold/20 font-medium' : 'border-border-subtle bg-bg-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`px-3 py-1.5 rounded-lg text-xs border ${format === 'story' ? 'bg-stone text-parchment' : 'bg-bg-surface border-border-subtle'}`}
            >
              Story / Status (1080×1920)
            </button>
            <button
              type="button"
              onClick={() => setFormat('square')}
              className={`px-3 py-1.5 rounded-lg text-xs border ${format === 'square' ? 'bg-stone text-parchment' : 'bg-bg-surface border-border-subtle'}`}
            >
              Square (1080×1080)
            </button>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-primary text-parchment text-sm font-medium"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-border-subtle bg-bg-surface text-sm"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex items-center justify-center rounded-2xl border border-border-subtle bg-bg-surface p-4">
          <canvas
            ref={canvasRef}
            className={`max-w-full rounded-lg shadow-sanctuary border border-border-subtle ${
              format === 'story' ? 'max-h-[520px] w-auto' : 'max-h-[420px] w-auto'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
