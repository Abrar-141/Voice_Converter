const mongoose = require('mongoose')

/* Languages shown in the Home2 dashboard marquee (right → left scrolling boxes).
   Managed from the admin panel — Home2 Admin → Languages Marquee. */
const languageSchema = new mongoose.Schema({
  order:  { type: Number, default: 0 },        // marquee position (1, 2, 3...)
  name:   { type: String, required: true },    // English name, e.g. "Hindi"
  native: { type: String, default: '' },       // native script, e.g. "हिन्दी"
  glyph:  { type: String, default: '' },       // letter shown in the coloured badge
  color:  { type: String, default: '#3b82f6' },// badge accent colour (hex)
})

module.exports = mongoose.model('Language', languageSchema)
