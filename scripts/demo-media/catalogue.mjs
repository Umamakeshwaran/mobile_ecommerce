// Fictional demo catalogue. Brands, models, prices and specifications are invented
// so that nothing here can be mistaken for a real manufacturer's product.
// `design` drives the 3D renders in generate.mjs; everything else is seeded into the database.

export const brands = [
  { name: "Novara", slug: "novara", description: "Camera-first flagships in metal and glass." },
  { name: "Kestrel", slug: "kestrel", description: "Fast, light phones for gaming and everyday speed." },
  { name: "Lumio", slug: "lumio", description: "Colourful mid-range phones with long battery life." },
  { name: "Orbit", slug: "orbit", description: "Dependable phones at sensible prices." },
];

export const categories = [
  { name: "Flagship", slug: "flagship", description: "The best cameras, screens and processors." },
  { name: "Camera phones", slug: "camera-phones", description: "Built around photography." },
  { name: "Gaming", slug: "gaming", description: "High refresh rates and sustained performance." },
  { name: "Everyday", slug: "everyday", description: "Balanced phones for daily use." },
  { name: "Budget", slug: "budget", description: "Solid essentials under ₹20,000." },
];

const c = (name, hex) => ({ name, hex });

/** options: [ramGb, storageGb, price, mrp] */
export const products = [
  {
    slug: "novara-n1-ultra", name: "N1 Ultra", brand: "novara", category: "flagship", featured: true,
    tagline: "A 1-inch sensor behind titanium.",
    description: "The N1 Ultra pairs a 1-inch main sensor with a 5x periscope lens, so detail holds up in dim rooms and across a cricket ground. The titanium frame keeps it light for its size, and the flat display is easy to protect.",
    colors: [c("Glacier Blue", "#7f9db9"), c("Copper", "#b0694a"), c("Graphite", "#3b3f46")],
    options: [[12, 256, 109999, 124999], [16, 512, 124999, 139999]],
    spin: true, model: true,
    design: { w: 0.77, h: 1.62, d: 0.084, r: 0.11, cam: "ring", finish: "matte", wall: ["#0b1a3a", "#3f6fd8", "#f2b28a"] },
    specs: { display: "6.8-inch LTPO OLED", resolution: "3120 × 1440", refresh: "1 to 120 Hz", chip: "Octa-core, 3 nm", main: "50 MP, 1-inch, OIS", ultra: "50 MP ultra-wide", tele: "50 MP 5x periscope", front: "32 MP", battery: "5,400 mAh", charging: "90 W wired, 50 W wireless", weight: "219 g", size: "162 × 77 × 8.4 mm", ip: "IP68", sim: "Dual nano-SIM + eSIM", os: "Android 16" },
    highlights: ["1-inch main camera sensor", "5x optical periscope zoom", "90 W wired charging", "7 years of security updates"],
  },
  {
    slug: "novara-n1", name: "N1", brand: "novara", category: "flagship", featured: true,
    tagline: "Flagship speed that fits one hand.",
    description: "Most of the Ultra in a 6.2-inch body. You keep the same processor and main camera quality, with a screen you can reach across without shuffling your grip.",
    colors: [c("Sage", "#8fa392"), c("Porcelain", "#dcdcd6"), c("Midnight", "#252a3a")],
    options: [[8, 256, 74999, 79999], [12, 512, 86999, 92999]],
    spin: true, model: true,
    design: { w: 0.71, h: 1.48, d: 0.079, r: 0.115, cam: "duo", finish: "gloss", wall: ["#1f2b25", "#7fb08e", "#f3e6b8"] },
    specs: { display: "6.2-inch OLED", resolution: "2670 × 1200", refresh: "120 Hz", chip: "Octa-core, 3 nm", main: "50 MP, OIS", ultra: "13 MP ultra-wide", front: "32 MP", battery: "4,700 mAh", charging: "67 W wired, 30 W wireless", weight: "172 g", size: "148 × 71 × 7.9 mm", ip: "IP68", sim: "Dual nano-SIM + eSIM", os: "Android 16" },
    highlights: ["6.2-inch compact display", "Flagship 3 nm processor", "172 g", "Wireless charging"],
  },
  {
    slug: "novara-lens-pro", name: "Lens Pro", brand: "novara", category: "camera-phones", featured: true,
    tagline: "Four lenses, one steady hand.",
    description: "A camera bar that runs the full width of the phone holds four lenses and a large flash. Manual controls, RAW capture and a two-stage shutter button make it feel closer to a compact camera.",
    colors: [c("Ink", "#26282c"), c("Sandstone", "#c4b298")],
    options: [[12, 256, 64999, 72999], [12, 512, 71999, 79999]],
    spin: true,
    design: { w: 0.75, h: 1.6, d: 0.086, r: 0.09, cam: "bar", finish: "matte", wall: ["#2a130b", "#d1683a", "#f6d9a6"] },
    specs: { display: "6.7-inch OLED", resolution: "2780 × 1264", refresh: "120 Hz", chip: "Octa-core, 4 nm", main: "200 MP, OIS", ultra: "50 MP ultra-wide", tele: "50 MP 3x telephoto", front: "50 MP autofocus", battery: "5,000 mAh", charging: "80 W wired", weight: "205 g", size: "160 × 75 × 8.6 mm", ip: "IP66", sim: "Dual nano-SIM", os: "Android 16" },
    highlights: ["200 MP main camera", "3x optical telephoto", "Two-stage shutter button", "RAW capture"],
  },
  {
    slug: "kestrel-k9-pro", name: "K9 Pro", brand: "kestrel", category: "gaming", featured: true,
    tagline: "144 Hz, and cool enough to keep it there.",
    description: "A large vapour chamber keeps frame rates level through long matches. Pressure triggers sit along the edge, and bypass charging powers the phone without heating the battery.",
    colors: [c("Volt", "#b7cf3a"), c("Carbon", "#1d1f22")],
    options: [[12, 256, 54999, 59999], [16, 512, 62999, 69999]],
    spin: true, model: true,
    design: { w: 0.765, h: 1.64, d: 0.088, r: 0.07, cam: "stack", finish: "matte", wall: ["#07110a", "#3c8f3a", "#d7f25a"] },
    specs: { display: "6.8-inch flat OLED", resolution: "2800 × 1260", refresh: "144 Hz", chip: "Octa-core, 4 nm", main: "50 MP, OIS", ultra: "8 MP ultra-wide", front: "16 MP", battery: "6,000 mAh", charging: "120 W wired, bypass charging", weight: "223 g", size: "164 × 77 × 8.8 mm", ip: "IP54", sim: "Dual nano-SIM", os: "Android 16" },
    highlights: ["144 Hz flat display", "Edge pressure triggers", "120 W charging", "Large vapour chamber"],
  },
  {
    slug: "kestrel-k9", name: "K9", brand: "kestrel", category: "gaming", featured: false,
    tagline: "The fast one that costs less.",
    description: "The K9 brings a 120 Hz screen and a cooling plate to a lower price. It runs popular games at high settings and charges fully in about half an hour.",
    colors: [c("Slate", "#565d68"), c("Ember", "#a8402f")],
    options: [[8, 128, 29999, 33999], [8, 256, 32999, 36999], [12, 256, 35999, 39999]],
    spin: true,
    design: { w: 0.755, h: 1.63, d: 0.083, r: 0.075, cam: "stack", finish: "gloss", wall: ["#1b0a0a", "#b63a2a", "#ffb36b"] },
    specs: { display: "6.7-inch OLED", resolution: "2400 × 1080", refresh: "120 Hz", chip: "Octa-core, 4 nm", main: "50 MP, OIS", ultra: "8 MP ultra-wide", front: "16 MP", battery: "5,500 mAh", charging: "80 W wired", weight: "198 g", size: "163 × 76 × 8.3 mm", ip: "IP54", sim: "Dual nano-SIM", os: "Android 16" },
    highlights: ["120 Hz OLED display", "80 W charging", "5,500 mAh battery", "Stereo speakers"],
  },
  {
    slug: "lumio-bloom-5", name: "Bloom 5", brand: "lumio", category: "everyday", featured: true,
    tagline: "Bright on the outside, lasts into tomorrow.",
    description: "Bloom 5 is for people who want a phone with some colour in it. The battery comfortably covers a day and a half, and the main camera handles portraits without over-smoothing skin.",
    colors: [c("Coral", "#dd7461"), c("Lagoon", "#3f9a9b"), c("Lilac", "#a99bc9")],
    options: [[8, 128, 24999, 28999], [8, 256, 27999, 31999]],
    spin: true,
    design: { w: 0.745, h: 1.6, d: 0.078, r: 0.13, cam: "pill", finish: "gloss", wall: ["#4b1537", "#e0705c", "#ffe0a8"] },
    specs: { display: "6.6-inch OLED", resolution: "2400 × 1080", refresh: "120 Hz", chip: "Octa-core, 4 nm", main: "50 MP, OIS", ultra: "8 MP ultra-wide", front: "32 MP", battery: "5,500 mAh", charging: "45 W wired", weight: "184 g", size: "160 × 75 × 7.8 mm", ip: "IP64", sim: "Dual nano-SIM", os: "Android 16" },
    highlights: ["5,500 mAh battery", "32 MP front camera", "7.8 mm slim", "IP64 splash resistance"],
  },
  {
    slug: "lumio-bloom-5-lite", name: "Bloom 5 Lite", brand: "lumio", category: "budget", featured: false,
    tagline: "The same colour, a gentler price.",
    description: "A simpler Bloom with the essentials intact: a smooth 90 Hz screen, a two-day battery for light use and room for a memory card.",
    colors: [c("Mint", "#9cc9b0"), c("Sky", "#8fb8dc")],
    options: [[4, 128, 13999, 16999], [6, 128, 15499, 18499]],
    spin: false,
    design: { w: 0.75, h: 1.61, d: 0.082, r: 0.125, cam: "pill", finish: "gloss", wall: ["#12403a", "#59b89a", "#e9f7c9"] },
    specs: { display: "6.6-inch LCD", resolution: "2400 × 1080", refresh: "90 Hz", chip: "Octa-core, 6 nm", main: "50 MP", front: "8 MP", battery: "5,000 mAh", charging: "18 W wired", weight: "190 g", size: "161 × 75 × 8.2 mm", ip: "IP52", sim: "Dual nano-SIM + microSD", os: "Android 16" },
    highlights: ["5,000 mAh battery", "90 Hz display", "microSD card slot", "Headphone jack"],
  },
  {
    slug: "orbit-a7", name: "A7", brand: "orbit", category: "everyday", featured: false,
    tagline: "Nothing to figure out.",
    description: "Clean software, a clear screen and a battery you can forget about. The A7 is the phone we suggest when someone asks for one that simply works.",
    colors: [c("Navy", "#2d3f63"), c("Silver", "#b9bdc3")],
    options: [[6, 128, 18999, 20999], [8, 256, 21999, 24999]],
    spin: true,
    design: { w: 0.75, h: 1.62, d: 0.08, r: 0.1, cam: "triangle", finish: "matte", wall: ["#0c1c3d", "#4774c9", "#cfe0ff"] },
    specs: { display: "6.5-inch OLED", resolution: "2340 × 1080", refresh: "120 Hz", chip: "Octa-core, 5 nm", main: "50 MP, OIS", ultra: "8 MP ultra-wide", front: "13 MP", battery: "5,000 mAh", charging: "25 W wired", weight: "189 g", size: "162 × 75 × 8.0 mm", ip: "IP67", sim: "Dual nano-SIM", os: "Android 16" },
    highlights: ["IP67 water resistance", "Optical image stabilisation", "5 years of updates", "Clean software"],
  },
  {
    slug: "orbit-a3", name: "A3", brand: "orbit", category: "budget", featured: false,
    tagline: "The essentials, done properly.",
    description: "A dependable first smartphone with a big screen, loud speaker and two-day standby. Good for parents, students and second phones.",
    colors: [c("Charcoal", "#44474c"), c("Leaf", "#6e9a5b")],
    options: [[4, 64, 8999, 9999], [4, 128, 9999, 11499]],
    spin: false,
    design: { w: 0.765, h: 1.65, d: 0.089, r: 0.1, cam: "triangle", finish: "matte", wall: ["#16241a", "#5f9a55", "#eef3c4"] },
    specs: { display: "6.7-inch LCD", resolution: "1600 × 720", refresh: "90 Hz", chip: "Octa-core, 12 nm", main: "13 MP", front: "5 MP", battery: "5,000 mAh", charging: "15 W wired", weight: "196 g", size: "165 × 77 × 8.9 mm", ip: "IP52", sim: "Dual nano-SIM + microSD", os: "Android 16 Go" },
    highlights: ["5,000 mAh battery", "6.7-inch display", "microSD card slot", "Loud mono speaker"],
  },
  {
    slug: "orbit-a9-max", name: "A9 Max", brand: "orbit", category: "camera-phones", featured: true,
    tagline: "A big screen with a long lens.",
    description: "The A9 Max adds a 3x telephoto camera to Orbit's largest display. It suits anyone who reads, watches and photographs on one device.",
    colors: [c("Plum", "#5b3d58"), c("Pearl", "#d5d2cc")],
    options: [[8, 256, 38999, 42999], [12, 512, 44999, 48999]],
    spin: true,
    design: { w: 0.78, h: 1.65, d: 0.082, r: 0.1, cam: "triangle", finish: "gloss", wall: ["#1d0f2b", "#7b4f8c", "#f3c6b2"] },
    specs: { display: "6.9-inch OLED", resolution: "2868 × 1320", refresh: "120 Hz", chip: "Octa-core, 4 nm", main: "50 MP, OIS", ultra: "12 MP ultra-wide", tele: "10 MP 3x telephoto", front: "12 MP autofocus", battery: "5,000 mAh", charging: "45 W wired, 15 W wireless", weight: "214 g", size: "165 × 78 × 8.2 mm", ip: "IP68", sim: "Dual nano-SIM + eSIM", os: "Android 16" },
    highlights: ["6.9-inch display", "3x optical telephoto", "IP68 water resistance", "Wireless charging"],
  },
];

export const SPIN_FRAMES = 24;
export const VIEWS = ["angle", "front", "back", "side", "camera"];
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
