import React, { useState, useEffect, useRef } from 'react';
import { FileText, ClipboardCheck, Send, CheckCircle2, ArrowLeftRight, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import './LiveTickerCards.css';

export const LiveTickerCards = ({ stats, onCardClick, assistantType }) => {
  const scrollRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);

  const newBillsCount = stats?.newBills ?? stats?.pendingCount ?? 15;
  const pendingApprovalCount = stats?.pendingApproval ?? stats?.verifierCount ?? 28;
  const sentToJaoCount = stats?.sentToJao ?? stats?.forwardedCount ?? 34;
  const paidClosedCount = stats?.paidCount ?? 42;
  const alreadyPaidCount = stats?.alreadyPaidCount ?? 12;
  const deletedCount = stats?.deletedCount ?? 0;

  const cards = [
    {
      id: 'new_bills',
      icon: FileText,
      count: newBillsCount,
      label: 'New Bills',
      badge: 'NEW',
      theme: 'yellow',
      color: '#d97706',
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      btnBg: '#eab308',
      tab: 'pending'
    },
    {
      id: 'pending_approval',
      icon: ClipboardCheck,
      count: pendingApprovalCount,
      label: 'Pending Approval',
      badge: 'NEW',
      theme: 'green',
      color: '#16a34a',
      bgColor: '#f0fdf4',
      borderColor: '#bbf7d0',
      btnBg: '#16a34a',
      tab: 'pending'
    },
    {
      id: 'sent_to_jao',
      icon: Send,
      count: sentToJaoCount,
      label: 'Sent to JAO',
      badge: 'NEW',
      theme: 'blue',
      color: '#2563eb',
      bgColor: '#eff6ff',
      borderColor: '#bfdbfe',
      btnBg: '#2563eb',
      tab: 'forwarded'
    },
    {
      id: 'paid_closed',
      icon: CheckCircle2,
      count: paidClosedCount,
      label: 'Approved & Paid',
      badge: 'LIVE',
      theme: 'purple',
      color: '#7c3aed',
      bgColor: '#faf5ff',
      borderColor: '#ddd6fe',
      btnBg: '#7c3aed',
      tab: 'paid'
    },
    {
      id: 'already_paid',
      icon: CheckCircle2,
      count: alreadyPaidCount,
      label: 'Already Paid Archive',
      badge: 'NEW',
      theme: 'cyan',
      color: '#0891b2',
      bgColor: '#ecfeff',
      borderColor: '#a5f3fc',
      btnBg: '#0891b2',
      tab: 'alreadyPaid'
    },
    {
      id: 'deleted_bills',
      icon: ArrowLeftRight,
      count: deletedCount,
      label: 'Deleted Bills Archive',
      badge: 'NEW',
      theme: 'rose',
      color: '#e11d48',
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
    const speed = 1.3; // Medium-fast smooth movement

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
      scrollRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const handleScrollRight = (e) => {
    e.stopPropagation();
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };

  // Duplicate cards for seamless continuous loop
  const loopCards = [...cards, ...cards, ...cards];

  return (
    <div className="live-ticker-outer-box">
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
        <ChevronLeft size={22} />
      </button>

      <button 
        type="button"
        className="live-nav-btn live-nav-right" 
        onClick={handleScrollRight}
        title="Next"
      >
        <ChevronRight size={22} />
      </button>

      {/* Cards Viewport: exactly 3 visible, 4th hidden/sliding */}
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
                    <IconComp size={30} />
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
                  <ArrowRight size={16} />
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
