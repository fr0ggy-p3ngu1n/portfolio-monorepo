import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';

// Fades and lifts a page in when you navigate to it. The very first page of a
// visit renders as-is, so the pre-rendered homepage never starts hidden
// (crawlers and slow connections see content before JS runs).
let firstPage = true;

export default function PageTransition({ children }: { children: ReactNode }) {
  // Read once per mount; cleared after mount (not during render, which React
  // may run twice) so every later navigation animates
  const [animate] = useState(() => !firstPage);
  useEffect(() => {
    firstPage = false;
  }, []);
  return (
    <motion.main
      className="flex-1"
      initial={animate ? { opacity: 0, y: 14 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.21, 0.47, 0.32, 0.98] }}
    >
      {children}
    </motion.main>
  );
}
