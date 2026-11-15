'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Coffee, Heart, Sparkles, ExternalLink, ShieldCheck, Zap, ArrowUpRight } from 'lucide-react';
import { SUPPORT_URL } from '@/config/site';
import { tools } from '@/config/tools';

export function HomeSupportBanner() {
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [activeTier, setActiveTier] = useState<number | null>(null);
  const totalTools = tools.filter((t) => t.status === 'active').length;

  const fuelTiers = [
    { label: '1 Coffee', sub: 'Quick Boost', emoji: '☕', amount: '৳50 / $1' },
    { label: '2 Coffees', sub: 'Deep Focus', emoji: '☕☕', amount: '৳100 / $2' },
    { label: 'Super Fuel', sub: 'Pro Maker', emoji: '🚀', amount: 'Custom' },
  ];

  return (
    <section
      aria-labelledby="support-workbench-title"
      style={{
        maxWidth: '1240px',
        margin: '0 auto',
        padding: '0 20px clamp(48px, 6vw, 72px)',
        width: '100%',
      }}
    >
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--radius-xl, 14px)',
          border: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg-card)',
          boxShadow: 'var(--shadow-md)',
          overflow: 'hidden',
          padding: 'clamp(32px, 5vw, 48px) clamp(24px, 4vw, 44px)',
        }}
      >
        {/* Subtle Ambient Background Warmth */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '420px',
            height: '420px',
            background: 'radial-gradient(circle at top right, rgba(255, 91, 31, 0.12) 0%, rgba(255, 91, 31, 0) 70%)',
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: '320px',
            height: '320px',
            background: 'radial-gradient(circle at bottom left, rgba(255, 91, 31, 0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        {/* Blueprint Registration Crosshairs (Craftsman aesthetic) */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '8px',
            left: '10px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            opacity: 0.5,
            userSelect: 'none',
          }}
        >
          +
        </span>
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '8px',
            right: '10px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            opacity: 0.5,
            userSelect: 'none',
          }}
        >
          +
        </span>
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: '8px',
            left: '10px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            opacity: 0.5,
            userSelect: 'none',
          }}
        >
          +
        </span>
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: '8px',
            right: '10px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            opacity: 0.5,
            userSelect: 'none',
          }}
        >
          +
        </span>

        {/* Main Content Layout */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 'clamp(28px, 4vw, 48px)',
            alignItems: 'center',
          }}
        >
          {/* Left Column: Story & Vision */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '580px' }}>
            {/* Top Pill Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  padding: '4px 10px',
                  backgroundColor: 'var(--color-accent-light)',
                  border: '1px solid var(--color-accent-muted)',
                  color: 'var(--color-accent-text)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <Heart size={12} fill="var(--color-accent-text)" strokeWidth={0} />
                INDEPENDENT_CRAFT // CREATOR_SUPPORT
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-muted)',
                }}
              >
                100% PRIVATE & FREE
              </span>
            </div>

            {/* Headline */}
            <h2
              id="support-workbench-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)',
                fontWeight: 700,
                lineHeight: 1.2,
                letterSpacing: '-0.025em',
                color: 'var(--color-text)',
                margin: 0,
              }}
            >
              Love these tools?{' '}
              <span
                style={{
                  background: 'linear-gradient(120deg, var(--color-text) 0%, var(--color-accent) 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Fuel the workbench.
              </span>
            </h2>

            {/* Description Paragraph */}
            <p
              style={{
                fontSize: '14px',
                lineHeight: 1.65,
                color: 'var(--color-text-secondary)',
                margin: 0,
              }}
            >
              ToolBari is built with precision by <strong>Tanvir Rafi</strong> — offering {totalTools}+ fast, private tools that run
              entirely inside your browser. No cookies, no paywalls, and no venture investors. If these tools save you
              time or headache, consider buying a cup of coffee to power serverless hosting and brand-new features.
            </p>

            {/* Artisan Badges / Highlights */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px 18px',
                paddingTop: '6px',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--color-text-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Zap size={13} color="var(--color-accent)" /> 100% Direct Developer Support
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={13} color="var(--color-success)" /> Zero Ads & Zero Tracking Forever
              </span>
            </div>
          </div>

          {/* Right Column: Interactive Artisan Coffee Box & CTA */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              backgroundColor: 'var(--color-bg-alt)',
              padding: 'clamp(20px, 3vw, 28px)',
              borderRadius: 'var(--radius-lg, 10px)',
              border: '1px solid var(--color-border)',
              position: 'relative',
            }}
          >
            {/* Quick Fuel Tiers Picker */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  Choose Your Fuel
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '10px',
                    color: 'var(--color-accent-text)',
                    backgroundColor: 'var(--color-accent-light)',
                    padding: '2px 6px',
                    borderRadius: '2px',
                    fontWeight: 600,
                  }}
                >
                  SUPPORTKORI
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '8px',
                }}
              >
                {fuelTiers.map((tier, idx) => {
                  const isSelected = activeTier === idx;
                  return (
                    <button
                      key={tier.label}
                      type="button"
                      onClick={() => setActiveTier(idx)}
                      onMouseEnter={() => setActiveTier(idx)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '10px 6px',
                        borderRadius: 'var(--radius-md, 6px)',
                        border: isSelected
                          ? '1px solid var(--color-accent)'
                          : '1px solid var(--color-border)',
                        backgroundColor: isSelected
                          ? 'var(--color-bg-card)'
                          : 'var(--color-bg)',
                        cursor: 'pointer',
                        transition: 'all var(--transition-fast)',
                        boxShadow: isSelected ? 'var(--shadow-sm)' : 'none',
                        transform: isSelected && !shouldReduceMotion ? 'translateY(-2px)' : 'none',
                      }}
                    >
                      <span style={{ fontSize: '18px', marginBottom: '2px', lineHeight: 1 }}>{tier.emoji}</span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: 'var(--color-text)',
                          fontFamily: 'var(--font-mono)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tier.label}
                      </span>
                      <span
                        style={{
                          fontSize: '9px',
                          color: 'var(--color-text-muted)',
                          fontFamily: 'var(--font-mono)',
                          marginTop: '2px',
                        }}
                      >
                        {tier.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Artisan Support Button */}
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 20px',
                backgroundColor: 'var(--color-accent)',
                backgroundImage: 'linear-gradient(135deg, #FF5B1F 0%, #E0480D 100%)',
                color: '#FFFFFF',
                borderRadius: 'var(--radius-md, 6px)',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '14px',
                fontFamily: 'var(--font-mono)',
                letterSpacing: '0.02em',
                boxShadow: isHovered
                  ? '0 10px 24px -4px rgba(255, 91, 31, 0.45), 0 2px 6px rgba(0,0,0,0.1)'
                  : '0 4px 14px -2px rgba(255, 91, 31, 0.35)',
                transform: isHovered && !shouldReduceMotion ? 'translateY(-2px)' : 'none',
                transition: 'transform var(--transition-fast), box-shadow var(--transition-fast), filter var(--transition-fast)',
                overflow: 'hidden',
              }}
            >
              {/* Shimmer / light sweep effect */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.18), transparent)',
                  transform: isHovered ? 'translateX(100%)' : 'translateX(-100%)',
                  transition: 'transform 0.65s ease',
                  pointerEvents: 'none',
                }}
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Coffee size={17} strokeWidth={2} color="#FFFFFF" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 700, lineHeight: 1.2 }}>
                    Support Tanvir Rafi on SupportKori
                  </span>
                  <span style={{ fontSize: '10px', opacity: 0.85, fontWeight: 500, letterSpacing: '0.04em' }}>
                    FAST, EASY & SECURE CONTRIBUTION
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 255, 255, 0.2)',
                  transform: isHovered && !shouldReduceMotion ? 'translate(2px, -2px)' : 'none',
                  transition: 'transform var(--transition-fast)',
                }}
              >
                <ArrowUpRight size={14} strokeWidth={2.5} color="#FFFFFF" />
              </div>
            </a>

            {/* Bottom Footer Note inside card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '4px',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--color-text-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="var(--color-accent-text)" /> Every contribution matters
              </span>
              <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: 'var(--color-text-secondary)',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                supportkori.com/scizor
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
