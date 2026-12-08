// useSheetDrag.js
// WeekFlow
// Author: Andrei Ando
//
// Swipe down on a sheet's handle to close it. A short drag snaps back.
// canClose() returns true to close straight away, or a promise that resolves
// true or false (for example the answer to "Discard this event?"). On false
// the sheet snaps back and stays open.

import { useState, useRef, useCallback } from 'react';

const CLOSE_DISTANCE = 110; // px dragged down
const CLOSE_SPEED = 0.6;    // px per ms flick

export default function useSheetDrag({ onClose, canClose }) {
  const [dy, setDy] = useState(0);
  const [phase, setPhase] = useState('idle'); // idle | drag | snap | out
  const start = useRef({ y: 0, t: 0 });

  // Ask first, then slide out and close. Used by swipe, backdrop tap and buttons.
  const requestClose = useCallback(async () => {
    const answer = canClose ? canClose() : true;
    if (answer !== true) {
      // Sheet returns to rest while the question is on screen
      setPhase('snap');
      setDy(0);
      if (!(await answer)) return;
    }
    setPhase('out');
    setDy(window.innerHeight);
    setTimeout(onClose, 200);
  }, [onClose, canClose]);

  const onPointerDown = (e) => {
    if (phase === 'out') return;
    start.current = { y: e.clientY, t: Date.now() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setPhase('drag');
  };

  const onPointerMove = (e) => {
    if (phase !== 'drag') return;
    setDy(Math.max(0, e.clientY - start.current.y));
  };

  const onPointerUp = (e) => {
    if (phase !== 'drag') return;
    const dist = Math.max(0, e.clientY - start.current.y);
    const speed = dist / Math.max(1, Date.now() - start.current.t);
    if (dist > CLOSE_DISTANCE || (dist > 30 && speed > CLOSE_SPEED)) {
      requestClose();
    } else {
      setPhase('snap');
      setDy(0);
    }
  };

  const active = phase !== 'idle';
  const settle = phase === 'snap' || phase === 'out';

  const sheetStyle = active ? {
    animation: 'none',
    transform: `translateY(${dy}px)`,
    transition: settle ? 'transform 200ms ease' : 'none',
  } : {};

  const backdropStyle = active ? {
    animation: 'none',
    opacity: Math.max(0.2, 1 - dy / 500),
    transition: settle ? 'opacity 200ms ease' : 'none',
  } : {};

  const handleProps = {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    style: { touchAction: 'none', cursor: 'grab' },
  };

  return { requestClose, sheetStyle, backdropStyle, handleProps };
}
