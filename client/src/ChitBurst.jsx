import { useMemo } from 'react';

import './ChitBurst.css';

const COLORS = {
  4: ['#10B981', '#34D399', '#A7F3D0', '#FFFFFF', '#F5B82E'],
  6: ['#F5B82E', '#FBBF24', '#FDE68A', '#FFFFFF', '#10B981'],
};

export function ChitBurst({ type = 4, triggerKey }) {
  const chits = useMemo(() => {
    const palette = COLORS[type] || COLORS[4];
    return Array.from({ length: 28 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 28 + (Math.random() - 0.5) * 0.35;
      const distance = 65 + Math.random() * 85;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance - 22;
      const gravityDrop = 24 + Math.random() * 28;
      const rotX = Math.floor(360 + Math.random() * 720);
      const rotY = Math.floor(360 + Math.random() * 720);
      const rotZ = Math.floor(-180 + Math.random() * 360);

      return {
        id: `${triggerKey}-${index}`,
        color: palette[index % palette.length],
        isFoil: index % 3 === 0,
        width: index % 4 === 0 ? 5 : 4 + Math.random() * 3,
        height: index % 4 === 0 ? 5 : 9 + Math.random() * 5,
        tx: `${tx.toFixed(1)}px`,
        ty: `${ty.toFixed(1)}px`,
        endY: `${(ty + gravityDrop).toFixed(1)}px`,
        rotX: `${rotX}deg`,
        rotY: `${rotY}deg`,
        rotZ: `${rotZ}deg`,
        midX: `${Math.round(rotX * 0.6)}deg`,
        midY: `${Math.round(rotY * 0.6)}deg`,
        midZ: `${Math.round(rotZ * 0.6)}deg`,
        delay: `${(Math.random() * 0.08).toFixed(2)}s`,
        duration: `${(1.3 + Math.random() * 0.48).toFixed(2)}s`,
      };
    });
  }, [type, triggerKey]);

  return (
    <div className="chit-burst-layer" aria-hidden="true">
      {chits.map((chit) => (
        <span
          key={chit.id}
          className={`real-chit ${chit.isFoil ? 'real-chit--foil' : ''}`}
          style={{
            width: `${chit.width}px`,
            height: `${chit.height}px`,
            backgroundColor: chit.color,
            '--tx': chit.tx,
            '--ty': chit.ty,
            '--end-y': chit.endY,
            '--rx': chit.rotX,
            '--ry': chit.rotY,
            '--rz': chit.rotZ,
            '--rx-mid': chit.midX,
            '--ry-mid': chit.midY,
            '--rz-mid': chit.midZ,
            animationDelay: chit.delay,
            animationDuration: chit.duration,
          }}
        />
      ))}
    </div>
  );
}
