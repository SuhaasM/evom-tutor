import { motion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import { useTheme } from '../context/useTheme'
import Navbar from './Navbar'
import Footer from './Footer'

export default function Layout() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const location = useLocation()

  return (
    <div className={`relative min-h-screen w-full flex flex-col
                     bg-light-bg dark:bg-dark-bg
                     text-light-text dark:text-dark-text
                     transition-colors duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]`}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <motion.div
          className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full blur-3xl opacity-25"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(79,175,212,0.35) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(120,192,224,0.28) 0%, transparent 60%)',
          }}
          animate={{
            x: [0, 30, 0],
            y: [0, 20, 0],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/3 -right-48 w-[700px] h-[700px] rounded-full blur-3xl opacity-20"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(127,196,154,0.28) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(179,222,193,0.3) 0%, transparent 60%)',
          }}
          animate={{
            x: [0, -35, 0],
            y: [0, -25, 0],
          }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
        <motion.div
          className="absolute -bottom-48 left-1/4 w-[560px] h-[560px] rounded-full blur-3xl opacity-15"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(184,138,144,0.3) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(219,171,177,0.25) 0%, transparent 60%)',
          }}
          animate={{
            x: [0, 25, 0],
            y: [0, -20, 0],
          }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        />
      </div>

      <Navbar />

      <main className="flex-1 pt-24 lg:pt-28">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>

      <Footer />
    </div>
  )
}
