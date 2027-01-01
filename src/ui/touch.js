/**
 * What a phone can do that a desktop cannot: go Back, buzz, and fall asleep mid-game.
 *
 * Every one of these is missing from some browser or other. None of them is needed to play, so
 * where one is missing, or refused, it quietly does nothing.
 */

/** Matches while there is a finger to cater for, as the Touch rules in `win98.css` do. */
export const touch = window.matchMedia('(any-pointer: coarse)')

/** Milliseconds: a tick as a card lands, and a double knock for a move that is not allowed. */
const LANDED = 15
const REFUSED = [15, 60, 15]

/** Whether there is anything here to buzz. Desktop browsers offer to, with nothing to do it with. */
export const canVibrate = () => touch.matches && 'vibrate' in navigator

/** @param {'landed'|'refused'} what */
export function vibrate(what) {
  if (canVibrate()) navigator.vibrate(what === 'landed' ? LANDED : REFUSED)
}

/**
 * Lets a phone's Back close something that is not a dialog, which the browser sees to itself.
 * Only for touch: elsewhere the same request comes from Escape, which has its own meanings here.
 * @param {() => void} close
 * @returns {() => void} call once it has closed, however it did
 */
export function onBack(close) {
  if (!touch.matches || !('CloseWatcher' in window)) return () => {}
  const watcher = new CloseWatcher()
  watcher.addEventListener('close', close)
  return () => watcher.destroy()
}

/** How long the screen is kept on for a player who is thinking. After that they have wandered off. */
const THINKING_MS = 5 * 60 * 1000

/** Keeps the screen from sleeping while a game is being played. */
export function createWakeLock() {
  /** @type {WakeLockSentinel|null} */
  let lock = null
  let wanted = false
  let asking = false
  /** @type {number|undefined} */
  let timer

  function letGo() {
    const held = lock
    lock = null
    held?.release().catch(() => {})
  }

  async function ask() {
    if (lock || asking || !touch.matches || !('wakeLock' in navigator)) return
    asking = true
    try {
      const granted = await navigator.wakeLock.request('screen')
      lock = granted
      // The browser takes it back whenever the page is hidden.
      granted.addEventListener('release', () => {
        if (lock === granted) lock = null
      })
    } catch {
      // Refused, as a phone low on battery may. The screen sleeps when it always did.
    }
    asking = false
    // The game may have ended while the browser was making up its mind.
    if (!wanted) letGo()
  }

  return {
    /**
     * Call whenever the player does something, which starts their thinking time afresh.
     * @param {boolean} playing whether there is a game to stay awake for
     */
    update(playing) {
      window.clearTimeout(timer)
      wanted = playing
      if (!playing) {
        letGo()
        return
      }
      timer = window.setTimeout(() => {
        wanted = false
        letGo()
      }, THINKING_MS)
      ask()
    },
  }
}
