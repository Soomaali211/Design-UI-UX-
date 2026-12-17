import React from 'react';
import { getContextualHelp } from '../data/contextualHelp';

interface SomaliHelpTextProps {
  helpId: string;
  className?: string;
}

/** Small, always-visible Somali guidance; presentation only. */
export const SomaliHelpText: React.FC<SomaliHelpTextProps> = ({
  helpId,
  className = '',
}) => {
  const entry = getContextualHelp(helpId);
  if (!entry) return null;

  return (
    <p lang="so" className={`text-[10px] leading-relaxed font-normal text-slate-500 m-0 ${className}`}>
      {entry.whatItIs}
    </p>
  );
};
