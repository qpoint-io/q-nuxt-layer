// The layer's Tailwind config for an app that keeps Tailwind's own scales
// (design c180). tailwind.config.js REPLACES the font, size, weight and border
// scales, which is right for an app built only from the layer and wrong for an
// app with pages of its own: `text-sm` and `font-medium` would stop existing.
// This one ADDS the layer's scales beside the defaults, so `text-14` and
// `text-sm`, `font-med` and `font-medium`, `border-1` and `border` all work.
//
// Two more differences, for the same reason:
//   - a font family Tailwind already names (sans, serif, mono) stays the app's;
//     the app sets the brand's in its own @theme when it wants them
//   - the forms plugin is left out: it restyles every input on the page. It
//     comes with assets/css/tailwind4.base.css instead.
//
// Tailwind 4:  @config '@qpoint-io/q-nuxt-layer/tailwind.coexist.config.js';
//              (assets/css/tailwind4.css already does this)
import animationDelay from 'tailwindcss-animation-delay'
import layer from './tailwind.config.js'

const { fontFamily = {}, fontSize, fontWeight, borderWidth, extend = {}, ...theme } = layer.theme
const { sans: _sans, serif: _serif, mono: _mono, ...families } = fontFamily

export default {
  ...layer,
  theme: {
    ...theme,
    extend: {
      ...extend,
      fontFamily: { ...(extend.fontFamily ?? {}), ...families },
      fontSize: { ...(extend.fontSize ?? {}), ...fontSize },
      fontWeight: { ...(extend.fontWeight ?? {}), ...fontWeight },
      borderWidth: { ...(extend.borderWidth ?? {}), ...borderWidth },
    },
  },
  plugins: [animationDelay],
}
