// Is this a touch-first device (phone / tablet)? Everything mobile hangs off this one flag, so
// desktops, including laptops whose touchscreen is secondary to a mouse or trackpad, never change.
// ?touch forces it on for testing, ?touch=0 forces it off.

const q = new URLSearchParams(location.search).get('touch');

export const TOUCH = q !== null
  ? q !== '0'
  : navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;

// Pick on-screen wording for the device.
export const say = (desktop, touch) => (TOUCH ? touch : desktop);
