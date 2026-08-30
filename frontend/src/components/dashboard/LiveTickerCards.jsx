import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  Package, 
  UserCheck, 
  Users, 
  HeartHandshake, 
  ShieldCheck, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight,
  Trash2
} from 'lucide-react';
import './LiveTickerCards.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const LiveTickerCards = ({ stats, onCardClick, assistantType }) => {
  const scrollRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [pipelineStats, setPipelineStats] = useState(null);
  const [deletedCount, setDeletedCount] = useState(0);

  // Fetch live stats across all stages for JAO dashboard
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bills/workflow/pipeline-stats`);
        if (res.ok) {
          const data = await res.json();
          setPipelineStats(data);
        }
      } catch (e) {
        console.warn('Failed to fetch pipeline stats for live ticker', e);
      }
      try {
        const delRes = await fetch(`${API_BASE_URL}/api/deleted-bills/count`);
        if (delRes.ok) {
          const delData = await delRes.json();
          if (typeof delData === 'number') setDeletedCount(delData);
          else if (delData && delData.count !== undefined) setDeletedCount(delData.count);
        }
      } catch (e) {}
    };
    fetchStats();
    const timer = setInterval(fetchStats, 15000);
    return () => clearInterval(timer);
  }, []);

  const billingEntryCount = pipelineStats?.billingEntry?.pending ?? stats?.newBills ?? 0;
  const so1Count = pipelineStats?.so1?.pending ?? 0;
  const so2Count = pipelineStats?.so2?.pending ?? 0;
  const so3Count = pipelineStats?.so3?.pending ?? 0;
  const so4Count = pipelineStats?.so4?.pending ?? 0;
  const so5Count = pipelineStats?.so5?.pending ?? 0;
  const rcCount = pipelineStats?.rc?.pending ?? 0;
  const a1Count = pipelineStats?.a1?.pending ?? 0;
  const a2Count = pipelineStats?.a2?.pending ?? 0;
  const cmchisCount = pipelineStats?.a3?.pending ?? 0;
  const superintendentCount = pipelineStats?.os?.pending ?? 0;
  const pendingBillsStatusCount = pipelineStats?.jao?.pending ?? stats?.pendingCount ?? stats?.newBills ?? 0;

  // The exact 12 requested functions in order
  const cards = [
    {
      id: 'billing_entry',
      icon: FileText,
      count: billingEntryCount,
      label: 'Billing Entry',
      badge: 'NEW',
      theme: 'yellow',
      color: '#d97706',
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      btnBg: '#eab308',
      tab: 'pending'
    },
    {
      id: 'so_1',
      icon: Package,
      count: so1Count,
      label: 'SO-1',
      badge: 'NEW',
      theme: 'cyan',
      color: '#0891b2',
      bgColor: '#ecfeff',
      borderColor: '#a5f3fc',
      btnBg: '#0891b2',
      tab: 'pending'
    },
    {
      id: 'so_2',
      icon: Package,
      count: so2Count,
      label: 'SO-2',
      badge: 'NEW',
      theme: 'blue',
      color: '#2563eb',
      bgColor: '#eff6ff',
      borderColor: '#bfdbfe',
      btnBg: '#2563eb',
      tab: 'pending'
    },
    {
      id: 'so_3',
      icon: Package,
      count: so3Count,
      label: 'SO-3',
      badge: 'NEW',
      theme: 'indigo',
      color: '#4f46e5',
      bgColor: '#eef2ff',
      borderColor: '#c7d2fe',
      btnBg: '#4f46e5',
      tab: 'pending'
    },
    {
      id: 'so_4',
      icon: Package,
      count: so4Count,
      label: 'SO-4',
      badge: 'NEW',
      theme: 'violet',
      color: '#7c3aed',
      bgColor: '#faf5ff',
      borderColor: '#ddd6fe',
      btnBg: '#7c3aed',
      tab: 'pending'
    },
    {
      id: 'so_5',
      icon: Package,
      count: so5Count,
      label: 'SO-5',
      badge: 'NEW',
      theme: 'purple',
      color: '#9333ea',
      bgColor: '#fdf4ff',
      borderColor: '#f5d0fe',
      btnBg: '#9333ea',
      tab: 'pending'
    },
    {
      id: 'rc',
      icon: UserCheck,
      count: rcCount,
      label: 'RC',
      badge: 'NEW',
      theme: 'pink',
      color: '#db2777',
      bgColor: '#fdf2f8',
      borderColor: '#fbcfe8',
      btnBg: '#db2777',
      tab: 'pending'
    },
    {
      id: 'assistant_1',
      icon: Users,
      count: a1Count,
      label: 'Assistant 1',
      badge: 'NEW',
      theme: 'amber',
      color: '#d97706',
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      btnBg: '#d97706',
      tab: 'pending'
    },
    {
      id: 'assistant_2',
      icon: Users,
      count: a2Count,
      label: 'Assistant 2',
      badge: 'NEW',
      theme: 'emerald',
      color: '#059669',
      bgColor: '#ecfdf5',
      borderColor: '#a7f3d0',
      btnBg: '#059669',
      tab: 'pending'
    },
    {
      id: 'cmchis',
      icon: HeartHandshake,
      count: cmchisCount,
      label: 'CMCHIS',
      badge: 'NEW',
      theme: 'teal',
      color: '#0d9488',
      bgColor: '#f0fdfa',
      borderColor: '#99f6e4',
      btnBg: '#0d9488',
      tab: 'pending'
    },
    {
      id: 'superintendent',
      icon: ShieldCheck,
      count: superintendentCount,
      label: 'Superintendent',
      badge: 'NEW',
      theme: 'orange',
      color: '#ea580c',
      bgColor: '#fff7ed',
      borderColor: '#fed7aa',
      btnBg: '#ea580c',
      tab: 'pending'
    },
    {
      id: 'pending_bills_status',
      icon: Clock,
      count: pendingBillsStatusCount,
      label: 'Pending Bills Status',
      badge: 'LIVE',
      theme: 'rose',
      color: '#e11d48',
      bgColor: '#fff1f2',
      borderColor: '#fecdd3',
      btnBg: '#e11d48',
      tab: 'pending'
    },
    {
      id: 'recycle_bin',
      icon: Trash2,
      count: deletedCount,
      label: 'Recycle Bin',
      badge: 'ARCHIVE',
      theme: 'rose',
      color: '#be123c',
      bgColor: '#fff1f2',
      borderColor: '#fecdd3',
      btnBg: '#e11d48',
      tab: 'deleted'
    }
  ];

  // Continuous medium-fast, smooth looping scroll from left to right
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let animationFrameId;
    let scrollPos = el.scrollLeft;
    const speed = 1.25; // Medium-fast smooth movement

    const step = () => {
      if (!isPaused && el) {
        scrollPos += speed;
        if (scrollPos >= el.scrollWidth / 2) {
          scrollPos = 0;
        }
        el.scrollLeft = scrollPos;
      } else if (el) {
        scrollPos = el.scrollLeft;
      }
      animationFrameId = requestAnimationFrame(step);
    };

    animationFrameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPaused]);

  const handleScrollLeft = (e) => {
    e.stopPropagation();
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -260, behavior: 'smooth' });
    }
  };

  const handleScrollRight = (e) => {
    e.stopPropagation();
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: 260, behavior: 'smooth' });
    }
  };

  // Duplicate cards for seamless continuous loop
  const loopCards = [...cards, ...cards];

  return (
    <div className="live-ticker-outer-box" style={{ marginTop: '0.02cm' }}>
      {/* Live Badge */}
      <div className="live-ticker-badge">
        <span className="live-dot"></span>
        LIVE
      </div>

      {/* Nav Controls */}
      <button 
        type="button"
        className="live-nav-btn live-nav-left" 
        onClick={handleScrollLeft}
        title="Previous"
      >
        <ChevronLeft size={18} />
      </button>

      <button 
        type="button"
        className="live-nav-btn live-nav-right" 
        onClick={handleScrollRight}
        title="Next"
      >
        <ChevronRight size={18} />
      </button>

      {/* Cards Viewport (scaled to 75% compact size) */}
      <div 
        className="live-ticker-viewport"
        ref={scrollRef}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="live-ticker-track">
          {loopCards.map((card, idx) => {
            const IconComp = card.icon;
            return (
              <div 
                key={card.id + '_' + idx}
                className={'live-card live-card-' + card.theme}
                onClick={() => onCardClick && onCardClick(card.tab)}
              >
                <div className="live-card-body">
                  <div className="live-card-icon-wrapper" style={{ backgroundColor: card.bgColor, color: card.color }}>
                    <IconComp size={22} />
                  </div>
                  <div className="live-card-info">
                    <div className="live-card-count" style={{ color: card.color }}>
                      {card.count}
                    </div>
                    <div className="live-card-label">
                      {card.label}
                    </div>
                  </div>
                  {card.badge && (
                    <div className="live-card-badge" style={{ backgroundColor: card.bgColor, color: card.color, borderColor: card.borderColor }}>
                      {card.badge}
                    </div>
                  )}
                </div>

                <div className="live-card-footer" style={{ backgroundColor: card.btnBg }}>
                  <span>View Details</span>
                  <ArrowRight size={13} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default LiveTickerCards;
