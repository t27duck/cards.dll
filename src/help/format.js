/**
 * Points as the Help tables show them, with a sign and a proper minus.
 * @param {number} points
 */
export const signed = (points) => (points < 0 ? `−${-points}` : `+${points}`)
