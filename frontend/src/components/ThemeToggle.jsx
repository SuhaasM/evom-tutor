import { motion, AnimatePresence } from 'framer-motion'
import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../context/useTheme'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <motion.button
      onClick={toggleTheme}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="relative flex items-center justify-center w-14 h-8 rounded-full
                 bg-gray-warm dark:bg-dark-surface-alt
                 border border-light-border dark:border-dark-border
                 shadow-sm hover:shadow-md
                 transition-all duration-300
                 focus:outline-none focus:ring-2 focus:ring-cyan-vivid/50 dark:focus:ring-dark-cyan/50"
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none">
        <Sun className="w-3 h-3 text-blue-bright opacity-70" />
        <Moon className="w-3 h-3 text-dark-cyan opacity-70" />
      </div>

      <motion.div
        className="absolute top-1 left-1 w-6 h-6 rounded-full bg-white dark:bg-dark-surface shadow-md flex items-center justify-center overflow-hidden"
        initial={false}
        animate={{
          x: isDark ? 24 : 0,
          backgroundColor: isDark ? '#1B1E26' : '#FFFFFF',
        }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={theme}
            initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="flex items-center justify-center"
          >
            {isDark ? (
              <Moon className="w-3.5 h-3.5 text-dark-cyan" strokeWidth={2.5} />
            ) : (
              <Sun className="w-3.5 h-3.5 text-blue-bright" strokeWidth={2.5} />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.button>
  )
}
