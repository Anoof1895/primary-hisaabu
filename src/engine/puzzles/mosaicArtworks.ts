export type MosaicArtworkId =
  | 'dhoni'
  | 'island-palms'
  | 'sea-turtle'
  | 'lighthouse'
  | 'starfish-coral'
  | 'whale-shark';

export interface MosaicArtworkSpec {
  id: MosaicArtworkId;
  title: string;
  subtitle: string;
  /**
   * Pure monochrome (#111111 line art on #FFFFFF open coloring fills) SVG inner markup.
   * Authored on a 480x360 master canvas where the core subject sits cleanly in x:[60..420], y:[0..360]
   * and scenic water/sky/reef accents extend across x:[0..480] so BOTH:
   * - 3x3 square slicing (viewBox x:60..420, y:0..360 -> 360x360, 120x120 per tile)
   * - 4x3 square slicing (viewBox x:0..480, y:0..360 -> 480x360, 120x120 per tile)
   * yield zero-distortion square tiles with rich line art in every single tile!
   */
  svgContent: string;
}

export const MOSAIC_ARTWORKS: readonly MosaicArtworkSpec[] = [
  {
    id: 'dhoni',
    title: 'Maldivian Dhoni',
    subtitle: 'Traditional wooden sailing boat on island waves',
    svgContent: `
      <!-- Sun & rays (top right) -->
      <circle cx="385" cy="68" r="30" fill="#ffffff" stroke="#111111" stroke-width="3.5" />
      <g stroke="#111111" stroke-width="2.8" stroke-linecap="round">
        <line x1="385" y1="22" x2="385" y2="30" />
        <line x1="385" y1="106" x2="385" y2="114" />
        <line x1="339" y1="68" x2="347" y2="68" />
        <line x1="423" y1="68" x2="431" y2="68" />
        <line x1="353" y1="36" x2="359" y2="42" />
        <line x1="411" y1="94" x2="417" y2="100" />
        <line x1="417" y1="36" x2="411" y2="42" />
        <line x1="359" y1="94" x2="353" y2="100" />
      </g>
      <!-- Clouds (top left & far edges) -->
      <path d="M 28 84 C 28 70 44 64 56 70 C 64 54 90 54 98 68 C 114 66 126 76 124 88 C 124 96 116 102 106 102 L 42 102 C 32 102 28 94 28 84 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 135 58 Q 146 46 158 56 Q 170 46 182 58" fill="none" stroke="#111111" stroke-width="2.8" stroke-linecap="round" />
      <path d="M 268 48 Q 278 38 288 47 Q 298 38 308 48" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 412 140 Q 422 130 432 139 Q 442 130 452 140" fill="none" stroke="#111111" stroke-width="2.5" stroke-linecap="round" />
      <!-- Distant atoll horizon -->
      <path d="M 10 250 Q 65 232 120 248" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <path d="M 380 250 Q 425 230 470 248" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <!-- Dhoni Mast & Curved Lateen Sail -->
      <line x1="236" y1="62" x2="236" y2="236" stroke="#111111" stroke-width="5" stroke-linecap="round" />
      <path d="M 236 68 Q 332 108 352 214 Q 288 198 236 218 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <!-- Decorative sail panels for coloring -->
      <path d="M 236 122 Q 295 130 330 152" fill="none" stroke="#111111" stroke-width="2.2" stroke-dasharray="6 4" />
      <path d="M 236 168 Q 292 172 344 186" fill="none" stroke="#111111" stroke-width="2.2" stroke-dasharray="6 4" />
      <!-- Jib front sail -->
      <path d="M 228 84 Q 162 146 138 214 Q 186 206 228 216 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <!-- Small pennant flag -->
      <path d="M 236 62 L 268 54 L 258 64 L 268 72 L 236 74 Z" fill="#ffffff" stroke="#111111" stroke-width="2.8" stroke-linejoin="round" />
      <!-- Iconic curved Dhoni prow & wooden hull -->
      <path d="M 96 208 Q 112 216 124 232 L 352 232 Q 368 232 374 216 L 382 222 Q 370 278 326 286 L 154 286 Q 112 282 96 208 Z" fill="#ffffff" stroke="#111111" stroke-width="4" stroke-linejoin="round" />
      <!-- Hull trim stripes & portholes -->
      <path d="M 122 252 L 360 252" fill="none" stroke="#111111" stroke-width="2.6" />
      <circle cx="176" cy="268" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="218" cy="268" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="260" cy="268" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="302" cy="268" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <!-- Layered Maldivian Ocean Waves -->
      <path d="M 0 288 Q 30 274 60 288 T 120 288 T 180 288 T 240 288 T 300 288 T 360 288 T 420 288 T 480 288" fill="none" stroke="#111111" stroke-width="3.6" />
      <path d="M 0 316 Q 30 302 60 316 T 120 316 T 180 316 T 240 316 T 300 316 T 360 316 T 420 316 T 480 316" fill="none" stroke="#111111" stroke-width="3" />
      <path d="M 18 342 Q 48 330 78 342 T 138 342 T 198 342 T 258 342 T 318 342 T 378 342 T 438 342" fill="none" stroke="#111111" stroke-width="2.5" />
    `,
  },
  {
    id: 'island-palms',
    title: 'Island & Coconut Palms',
    subtitle: 'Sunny Maldivian island with twin coconut palms',
    svgContent: `
      <!-- Rising sun -->
      <circle cx="122" cy="76" r="32" fill="#ffffff" stroke="#111111" stroke-width="3.5" />
      <g stroke="#111111" stroke-width="2.8" stroke-linecap="round">
        <line x1="122" y1="28" x2="122" y2="36" />
        <line x1="122" y1="116" x2="122" y2="124" />
        <line x1="74" y1="76" x2="82" y2="76" />
        <line x1="162" y1="76" x2="170" y2="76" />
        <line x1="88" y1="42" x2="94" y2="48" />
        <line x1="150" y1="104" x2="156" y2="110" />
        <line x1="156" y1="42" x2="150" y2="48" />
        <line x1="94" y1="104" x2="88" y2="110" />
      </g>
      <!-- Puffy clouds -->
      <path d="M 332 72 C 332 58 348 52 360 58 C 368 42 396 42 404 58 C 420 56 434 66 432 78 C 432 86 422 92 412 92 L 346 92 C 336 92 332 82 332 72 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 16 146 C 16 136 28 130 38 136 C 46 126 64 126 70 138 C 82 138 88 148 86 156 C 84 162 76 164 68 164 L 26 164 C 18 164 16 154 16 146 Z" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <!-- Sea birds -->
      <path d="M 22 48 Q 32 38 42 47 Q 52 38 62 48" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 412 138 Q 422 128 432 137 Q 442 128 452 138" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <!-- Left curved coconut palm trunk -->
      <path d="M 218 266 Q 198 192 178 134 L 194 130 Q 218 188 240 264 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <g stroke="#111111" stroke-width="2.2">
        <line x1="210" y1="242" x2="233" y2="238" />
        <line x1="204" y1="218" x2="226" y2="213" />
        <line x1="196" y1="192" x2="218" y2="187" />
        <line x1="188" y1="166" x2="208" y2="161" />
      </g>
      <!-- Right tall coconut palm trunk -->
      <path d="M 262 264 Q 286 186 306 108 L 322 112 Q 306 190 284 266 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <g stroke="#111111" stroke-width="2.2">
        <line x1="268" y1="240" x2="290" y2="244" />
        <line x1="276" y1="214" x2="298" y2="218" />
        <line x1="284" y1="186" x2="306" y2="190" />
        <line x1="292" y1="158" x2="314" y2="162" />
        <line x1="300" y1="132" x2="320" y2="136" />
      </g>
      <!-- Left Palm Fronds -->
      <path d="M 186 130 Q 134 94 94 128 Q 138 122 186 130 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 186 130 Q 126 138 96 182 Q 144 156 186 130 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 186 130 Q 178 72 224 58 Q 204 94 186 130 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 186 130 Q 228 102 262 132 Q 222 126 186 130 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <!-- Right Palm Fronds -->
      <path d="M 314 108 Q 262 66 226 98 Q 270 96 314 108 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 314 108 Q 318 46 368 48 Q 340 78 314 108 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 314 108 Q 374 82 406 122 Q 360 110 314 108 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <path d="M 314 108 Q 368 126 392 174 Q 348 144 314 108 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <!-- Coconuts -->
      <circle cx="178" cy="142" r="9" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <circle cx="195" cy="145" r="9" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <circle cx="305" cy="120" r="9.5" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <circle cx="322" cy="122" r="9.5" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <!-- Curved Sandy Island Mound -->
      <path d="M 88 294 Q 240 226 392 294 Z" fill="#ffffff" stroke="#111111" stroke-width="4" stroke-linejoin="round" />
      <!-- Seashell & star on beach -->
      <path d="M 150 284 C 150 272 168 272 168 284 Z" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="324" cy="278" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <!-- Lagoon Waves -->
      <path d="M 0 294 Q 30 280 60 294 T 120 294 T 180 294 T 240 294 T 300 294 T 360 294 T 420 294 T 480 294" fill="none" stroke="#111111" stroke-width="3.5" />
      <path d="M 0 322 Q 30 310 60 322 T 120 322 T 180 322 T 240 322 T 300 322 T 360 322 T 420 322 T 480 322" fill="none" stroke="#111111" stroke-width="2.8" />
      <path d="M 20 346 Q 50 336 80 346 T 140 346 T 200 346 T 260 346 T 320 346 T 380 346 T 440 346" fill="none" stroke="#111111" stroke-width="2.4" />
    `,
  },
  {
    id: 'sea-turtle',
    title: 'Reef Sea Turtle',
    subtitle: 'Hawksbill sea turtle gliding over coral grass',
    svgContent: `
      <!-- Rising water bubbles -->
      <circle cx="96" cy="78" r="14" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <circle cx="72" cy="112" r="9" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="404" cy="64" r="15" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <circle cx="430" cy="102" r="10" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="380" cy="40" r="7" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <!-- Seaweed ribbons on left & right edges -->
      <path d="M 32 356 Q 16 310 38 270 Q 54 236 32 198" fill="none" stroke="#111111" stroke-width="3.6" stroke-linecap="round" />
      <path d="M 56 356 Q 74 316 54 278 Q 42 250 58 224" fill="none" stroke="#111111" stroke-width="3" stroke-linecap="round" />
      <path d="M 446 356 Q 464 312 442 272 Q 426 238 446 202" fill="none" stroke="#111111" stroke-width="3.6" stroke-linecap="round" />
      <path d="M 420 356 Q 402 320 422 284" fill="none" stroke="#111111" stroke-width="3" stroke-linecap="round" />
      <!-- Little reef fish in top-left and bottom-right -->
      <path d="M 42 54 Q 62 40 82 54 Q 62 68 42 54 L 26 42 L 26 66 Z" fill="#ffffff" stroke="#111111" stroke-width="2.8" stroke-linejoin="round" />
      <circle cx="70" cy="52" r="2.2" fill="#111111" />
      <!-- Turtle Front & Rear Flippers -->
      <path d="M 278 134 Q 332 76 370 102 Q 354 146 296 164 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M 272 224 Q 326 286 364 260 Q 348 214 294 198 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M 164 140 Q 112 104 94 134 Q 116 164 156 168 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <path d="M 164 218 Q 112 256 94 226 Q 116 196 156 192 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <!-- Turtle Tail -->
      <path d="M 136 174 L 106 180 L 136 186 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" stroke-linejoin="round" />
      <!-- Turtle Head -->
      <path d="M 326 156 Q 388 148 394 180 Q 388 212 326 204 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" />
      <circle cx="366" cy="170" r="4.5" fill="#111111" />
      <path d="M 366 192 Q 378 194 388 188" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <!-- Oval Shell & Geometric Coloring Scutes -->
      <ellipse cx="234" cy="180" rx="102" ry="74" fill="#ffffff" stroke="#111111" stroke-width="4.2" />
      <ellipse cx="234" cy="180" rx="84" ry="56" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <!-- Central hexagon scutes -->
      <polygon points="204,158 234,144 264,158 264,202 234,216 204,202" fill="#ffffff" stroke="#111111" stroke-width="3" />
      <line x1="234" y1="124" x2="234" y2="144" stroke="#111111" stroke-width="2.8" />
      <line x1="234" y1="216" x2="234" y2="236" stroke="#111111" stroke-width="2.8" />
      <line x1="204" y1="158" x2="160" y2="148" stroke="#111111" stroke-width="2.8" />
      <line x1="204" y1="202" x2="160" y2="212" stroke="#111111" stroke-width="2.8" />
      <line x1="264" y1="158" x2="308" y2="148" stroke="#111111" stroke-width="2.8" />
      <line x1="264" y1="202" x2="308" y2="212" stroke="#111111" stroke-width="2.8" />
      <line x1="204" y1="180" x2="264" y2="180" stroke="#111111" stroke-width="2.4" />
      <!-- Sandy sea floor ripples -->
      <path d="M 0 326 Q 60 310 120 326 T 240 326 T 360 326 T 480 326" fill="none" stroke="#111111" stroke-width="3.2" />
      <circle cx="192" cy="344" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="290" cy="342" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
    `,
  },
  {
    id: 'lighthouse',
    title: 'Island Lighthouse',
    subtitle: 'Striped coastal beacon guiding boats across the reef',
    svgContent: `
      <!-- Light beams radiating left and right -->
      <polygon points="212,92 14,44 14,142 212,118" fill="#ffffff" stroke="#111111" stroke-width="2.5" stroke-dasharray="8 6" />
      <polygon points="268,92 466,44 466,142 268,118" fill="#ffffff" stroke="#111111" stroke-width="2.5" stroke-dasharray="8 6" />
      <!-- Clouds & birds -->
      <path d="M 48 184 Q 58 174 68 183 Q 78 174 88 184" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 384 188 Q 394 178 404 187 Q 414 178 424 188" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="410" cy="48" r="14" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <!-- Lighthouse Roof Dome & Finial -->
      <line x1="240" y1="24" x2="240" y2="42" stroke="#111111" stroke-width="4" stroke-linecap="round" />
      <path d="M 208 76 Q 240 34 272 76 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <!-- Lantern Room -->
      <rect x="214" y="76" width="52" height="44" fill="#ffffff" stroke="#111111" stroke-width="3.6" />
      <line x1="230" y1="76" x2="230" y2="120" stroke="#111111" stroke-width="2.4" />
      <line x1="250" y1="76" x2="250" y2="120" stroke="#111111" stroke-width="2.4" />
      <!-- Gallery Deck -->
      <rect x="198" y="120" width="84" height="14" rx="4" fill="#ffffff" stroke="#111111" stroke-width="3.5" />
      <!-- Tapered Striped Tower -->
      <polygon points="208,134 272,134 294,284 186,284" fill="#ffffff" stroke="#111111" stroke-width="4" stroke-linejoin="round" />
      <!-- Horizontal coloring stripes -->
      <line x1="202" y1="170" x2="278" y2="170" stroke="#111111" stroke-width="3" />
      <line x1="196" y1="208" x2="284" y2="208" stroke="#111111" stroke-width="3" />
      <line x1="191" y1="246" x2="289" y2="246" stroke="#111111" stroke-width="3" />
      <!-- Windows & Door -->
      <rect x="231" y="145" width="18" height="20" rx="9" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <rect x="231" y="182" width="18" height="20" rx="9" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <path d="M 224 284 L 224 252 Q 240 238 256 252 L 256 284 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" />
      <!-- Rocky Reef Base -->
      <path d="M 96 306 Q 134 268 186 282 L 294 282 Q 348 266 386 306 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M 134 304 Q 158 286 184 304" fill="none" stroke="#111111" stroke-width="2.4" />
      <path d="M 298 304 Q 324 284 352 304" fill="none" stroke="#111111" stroke-width="2.4" />
      <!-- Ocean Waves -->
      <path d="M 0 306 Q 30 292 60 306 T 120 306 T 180 306 T 240 306 T 300 306 T 360 306 T 420 306 T 480 306" fill="none" stroke="#111111" stroke-width="3.6" />
      <path d="M 0 334 Q 30 322 60 334 T 120 334 T 180 334 T 240 334 T 300 334 T 360 334 T 420 334 T 480 334" fill="none" stroke="#111111" stroke-width="2.8" />
    `,
  },
  {
    id: 'starfish-coral',
    title: 'Starfish & Coral',
    subtitle: 'Coral reef floor with five-armed starfish and shells',
    svgContent: `
      <!-- Floating bubbles & small fish -->
      <circle cx="88" cy="56" r="13" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <circle cx="116" cy="84" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="386" cy="64" r="14" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <path d="M 358 106 Q 382 88 408 106 Q 382 124 358 106 L 428 92 L 428 120 Z" fill="#ffffff" stroke="#111111" stroke-width="3" stroke-linejoin="round" />
      <circle cx="372" cy="103" r="2.5" fill="#111111" />
      <!-- Left Branching Coral -->
      <path d="M 64 314 L 64 216 Q 64 190 42 172 Q 30 162 36 150 Q 46 142 58 156 L 72 176 L 76 132 Q 78 114 92 116 Q 104 118 102 138 L 96 190 L 122 162 Q 134 150 144 160 Q 152 170 138 184 L 98 228 L 98 314 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <!-- Right Branching Coral -->
      <path d="M 382 314 L 382 224 L 348 184 Q 336 170 346 160 Q 356 150 368 164 L 390 192 L 394 146 Q 396 128 410 130 Q 422 132 420 152 L 414 202 L 438 176 Q 450 164 460 174 Q 466 184 452 198 L 418 238 L 418 314 Z" fill="#ffffff" stroke="#111111" stroke-width="3.6" stroke-linejoin="round" />
      <!-- Center Big Five-Armed Starfish -->
      <path d="M 240 62 L 266 134 L 342 138 L 282 184 L 304 258 L 240 214 L 176 258 L 198 184 L 138 138 L 214 134 Z" fill="#ffffff" stroke="#111111" stroke-width="4.2" stroke-linejoin="round" />
      <!-- Starfish texture rings & spots -->
      <circle cx="240" cy="166" r="14" fill="#ffffff" stroke="#111111" stroke-width="2.8" />
      <circle cx="240" cy="112" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="292" cy="150" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="274" cy="212" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="206" cy="212" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="188" cy="150" r="6" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <!-- Scallop Seashell at bottom center -->
      <path d="M 196 318 C 196 276 284 276 284 318 L 266 332 L 214 332 Z" fill="#ffffff" stroke="#111111" stroke-width="3.4" stroke-linejoin="round" />
      <line x1="240" y1="286" x2="240" y2="332" stroke="#111111" stroke-width="2.4" />
      <line x1="220" y1="292" x2="230" y2="332" stroke="#111111" stroke-width="2.4" />
      <line x1="260" y1="292" x2="250" y2="332" stroke="#111111" stroke-width="2.4" />
      <!-- Reef Floor -->
      <path d="M 0 322 Q 70 304 140 322 T 280 322 T 420 322 L 480 322" fill="none" stroke="#111111" stroke-width="3.5" />
      <circle cx="122" cy="342" r="7" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="352" cy="342" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
    `,
  },
  {
    id: 'whale-shark',
    title: 'Whale Shark',
    subtitle: 'Gentle spotted giant swimming through South Ari Atoll',
    svgContent: `
      <!-- Surface waves at top -->
      <path d="M 0 42 Q 30 28 60 42 T 120 42 T 180 42 T 240 42 T 300 42 T 360 42 T 420 42 T 480 42" fill="none" stroke="#111111" stroke-width="3.2" />
      <!-- Pilot fish swimming ahead & below -->
      <path d="M 384 114 Q 408 98 432 114 Q 408 130 384 114 L 368 102 L 368 126 Z" fill="#ffffff" stroke="#111111" stroke-width="2.8" stroke-linejoin="round" />
      <circle cx="418" cy="112" r="2.2" fill="#111111" />
      <path d="M 102 292 Q 124 278 148 292 Q 124 306 102 292 L 88 282 L 88 302 Z" fill="#ffffff" stroke="#111111" stroke-width="2.8" stroke-linejoin="round" />
      <circle cx="136" cy="290" r="2.2" fill="#111111" />
      <!-- Bubbles -->
      <circle cx="420" cy="190" r="12" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <circle cx="442" cy="156" r="8" fill="#ffffff" stroke="#111111" stroke-width="2.4" />
      <circle cx="56" cy="96" r="10" fill="#ffffff" stroke="#111111" stroke-width="2.6" />
      <!-- Whale Shark Dorsal Fin -->
      <path d="M 218 126 Q 238 66 266 74 Q 262 108 272 130 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <!-- Small rear dorsal fin -->
      <path d="M 148 154 Q 158 126 172 132 L 176 156 Z" fill="#ffffff" stroke="#111111" stroke-width="3.2" stroke-linejoin="round" />
      <!-- Whale Shark Body & Crescent Tail -->
      <path d="M 402 184 Q 388 134 294 126 Q 198 122 108 174 L 54 116 Q 40 120 68 186 Q 44 242 58 256 L 112 204 Q 186 244 296 242 Q 390 238 402 184 Z" fill="#ffffff" stroke="#111111" stroke-width="4.2" stroke-linejoin="round" />
      <!-- Pectoral Fin -->
      <path d="M 264 214 Q 294 296 340 282 Q 332 238 308 214 Z" fill="#ffffff" stroke="#111111" stroke-width="3.8" stroke-linejoin="round" />
      <!-- Belly Line, Gill Slits & Eye -->
      <path d="M 122 200 Q 240 226 392 206" fill="none" stroke="#111111" stroke-width="2.6" />
      <path d="M 332 168 Q 328 186 332 202" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 344 168 Q 340 186 344 202" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 356 170 Q 352 186 356 200" fill="none" stroke="#111111" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="378" cy="176" r="4.5" fill="#111111" />
      <!-- Signature Whale Shark Spots & Stripes (great for coloring!) -->
      <g fill="#ffffff" stroke="#111111" stroke-width="2.4">
        <circle cx="298" cy="156" r="7" />
        <circle cx="270" cy="152" r="7" />
        <circle cx="242" cy="152" r="7" />
        <circle cx="214" cy="156" r="6.5" />
        <circle cx="186" cy="162" r="6" />
        <circle cx="158" cy="170" r="5.5" />
        <circle cx="284" cy="180" r="6.5" />
        <circle cx="256" cy="178" r="6.5" />
        <circle cx="228" cy="180" r="6" />
        <circle cx="200" cy="182" r="5.5" />
      </g>
      <!-- Deep reef wave line at bottom -->
      <path d="M 0 332 Q 60 316 120 332 T 240 332 T 360 332 T 480 332" fill="none" stroke="#111111" stroke-width="3" />
    `,
  },
] as const;

export function getMosaicArtworkById(id: MosaicArtworkId): MosaicArtworkSpec {
  return MOSAIC_ARTWORKS.find((a) => a.id === id) ?? MOSAIC_ARTWORKS[0];
}
